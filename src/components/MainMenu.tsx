import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Maximize2,
  Minimize2,
  Palette,
  Play,
  Settings as SettingsIcon,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Language, Translations } from '../localization/i18n';
import type { PWAInstallState } from '../pwa/usePWAInstall';
import { InstallBanner } from './InstallBanner';
import { TiMiLiRiftLogo } from './TiMiLiRiftLogo';

interface MainMenuProps {
  t: Translations;
  language: Language;
  bestScore: number;
  soundEnabled: boolean;
  showControlHints: boolean;
  reducedMotion: boolean;
  isMobile: boolean;
  modalOpen: boolean;
  storageAvailable?: boolean;
  pwaInstall: PWAInstallState;
  onPlay: () => void;
  onOpenCustomize: () => void;
  onOpenLeaderboard: () => void;
  onOpenSettings: () => void;
  onToggleSound: () => void;
  onChangeLanguage: (lang: Language) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  t,
  language,
  bestScore,
  soundEnabled,
  showControlHints,
  reducedMotion,
  isMobile,
  modalOpen,
  storageAvailable = true,
  pwaInstall,
  onPlay,
  onOpenCustomize,
  onOpenLeaderboard,
  onOpenSettings,
  onToggleSound,
  onChangeLanguage,
}) => {
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const syncFs = () => {
      try {
        setCanFullscreen(Boolean(document.fullscreenEnabled));
        setIsFullscreen(Boolean(document.fullscreenElement));
      } catch {
        setCanFullscreen(false);
        setIsFullscreen(false);
      }
    };
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modalOpen) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        const active = document.activeElement as HTMLElement | null;
        if (active && active.tagName === 'BUTTON' && active.dataset.start !== 'true') {
          return;
        }
        e.preventDefault();
        onPlay();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onPlay, modalOpen]);

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-3.5 sm:p-6 pointer-events-none select-none"
      style={{
        paddingTop: 'max(0.875rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.875rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Top Bar: Best Score + Language, Fullscreen & Sound Controls */}
      <div className="flex items-center justify-between gap-2 sm:gap-3 w-full">
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0B1734]/88 border border-amber-300/30 pointer-events-auto">
          <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-sky-100 whitespace-nowrap">
            {t.bestScore}:
          </span>
          <span
            data-testid="menu-best-score"
            className="text-sm sm:text-base font-black text-amber-300 tabular-nums whitespace-nowrap"
          >
            {bestScore.toLocaleString()}
          </span>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <div
            className="flex items-center p-1 rounded-xl bg-[#0B1734]/88 border border-sky-300/25"
            role="group"
            aria-label={t.language}
          >
            <button
              type="button"
              onClick={() => onChangeLanguage('fr')}
              className={`min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                language === 'fr'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-sky-100 hover:text-white'
              }`}
            >
              FR
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage('en')}
              className={`min-h-[36px] px-2.5 sm:px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                language === 'en'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-sky-100 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          {canFullscreen && (
            <button
              type="button"
              data-testid="menu-fullscreen-btn"
              aria-label={isFullscreen ? t.fullscreenExit : t.fullscreenEnter}
              onClick={() => {
                void handleToggleFullscreen();
              }}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#0B1734]/88 border border-sky-300/25 text-sky-100 hover:bg-[#162D60] cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            </button>
          )}

          <button
            type="button"
            aria-label={soundEnabled ? t.soundOff : t.soundOn}
            onClick={onToggleSound}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#0B1734]/88 border border-sky-300/25 text-sky-100 hover:bg-[#162D60] cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-rose-300" />}
          </button>
        </div>
      </div>

      {/* Upper-Center Focal Crest & Menu Actions (leaving lower showcase stage clear for Volt) */}
      <div className="flex flex-col items-center text-center mt-0.5 sm:mt-2 mb-auto pb-20 sm:pb-28 pointer-events-auto">
        <TiMiLiRiftLogo label={t.gameTitle} />
        <p className="mt-0.5 text-xs sm:text-base font-bold tracking-wide text-sky-100 hud-text-shadow">
          {t.worldSubtitle}
        </p>

        <div className="mt-3 sm:mt-5 flex flex-col items-center gap-2 w-full max-w-[330px] sm:max-w-lg">
          <button
            type="button"
            data-start="true"
            data-testid="menu-play-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onPlay();
            }}
            className="game-btn-primary w-full sm:w-auto sm:min-w-[240px] min-h-[48px] sm:min-h-[52px] px-8 py-2.5 sm:py-3 rounded-2xl font-black text-lg sm:text-xl tracking-wide flex items-center justify-center gap-2.5 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current" />
            {t.play}
          </button>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full">
            <button
              type="button"
              data-testid="menu-customize-btn"
              onClick={onOpenCustomize}
              className="game-btn-secondary min-h-[44px] sm:min-h-[46px] px-3 py-2 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Palette className="w-4 h-4 text-cyan-300 shrink-0" />
              <span className="truncate">{t.customize}</span>
            </button>

            <button
              type="button"
              data-testid="menu-leaderboard-btn"
              onClick={onOpenLeaderboard}
              className="game-btn-secondary min-h-[44px] sm:min-h-[46px] px-3 py-2 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="truncate">{t.leaderboard}</span>
            </button>

            <button
              type="button"
              data-testid="menu-settings-btn"
              onClick={onOpenSettings}
              className="game-btn-secondary col-span-2 sm:col-span-1 min-h-[44px] sm:min-h-[46px] px-3 py-2 rounded-2xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <SettingsIcon className="w-4 h-4 text-sky-300 shrink-0" />
              <span className="truncate">{t.settings}</span>
            </button>
          </div>

          {!storageAvailable && (
            <div
              data-testid="storage-unavailable-notice"
              role="status"
              className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B1734]/90 border border-amber-300/35 text-[11px] font-semibold text-amber-200 max-w-full"
            >
              <AlertCircle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">{t.storageUnavailableNotice}</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Slot: Non-intrusive PWA Install Banner + Desktop-Only Keyboard Hints */}
      <div className="flex flex-col items-center gap-2 pb-1">
        {!modalOpen && pwaInstall.showBanner && (
          <InstallBanner
            t={t}
            canPromptNatively={pwaInstall.canPromptNatively}
            isIOS={pwaInstall.isIOS}
            reducedMotion={reducedMotion}
            onInstall={() => {
              void pwaInstall.install();
            }}
            onShowHelp={() => pwaInstall.setShowHelpDialog(true)}
            onDismiss={pwaInstall.dismissBanner}
          />
        )}

        {showControlHints && !isMobile && (
          <p
            data-testid="menu-control-hints"
            className="hidden md:block text-center text-xs sm:text-sm font-medium text-sky-100/90 hud-text-shadow"
          >
            {t.controlsDesktop}
          </p>
        )}
      </div>
    </div>
  );
};
