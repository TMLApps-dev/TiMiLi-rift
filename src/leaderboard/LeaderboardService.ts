import type { SupabaseClient } from '@supabase/supabase-js';
import { isValidCountryCode } from './countries';
import { generatePseudonym, isValidGeneratedPseudonym } from './pseudonyms';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

const PENDING_SUBMISSION_STORAGE_KEY = 'timili_pending_score_v1';
const CACHE_TTL_MS = 20_000;

export interface PlayerIdentity {
  configured: boolean;
  ready: boolean;
  userId: string | null;
  displayName: string | null;
  countryCode: string | null;
}

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  countryCode: string | null;
  bestScore: number;
  bestDistance: number;
  achievedAt: string | null;
  isCurrentPlayer: boolean;
}

export interface LeaderboardPageResult {
  scope: 'global' | 'country';
  countryCode: string | null;
  page: number;
  pageSize: number;
  totalTopCount: number;
  entries: LeaderboardEntry[];
}

export interface MyRankingResult {
  displayName: string | null;
  countryCode: string | null;
  bestScore: number;
  bestDistance: number;
  achievedAt: string | null;
  totalCrystals: number;
  globalRank: number | null;
  globalTotal: number;
  countryRank: number | null;
  countryTotal: number;
}

export type ScoreSubmissionStatus =
  | 'idle'
  | 'submitting'
  | 'confirmed'
  | 'failed_retryable'
  | 'offline_local_only'
  | 'unconfigured';

export interface ScoreSubmissionResult {
  status: ScoreSubmissionStatus;
  runId?: string;
  isNewBestScore: boolean;
  serverBestScore?: number;
  errorMessage?: string;
}

interface ActiveRunSession {
  runId: string;
  runToken: string;
  startedAtMs: number;
}

export interface PendingScoreSubmission {
  runId: string;
  runToken?: string;
  score: number;
  distance: number;
  crystals: number;
  durationMs: number;
  queuedAt: number;
}

interface EnsureProfileRpcRow {
  display_name: string;
  country_code: string | null;
}

interface SubmitScoreRpcRow {
  confirmed: boolean;
  duplicate: boolean;
  is_new_best_score: boolean;
  best_score: number;
  best_distance: number;
  achieved_at: string | null;
}

interface GlobalLeaderboardRpcRow {
  rank: number | string;
  display_name: string;
  country_code: string | null;
  best_score: number | string;
  best_distance: number | string;
  achieved_at?: string | null;
  is_current_player: boolean;
  total_top_count: number | string;
}

interface MyRankingRpcRow {
  display_name: string | null;
  country_code: string | null;
  best_score: number | string;
  best_distance: number | string;
  achieved_at?: string | null;
  global_rank: number | string | null;
  global_total: number | string;
}

function generateRunUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function readPendingSubmission(): PendingScoreSubmission | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(PENDING_SUBMISSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingScoreSubmission;
    if (!parsed || typeof parsed.runId !== 'string' || typeof parsed.score !== 'number') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writePendingSubmission(item: PendingScoreSubmission | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (!item) {
      localStorage.removeItem(PENDING_SUBMISSION_STORAGE_KEY);
    } else {
      const existing = readPendingSubmission();
      // Never let a lower queued run overwrite a higher unsubmitted run
      if (existing && existing.score > item.score && existing.runId !== item.runId) {
        return;
      }
      localStorage.setItem(PENDING_SUBMISSION_STORAGE_KEY, JSON.stringify(item));
    }
  } catch {
    // Ignore storage errors
  }
}

function isAuthExpiredError(err: { message?: string; code?: string; status?: number } | null): boolean {
  if (!err) return false;
  if (err.status === 401 || err.code === '42501' || err.code === 'PGRST301') return true;
  return /jwt|expired|not authenticated|authentication required/i.test(err.message ?? '');
}

function isMissingRpcError(err: { message?: string; code?: string } | null): boolean {
  if (!err) return false;
  return err.code === 'PGRST202' || /could not find the function/i.test(err.message ?? '');
}

export class LeaderboardService {
  private readonly injectedClient?: SupabaseClient | null;

  private identity: PlayerIdentity = {
    configured: isSupabaseConfigured(),
    ready: false,
    userId: null,
    displayName: null,
    countryCode: null,
  };

