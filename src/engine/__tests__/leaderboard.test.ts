import test from 'node:test';
import assert from 'node:assert/strict';
import type { SupabaseClient } from '@supabase/supabase-js';
import { LeaderboardService } from '../../leaderboard/LeaderboardService';
import { getTranslations } from '../../localization/i18n';

interface MockProfileRow {
  id: string;
  display_name: string;
  country_code: string | null;
}

interface MockScoreRow {
  player_id: string;
  best_score: number;
  best_distance: number;
  achieved_at: string;
}

class MockMemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

interface MockBackendState {
  currentUserId: string | null;
  sessionExpired: boolean;
  nextUserSeq: number;
  clockMs: number;
  rpcCalls: string[];
  profiles: Map<string, MockProfileRow>;
  scores: Map<string, MockScoreRow>;
  runs: Set<string>;
  forceNextRpcError: { message: string; code?: string } | null;
}

function createMockSupabase(state: MockBackendState): SupabaseClient {
  const advanceIso = () => {
    state.clockMs += 1000;
    return new Date(state.clockMs).toISOString();
  };

  const sortRankedScores = (): MockScoreRow[] => {
    return Array.from(state.scores.values())
      .filter((r) => r.best_score > 0)
      .sort((a, b) => {
        if (b.best_score !== a.best_score) return b.best_score - a.best_score;
        if (a.achieved_at !== b.achieved_at) return a.achieved_at < b.achieved_at ? -1 : 1;
        return a.player_id < b.player_id ? -1 : a.player_id > b.player_id ? 1 : 0;
      });
  };

  const mock = {
    auth: {
      getSession: async () => {
        if (!state.currentUserId) {
          return { data: { session: null }, error: null };
        }
        return {
          data: {
            session: {
              user: { id: state.currentUserId },
              expires_at: Math.floor((Date.now() + 3600_000) / 1000),
            },
          },
          error: null,
        };
      },
      refreshSession: async () => {
        if (!state.currentUserId) {
          return { data: { session: null }, error: { message: 'No session' } };
        }
        state.sessionExpired = false;
        return {
          data: {
            session: {
              user: { id: state.currentUserId },
              expires_at: Math.floor((Date.now() + 3600_000) / 1000),
            },
          },
          error: null,
        };
      },
      signInAnonymously: async () => {
        state.nextUserSeq += 1;
        state.currentUserId = `00000000-0000-4000-8000-${String(state.nextUserSeq).padStart(12, '0')}`;
        state.sessionExpired = false;
        return {
          data: {
            user: { id: state.currentUserId },
            session: { user: { id: state.currentUserId } },
          },
          error: null,
        };
      },
    },
    rpc: async (fnName: string, args?: Record<string, unknown>) => {
      state.rpcCalls.push(fnName);

      if (state.forceNextRpcError) {
        const err = state.forceNextRpcError;
        state.forceNextRpcError = null;
        return { data: null, error: err };
      }

      if (state.sessionExpired) {
        return { data: null, error: { message: 'JWT expired', code: 'PGRST301' } };
      }

      if (fnName === 'ensure_anonymous_profile') {
        if (!state.currentUserId) {
          return { data: null, error: { message: 'Authentication required' } };
        }
        let existing = state.profiles.get(state.currentUserId);
        if (!existing) {
          const preferred = String(args?.p_preferred_name ?? `Unicorn_${state.nextUserSeq}`);
          existing = {
            id: state.currentUserId,
            display_name: preferred,
            country_code: null,
          };
          state.profiles.set(state.currentUserId, existing);
        }
        return {
          data: [{ display_name: existing.display_name, country_code: existing.country_code }],
          error: null,
        };
      }

      if (fnName === 'submit_player_score') {
        if (!state.currentUserId) {
          return { data: null, error: { message: 'Authentication required' } };
        }
        const runId = String(args?.p_run_id ?? '');
        const score = Number(args?.p_score ?? 0);
        const distance = Number(args?.p_distance ?? 0);
        const durationMs = Number(args?.p_duration_ms ?? 0);

        if (score < 0 || score > 50_000_000) {
          return { data: null, error: { message: 'Run telemetry out of valid bounds' } };
        }
        if (score > 200 && durationMs < 500) {
          return { data: null, error: { message: 'Run duration does not match plausible physics' } };
        }

        const existingScore = state.scores.get(state.currentUserId);

        if (state.runs.has(runId)) {
          return {
            data: [
              {
                confirmed: true,
                duplicate: true,
                is_new_best_score: false,
                best_score: existingScore?.best_score ?? 0,
                best_distance: existingScore?.best_distance ?? 0,
                achieved_at: existingScore?.achieved_at ?? null,
              },
            ],
            error: null,
          };
        }

        state.runs.add(runId);

        let isNewBest = false;
        let updated: MockScoreRow;
        if (!existingScore) {
          isNewBest = score > 0;
          updated = {
            player_id: state.currentUserId,
            best_score: score,
            best_distance: distance,
            achieved_at: advanceIso(),
          };
          state.scores.set(state.currentUserId, updated);
        } else if (score > existingScore.best_score) {
          isNewBest = true;
          updated = {
            player_id: state.currentUserId,
            best_score: score,
            best_distance: Math.max(existingScore.best_distance, distance),
            achieved_at: advanceIso(),
          };
          state.scores.set(state.currentUserId, updated);
        } else {
          updated = {
            player_id: state.currentUserId,
            best_score: existingScore.best_score,
            best_distance: Math.max(existingScore.best_distance, distance),
            achieved_at: existingScore.achieved_at,
          };
          state.scores.set(state.currentUserId, updated);
        }

        return {
          data: [
            {
              confirmed: true,
              duplicate: false,
              is_new_best_score: isNewBest,
              best_score: updated.best_score,
              best_distance: updated.best_distance,
              achieved_at: updated.achieved_at,
            },
          ],
          error: null,
        };
      }

      if (fnName === 'get_global_leaderboard_top100') {
        const limit = Math.max(1, Math.min(100, Number(args?.p_limit ?? 100)));
        const offset = Math.max(0, Math.min(99, Number(args?.p_offset ?? 0)));
        const ranked = sortRankedScores().slice(0, 100);
        const slice = ranked.slice(offset, offset + limit);
        const totalTopCount = ranked.length;

        return {
          data: slice.map((row, idx) => {
            const prof = state.profiles.get(row.player_id);
            return {
              rank: offset + idx + 1,
              display_name: prof?.display_name ?? 'Player',
              country_code: prof?.country_code ?? null,
              best_score: row.best_score,
              best_distance: row.best_distance,
              achieved_at: row.achieved_at,
              is_current_player: row.player_id === state.currentUserId,
              total_top_count: totalTopCount,
            };
          }),
          error: null,
        };
      }

      if (fnName === 'get_my_global_ranking') {
        if (!state.currentUserId) {
          return { data: null, error: { message: 'Authentication required' } };
        }
        const prof = state.profiles.get(state.currentUserId);
        const myRow = state.scores.get(state.currentUserId);
        const ranked = sortRankedScores();
        const idx = ranked.findIndex((r) => r.player_id === state.currentUserId);
        return {
          data: [
            {
              display_name: prof?.display_name ?? null,
              country_code: prof?.country_code ?? null,
              best_score: myRow?.best_score ?? 0,
              best_distance: myRow?.best_distance ?? 0,
              achieved_at: myRow?.achieved_at ?? null,
              global_rank: idx >= 0 ? idx + 1 : null,
              global_total: ranked.length,
            },
          ],
          error: null,
        };
      }

      return { data: null, error: { message: `Unknown RPC: ${fnName}` } };
    },
  };

  return mock as unknown as SupabaseClient;
}

