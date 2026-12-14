-- TiMiLi Rift — Global Leaderboard RPCs, Earliest-Achievement Tie-Breaker & Idempotent Score Submission
-- Idempotent migration (safe on fresh Supabase projects or after 0001_timili_rift_leaderboards.sql)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Core Tables (idempotent creation if 0001 was not applied yet)
CREATE TABLE IF NOT EXISTS public.player_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (
    char_length(display_name) BETWEEN 4 AND 32
    AND display_name ~ '^[A-Za-z0-9_]+$'
  ),
  country_code CHAR(2) NULL CHECK (
    country_code IS NULL
    OR country_code ~ '^[A-Z]{2}$'
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Allow alphanumeric + underscore pseudonyms cleanly if table came from 0001
ALTER TABLE public.player_profiles
  DROP CONSTRAINT IF EXISTS player_profiles_display_name_check;
ALTER TABLE public.player_profiles
  ADD CONSTRAINT player_profiles_display_name_check CHECK (
    char_length(display_name) BETWEEN 4 AND 32
    AND display_name ~ '^[A-Za-z0-9_]+$'
  );

CREATE INDEX IF NOT EXISTS idx_player_profiles_country
  ON public.player_profiles (country_code)
  WHERE country_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.player_best_scores (
  player_id UUID PRIMARY KEY REFERENCES public.player_profiles(id) ON DELETE CASCADE,
  best_score INTEGER NOT NULL DEFAULT 0 CHECK (best_score >= 0 AND best_score <= 5000000),
  best_distance INTEGER NOT NULL DEFAULT 0 CHECK (best_distance >= 0 AND best_distance <= 500000),
  total_crystals BIGINT NOT NULL DEFAULT 0 CHECK (total_crystals >= 0),
  achieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add achieved_at column when upgrading from 0001 and preserve original timestamp
ALTER TABLE public.player_best_scores
  ADD COLUMN IF NOT EXISTS achieved_at TIMESTAMPTZ;

UPDATE public.player_best_scores
SET achieved_at = COALESCE(achieved_at, updated_at, NOW())
WHERE achieved_at IS NULL;

ALTER TABLE public.player_best_scores
  ALTER COLUMN achieved_at SET DEFAULT NOW(),
  ALTER COLUMN achieved_at SET NOT NULL;

-- Fast deterministic Global Ranking index: highest score first, earliest achievement breaks ties
CREATE INDEX IF NOT EXISTS idx_player_best_scores_global_rank
  ON public.player_best_scores (best_score DESC, achieved_at ASC, player_id ASC);

-- 2. Idempotent Run Deduplication Table (blocks duplicate/simultaneous score submissions)
CREATE TABLE IF NOT EXISTS public.submitted_score_runs (
  run_id UUID PRIMARY KEY,
  player_id UUID NOT NULL REFERENCES public.player_profiles(id) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK (score >= 0 AND score <= 5000000),
  distance INTEGER NOT NULL DEFAULT 0 CHECK (distance >= 0 AND distance <= 500000),
  crystals INTEGER NOT NULL DEFAULT 0 CHECK (crystals >= 0 AND crystals <= 50000),
  duration_ms INTEGER NOT NULL DEFAULT 0 CHECK (duration_ms >= 0 AND duration_ms <= 7200000),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_submitted_score_runs_player_time
  ON public.submitted_score_runs (player_id, submitted_at DESC);

-- 3. Strict Row-Level Security (RLS)
ALTER TABLE public.player_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_best_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submitted_score_runs ENABLE ROW LEVEL SECURITY;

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

-- Clients can read only their own score row directly; all writes and global rankings go through SECURITY DEFINER RPCs
DROP POLICY IF EXISTS "Users can view own best score" ON public.player_best_scores;
CREATE POLICY "Users can view own best score"
  ON public.player_best_scores
  FOR SELECT
  TO authenticated
  USING (auth.uid() = player_id);

-- Direct client writes to player_best_scores & submitted_score_runs remain denied by default RLS

-- 4. Trigger helper for updated_at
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

-- 5. RPC: Ensure Anonymous Player Profile (idempotent, preserves identity across sessions)
CREATE OR REPLACE FUNCTION public.ensure_anonymous_profile(
  p_preferred_name TEXT DEFAULT NULL,
  p_country_code CHAR(2) DEFAULT NULL
)
RETURNS TABLE (
  display_name TEXT,
  country_code CHAR(2)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_existing RECORD;
  v_candidate TEXT;
  v_country CHAR(2);
  v_try INTEGER := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT p.display_name, p.country_code
  INTO v_existing
  FROM public.player_profiles p
  WHERE p.id = v_uid;

  IF FOUND THEN
    RETURN QUERY SELECT v_existing.display_name, v_existing.country_code;
    RETURN;
  END IF;

  v_country := CASE
    WHEN p_country_code IS NOT NULL AND UPPER(TRIM(p_country_code)) ~ '^[A-Z]{2}$'
      THEN UPPER(TRIM(p_country_code))::CHAR(2)
    ELSE NULL
  END;

  -- Validate preferred pseudonym or generate a unique anonymous Unicorn_XXXX handle
  IF p_preferred_name IS NOT NULL
     AND char_length(TRIM(p_preferred_name)) BETWEEN 4 AND 32
     AND TRIM(p_preferred_name) ~ '^[A-Za-z0-9_]+$' THEN
    v_candidate := TRIM(p_preferred_name);
  ELSE
    v_candidate := 'Unicorn_' || (1000 + floor(random() * 9000)::INTEGER)::TEXT;
  END IF;

  WHILE v_try < 12 LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.player_profiles p WHERE LOWER(p.display_name) = LOWER(v_candidate)
    ) THEN
      EXIT;
    END IF;
    v_try := v_try + 1;
    v_candidate := 'Unicorn_' || (1000 + floor(random() * 9000)::INTEGER)::TEXT;
  END LOOP;

  INSERT INTO public.player_profiles (id, display_name, country_code)
  VALUES (v_uid, v_candidate, v_country)
  ON CONFLICT (id) DO NOTHING;

  RETURN QUERY
  SELECT p.display_name, p.country_code
  FROM public.player_profiles p
  WHERE p.id = v_uid;
END;
$$;

-- 6. RPC: Secure Score Submission (highest score only, deduplicated, future anti-cheat hooks)
CREATE OR REPLACE FUNCTION public.submit_player_score(
  p_run_id UUID,
  p_score INTEGER,
  p_distance INTEGER DEFAULT 0,
  p_crystals INTEGER DEFAULT 0,
  p_duration_ms INTEGER DEFAULT 0
)
RETURNS TABLE (
  confirmed BOOLEAN,
  duplicate BOOLEAN,
  is_new_best_score BOOLEAN,
  best_score INTEGER,
  best_distance INTEGER,
  achieved_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_prev_score INTEGER := 0;
  v_prev_distance INTEGER := 0;
  v_prev_achieved TIMESTAMPTZ := NOW();
  v_next_score INTEGER;
  v_next_distance INTEGER;
  v_next_achieved TIMESTAMPTZ;
  v_is_new_best BOOLEAN := FALSE;
  v_inserted_run UUID;
  v_duration_sec NUMERIC;
  v_max_plausible_distance INTEGER;
  v_max_plausible_crystals INTEGER;
  v_max_plausible_score INTEGER;
  v_recent_count INTEGER := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_run_id IS NULL THEN
    RAISE EXCEPTION 'Run identifier is required' USING ERRCODE = '22023';
  END IF;

  IF p_score IS NULL OR p_score < 0 OR p_score > 5000000 THEN
    RAISE EXCEPTION 'Score out of valid bounds' USING ERRCODE = '22023';
  END IF;
  IF p_distance IS NULL OR p_distance < 0 OR p_distance > 500000 THEN
    RAISE EXCEPTION 'Distance out of valid bounds' USING ERRCODE = '22023';
  END IF;
  IF p_crystals IS NULL OR p_crystals < 0 OR p_crystals > 50000 THEN
    RAISE EXCEPTION 'Crystal count out of valid bounds' USING ERRCODE = '22023';
  END IF;
  IF p_duration_ms IS NULL OR p_duration_ms < 0 OR p_duration_ms > 7200000 THEN
    RAISE EXCEPTION 'Duration out of valid bounds' USING ERRCODE = '22023';
  END IF;

  -- Lightweight server-side physics consistency checks (extensible for V2 signed validation)
  IF p_duration_ms > 0 THEN
    v_duration_sec := p_duration_ms::NUMERIC / 1000.0;
    v_max_plausible_distance := CEIL(v_duration_sec * 75)::INTEGER + 25;
    v_max_plausible_crystals := CEIL(v_duration_sec * 18)::INTEGER + 20;
    v_max_plausible_score := p_distance * 3 + p_crystals * 400 + CEIL(v_duration_sec * 800)::INTEGER + 1000;

    IF p_distance > v_max_plausible_distance OR p_crystals > v_max_plausible_crystals OR p_score > v_max_plausible_score THEN
      RAISE EXCEPTION 'Score metrics exceed plausible physics bounds' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- Ensure anonymous profile exists before referencing FK
  PERFORM 1 FROM public.player_profiles WHERE id = v_uid;
  IF NOT FOUND THEN
    PERFORM * FROM public.ensure_anonymous_profile(NULL, NULL);
  END IF;

  -- Serialize concurrent submissions from the same player
  PERFORM pg_advisory_xact_lock(hashtext(v_uid::TEXT));

  -- Deduplicate using unique run_id (returns current best cleanly on retries/duplicates)
  INSERT INTO public.submitted_score_runs (run_id, player_id, score, distance, crystals, duration_ms)
  VALUES (p_run_id, v_uid, p_score, p_distance, p_crystals, p_duration_ms)
  ON CONFLICT (run_id) DO NOTHING
  RETURNING run_id INTO v_inserted_run;

  IF v_inserted_run IS NULL THEN
    SELECT s.best_score, s.best_distance, s.achieved_at
    INTO v_prev_score, v_prev_distance, v_prev_achieved
    FROM public.player_best_scores s
    WHERE s.player_id = v_uid;

    RETURN QUERY SELECT
      TRUE,
      TRUE,
      FALSE,
      COALESCE(v_prev_score, 0),
      COALESCE(v_prev_distance, 0),
      COALESCE(v_prev_achieved, NOW());
    RETURN;
  END IF;

  -- Basic burst rate limit (max 60 submissions per hour per player)
  SELECT COUNT(*)
  INTO v_recent_count
  FROM public.submitted_score_runs
  WHERE player_id = v_uid
    AND submitted_at >= NOW() - INTERVAL '1 hour';

  IF v_recent_count > 60 THEN
    RAISE EXCEPTION 'Hourly submission limit reached' USING ERRCODE = 'P0001';
  END IF;

  SELECT s.best_score, s.best_distance, s.achieved_at
  INTO v_prev_score, v_prev_distance, v_prev_achieved
  FROM public.player_best_scores s
  WHERE s.player_id = v_uid;

  IF NOT FOUND THEN
    v_prev_score := 0;
    v_prev_distance := 0;
    v_prev_achieved := NOW();
  END IF;

  v_is_new_best := p_score > v_prev_score;
  v_next_score := GREATEST(v_prev_score, p_score);
  v_next_distance := GREATEST(v_prev_distance, p_distance);
  v_next_achieved := CASE WHEN v_is_new_best THEN NOW() ELSE v_prev_achieved END;

  INSERT INTO public.player_best_scores (
    player_id, best_score, best_distance, total_crystals, achieved_at
  )
  VALUES (
    v_uid, v_next_score, v_next_distance, p_crystals, v_next_achieved
  )
  ON CONFLICT (player_id) DO UPDATE
  SET
    best_score = GREATEST(public.player_best_scores.best_score, EXCLUDED.best_score),
    best_distance = GREATEST(public.player_best_scores.best_distance, EXCLUDED.best_distance),
    total_crystals = public.player_best_scores.total_crystals + EXCLUDED.total_crystals,
    achieved_at = CASE
      WHEN EXCLUDED.best_score > public.player_best_scores.best_score THEN NOW()
      ELSE public.player_best_scores.achieved_at
    END;

  RETURN QUERY SELECT
    TRUE,
    FALSE,
    v_is_new_best,
    v_next_score,
    v_next_distance,
    v_next_achieved;
END;
$$;

-- 7. RPC: Paginated Global Top 100 Leaderboard (safe public projection, no raw UUIDs exposed)
CREATE OR REPLACE FUNCTION public.get_global_leaderboard_top100(
  p_limit INTEGER DEFAULT 25,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  rank BIGINT,
  display_name TEXT,
  country_code CHAR(2),
  best_score INTEGER,
  best_distance INTEGER,
  achieved_at TIMESTAMPTZ,
  is_current_player BOOLEAN,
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
        ORDER BY s.best_score DESC, s.achieved_at ASC, s.player_id ASC
      ) AS rank,
      s.player_id,
      p.display_name,
      p.country_code,
      s.best_score,
      s.best_distance,
      s.achieved_at
    FROM public.player_best_scores s
    INNER JOIN public.player_profiles p ON p.id = s.player_id
    WHERE s.best_score > 0
    ORDER BY s.best_score DESC, s.achieved_at ASC, s.player_id ASC
    LIMIT 100
  ),
  counted AS (
    SELECT COUNT(*)::BIGINT AS total_top_count FROM ranked
  )
  SELECT
    r.rank,
    r.display_name,
    r.country_code,
    r.best_score,
    r.best_distance,
    r.achieved_at,
    (auth.uid() IS NOT NULL AND r.player_id = auth.uid()) AS is_current_player,
    c.total_top_count
  FROM ranked r
  CROSS JOIN counted c
  ORDER BY r.rank ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 25), 100))
  OFFSET GREATEST(0, COALESCE(p_offset, 0));
