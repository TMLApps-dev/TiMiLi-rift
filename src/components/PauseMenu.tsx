import React from 'react';
import { Home, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { Translations } from '../localization/i18n';

interface PauseMenuProps {
  t: Translations;
  soundEnabled: boolean;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onToggleSound: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  t,
  soundEnabled,
  onResume,
  onRestart,
  onMainMenu,
  onToggleSound,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#040A1C]/65 pointer-events-auto select-none"
      role="dialog"
      aria-modal="true"
      aria-label={t.pausedTitle}
    >
      <div className="game-panel w-full max-w-sm rounded-3xl p-6 text-center">
        <div className="text-xs font-extrabold tracking-wider text-sky-300 mb-1">
          {t.gameTitle}
        </div>
        <h2 className="text-2xl sm:text-3xl font-black text-white">{t.pausedTitle}</h2>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="game-btn-primary w-full min-h-[50px] px-6 py-3 rounded-2xl font-black text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            {t.resume}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="game-btn-secondary w-full min-h-[48px] px-6 py-3 rounded-2xl font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-5 h-5 text-sky-300" />
            {t.restart}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="game-btn-secondary w-full min-h-[48px] px-6 py-3 rounded-2xl font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-5 h-5 text-cyan-300" />
            ) : (
              <VolumeX className="w-5 h-5 text-rose-300" />
            )}
            {soundEnabled ? t.soundOn : t.soundOff}
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="game-btn-secondary w-full min-h-[48px] px-6 py-3 rounded-2xl font-bold text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-5 h-5 text-sky-300" />
            {t.mainMenu}
          </button>
        </div>
      </div>
    </div>
  );
};
