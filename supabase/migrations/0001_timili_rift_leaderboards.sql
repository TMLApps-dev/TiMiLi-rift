-- TiMiLi Rift — Anonymous Player Profiles, Best Scores, Run Sessions & Leaderboard RPCs
-- Production-Oriented V1 Migration

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Anonymous Player Profiles (No PII: only UUID, generated pseudonym, optional ISO country code)
CREATE TABLE IF NOT EXISTS public.player_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (
    char_length(display_name) BETWEEN 5 AND 32
    AND display_name ~ '^[A-Za-z0-9]+$'
  ),
  country_code CHAR(2) NULL CHECK (
    country_code IS NULL
    OR country_code ~ '^[A-Z]{2}$'
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_player_profiles_country
  ON public.player_profiles (country_code)
  WHERE country_code IS NOT NULL;

-- 2. Confirmed Best Scores (Only mutated server-side by submit-score Edge Function)
CREATE TABLE IF NOT EXISTS public.player_best_scores (
  player_id UUID PRIMARY KEY REFERENCES public.player_profiles(id) ON DELETE CASCADE,
  best_score INTEGER NOT NULL DEFAULT 0 CHECK (best_score >= 0 AND best_score <= 5000000),
  best_distance INTEGER NOT NULL DEFAULT 0 CHECK (best_distance >= 0 AND best_distance <= 500000),
  total_crystals BIGINT NOT NULL DEFAULT 0 CHECK (total_crystals >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Composite index for fast deterministic Top 100 global & rank calculations
CREATE INDEX IF NOT EXISTS idx_player_best_scores_ranking
  ON public.player_best_scores (best_score DESC, best_distance DESC, updated_at ASC, player_id ASC);

-- 3. Short-Lived Server-Issued Run Sessions (Anti-replay & rate-limiting metadata)
CREATE TABLE IF NOT EXISTS public.game_run_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES public.player_profiles(id) ON DELETE CASCADE,
  nonce TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '2 hours'),
  submitted_at TIMESTAMPTZ NULL,
  submitted_score INTEGER NULL CHECK (submitted_score IS NULL OR submitted_score >= 0),
  submitted_distance INTEGER NULL CHECK (submitted_distance IS NULL OR submitted_distance >= 0),
  submitted_crystals INTEGER NULL CHECK (submitted_crystals IS NULL OR submitted_crystals >= 0),
  duration_ms INTEGER NULL CHECK (duration_ms IS NULL OR duration_ms >= 0)
);

CREATE INDEX IF NOT EXISTS idx_game_run_sessions_player_started
  ON public.game_run_sessions (player_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_game_run_sessions_expires
  ON public.game_run_sessions (expires_at);

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_player_profiles_updated_at ON public.player_profiles;
CREATE TRIGGER trg_player_profiles_updated_at
  BEFORE UPDATE ON public.player_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_player_best_scores_updated_at ON public.player_best_scores;
CREATE TRIGGER trg_player_best_scores_updated_at
  BEFORE UPDATE ON public.player_best_scores
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Strict Row-Level Security (RLS)
ALTER TABLE public.player_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_best_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_run_sessions ENABLE ROW LEVEL SECURITY;

-- player_profiles: authenticated user may only read/create/update their own profile row
DROP POLICY IF EXISTS "Users can view own profile" ON public.player_profiles;
CREATE POLICY "Users can view own profile"
  ON public.player_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.player_profiles;
CREATE POLICY "Users can insert own profile"
  ON public.player_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.player_profiles;
CREATE POLICY "Users can update own profile"
  ON public.player_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- player_best_scores: authenticated user may only read their own score row;
-- ALL writes & public rankings go through Edge Functions using service_role.
DROP POLICY IF EXISTS "Users can view own best score" ON public.player_best_scores;
CREATE POLICY "Users can view own best score"
  ON public.player_best_scores
  FOR SELECT
  TO authenticated
  USING (auth.uid() = player_id);

-- game_run_sessions: zero client access policies (default deny all for anon/authenticated)

-- 5. Server-Only Paginated Ranking Functions (called only by Edge Functions via service_role)
CREATE OR REPLACE FUNCTION public.get_global_leaderboard(
  p_limit INTEGER DEFAULT 25,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  rank BIGINT,
  player_id UUID,
  display_name TEXT,
  country_code CHAR(2),
  best_score INTEGER,
  best_distance INTEGER,
  total_top_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH ranked AS (
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY s.best_score DESC, s.best_distance DESC, s.updated_at ASC, s.player_id ASC
      ) AS rank,
      s.player_id,
      p.display_name,
      p.country_code,
      s.best_score,
      s.best_distance
    FROM public.player_best_scores s
    INNER JOIN public.player_profiles p ON p.id = s.player_id
    WHERE s.best_score > 0
    ORDER BY s.best_score DESC, s.best_distance DESC, s.updated_at ASC, s.player_id ASC
    LIMIT 100
  ),
  counted AS (
    SELECT COUNT(*)::BIGINT AS total_top_count FROM ranked
  )
  SELECT
    r.rank,
    r.player_id,
    r.display_name,
    r.country_code,
    r.best_score,
    r.best_distance,
    c.total_top_count
  FROM ranked r
  CROSS JOIN counted c
  ORDER BY r.rank ASC
  LIMIT GREATEST(1, LEAST(p_limit, 50))
  OFFSET GREATEST(0, p_offset);
$$;

CREATE OR REPLACE FUNCTION public.get_country_leaderboard(
  p_country CHAR(2),
  p_limit INTEGER DEFAULT 25,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  rank BIGINT,
  player_id UUID,
  display_name TEXT,
  country_code CHAR(2),
  best_score INTEGER,
  best_distance INTEGER,
  total_top_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH ranked AS (
    SELECT
      ROW_NUMBER() OVER (
        ORDER BY s.best_score DESC, s.best_distance DESC, s.updated_at ASC, s.player_id ASC
      ) AS rank,
      s.player_id,
      p.display_name,
      p.country_code,
      s.best_score,
      s.best_distance
    FROM public.player_best_scores s
    INNER JOIN public.player_profiles p ON p.id = s.player_id
    WHERE s.best_score > 0
      AND p.country_code = UPPER(p_country)
    ORDER BY s.best_score DESC, s.best_distance DESC, s.updated_at ASC, s.player_id ASC
    LIMIT 100
  ),
  counted AS (
    SELECT COUNT(*)::BIGINT AS total_top_count FROM ranked
  )
  SELECT
    r.rank,
    r.player_id,
    r.display_name,
    r.country_code,
    r.best_score,
    r.best_distance,
    c.total_top_count
  FROM ranked r
  CROSS JOIN counted c
  ORDER BY r.rank ASC
  LIMIT GREATEST(1, LEAST(p_limit, 50))
  OFFSET GREATEST(0, p_offset);
$$;

CREATE OR REPLACE FUNCTION public.get_player_ranking(p_player_id UUID)
RETURNS TABLE (
  display_name TEXT,
  country_code CHAR(2),
  best_score INTEGER,
  best_distance INTEGER,
  total_crystals BIGINT,
  global_rank BIGINT,
  global_total BIGINT,
  country_rank BIGINT,
  country_total BIGINT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH me AS (
    SELECT
      p.id,
      p.display_name,
      p.country_code,
      COALESCE(s.best_score, 0) AS best_score,
      COALESCE(s.best_distance, 0) AS best_distance,
      COALESCE(s.total_crystals, 0) AS total_crystals,
      s.updated_at AS score_updated_at
    FROM public.player_profiles p
    LEFT JOIN public.player_best_scores s ON s.player_id = p.id
    WHERE p.id = p_player_id
  ),
  global_stats AS (
    SELECT
      COUNT(*) FILTER (WHERE s.best_score > 0)::BIGINT AS total_players,
      (
        SELECT COUNT(*)::BIGINT + 1
        FROM public.player_best_scores other, me
        WHERE me.best_score > 0
          AND other.best_score > 0
          AND (
            other.best_score > me.best_score
            OR (other.best_score = me.best_score AND other.best_distance > me.best_distance)
            OR (
              other.best_score = me.best_score
              AND other.best_distance = me.best_distance
              AND other.updated_at < me.score_updated_at
            )
            OR (
              other.best_score = me.best_score
              AND other.best_distance = me.best_distance
              AND other.updated_at = me.score_updated_at
              AND other.player_id < me.id
            )
          )
      ) AS my_rank
    FROM public.player_best_scores s
  ),
  country_stats AS (
    SELECT
      COUNT(*) FILTER (WHERE s.best_score > 0 AND p.country_code = me.country_code)::BIGINT AS total_country,
      (
        SELECT COUNT(*)::BIGINT + 1
        FROM public.player_best_scores other
        INNER JOIN public.player_profiles op ON op.id = other.player_id
        CROSS JOIN me
        WHERE me.country_code IS NOT NULL
          AND me.best_score > 0
          AND other.best_score > 0
          AND op.country_code = me.country_code
          AND (
            other.best_score > me.best_score
            OR (other.best_score = me.best_score AND other.best_distance > me.best_distance)
            OR (
              other.best_score = me.best_score
              AND other.best_distance = me.best_distance
              AND other.updated_at < me.score_updated_at
            )
            OR (
              other.best_score = me.best_score
              AND other.best_distance = me.best_distance
              AND other.updated_at = me.score_updated_at
              AND other.player_id < me.id
            )
          )
      ) AS my_country_rank
    FROM public.player_best_scores s
    INNER JOIN public.player_profiles p ON p.id = s.player_id
    CROSS JOIN me
  )
  SELECT
    me.display_name,
    me.country_code,
    me.best_score,
    me.best_distance,
    me.total_crystals,
    CASE WHEN me.best_score > 0 THEN gs.my_rank ELSE NULL END AS global_rank,
    gs.total_players AS global_total,
    CASE WHEN me.country_code IS NOT NULL AND me.best_score > 0 THEN cs.my_country_rank ELSE NULL END AS country_rank,
    CASE WHEN me.country_code IS NOT NULL THEN cs.total_country ELSE 0 END AS country_total
  FROM me
  CROSS JOIN global_stats gs
  CROSS JOIN country_stats cs;
$$;

-- 6. Periodic Cleanup Helper for Expired Run Sessions
CREATE OR REPLACE FUNCTION public.cleanup_expired_run_sessions()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.game_run_sessions
  WHERE (submitted_at IS NULL AND expires_at < NOW() - INTERVAL '1 day')
     OR (submitted_at IS NOT NULL AND submitted_at < NOW() - INTERVAL '30 days');
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

-- Lock down RPC execution strictly to service_role (never public/anon/authenticated)
REVOKE ALL ON FUNCTION public.get_global_leaderboard(INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_global_leaderboard(INTEGER, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.get_country_leaderboard(CHAR(2), INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_country_leaderboard(CHAR(2), INTEGER, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.get_player_ranking(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_player_ranking(UUID) TO service_role;

REVOKE ALL ON FUNCTION public.cleanup_expired_run_sessions() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_run_sessions() TO service_role;