  private activeRun: ActiveRunSession | null = null;
  private initPromise: Promise<PlayerIdentity> | null = null;
  private inFlightRunIds = new Set<string>();
  private leaderboardCache = new Map<string, { data: LeaderboardPageResult; expiresAt: number }>();
  private myRankCache: { data: MyRankingResult; expiresAt: number } | null = null;

  constructor(clientOverride?: SupabaseClient | null) {
    this.injectedClient = clientOverride;
    if (clientOverride !== undefined) {
      this.identity.configured = clientOverride !== null;
    }
  }

  private resolveClient(): SupabaseClient | null {
    if (this.injectedClient !== undefined) {
      return this.injectedClient;
    }
    return getSupabaseClient();
  }

  private isConfigured(): boolean {
    if (this.injectedClient !== undefined) {
      return this.injectedClient !== null;
    }
    return isSupabaseConfigured();
  }

  getIdentity(): PlayerIdentity {
    return { ...this.identity };
  }

  hasPendingSubmission(): boolean {
    return readPendingSubmission() !== null;
  }

  clearCaches(): void {
    this.leaderboardCache.clear();
    this.myRankCache = null;
  }

  async ensureAnonymousIdentity(forceVerify = false): Promise<PlayerIdentity> {
    if (!this.isConfigured()) {
      this.identity = {
        configured: false,
        ready: false,
        userId: null,
        displayName: null,
        countryCode: null,
      };
      return this.getIdentity();
    }

    if (!forceVerify && this.identity.ready && this.identity.displayName && this.identity.userId) {
      return this.getIdentity();
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this.performEnsureAnonymousIdentity().finally(() => {
      this.initPromise = null;
    });
    return this.initPromise;
  }

  private async performEnsureAnonymousIdentity(): Promise<PlayerIdentity> {
    const client = this.resolveClient();
    if (!client) {
      return this.getIdentity();
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return this.getIdentity();
    }

    try {
      const { data: sessionData, error: sessionErr } = await client.auth.getSession();
      let session = sessionErr ? null : sessionData.session;

      // Refresh near-expired session cleanly without losing anonymous user ID
      if (session && session.expires_at && session.expires_at * 1000 - Date.now() < 60_000) {
        const { data: refreshed } = await client.auth.refreshSession();
        if (refreshed.session) {
          session = refreshed.session;
        }
      }

      let userId = session?.user?.id ?? null;

      if (!userId) {
        const { data: anonData, error: anonErr } = await client.auth.signInAnonymously();
        if (anonErr || !anonData.user) {
          return this.getIdentity();
        }
        userId = anonData.user.id;
      }

      const preferredHandle = generatePseudonym();

      // Primary path: idempotent server RPC ensures same player keeps profile across sessions
      const { data: rpcProfile, error: rpcErr } = await client.rpc('ensure_anonymous_profile', {
        p_preferred_name: preferredHandle,
        p_country_code: null,
      });

      if (!rpcErr && rpcProfile) {
        const row = (Array.isArray(rpcProfile) ? rpcProfile[0] : rpcProfile) as
          | EnsureProfileRpcRow
          | undefined;
        if (row?.display_name) {
          this.identity = {
            configured: true,
            ready: true,
            userId,
            displayName: row.display_name,
            countryCode: row.country_code ?? null,
          };
          return this.getIdentity();
        }
      }

      // Fallback if 0002 RPC is not yet installed: direct RLS profile lookup/insert
      const { data: profile, error: profErr } = await client
        .from('player_profiles')
        .select('display_name, country_code')
        .eq('id', userId)
        .maybeSingle();

      if (!profErr && profile) {
        this.identity = {
          configured: true,
          ready: true,
          userId,
          displayName: profile.display_name,
          countryCode: profile.country_code,
        };
        return this.getIdentity();
      }

      const { data: inserted, error: insertErr } = await client
        .from('player_profiles')
        .insert({
          id: userId,
          display_name: preferredHandle,
          country_code: null,
        })
        .select('display_name, country_code')
        .single();

      if (!insertErr && inserted) {
        this.identity = {
          configured: true,
          ready: true,
          userId,
          displayName: inserted.display_name,
          countryCode: inserted.country_code,
        };
      }
      return this.getIdentity();
    } catch {
      return this.getIdentity();
    }
  }

  private async recoverExpiredSession(): Promise<boolean> {
    const client = this.resolveClient();
    if (!client) return false;
    try {
      const { data: refreshed, error: refreshErr } = await client.auth.refreshSession();
      if (!refreshErr && refreshed.session?.user?.id) {
        this.identity.userId = refreshed.session.user.id;
        return true;
      }
      this.identity.ready = false;
      const reEnsured = await this.ensureAnonymousIdentity(true);
      return reEnsured.ready;
    } catch {
      return false;
    }
  }

  async updateDisplayName(newName: string): Promise<PlayerIdentity> {
    if (!isValidGeneratedPseudonym(newName)) {
      throw new Error('Invalid pseudonym');
    }
    const client = this.resolveClient();
    if (!client) return this.getIdentity();

    const ensured = await this.ensureAnonymousIdentity();
    if (!ensured.ready || !ensured.userId) return ensured;

    const { data, error } = await client
      .from('player_profiles')
      .update({ display_name: newName })
      .eq('id', ensured.userId)
      .select('display_name, country_code')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Failed to update pseudonym');
    }

    this.identity = {
      configured: true,
      ready: true,
      userId: ensured.userId,
      displayName: data.display_name,
      countryCode: data.country_code,
    };
    this.clearCaches();
    return this.getIdentity();
  }