function createFreshState(): MockBackendState {
  return {
    currentUserId: null,
    sessionExpired: false,
    nextUserSeq: 0,
    clockMs: Date.UTC(2026, 0, 1, 12, 0, 0),
    rpcCalls: [],
    profiles: new Map(),
    scores: new Map(),
    runs: new Set(),
    forceNextRpcError: null,
  };
}

function withCleanGlobals(fn: () => Promise<void> | void) {
  return async () => {
    const prevStorage = globalThis.localStorage;
    const prevNavigator = globalThis.navigator;
    Object.defineProperty(globalThis, 'localStorage', {
      value: new MockMemoryStorage(),
      configurable: true,
    });
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: true },
      configurable: true,
    });
    try {
      await fn();
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        value: prevStorage,
        configurable: true,
      });
      Object.defineProperty(globalThis, 'navigator', {
        value: prevNavigator,
        configurable: true,
      });
    }
  };
}

test(
  'LeaderboardService creates persistent anonymous identity and keeps it across app restarts',
  withCleanGlobals(async () => {
    const state = createFreshState();
    const client = createMockSupabase(state);

    const service1 = new LeaderboardService(client);
    const id1 = await service1.ensureAnonymousIdentity();
    assert.equal(id1.configured, true);
    assert.equal(id1.ready, true);
    assert.ok(id1.userId);
    assert.ok(id1.displayName && id1.displayName.length >= 4);

    // Simulated PWA / browser restart: fresh service instance with same persisted auth session
    const service2 = new LeaderboardService(client);
    const id2 = await service2.ensureAnonymousIdentity();
    assert.equal(id2.userId, id1.userId);
    assert.equal(id2.displayName, id1.displayName);
  })
);

