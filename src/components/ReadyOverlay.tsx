import React from 'react';
import { ArrowUp, Pause, Play, Sparkles, Zap } from 'lucide-react';
import type { Translations } from '../localization/i18n';

interface ReadyOverlayProps {
  t: Translations;
  isMobile: boolean;
  onStartRun: () => void;
}

export const ReadyOverlay: React.FC<ReadyOverlayProps> = ({
  t,
  isMobile,
  onStartRun,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col items-center justify-center p-3 sm:p-4 pointer-events-auto select-none"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
      onClick={onStartRun}
    >
      <div
        className="game-panel modal-scroll w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-3xl p-5 sm:p-6 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-xs font-extrabold tracking-wider text-sky-300 mb-1">
          {t.gameTitle}
        </div>
        <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
          {t.readyTitle}
        </h2>
        <p className="mt-1.5 text-sm text-sky-200">
          {isMobile ? t.readyPromptMobile : t.readyPrompt}
        </p>

        {isMobile ? (
          <div className="mt-4 grid grid-cols-1 gap-2 text-left">
            <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-slate-900/75 border border-cyan-300/20">
              <div className="w-9 h-9 rounded-lg bg-cyan-500/20 flex items-center justify-center shrink-0">
                <ArrowUp className="w-5 h-5 text-cyan-300" />
              </div>
              <div className="text-xs sm:text-sm font-medium text-slate-100">
                {t.tutorialMobileJump}
              </div>
            </div>

            <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-slate-900/75 border border-cyan-300/20">
              <div className="w-9 h-9 rounded-lg bg-cyan-500/20 flex items-center justify-center shrink-0">
                <ArrowUp className="w-5 h-5 text-cyan-300" />
              </div>
              <div className="text-xs sm:text-sm font-medium text-slate-100">
                {t.tutorialMobileDoubleJump}
              </div>
            </div>

            <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-slate-900/75 border border-amber-300/20">
              <div className="w-9 h-9 rounded-lg bg-amber-500/20 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5 text-amber-300" />
              </div>
              <div className="text-xs sm:text-sm font-medium text-slate-100">
                {t.tutorialMobileDash}
              </div>
            </div>

            <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-slate-900/75 border border-sky-300/15">
              <div className="w-9 h-9 rounded-lg bg-sky-500/20 flex items-center justify-center shrink-0">
                <Pause className="w-5 h-5 text-sky-300" />
              </div>
              <div className="text-xs sm:text-sm font-medium text-slate-100">
                {t.tutorialMobilePause}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-2.5 text-left">
            <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-slate-900/75 border border-sky-300/15">
              <div className="w-9 h-9 rounded-lg bg-sky-500/20 flex items-center justify-center shrink-0">
                <ArrowUp className="w-5 h-5 text-sky-300" />
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wide text-sky-300">
                  {t.jump} / {t.doubleJump}
                </div>
                <div className="text-xs sm:text-sm text-slate-200">{t.tutorialJump}</div>
              </div>
            </div>

            <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-slate-900/75 border border-sky-300/15">
              <div className="w-9 h-9 rounded-lg bg-amber-500/20 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wide text-amber-300">
                  {t.dash}
                </div>
                <div className="text-xs sm:text-sm text-slate-200">{t.tutorialDash}</div>
              </div>
            </div>

            <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-slate-900/75 border border-sky-300/15">
              <div className="w-9 h-9 rounded-lg bg-cyan-500/20 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-cyan-300" />
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wide text-cyan-300">
                  {t.overcharge}
                </div>
                <div className="text-xs sm:text-sm text-slate-200">{t.tutorialOvercharge}</div>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          data-start="true"
          data-testid="ready-start-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onStartRun();
          }}
          className="game-btn-primary mt-5 w-full min-h-[52px] px-6 py-3 rounded-2xl font-black text-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-5 h-5 fill-current" />
          {t.startRun}
        </button>
      </div>
    </div>
  );
};
