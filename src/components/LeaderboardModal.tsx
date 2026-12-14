import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Calendar,
  Compass,
  Crown,
  Globe,
  HardDrive,
  Loader2,
  Medal,
  RefreshCw,
  Trash2,
  Trophy,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  LeaderboardEntry,
  MyRankingResult,
  PlayerIdentity,
} from '../leaderboard/LeaderboardService';
import type { LocalLeaderboardEntry } from '../leaderboard/LocalLeaderboard';
import type { Language, Translations } from '../localization/i18n';

export type LeaderboardTab = 'global' | 'local';

interface LeaderboardModalProps {
  t: Translations;
  language: Language;
  entries: LocalLeaderboardEntry[];
  highlightEntryId?: string | null;
  playerIdentity: PlayerIdentity;
  globalEntries: LeaderboardEntry[];
  globalTotalTopCount: number;
  globalMyRanking: MyRankingResult | null;
  globalLoading: boolean;
  globalLoadingMore: boolean;
  globalError: string | null;
  onRefreshGlobal: (forceRefresh: boolean) => void;
  onLoadMoreGlobal: () => void;
  onReset: () => void;
  onClose: () => void;
}

function formatEntryDate(dateIso: string, language: Language): string {
  try {
    const parsed = new Date(dateIso);
    if (Number.isNaN(parsed.getTime())) return '—';
    const locale = language === 'fr' ? 'fr-FR' : 'en-US';
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  } catch {
    return dateIso.slice(0, 10);
  }
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  t,
  language,
  entries,
  highlightEntryId = null,
  playerIdentity,
  globalEntries,
  globalTotalTopCount,
  globalMyRanking,
  globalLoading,
  globalLoadingMore,
  globalError,
  onRefreshGlobal,
  onLoadMoreGlobal,
  onReset,
  onClose,
}) => {
  const isHtml5Export = (() => {
    try {
      return (
        (import.meta as unknown as { env?: Record<string, string | undefined> }).env
          ?.VITE_HTML5_EXPORT === 'true'
      );
    } catch {
      return false;
    }
  })();

  const [activeTab, setActiveTab] = useState<LeaderboardTab>(
    isHtml5Export ? 'local' : 'global'
  );
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        if (confirmingReset) {
          setConfirmingReset(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmingReset, onClose]);

  const locale = language === 'fr' ? 'fr-FR' : 'en-US';
  const hasMoreGlobal =
    globalEntries.length < globalTotalTopCount && globalEntries.length < 100;

  const displayPlayerName =
    globalMyRanking?.displayName ?? playerIdentity.displayName ?? null;
  const personalBestScore = globalMyRanking?.bestScore ?? 0;
  const personalRank = globalMyRanking?.globalRank ?? null;
  const personalTotal = globalMyRanking?.globalTotal ?? 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#040A1C]/82 pointer-events-auto select-none overflow-hidden"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={activeTab === 'global' ? t.globalLeaderboardTitle : t.leaderboardTitle}
      onClick={onClose}
    >
      <div
        className="game-panel relative w-full max-w-lg max-h-[calc(100dvh-1.5rem)] flex flex-col rounded-3xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-sky-300/15 bg-[#0B1734]/98">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-300/35 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold tracking-wider text-amber-300">
                {t.gameTitle}
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white leading-tight truncate">
                {activeTab === 'global' ? t.globalLeaderboardTitle : t.leaderboardTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeTab === 'global' && playerIdentity.configured && (
              <button
                type="button"
                aria-label={t.globalLeaderboardRefresh}
                data-testid="leaderboard-refresh-btn"
                disabled={globalLoading}
                onClick={() => onRefreshGlobal(true)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-900/90 border border-sky-300/25 text-cyan-300 hover:bg-slate-800 disabled:opacity-50 active:scale-95 transition-all cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${globalLoading ? 'animate-spin' : ''}`} />
              </button>
            )}

            <button
              type="button"
              aria-label={t.close}
              data-testid="leaderboard-close"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-900/90 border border-sky-300/25 text-sky-100 hover:bg-slate-800 active:scale-95 transition-transform cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Segmented Scope Tabs: Global Top 100 | Local Top 10 (Local-only on standalone HTML5 portal export) */}
        <div className="shrink-0 px-4 sm:px-6 py-2.5 bg-[#081229]/95 border-b border-sky-300/15 flex items-center justify-between gap-3">
          {!isHtml5Export ? (
            <div
              className="flex items-center p-1 rounded-xl bg-slate-950/90 border border-sky-300/20"
              role="tablist"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'global'}
                data-testid="leaderboard-tab-global"
                onClick={() => {
                  setActiveTab('global');
                  if (playerIdentity.configured && globalEntries.length === 0 && !globalLoading) {
                    onRefreshGlobal(false);
                  }
                }}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === 'global'
                    ? 'bg-cyan-400 text-slate-950 shadow-sm'
                    : 'text-sky-100/80 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                {t.globalLeaderboardTab}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'local'}
                data-testid="leaderboard-tab-local"
                onClick={() => setActiveTab('local')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === 'local'
                    ? 'bg-cyan-400 text-slate-950 shadow-sm'
                    : 'text-sky-100/80 hover:text-white'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" />
                {t.localLeaderboardTab}
              </button>
            </div>
          ) : (
            <span className="text-xs font-semibold text-sky-200/80">{t.leaderboardSubtitle}</span>
          )}

          <span className="text-xs font-extrabold text-cyan-300 tabular-nums shrink-0">
            {activeTab === 'global'
              ? t.globalPlayersCount(globalEntries.length, Math.min(100, globalTotalTopCount))
              : `${entries.length} / 10`}
          </span>
        </div>

        {/* Body Content */}
        {activeTab === 'global' ? (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Personal Global Ranking Card (Separated from Top 100, works even outside Top 100) */}
            {playerIdentity.configured && (
              <div
                data-testid="global-my-ranking-card"
                className="shrink-0 mx-4 sm:mx-6 mt-3 p-3.5 rounded-2xl bg-[#0F234E]/95 border border-cyan-300/45 shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-300">
                      {t.globalYourRankLabel}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-sm sm:text-base font-black text-white truncate">
                      <User className="w-4 h-4 text-cyan-300 shrink-0" />
                      <span data-testid="global-my-display-name" className="truncate">
                        {displayPlayerName ?? t.anonymousPlayerLabel}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      data-testid="global-my-rank-position"
                      className="text-base sm:text-lg font-black text-amber-300 tabular-nums leading-tight"
                    >
                      {personalRank !== null && personalTotal > 0
                        ? t.globalRankOutOf(personalRank, personalTotal)
                        : '—'}
                    </div>
                    <div
                      data-testid="global-my-best-score"
                      className="text-xs font-bold text-sky-100/85 tabular-nums"
                    >
                      {personalBestScore > 0
                        ? `${personalBestScore.toLocaleString(locale)} pts`
                        : t.score + ': 0'}
                    </div>
                  </div>
                </div>

                {!globalLoading && !globalError && personalRank === null && (
                  <p className="mt-1.5 text-[11px] font-medium text-sky-200/80">
                    {t.globalUnrankedLabel}
                  </p>
                )}
              </div>
            )}

            {/* Scrollable Global Top 100 Area */}
            <div className="modal-scroll flex-1 overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-3">
              {!playerIdentity.configured ? (
                <div
                  data-testid="global-leaderboard-unconfigured"
                  className="rounded-2xl bg-[#09142E]/90 border border-amber-300/25 p-6 text-center space-y-2.5"
                >
                  <WifiOff className="w-8 h-8 text-amber-300/80 mx-auto" />
                  <p className="text-sm font-semibold text-sky-100/90 leading-relaxed">
                    {t.globalLeaderboardUnconfigured}
                  </p>
                </div>
              ) : globalLoading && globalEntries.length === 0 ? (
                <div
                  data-testid="global-leaderboard-loading"
                  className="rounded-2xl bg-[#09142E]/90 border border-sky-300/15 p-8 text-center space-y-3"
                >
                  <Loader2 className="w-8 h-8 text-cyan-300 animate-spin mx-auto" />
                  <p className="text-sm font-bold text-sky-100/90">
                    {t.globalLeaderboardLoading}
                  </p>
                </div>
              ) : globalError && globalEntries.length === 0 ? (
                <div
                  data-testid="global-leaderboard-error"
                  className="rounded-2xl bg-[#09142E]/90 border border-rose-400/30 p-6 text-center space-y-3"
                >
                  <WifiOff className="w-8 h-8 text-rose-300 mx-auto" />
                  <p className="text-sm font-semibold text-sky-100/90 leading-relaxed">
                    {t.globalLeaderboardError}
                  </p>
                  <button
                    type="button"
                    data-testid="global-leaderboard-retry"
                    onClick={() => onRefreshGlobal(true)}
                    className="game-btn-secondary min-h-[44px] px-5 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 text-cyan-300" />
                    {t.globalLeaderboardRetry}
                  </button>
                </div>
              ) : globalEntries.length === 0 ? (
                <div
                  data-testid="global-leaderboard-empty"
                  className="rounded-2xl bg-[#09142E]/90 border border-sky-300/15 p-6 text-center space-y-2"
                >
                  <Trophy className="w-8 h-8 text-amber-300/70 mx-auto" />
                  <p className="text-sm font-semibold text-sky-100/85 leading-relaxed">
                    {t.globalLeaderboardEmpty}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5" data-testid="global-leaderboard-list">
                  <div className="grid grid-cols-[52px_1fr_auto] items-center gap-2 px-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-sky-200/65">
                    <span>{t.leaderboardRankHeader}</span>
                    <span>{t.globalPlayerHeader}</span>
                    <span className="text-right">{t.leaderboardScoreHeader}</span>
                  </div>

                  {globalEntries.map((entry) => {
                    const isGold = entry.rank === 1;
                    const isSilver = entry.rank === 2;
                    const isBronze = entry.rank === 3;

                    let rowStyle = 'bg-[#09142E]/88 border-sky-300/15';
                    if (entry.isCurrentPlayer) {
                      rowStyle = 'bg-[#122D61]/95 border-cyan-300/80 ring-1 ring-cyan-300/45';
                    } else if (isGold) {
                      rowStyle = 'bg-[#261F0B]/90 border-amber-300/65';
                    } else if (isSilver) {
                      rowStyle = 'bg-[#172136]/92 border-slate-300/50';
                    } else if (isBronze) {
                      rowStyle = 'bg-[#241612]/90 border-amber-600/55';
                    }

                    return (
                      <div
                        key={`${entry.rank}-${entry.displayName}`}
                        data-testid={`global-leaderboard-row-${entry.rank}`}
                        className={`grid grid-cols-[52px_1fr_auto] items-center gap-2 px-3 py-2.5 rounded-xl border transition-colors ${rowStyle}`}
                      >
                        <div className="flex items-center gap-1.5">
                          {isGold && <Crown className="w-4 h-4 text-amber-300 shrink-0" />}
                          {isSilver && <Medal className="w-4 h-4 text-slate-200 shrink-0" />}
                          {isBronze && <Award className="w-4 h-4 text-amber-500 shrink-0" />}
                          <span
                            className={`text-sm sm:text-base font-black tabular-nums ${
                              isGold
                                ? 'text-amber-300'
                                : isSilver
                                ? 'text-slate-100'
                                : isBronze
                                ? 'text-amber-400'
                                : 'text-sky-200/85'
                            }`}
                          >
                            #{entry.rank}
                          </span>
                        </div>

                        <div className="min-w-0 flex items-center gap-2">
                          <span className="text-sm sm:text-base font-extrabold text-white truncate">
                            {entry.displayName}
                          </span>
                          {entry.isCurrentPlayer && (
                            <span className="px-1.5 py-0.5 rounded-md bg-cyan-400 text-slate-950 text-[10px] font-black uppercase tracking-wider shrink-0">
                              {t.globalYouBadge}
                            </span>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-base sm:text-lg font-black text-amber-300 tabular-nums leading-tight">
                            {entry.bestScore.toLocaleString(locale)}
                          </div>
                          {entry.bestDistance > 0 && (
                            <div className="text-[11px] font-semibold text-cyan-200/80 tabular-nums">
                              {entry.bestDistance.toLocaleString(locale)} {t.metersUnit}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {hasMoreGlobal && (
                    <div className="pt-2 pb-1 text-center">
                      <button
                        type="button"
                        data-testid="global-leaderboard-load-more"
                        disabled={globalLoadingMore}
                        onClick={onLoadMoreGlobal}
                        className="game-btn-secondary min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        {globalLoadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                        {t.globalLeaderboardLoadMore}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Scrollable Local Top 10 List */
          <div className="modal-scroll flex-1 overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-3">
            {entries.length === 0 ? (
              <div
                data-testid="leaderboard-empty"
                className="rounded-2xl bg-[#09142E]/90 border border-sky-300/15 p-6 text-center space-y-2"
              >
                <Trophy className="w-8 h-8 text-amber-300/60 mx-auto" />
                <p className="text-sm font-semibold text-sky-100/85 leading-relaxed">
                  {t.leaderboardEmpty}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5" data-testid="leaderboard-list">
                <div className="grid grid-cols-[44px_1fr_auto] items-center gap-2 px-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-sky-200/65">
                  <span>{t.leaderboardRankHeader}</span>
                  <span>{t.leaderboardScoreHeader}</span>
                  <span className="text-right">
                    {t.leaderboardDistanceHeader} · {t.leaderboardDateHeader}
                  </span>
                </div>

                {entries.map((entry, idx) => {
                  const rank = idx + 1;
                  const isLatest = highlightEntryId !== null && entry.id === highlightEntryId;
                  return (
                    <div
                      key={entry.id}
                      data-testid={`leaderboard-row-${rank}`}
                      className={`grid grid-cols-[44px_1fr_auto] items-center gap-2 px-3 py-2.5 rounded-xl border ${
                        isLatest
                          ? 'bg-[#122D61]/95 border-cyan-300/75 ring-1 ring-cyan-300/40'
                          : 'bg-[#09142E]/88 border-sky-300/15'
                      }`}
                    >
                      <div
                        className={`text-sm font-black tabular-nums ${
                          rank === 1
                            ? 'text-amber-300'
                            : rank === 2
                            ? 'text-slate-200'
                            : rank === 3
                            ? 'text-amber-500'
                            : 'text-sky-200/80'
                        }`}
                      >
                        #{rank}
                      </div>

                      <div className="min-w-0">
                        <div className="text-base font-black text-amber-300 tabular-nums leading-tight">
                          {entry.score.toLocaleString(locale)}
                        </div>
                      </div>

                      <div className="text-right shrink-0 space-y-0.5">
                        <div className="inline-flex items-center justify-end gap-1 text-xs font-extrabold text-cyan-200 tabular-nums">
                          <Compass className="w-3 h-3 text-cyan-300" />
                          <span>
                            {entry.distance.toLocaleString(locale)} {t.metersUnit}
                          </span>
                        </div>
                        <div className="flex items-center justify-end gap-1 text-[11px] font-medium text-sky-200/70 tabular-nums">
                          <Calendar className="w-3 h-3 text-sky-300/60" />
                          <span>{formatEntryDate(entry.dateIso, language)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="shrink-0 px-4 sm:px-6 py-3.5 border-t border-sky-300/15 bg-[#0B1734]/98 flex items-center justify-between gap-3">
          {activeTab === 'local' ? (
            <button
              type="button"
              data-testid="leaderboard-reset-btn"
              disabled={entries.length === 0}
              onClick={() => setConfirmingReset(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#3B0D1D]/90 border border-rose-500/45 text-rose-100 hover:bg-[#4F1227] disabled:opacity-40 disabled:cursor-not-allowed text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{t.leaderboardReset}</span>
            </button>
          ) : (
            <div className="text-xs font-semibold text-sky-200/75 truncate">
              {t.globalLeaderboardSubtitle}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="game-btn-secondary min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer shrink-0"
          >
            {t.close}
          </button>
        </div>

        {/* Reset Confirmation Overlay */}
        {confirmingReset && (
          <div
            data-testid="leaderboard-reset-dialog"
            className="absolute inset-0 z-20 flex items-center justify-center p-5 bg-[#040A1C]/90"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="leaderboard-reset-title"
            aria-describedby="leaderboard-reset-desc"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#0D1A3B] border border-rose-400/40 p-5 shadow-2xl text-center">
              <div className="w-11 h-11 rounded-full bg-rose-500/20 border border-rose-400/35 flex items-center justify-center mx-auto mb-3">
                <AlertTriangle className="w-5 h-5 text-rose-300" />
              </div>
              <h3 id="leaderboard-reset-title" className="text-lg font-black text-white">
                {t.leaderboardResetConfirmTitle}
              </h3>
              <p
                id="leaderboard-reset-desc"
                className="mt-2 text-sm text-sky-100/85 leading-relaxed"
              >
                {t.leaderboardResetConfirmMessage}
              </p>

              <div className="mt-5 flex items-center gap-2.5">
                <button
                  type="button"
                  data-testid="leaderboard-reset-cancel"
                  onClick={() => setConfirmingReset(false)}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-600/60 text-slate-100 hover:bg-slate-700 text-sm font-bold cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  data-testid="leaderboard-reset-confirm"
                  onClick={() => {
                    onReset();
                    setConfirmingReset(false);
                  }}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-black cursor-pointer"
                >
                  {t.leaderboardResetConfirmAction}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
