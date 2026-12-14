import React, { useEffect } from 'react';
import { Download, HelpCircle, Share, Smartphone, X } from 'lucide-react';
import type { Translations } from '../localization/i18n';

interface InstallBannerProps {
  t: Translations;
  canPromptNatively: boolean;
  isIOS: boolean;
  reducedMotion: boolean;
  onInstall: () => void;
  onShowHelp: () => void;
  onDismiss: () => void;
}

export const InstallBanner: React.FC<InstallBannerProps> = ({
  t,
  canPromptNatively,
  isIOS,
  reducedMotion,
  onInstall,
  onShowHelp,
  onDismiss,
}) => {
  return (
    <div
      data-testid="pwa-install-banner"
      className={`w-full max-w-md mx-auto pointer-events-auto rounded-2xl bg-[#0B1734]/95 border border-cyan-400/35 px-3.5 py-2.5 shadow-xl ${
        reducedMotion ? '' : 'animate-[fadeSlideUp_260ms_ease-out]'
      }`}
      role="region"
      aria-label={t.installTitle}
    >
      <div className="flex items-center gap-3">
        <img
          src="/pwa-192x192.png"
          alt={t.gameTitle}
          className="w-10 h-10 rounded-xl border border-amber-300/35 shrink-0"
        />
        <div className="min-w-0 flex-1 text-left">
          <div className="text-xs sm:text-sm font-black text-white leading-tight truncate">
            {t.installTitle}
          </div>
          <p className="text-[11px] sm:text-xs text-sky-100/80 leading-snug line-clamp-2 mt-0.5">
            {t.installDescription}
          </p>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-end gap-2">
        <button
          type="button"
          data-testid="pwa-install-later"
          onClick={onDismiss}
          className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold text-sky-200/85 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
        >
          {t.installLater}
        </button>

        {canPromptNatively ? (
          <button
            type="button"
            data-testid="pwa-install-btn"
            onClick={onInstall}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t.installAction}
          </button>
        ) : isIOS ? (
          <button
            type="button"
            data-testid="pwa-install-ios-btn"
            onClick={onShowHelp}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
          >
            <Share className="w-3.5 h-3.5" />
            {t.installHowTo}
          </button>
        ) : null}
      </div>
    </div>
  );
};

interface InstallHelpDialogProps {
  t: Translations;
  isIOS: boolean;
  onClose: () => void;
}

export const InstallHelpDialog: React.FC<InstallHelpDialogProps> = ({
  t,
  isIOS,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040A1C]/85 pointer-events-auto select-none"
      role="dialog"
      aria-modal="true"
      aria-label={isIOS ? t.installIosTitle : t.installUnsupportedTitle}
      onClick={onClose}
    >
      <div
        className="game-panel w-full max-w-sm rounded-3xl p-5 sm:p-6 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-cyan-400/15 border border-cyan-300/30 flex items-center justify-center shrink-0">
              {isIOS ? (
                <Smartphone className="w-5 h-5 text-cyan-300" />
              ) : (
                <HelpCircle className="w-5 h-5 text-amber-300" />
              )}
            </div>
            <h3 className="text-base sm:text-lg font-black text-white leading-tight">
              {isIOS ? t.installIosTitle : t.installUnsupportedTitle}
            </h3>
          </div>
          <button
            type="button"
            aria-label={t.close}
            data-testid="install-help-close"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-slate-900/90 border border-sky-300/20 text-sky-100 hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIOS ? (
          <ol
            data-testid="install-ios-instructions"
            className="mt-4 space-y-2.5 text-sm text-sky-100/90"
          >
            <li className="px-3.5 py-2.5 rounded-xl bg-[#09142E]/90 border border-sky-300/15 flex items-center gap-2.5">
              <Share className="w-4 h-4 text-cyan-300 shrink-0" />
              <span>{t.installIosStep1}</span>
            </li>
            <li className="px-3.5 py-2.5 rounded-xl bg-[#09142E]/90 border border-sky-300/15">
              {t.installIosStep2}
            </li>
            <li className="px-3.5 py-2.5 rounded-xl bg-[#09142E]/90 border border-sky-300/15">
              {t.installIosStep3}
            </li>
          </ol>
        ) : (
          <p
            data-testid="install-unsupported-message"
            className="mt-4 px-3.5 py-3 rounded-xl bg-[#09142E]/90 border border-sky-300/15 text-sm text-sky-100/90 leading-relaxed"
          >
            {t.installUnsupportedMessage}
          </p>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-[44px] rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-sm font-black cursor-pointer transition-colors"
        >
          {t.close}
        </button>
      </div>
    </div>
  );
};
