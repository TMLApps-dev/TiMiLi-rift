import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { createServiceClient, getAuthenticatedUser } from '../_shared/supabaseAdmin.ts';

interface GetLeaderboardBody {
  scope?: 'global' | 'country';
  countryCode?: string;
  page?: number;
  pageSize?: number;
}

interface LeaderboardRpcRow {
  rank: number;
  player_id: string;
  display_name: string;
  country_code: string | null;
  best_score: number;
  best_distance: number;
  total_top_count: number;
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
    const body = (await req.json().catch(() => ({}))) as GetLeaderboardBody;

    const scope = body.scope === 'country' ? 'country' : 'global';
    const page =
      typeof body.page === 'number' && Number.isInteger(body.page) && body.page >= 1
        ? Math.min(body.page, 10)
        : 1;
    const pageSize =
      typeof body.pageSize === 'number' && Number.isInteger(body.pageSize)
        ? Math.max(10, Math.min(body.pageSize, 50))
        : 25;
    const offset = (page - 1) * pageSize;

    const admin = createServiceClient();

    let rows: LeaderboardRpcRow[] | null = null;
    if (scope === 'country') {
      const code = typeof body.countryCode === 'string' ? body.countryCode.trim().toUpperCase() : '';
      if (!/^[A-Z]{2}$/.test(code)) {
        return jsonResponse({ error: 'Valid ISO 3166-1 alpha-2 countryCode is required' }, 400);
      }
      const { data, error } = await admin.rpc('get_country_leaderboard', {
        p_country: code,
        p_limit: pageSize,
        p_offset: offset,
      });
      if (error) {
        return jsonResponse({ error: 'Failed to load country leaderboard' }, 500);
      }
      rows = (data as LeaderboardRpcRow[]) ?? [];
    } else {
      const { data, error } = await admin.rpc('get_global_leaderboard', {
        p_limit: pageSize,
        p_offset: offset,
      });
      if (error) {
        return jsonResponse({ error: 'Failed to load global leaderboard' }, 500);
      }
      rows = (data as LeaderboardRpcRow[]) ?? [];
    }

    const totalTopCount = rows.length > 0 ? Number(rows[0].total_top_count) : 0;

    // Strip internal player_id UUIDs from public responses
    const entries = rows.map((row) => ({
      rank: Number(row.rank),
      displayName: row.display_name,
      countryCode: row.country_code,
      bestScore: Number(row.best_score),
      bestDistance: Number(row.best_distance),
      isCurrentPlayer: user ? row.player_id === user.id : false,
    }));

    return jsonResponse({
      scope,
      countryCode: scope === 'country' ? body.countryCode?.toUpperCase() ?? null : null,
      page,
      pageSize,
      totalTopCount,
      entries,
    });
  } catch {
    return jsonResponse({ error: 'Internal server error' }, 500);
  }
});