test(
  'Score submission stores highest score only, ignores lower scores, and prevents duplicates',
  withCleanGlobals(async () => {
    const state = createFreshState();
    const client = createMockSupabase(state);
    const service = new LeaderboardService(client);

    await service.ensureAnonymousIdentity();

    const first = await service.submitCompletedRun({
      runId: 'run-1',
      score: 1850,
      distance: 420,
      crystals: 19,
      durationMs: 25_000,
    });
    assert.equal(first.status, 'confirmed');
    assert.equal(first.isNewBestScore, true);
    assert.equal(first.serverBestScore, 1850);

    // Lower score should NOT overwrite 1850
    const lower = await service.submitCompletedRun({
      runId: 'run-2',
      score: 900,
      distance: 210,
      crystals: 8,
      durationMs: 12_000,
    });
    assert.equal(lower.status, 'confirmed');
    assert.equal(lower.isNewBestScore, false);
    assert.equal(lower.serverBestScore, 1850);

    // Duplicate runId should be safely deduplicated
    const duplicate = await service.submitCompletedRun({
      runId: 'run-3',
      score: 3200,
      distance: 700,
      crystals: 31,
      durationMs: 42_000,
    });
    assert.equal(duplicate.isNewBestScore, true);
    assert.equal(duplicate.serverBestScore, 3200);

    const duplicateRetry = await service.submitCompletedRun({
      runId: 'run-3',
      score: 3200,
      distance: 700,
      crystals: 31,
      durationMs: 42_000,
    });
    assert.equal(duplicateRetry.status, 'confirmed');
    assert.equal(duplicateRetry.isNewBestScore, false);
    assert.equal(duplicateRetry.serverBestScore, 3200);
  })
);

