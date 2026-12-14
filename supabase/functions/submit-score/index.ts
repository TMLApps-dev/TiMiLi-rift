import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, getAuthenticatedUser } from '../_shared/supabaseAdmin.ts';
import { verifyRunToken } from '../_shared/tokenSigning.ts';

interface SubmitScoreBody {
  runId: string;
  runToken: string;
  score: number;
  distance: number;
  crystals: number;
  durationMs: number;
}

function isNonNegInt(val: unknown, max: number): val is number {
  return typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= max;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return jsonResponse({ error: 'Authentication required' }, 401);
    }

    let body: SubmitScoreBody;
    try {
      body = (await req.json()) as SubmitScoreBody;
    } catch {
      return jsonResponse({ error: 'Invalid JSON payload' }, 400);
    }

    if (
      !body ||
      typeof body.runId !== 'string' ||
      typeof body.runToken !== 'string' ||
      !isNonNegInt(body.score, 5_000_000) ||
      !isNonNegInt(body.distance, 500_000) ||
      !isNonNegInt(body.crystals, 50_000) ||
      !isNonNegInt(body.durationMs, 7_200_000)
    ) {
      return jsonResponse({ error: 'Malformed or out-of-range score payload' }, 400);
    }

    const token = await verifyRunToken(body.runToken);
    if (!token || token.runId !== body.runId || token.playerId !== user.id) {
      return jsonResponse({ error: 'Invalid or expired run token' }, 403);
    }

    const admin = createServiceClient();

    // Rate-limit: reject rapid bursts (< 2.5s apart) or > 40 submissions/hour
    const oneHourAgoIso = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { data: recentSubs } = await admin
      .from('game_run_sessions')
      .select('submitted_at')
      .eq('player_id', user.id)
      .not('submitted_at', 'is', null)
      .gte('submitted_at', oneHourAgoIso)
      .order('submitted_at', { ascending: false })
      .limit(45);

    if (recentSubs && recentSubs.length >= 40) {
      return jsonResponse({ error: 'Hourly submission limit reached' }, 429);
    }
    if (recentSubs && recentSubs.length > 0 && recentSubs[0].submitted_at) {
      const msSinceLast = Date.now() - new Date(recentSubs[0].submitted_at).getTime();
      if (msSinceLast < 2500) {
        return jsonResponse({ error: 'Submissions too frequent' }, 429);
      }
    }

    // Fetch run session and verify ownership, nonce, expiry, and unsubmitted state
    const { data: session, error: sessionErr } = await admin
      .from('game_run_sessions')
      .select('id, player_id, nonce, started_at, expires_at, submitted_at')
      .eq('id', body.runId)
      .maybeSingle();

    if (sessionErr || !session) {
      return jsonResponse({ error: 'Run session not found' }, 404);
    }
    if (session.player_id !== user.id || session.nonce !== token.nonce) {
      return jsonResponse({ error: 'Run session ownership mismatch' }, 403);
    }
    if (session.submitted_at !== null) {
      return jsonResponse({ error: 'Run already submitted' }, 409);
    }
    if (new Date(session.expires_at).getTime() <= Date.now()) {
      return jsonResponse({ error: 'Run session expired' }, 410);
    }

    // V1 Consistency checks aligned with TiMiLi Rift DifficultySystem & ScoreSystem
    const durationSec = body.durationMs / 1000;
    const elapsedWallMs = Date.now() - new Date(session.started_at).getTime();

    if ((body.distance > 15 || body.score > 50) && body.durationMs < 1000) {
      return jsonResponse({ error: 'Run duration inconsistent with score' }, 422);
    }
    if (body.durationMs >= 2000 && elapsedWallMs < body.durationMs * 0.65) {
      return jsonResponse({ error: 'Run duration exceeds server elapsed time' }, 422);
    }

    const maxPlausibleDistance = Math.ceil(durationSec * 62) + 15;
    if (body.distance > maxPlausibleDistance) {
      return jsonResponse({ error: 'Distance exceeds physical speed bounds' }, 422);
    }

    const maxPlausibleCrystals = Math.ceil(durationSec * 12) + 10;
    if (body.crystals > maxPlausibleCrystals) {
      return jsonResponse({ error: 'Crystal count exceeds spawn bounds' }, 422);
    }

    const minPlausibleScore = body.distance >= 5 ? Math.floor(body.distance * 1.8) : 0;
    const maxPlausibleScore =
      body.distance * 2 + body.crystals * 320 + Math.ceil(durationSec * 600) + 500;
    if (body.score < minPlausibleScore || body.score > maxPlausibleScore) {
      return jsonResponse({ error: 'Score inconsistent with run metrics' }, 422);
    }

    // Atomically mark run as submitted (prevents race-condition duplicates)
    const nowIso = new Date().toISOString();
    const { data: claimedRow, error: claimErr } = await admin
      .from('game_run_sessions')
      .update({
        submitted_at: nowIso,
        submitted_score: body.score,
        submitted_distance: body.distance,
        submitted_crystals: body.crystals,
        duration_ms: body.durationMs,
      })
      .eq('id', body.runId)
      .eq('player_id', user.id)
      .is('submitted_at', null)
      .select('id')
      .maybeSingle();

    if (claimErr || !claimedRow) {
      return jsonResponse({ error: 'Duplicate submission rejected' }, 409);
    }

    // Fetch current best score and update only when higher
    const { data: prevBest } = await admin
      .from('player_best_scores')
      .select('best_score, best_distance, total_crystals')
      .eq('player_id', user.id)
      .maybeSingle();

    const prevScore = prevBest?.best_score ?? 0;
    const prevDistance = prevBest?.best_distance ?? 0;
    const prevCrystals = Number(prevBest?.total_crystals ?? 0);

    const isNewBestScore = body.score > prevScore;
    const nextBestScore = Math.max(prevScore, body.score);
    const nextBestDistance = Math.max(prevDistance, body.distance);
    const nextTotalCrystals = prevCrystals + body.crystals;

    const { error: upsertErr } = await admin.from('player_best_scores').upsert(
      {
        player_id: user.id,
        best_score: nextBestScore,
        best_distance: nextBestDistance,
        total_crystals: nextTotalCrystals,
      },
      { onConflict: 'player_id' }
    );

    if (upsertErr) {
      return jsonResponse({ error: 'Failed to save confirmed score' }, 500);
    }

    return jsonResponse({
      confirmed: true,
      isNewBestScore,
      bestScore: nextBestScore,
      bestDistance: nextBestDistance,
      totalCrystals: nextTotalCrystals,
      submittedScore: body.score,
    });
  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
});
