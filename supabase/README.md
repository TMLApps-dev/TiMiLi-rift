# TiMiLi Rift — Supabase Backend Setup & Operations Guide

## 1. Create Project & Enable Anonymous Authentication

1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. In **Authentication -> Providers / Sign In**:
   - Enable **Anonymous Sign-Ins** (`Allow new users to sign in anonymously`).
   - Keep **Confirm email** disabled (anonymous players do not register emails or passwords).
   - Configure Supabase Auth rate limits (e.g., anonymous sign-ins per IP) in **Authentication -> Rate Limits** to deter automated account creation abuse.
3. Copy your **Project URL** and **Anon (public) key** from **Project Settings -> API** into your frontend environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - **Never** expose `SUPABASE_SERVICE_ROLE_KEY` in client code or `.env` variables prefixed with `VITE_`.

## 2. Apply Database Migrations & RLS

Run the migration file `supabase/migrations/0001_timili_rift_leaderboards.sql` using the Supabase CLI or the SQL Editor in the Supabase Dashboard:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

This creates:
- `public.player_profiles` (UUID referencing `auth.users`, validated alphanumeric pseudonym, optional ISO 3166-1 alpha-2 `country_code`)
- `public.player_best_scores` (only writable server-side via `service_role`; clients cannot insert or modify rankings directly)
- `public.game_run_sessions` (short-lived server-issued run tokens for replay protection and rate limiting)
- Server-only paginated RPCs (`get_global_leaderboard`, `get_country_leaderboard`, `get_player_ranking`, `cleanup_expired_run_sessions`)

## 3. Deploy Edge Functions

Deploy all four Edge Functions:

```bash
supabase functions deploy start-run
supabase functions deploy submit-score
supabase functions deploy get-leaderboard
supabase functions deploy get-my-ranking
```

Optional dedicated HMAC secret for run tokens (defaults to an HMAC key derived from `SUPABASE_SERVICE_ROLE_KEY` on the server):

```bash
supabase secrets set RUN_TOKEN_SECRET="<random-64-char-secret>"
```

Schedule `SELECT public.cleanup_expired_run_sessions();` periodically via `pg_cron` (e.g. daily) to keep `game_run_sessions` compact.

## 4. V1 Anti-Cheat Scope & Limitations

What V1 verifies server-side:
- Authenticated Supabase anonymous user JWT via `auth.getUser()`.
- HMAC-signed short-lived run session issued by `start-run` before gameplay begins.
- Atomic single-use claim on `game_run_sessions` (`submitted_at IS NULL`) to block duplicate/replay submissions.
- Per-player rate limits on run starts and score submissions.
- Consistency bounds tying `score`, `distance`, `crystals`, and `durationMs` to TiMiLi Rift's speed/scoring physics and server elapsed wall-clock time.

Honest V1 limitation:
- Because physics and collision simulation execute in the browser, a determined user with local debugger tools can still manipulate client state within plausible physical rates. Stronger verification (such as deterministic server-side input-replay simulation or signed frame checkpoints) would require duplicating or streaming the physics engine on the server and is documented here as a future V2 enhancement without modifying the current client game engine.

## 5. Privacy & Family-Friendly Safeguards

- No emails, passwords, phone numbers, real names, chat, social feeds, IP geolocation, or GPS permissions.
- Public leaderboard responses omit internal `player_id` UUIDs and expose only rank, generated pseudonym, optional country code, best score, and best distance.
- Anonymous sessions live in browser storage; clearing browser data or switching devices does not transfer an anonymous identity (account recovery is not offered without an explicit linking mechanism).
- Review applicable youth/minor privacy regulations (e.g., COPPA, GDPR-K) for your target distribution regions before publishing.