test(
  'Global Top 100 sorts by score DESC + earliest tie-breaker, paginates, and exposes exact rank outside Top 100',
  withCleanGlobals(async () => {
    const state = createFreshState();

    // Seed 115 other players
    for (let i = 1; i <= 115; i++) {
      const uid = `10000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
      state.profiles.set(uid, {
        id: uid,
        display_name: `SkyRunner${i}`,
        country_code: null,
      });
      state.scores.set(uid, {
        player_id: uid,
        best_score: 1000 + (116 - i) * 10, // #1 has 2150, #100 has 1160, #115 has 1010
        best_distance: 200 + i,
        achieved_at: new Date(Date.UTC(2026, 0, 1, 10, 0, i)).toISOString(),
      });
    }

    const client = createMockSupabase(state);
    const service = new LeaderboardService(client);
    const me = await service.ensureAnonymousIdentity();
    assert.ok(me.userId);

    // Initially unranked before completing any run
    const unranked = await service.fetchMyRanking(true);
    assert.equal(unranked.globalRank, null);
    assert.equal(unranked.globalTotal, 115);

    // Score 1075 places player outside Top 100 (#109 of 116)
    await service.submitCompletedRun({
      runId: 'outside-top-100',
      score: 1075,
      distance: 300,
      crystals: 12,
      durationMs: 18_000,
    });

    const myRankOutside = await service.fetchMyRanking(true);
    assert.equal(myRankOutside.bestScore, 1075);
    assert.equal(myRankOutside.globalRank, 109);
    assert.equal(myRankOutside.globalTotal, 116);

    // Paginate Top 100 (25 per page)
    const page1 = await service.fetchLeaderboard({
      scope: 'global',
      page: 1,
      pageSize: 25,
      forceRefresh: true,
    });
    assert.equal(page1.totalTopCount, 100);
    assert.equal(page1.entries.length, 25);
    assert.equal(page1.entries[0].rank, 1);
    assert.equal(page1.entries[0].bestScore, 2150);
    assert.equal(page1.entries[24].rank, 25);
    assert.equal('playerId' in page1.entries[0], false);

    const page4 = await service.fetchLeaderboard({
      scope: 'global',
      page: 4,
      pageSize: 25,
      forceRefresh: true,
    });
    assert.equal(page4.entries.length, 25);
    assert.equal(page4.entries[24].rank, 100);

    // Beat #1 with 3000 pts -> enters #1 and sets isCurrentPlayer
    await service.submitCompletedRun({
      runId: 'claim-top-1',
      score: 3000,
      distance: 900,
      crystals: 45,
      durationMs: 55_000,
    });

    const topAfter = await service.fetchLeaderboard({
      scope: 'global',
      page: 1,
      pageSize: 25,
      forceRefresh: true,
    });
    assert.equal(topAfter.entries[0].displayName, me.displayName);
    assert.equal(topAfter.entries[0].isCurrentPlayer, true);
    assert.equal(topAfter.entries[0].bestScore, 3000);

    const myRankInside = await service.fetchMyRanking(true);
    assert.equal(myRankInside.globalRank, 1);
    assert.equal(myRankInside.globalTotal, 116);
  })
);

test(
  'LeaderboardService recovers from expired JWT automatically and caches reads briefly',
  withCleanGlobals(async () => {
    const state = createFreshState();
    const client = createMockSupabase(state);
    const service = new LeaderboardService(client);
    await service.ensureAnonymousIdentity();

    // Simulate expired JWT before submitting score
    state.sessionExpired = true;
    const res = await service.submitCompletedRun({
      runId: 'expired-jwt-run',
      score: 1200,
      distance: 250,
      crystals: 14,
      durationMs: 20_000,
    });
    assert.equal(res.status, 'confirmed');
    assert.equal(res.serverBestScore, 1200);
    assert.equal(state.sessionExpired, false);

    // Verify 20s cache deduplicates back-to-back reads unless forceRefresh = true
    state.rpcCalls.length = 0;
    await service.fetchLeaderboard({ scope: 'global', page: 1, pageSize: 25 });
    await service.fetchLeaderboard({ scope: 'global', page: 1, pageSize: 25 });
    assert.equal(
      state.rpcCalls.filter((c) => c === 'get_global_leaderboard_top100').length,
      1
    );

    await service.fetchLeaderboard({
      scope: 'global',
      page: 1,
      pageSize: 25,
      forceRefresh: true,
    });
    assert.equal(
      state.rpcCalls.filter((c) => c === 'get_global_leaderboard_top100').length,
      2
    );
  })
);

test(
  'Offline/failed score submissions queue locally, preserve higher score, and flush cleanly on retry',
  withCleanGlobals(async () => {
    const state = createFreshState();
    const client = createMockSupabase(state);
    const service = new LeaderboardService(client);
    await service.ensureAnonymousIdentity();

    // Go offline
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: false },
      configurable: true,
    });

    const offlineHigh = await service.submitCompletedRun({
      runId: 'offline-high',
      score: 2400,
      distance: 510,
      crystals: 22,
      durationMs: 32_000,
    });
    assert.equal(offlineHigh.status, 'offline_local_only');
    assert.equal(service.hasPendingSubmission(), true);

    // A subsequent lower offline run must NOT overwrite higher queued pending score
    await service.submitCompletedRun({
      runId: 'offline-low',
      score: 600,
      distance: 140,
      crystals: 4,
      durationMs: 9_000,
    });

    // Come back online and flush pending submission
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: true },
      configurable: true,
    });

    const flushed = await service.retryPendingSubmission();
    assert.ok(flushed);
    assert.equal(flushed.status, 'confirmed');
    assert.equal(flushed.serverBestScore, 2400);
    assert.equal(service.hasPendingSubmission(), false);
  })
);

test(
  'Unconfigured Supabase fails gracefully without breaking game flow',
  withCleanGlobals(async () => {
    const service = new LeaderboardService(null);
    const id = await service.ensureAnonymousIdentity();
    assert.equal(id.configured, false);
    assert.equal(id.ready, false);

    const submit = await service.submitCompletedRun({
      runId: 'unconfigured-run',
      score: 500,
      distance: 100,
      crystals: 5,
      durationMs: 8_000,
    });
    assert.equal(submit.status, 'unconfigured');

    await assert.rejects(
      () => service.fetchLeaderboard({ scope: 'global', page: 1, pageSize: 25 }),
      /not configured/i
    );
  })
);

test('FR and EN localization cover all global leaderboard and score submission strings', () => {
  for (const lang of ['fr', 'en'] as const) {
    const t = getTranslations(lang);
    assert.ok(t.globalLeaderboardTab.length > 0);
    assert.ok(t.localLeaderboardTab.length > 0);
    assert.ok(t.globalLeaderboardTitle.length > 0);
    assert.ok(t.globalLeaderboardEmpty.length > 0);
    assert.ok(t.globalLeaderboardError.length > 0);
    assert.ok(t.globalLeaderboardUnconfigured.length > 0);
    assert.ok(t.globalRankOutOf(12, 150).includes('12'));
    assert.ok(t.scoreSubmitting.length > 0);
    assert.ok(t.scoreSubmitted.length > 0);
    assert.ok(t.scoreSubmittedBest.length > 0);
    assert.ok(t.scoreSubmitFailed.length > 0);
    assert.ok(t.scoreSubmitRetry.length > 0);
  }
});
