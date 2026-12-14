import React, { useEffect } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  Home,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
  WifiOff,
} from 'lucide-react';
import type { LineageId } from '../customization/lineages';
import type { RunSummary } from '../engine/GameState';
import type { PlayerIdentity, ScoreSubmissionResult } from '../leaderboard/LeaderboardService';
import type { Translations } from '../localization/i18n';
import { LineageIcon } from './LineageIcon';
import { WEAVE_CONFIG } from '../weaving/WeaveTypes';

interface GameOverProps {
  t: Translations;
  summary: RunSummary;
  bestScore: number;
  bestCombo: number;
  riftsRestoredTotal: number;
  localRank: number | null;
  newlyUnlockedLineages: LineageId[];
  playerIdentity: PlayerIdentity;
  scoreSubmission: ScoreSubmissionResult;
  onRetryScoreSubmit: () => void;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const GameOver: React.FC<GameOverProps> = ({
  t,
  summary,
  bestScore,
  bestCombo,
  riftsRestoredTotal,
  localRank,
  newlyUnlockedLineages,
  playerIdentity,
  scoreSubmission,
  onRetryScoreSubmit,
  onPlayAgain,
  onMainMenu,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        const active = document.activeElement as HTMLElement | null;
        if (active && active.tagName === 'BUTTON' && active.dataset.start !== 'true') {
          return;
        }
        e.preventDefault();
        onPlayAgain();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onPlayAgain]);

  const showSubmissionBanner = scoreSubmission.status !== 'idle';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#040A1C]/75 pointer-events-auto select-none"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t.gameOverTitle}
    >
      <div className="game-panel modal-scroll w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-3xl p-5 sm:p-7 text-center">
        <div className="text-xs font-extrabold tracking-wider text-sky-300 mb-1">
          {t.gameTitle}
        </div>
        {summary.isNewRecord && (
          <div className="inline-flex items-center gap-1.5 mb-2 text-sm font-black uppercase tracking-wider text-amber-300">
            <Trophy className="w-4 h-4" />
            {t.newRecord}
          </div>
        )}

        <h2 className="text-2xl sm:text-3xl font-black text-white">{t.gameOverTitle}</h2>