$$;

-- 8. RPC: Current Player's Exact Global Ranking (works even if outside Top 100)
CREATE OR REPLACE FUNCTION public.get_my_global_ranking()
RETURNS TABLE (
  display_name TEXT,
  country_code CHAR(2),
  best_score INTEGER,
  best_distance INTEGER,
  achieved_at TIMESTAMPTZ,
  global_rank BIGINT,
  global_total BIGINT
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
      s.achieved_at AS score_achieved_at
    FROM public.player_profiles p
    LEFT JOIN public.player_best_scores s ON s.player_id = p.id
    WHERE auth.uid() IS NOT NULL AND p.id = auth.uid()
  ),
  totals AS (
    SELECT COUNT(*) FILTER (WHERE s.best_score > 0)::BIGINT AS global_total
    FROM public.player_best_scores s
  ),
  ahead AS (
    SELECT COUNT(*)::BIGINT AS ahead_count
    FROM public.player_best_scores other
    CROSS JOIN me
    WHERE me.best_score > 0
      AND other.best_score > 0
      AND (
        other.best_score > me.best_score
        OR (other.best_score = me.best_score AND other.achieved_at < me.score_achieved_at)
        OR (
          other.best_score = me.best_score
          AND other.achieved_at = me.score_achieved_at
          AND other.player_id < me.id
        )
      )
  )
  SELECT
    me.display_name,
    me.country_code,
    me.best_score,
    me.best_distance,
    me.score_achieved_at AS achieved_at,
    CASE WHEN me.best_score > 0 THEN ahead.ahead_count + 1 ELSE NULL END AS global_rank,
    totals.global_total
  FROM me
  CROSS JOIN totals
  CROSS JOIN ahead;
