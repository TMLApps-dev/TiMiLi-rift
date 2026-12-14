import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, getAuthenticatedUser } from '../_shared/supabaseAdmin.ts';
import { signRunToken } from '../_shared/tokenSigning.ts';

function fallbackPseudonym(): string {
  const num = 10 + Math.floor(Math.random() * 90);
  return `SkyRunner${num}`;
}

function randomNonceHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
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

    const admin = createServiceClient();

    // Rate-limit: max 30 run starts per player in the past 10 minutes
    const tenMinAgoIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count: recentCount, error: countErr } = await admin
      .from('game_run_sessions')
      .select('id', { count: 'exact', head: true })
      .eq('player_id', user.id)
      .gte('started_at', tenMinAgoIso);

    if (countErr) {
      return jsonResponse({ error: 'Unable to validate rate limit' }, 500);
    }
    if ((recentCount ?? 0) >= 30) {
      return jsonResponse({ error: 'Too many runs started recently. Please wait.' }, 429);
    }

    // Ensure profile exists before inserting FK row
    const { data: existingProfile } = await admin
      .from('player_profiles')
      .select('id')
      .eq('id', user.id)
      .maybeSingle();

    if (!existingProfile) {
      await admin.from('player_profiles').insert({
        id: user.id,
        display_name: fallbackPseudonym(),
        country_code: null,
      });
    }

    const nonce = randomNonceHex(16);
    const expiresAtMs = Date.now() + 2 * 60 * 60 * 1000;
    const expiresAtIso = new Date(expiresAtMs).toISOString();

    const { data: sessionRow, error: insertErr } = await admin
      .from('game_run_sessions')
      .insert({
        player_id: user.id,
        nonce,
        expires_at: expiresAtIso,
      })
      .select('id')
      .single();

    if (insertErr || !sessionRow) {
      return jsonResponse({ error: 'Failed to create run session' }, 500);
    }

    const runToken = await signRunToken({
      runId: sessionRow.id,
      playerId: user.id,
      nonce,
      exp: expiresAtMs,
    });

    return jsonResponse({
      runId: sessionRow.id,
      runToken,
      expiresAt: expiresAtIso,
    });
  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
});