        {/* Newly Unlocked Elemental Lineage Celebration */}
        {newlyUnlockedLineages.length > 0 && (
          <div
            data-testid="gameover-lineage-unlocked"
            className="mt-3 px-3.5 py-2.5 rounded-2xl bg-amber-400/15 border border-amber-300/65 flex items-center justify-center gap-2.5 animate-pulse"
          >
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <div className="text-left min-w-0">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                {t.lineageUnlockedTitle}
              </div>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                {newlyUnlockedLineages.map((id) => (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 text-xs font-black text-white"
                  >
                    <LineageIcon lineageId={id} className="w-4 h-4" />
                    {t.lineages[id].name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Primary Final Score */}
        <div className="mt-4 py-3.5 px-4 rounded-2xl bg-slate-900/80 border border-sky-300/20">
          <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
            {t.score}
          </div>
          <div
            data-testid="gameover-score"
            className="text-4xl sm:text-5xl font-black text-amber-300 tabular-nums mt-0.5"
          >
            {summary.score.toLocaleString()}
          </div>
          {localRank !== null && (
            <div
              data-testid="gameover-local-rank"
              className="mt-1 text-xs font-extrabold uppercase tracking-wider text-cyan-300"
            >
              {t.localRankBadge(localRank)}
            </div>
          )}
        </div>

        {/* Non-blocking Global Leaderboard Submission Status */}
        {showSubmissionBanner && (
          <div
            data-testid="gameover-global-status"
            className={`mt-3 px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 ${
              scoreSubmission.status === 'confirmed'
                ? 'bg-emerald-950/55 border-emerald-400/35 text-emerald-100'
                : scoreSubmission.status === 'submitting'
                ? 'bg-slate-900/75 border-cyan-300/30 text-sky-100'
                : scoreSubmission.status === 'unconfigured'
                ? 'bg-slate-900/60 border-sky-300/15 text-sky-200/80'
                : 'bg-amber-950/50 border-amber-400/35 text-amber-100'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {scoreSubmission.status === 'submitting' ? (
                <Loader2 className="w-4 h-4 text-cyan-300 animate-spin shrink-0" />
              ) : scoreSubmission.status === 'confirmed' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
              ) : scoreSubmission.status === 'offline_local_only' ? (
                <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
              ) : scoreSubmission.status === 'unconfigured' ? (
                <Globe className="w-4 h-4 text-sky-300/70 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
              )}

              <div className="min-w-0">
                <div className="text-xs font-bold leading-snug">
                  {scoreSubmission.status === 'submitting'
                    ? t.scoreSubmitting
                    : scoreSubmission.status === 'confirmed'
                    ? scoreSubmission.isNewBestScore
                      ? t.scoreSubmittedBest
                      : t.scoreSubmitted
                    : scoreSubmission.status === 'offline_local_only'
                    ? t.scoreSubmitOffline
                    : scoreSubmission.status === 'unconfigured'
                    ? t.globalLeaderboardUnconfigured
                    : t.scoreSubmitFailed}
                </div>
                {playerIdentity.displayName && (
                  <div className="text-[11px] font-semibold opacity-80 truncate">
                    {playerIdentity.displayName}
                    {typeof scoreSubmission.serverBestScore === 'number' &&
                      ` · ${t.bestScore}: ${scoreSubmission.serverBestScore.toLocaleString()}`}
                  </div>
                )}
              </div>
            </div>

            {(scoreSubmission.status === 'failed_retryable' ||
              scoreSubmission.status === 'offline_local_only') && (
              <button
                type="button"
                data-testid="gameover-retry-submit"
                onClick={onRetryScoreSubmit}
                className="shrink-0 min-h-[34px] px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/45 text-[11px] font-extrabold text-amber-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                {t.scoreSubmitRetry}
              </button>
            )}
          </div>
        )}

        {/* Stat Breakdown Grid */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 text-left">
          <div className="px-3.5 py-2.5 rounded-xl bg-slate-900/65 border border-sky-300/15">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-200/75">
              {t.distance}
            </div>
            <div className="text-lg font-extrabold text-white tabular-nums">
              {summary.distance} {t.metersUnit}
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-slate-900/65 border border-sky-300/15">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-200/75">
              {t.crystals}
            </div>
            <div className="text-lg font-extrabold text-cyan-300 tabular-nums">
              {summary.shards}
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-slate-900/65 border border-sky-300/15">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-200/75">
              {t.bestScore}
            </div>
            <div
              data-testid="gameover-best-score"
              className="text-lg font-extrabold text-amber-300 tabular-nums"
            >
              {bestScore.toLocaleString()}
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-slate-900/65 border border-sky-300/15">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-200/75">
              {t.bestCombo}
            </div>
            <div className="text-lg font-extrabold text-white tabular-nums">
              {t.comboLabel(Math.max(summary.maxCombo, bestCombo))}
            </div>
          </div>

          <div className="col-span-2 px-3.5 py-2.5 rounded-xl bg-slate-900/65 border border-cyan-300/20 flex items-center justify-between gap-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-200/85">
              {t.riftRestorationLabel}
            </div>
            <div
              data-testid="gameover-rift-restoration"
              className="text-base font-black text-amber-300 tabular-nums"
            >
              {Math.min(WEAVE_CONFIG.riftsRestorationGoal, riftsRestoredTotal)} /{' '}
              {WEAVE_CONFIG.riftsRestorationGoal}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            data-start="true"
            data-testid="gameover-play-again"
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayAgain();
            }}
            className="game-btn-primary flex-1 min-h-[54px] px-6 py-3 rounded-2xl font-black text-base uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-5 h-5" />
            {t.playAgain}
          </button>

          <button
            type="button"
            data-testid="gameover-main-menu"
            onClick={onMainMenu}
            className="game-btn-secondary flex-1 min-h-[50px] px-5 py-3 rounded-2xl font-bold text-base flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Home className="w-5 h-5 text-sky-300" />
            {t.mainMenu}
          </button>
        </div>
      </div>
    </div>
  );
};