$$;

-- Keep 0001 Edge Function RPCs aligned with earliest-achievement tie-breaker if present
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
        ORDER BY s.best_score DESC, s.achieved_at ASC, s.player_id ASC
      ) AS rank,
      s.player_id,
      p.display_name,
      p.country_code,
      s.best_score,
      s.best_distance
    FROM public.player_best_scores s
    INNER JOIN public.player_profiles p ON p.id = s.player_id
    WHERE s.best_score > 0
    ORDER BY s.best_score DESC, s.achieved_at ASC, s.player_id ASC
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

-- Permissions: allow authenticated anonymous users to call the safe RPCs; keep service-only RPCs locked down
REVOKE ALL ON FUNCTION public.ensure_anonymous_profile(TEXT, CHAR(2)) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_anonymous_profile(TEXT, CHAR(2)) TO authenticated;

REVOKE ALL ON FUNCTION public.submit_player_score(UUID, INTEGER, INTEGER, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_player_score(UUID, INTEGER, INTEGER, INTEGER, INTEGER) TO authenticated;

REVOKE ALL ON FUNCTION public.get_global_leaderboard_top100(INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_global_leaderboard_top100(INTEGER, INTEGER) TO authenticated, anon;

REVOKE ALL ON FUNCTION public.get_my_global_ranking() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_global_ranking() TO authenticated;