  async updateCountryCode(countryCode: string | null): Promise<PlayerIdentity> {
    const normalized = countryCode ? countryCode.trim().toUpperCase() : null;
    if (normalized !== null && !isValidCountryCode(normalized)) {
      throw new Error('Invalid ISO 3166-1 alpha-2 country code');
    }

    const client = this.resolveClient();
    if (!client) return this.getIdentity();

    const ensured = await this.ensureAnonymousIdentity();
    if (!ensured.ready || !ensured.userId) return ensured;

    const { data, error } = await client
      .from('player_profiles')
      .update({ country_code: normalized })
      .eq('id', ensured.userId)
      .select('display_name, country_code')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Failed to update country');
    }

    this.identity = {
      configured: true,
      ready: true,
      userId: ensured.userId,
      displayName: data.display_name,
      countryCode: data.country_code,
    };
    this.clearCaches();
    return this.getIdentity();
  }

  async beginRunSession(): Promise<void> {
    this.activeRun = null;
    if (!this.isConfigured()) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const client = this.resolveClient();
    if (!client) return;

    try {
      const identity = await this.ensureAnonymousIdentity();
      if (!identity.ready) return;

      // Optional Edge Function run token (if deployed); RPC fallback uses client run UUID + server constraints
      const { data, error } = await client.functions.invoke<{
        runId: string;
        runToken: string;
      }>('start-run', { body: {} });

      if (!error && data?.runId && data?.runToken) {
        this.activeRun = {
          runId: data.runId,
          runToken: data.runToken,
          startedAtMs: Date.now(),
        };
      }
    } catch {
      this.activeRun = null;
    }
  }

  async submitCompletedRun(params: {
    runId?: string;
    score: number;
    distance: number;
    crystals: number;
    durationMs: number;
  }): Promise<ScoreSubmissionResult> {
    if (!this.isConfigured()) {
      return { status: 'unconfigured', isNewBestScore: false };
    }

    const runSession = this.activeRun;
    this.activeRun = null;

    const payload: PendingScoreSubmission = {
      runId: params.runId ?? runSession?.runId ?? generateRunUuid(),
      runToken: runSession?.runToken,
      score: Math.max(0, Math.floor(params.score)),
      distance: Math.max(0, Math.floor(params.distance)),
      crystals: Math.max(0, Math.floor(params.crystals)),
      durationMs: Math.max(0, Math.floor(params.durationMs)),
      queuedAt: Date.now(),
    };

    if (this.inFlightRunIds.has(payload.runId)) {
      return {
        status: 'confirmed',
        runId: payload.runId,
        isNewBestScore: false,
      };
    }

    this.inFlightRunIds.add(payload.runId);
    try {
      return await this.sendSubmissionPayload(payload, true);
    } finally {
      this.inFlightRunIds.delete(payload.runId);
    }
  }

  async retryPendingSubmission(): Promise<ScoreSubmissionResult | null> {
    const pending = readPendingSubmission();
    if (!pending) return null;
    if (!this.isConfigured()) {
      return { status: 'unconfigured', isNewBestScore: false };
    }
    if (this.inFlightRunIds.has(pending.runId)) {
      return null;
    }
    this.inFlightRunIds.add(pending.runId);
    try {
      return await this.sendSubmissionPayload(pending, true);
    } finally {
      this.inFlightRunIds.delete(pending.runId);
    }
  }

  private async sendSubmissionPayload(
    payload: PendingScoreSubmission,
    allowSessionRecovery: boolean
  ): Promise<ScoreSubmissionResult> {
    const client = this.resolveClient();
    if (!client) {
      return { status: 'unconfigured', isNewBestScore: false };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      writePendingSubmission(payload);
      return {
        status: 'offline_local_only',
        runId: payload.runId,
        isNewBestScore: false,
      };
    }

    try {
      const identity = await this.ensureAnonymousIdentity();
      if (!identity.ready) {
        writePendingSubmission(payload);
        return {
          status: 'failed_retryable',
          runId: payload.runId,
          isNewBestScore: false,
          errorMessage: 'Anonymous session unavailable',
        };
      }

      // Primary path: secure PostgreSQL RPC submit_player_score
      const { data: rpcData, error: rpcErr } = await client.rpc('submit_player_score', {
        p_run_id: payload.runId,
        p_score: payload.score,
        p_distance: payload.distance,
        p_crystals: payload.crystals,
        p_duration_ms: payload.durationMs,
      });

      if (!rpcErr && rpcData) {
        const row = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as
          | SubmitScoreRpcRow
          | undefined;
        if (row?.confirmed) {
          writePendingSubmission(null);
          this.clearCaches();
          return {
            status: 'confirmed',
            runId: payload.runId,
            isNewBestScore: Boolean(row.is_new_best_score),
            serverBestScore: Number(row.best_score),
          };
        }
      }

      // Retry once if JWT expired
      if (allowSessionRecovery && isAuthExpiredError(rpcErr)) {
        const recovered = await this.recoverExpiredSession();
        if (recovered) {
          return await this.sendSubmissionPayload(payload, false);
        }
      }

      // Fallback to Edge Function submit-score if 0002 RPC is not installed and runToken exists
      if (isMissingRpcError(rpcErr) && payload.runToken) {
        const { data: fnData, error: fnErr } = await client.functions.invoke<{
          confirmed: boolean;
          isNewBestScore: boolean;
          bestScore: number;
        }>('submit-score', {
          body: {
            runId: payload.runId,
            runToken: payload.runToken,
            score: payload.score,
            distance: payload.distance,
            crystals: payload.crystals,
            durationMs: payload.durationMs,
          },
        });

        if (!fnErr && fnData?.confirmed) {
          writePendingSubmission(null);
          this.clearCaches();
          return {
            status: 'confirmed',
            runId: payload.runId,
            isNewBestScore: Boolean(fnData.isNewBestScore),
            serverBestScore: Number(fnData.bestScore),
          };
        }
      }

      const msg = rpcErr?.message ?? 'Score submission failed';
      if (/out of valid bounds|plausible physics|Duplicate/i.test(msg)) {
        writePendingSubmission(null);
      } else {
        writePendingSubmission(payload);
      }

      return {
        status: 'failed_retryable',
        runId: payload.runId,
        isNewBestScore: false,
        errorMessage: msg,
      };
    } catch (err) {
      writePendingSubmission(payload);
      return {
        status: 'failed_retryable',
        runId: payload.runId,
        isNewBestScore: false,
        errorMessage: err instanceof Error ? err.message : undefined,
      };
    }
  }

  async fetchLeaderboard(params: {
    scope: 'global' | 'country';
    countryCode?: string | null;
    page?: number;
    pageSize?: number;
    forceRefresh?: boolean;
  }): Promise<LeaderboardPageResult> {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.max(10, Math.min(100, params.pageSize ?? 100));
    const code = params.scope === 'country' ? params.countryCode?.toUpperCase() ?? '' : '';
    const cacheKey = `${params.scope}:${code}:${page}:${pageSize}`;

    if (!params.forceRefresh) {
      const cached = this.leaderboardCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.data;
      }
    }

    const client = this.resolveClient();
    if (!client) {
      throw new Error('Supabase is not configured');
    }

    await this.ensureAnonymousIdentity();

    if (params.scope === 'global') {
      const offset = (page - 1) * pageSize;
      const { data: rpcRows, error: rpcErr } = await client.rpc('get_global_leaderboard_top100', {
        p_limit: pageSize,
        p_offset: offset,
      });

      if (!rpcErr && Array.isArray(rpcRows)) {
        const rows = rpcRows as GlobalLeaderboardRpcRow[];
        const totalTopCount = rows.length > 0 ? Number(rows[0].total_top_count) : 0;
        const result: LeaderboardPageResult = {
          scope: 'global',
          countryCode: null,
          page,
          pageSize,
          totalTopCount,
          entries: rows.map((row) => ({
            rank: Number(row.rank),
            displayName: row.display_name,
            countryCode: row.country_code,
            bestScore: Number(row.best_score),
            bestDistance: Number(row.best_distance),
            achievedAt: row.achieved_at ?? null,
            isCurrentPlayer: Boolean(row.is_current_player),
          })),
        };
        this.leaderboardCache.set(cacheKey, {
          data: result,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
        return result;
      }

      if (rpcErr && !isMissingRpcError(rpcErr)) {
        throw new Error(rpcErr.message ?? 'Failed to fetch global leaderboard');
      }
    }

    // Fallback to Edge Function if country scope or 0002 RPC not installed
    const { data, error } = await client.functions.invoke<LeaderboardPageResult>('get-leaderboard', {
      body: {
        scope: params.scope,
        countryCode: params.scope === 'country' ? code : undefined,
        page,
        pageSize,
      },
    });

    if (error || !data) {
      throw new Error(error?.message ?? 'Failed to fetch leaderboard');
    }

    this.leaderboardCache.set(cacheKey, {
      data,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return data;
  }

  async fetchMyRanking(forceRefresh = false): Promise<MyRankingResult> {
    if (!forceRefresh && this.myRankCache && this.myRankCache.expiresAt > Date.now()) {
      return this.myRankCache.data;
    }

    const client = this.resolveClient();
    if (!client) {
      throw new Error('Supabase is not configured');
    }

    const identity = await this.ensureAnonymousIdentity();
    if (!identity.ready) {
      throw new Error('Anonymous session unavailable');
    }

    const { data: rpcData, error: rpcErr } = await client.rpc('get_my_global_ranking');

    if (!rpcErr && rpcData) {
      const row = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as MyRankingRpcRow | undefined;
      const result: MyRankingResult = row
        ? {
            displayName: row.display_name ?? identity.displayName,
            countryCode: row.country_code ?? identity.countryCode,
            bestScore: Number(row.best_score ?? 0),
            bestDistance: Number(row.best_distance ?? 0),
            achievedAt: row.achieved_at ?? null,
            totalCrystals: 0,
            globalRank: row.global_rank !== null && row.global_rank !== undefined ? Number(row.global_rank) : null,
            globalTotal: Number(row.global_total ?? 0),
            countryRank: null,
            countryTotal: 0,
          }
        : {
            displayName: identity.displayName,
            countryCode: identity.countryCode,
            bestScore: 0,
            bestDistance: 0,
            achievedAt: null,
            totalCrystals: 0,
            globalRank: null,
            globalTotal: 0,
            countryRank: null,
            countryTotal: 0,
          };

      this.myRankCache = {
        data: result,
        expiresAt: Date.now() + CACHE_TTL_MS,
      };
      return result;
    }

    if (isAuthExpiredError(rpcErr)) {
      const recovered = await this.recoverExpiredSession();
      if (recovered) {
        const retry = await client.rpc('get_my_global_ranking');
        if (!retry.error && retry.data) {
          const row = (Array.isArray(retry.data) ? retry.data[0] : retry.data) as MyRankingRpcRow | undefined;
          const result: MyRankingResult = {
            displayName: row?.display_name ?? identity.displayName,
            countryCode: row?.country_code ?? identity.countryCode,
            bestScore: Number(row?.best_score ?? 0),
            bestDistance: Number(row?.best_distance ?? 0),
            achievedAt: row?.achieved_at ?? null,
            totalCrystals: 0,
            globalRank: row?.global_rank !== null && row?.global_rank !== undefined ? Number(row.global_rank) : null,
            globalTotal: Number(row?.global_total ?? 0),
            countryRank: null,
            countryTotal: 0,
          };
          this.myRankCache = { data: result, expiresAt: Date.now() + CACHE_TTL_MS };
          return result;
        }
      }
    }

    if (rpcErr && !isMissingRpcError(rpcErr)) {
      throw new Error(rpcErr.message ?? 'Failed to fetch personal ranking');
    }

    const { data, error } = await client.functions.invoke<MyRankingResult>('get-my-ranking', {
      body: {},
    });

    if (error || !data) {
      throw new Error(error?.message ?? 'Failed to fetch personal ranking');
    }

    this.myRankCache = {
      data,
      expiresAt: Date.now() + CACHE_TTL_MS,
    };
    return data;
  }
}
