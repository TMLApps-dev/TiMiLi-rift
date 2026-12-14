import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, getAuthenticatedUser } from '../_shared/supabaseAdmin.ts';

interface PlayerRankingRow {
  display_name: string;
  country_code: string | null;
  best_score: number;
  best_distance: number;
  total_crystals: number;
  global_rank: number | null;
  global_total: number;
  country_rank: number | null;
  country_total: number;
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
    const { data, error } = await admin.rpc('get_player_ranking', {
      p_player_id: user.id,
    });

    if (error) {
      return jsonResponse({ error: 'Failed to retrieve player ranking' }, 500);
    }

    const row = Array.isArray(data) ? (data[0] as PlayerRankingRow | undefined) : undefined;
    if (!row) {
      return jsonResponse({
        displayName: null,
        countryCode: null,
        bestScore: 0,
        bestDistance: 0,
        totalCrystals: 0,
        globalRank: null,
        globalTotal: 0,
        countryRank: null,
        countryTotal: 0,
      });
    }

    return jsonResponse({
      displayName: row.display_name,
      countryCode: row.country_code,
      bestScore: Number(row.best_score),
      bestDistance: Number(row.best_distance),
      totalCrystals: Number(row.total_crystals),
      globalRank: row.global_rank !== null ? Number(row.global_rank) : null,
      globalTotal: Number(row.global_total),
      countryRank: row.country_rank !== null ? Number(row.country_rank) : null,
      countryTotal: Number(row.country_total),
    });
  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
});
