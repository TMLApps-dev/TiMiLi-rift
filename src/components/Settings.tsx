import React, { useEffect, useId, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  Download,
  Globe,
  HelpCircle,
  Settings as SettingsIcon,
  Smartphone,
  Sparkles,
  Trash2,
  Vibrate,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Language, Translations } from '../localization/i18n';
import type { PWAInstallState } from '../pwa/usePWAInstall';
import type { GameSettings, SaveData } from '../storage/SaveManager';

interface SettingsProps {
  t: Translations;
  saveData: SaveData;
  pwaInstall: PWAInstallState;
  onChangeLanguage: (lang: Language) => void;
  onToggleSound: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onResetRecords: () => void;
  onClose: () => void;
}

interface SwitchRowProps {
  icon: React.ReactNode;
  label: string;
  description?: string;
  checked: boolean;
  onLabel: string;
  offLabel: string;
  testId?: string;
  onToggle: () => void;
}

const SwitchRow: React.FC<SwitchRowProps> = ({
  icon,
  label,
  description,
  checked,
  onLabel,
  offLabel,
  testId,
  onToggle,
}) => {
  const labelId = useId();
  const descId = useId();

  return (
    <div className="flex items-center justify-between gap-3 px-3.5 sm:px-4 py-3 rounded-2xl bg-[#09142E]/85 border border-sky-300/15">
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-300/20 flex items-center justify-center shrink-0 mt-0.5">
          {icon}
        </div>
        <div className="min-w-0">
          <div id={labelId} className="text-sm font-bold text-white leading-snug">
            {label}
          </div>
          {description && (
            <p id={descId} className="text-xs text-sky-200/75 leading-snug mt-0.5">
              {description}
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? descId : undefined}
        data-testid={testId}
        onClick={onToggle}
        className="shrink-0 min-h-[44px] flex items-center gap-2 pl-2 pr-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 rounded-xl"
      >
        <span
          className={`text-[11px] font-black tracking-wider w-7 text-right tabular-nums ${
            checked ? 'text-cyan-300' : 'text-slate-400'
          }`}
        >
          {checked ? onLabel : offLabel}
        </span>
        <span
          aria-hidden="true"
          className={`relative inline-flex items-center w-12 h-7 rounded-full border transition-colors ${
            checked
              ? 'bg-cyan-400 border-cyan-200/60'
              : 'bg-slate-800 border-slate-600/70'
          }`}
        >
          <span
            className={`inline-block w-5 h-5 rounded-full bg-white shadow-md transition-transform ${
              checked ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </span>
      </button>
    </div>
  );
};

export const Settings: React.FC<SettingsProps> = ({
  t,
  saveData,
  pwaInstall,
  onChangeLanguage,
  onToggleSound,
  onUpdateSettings,
  onResetRecords,
  onClose,
}) => {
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

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#040A1C]/80 pointer-events-auto select-none overflow-hidden"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t.settingsTitle}
      onClick={onClose}
    >
      <div
        className="game-panel relative w-full max-w-lg max-h-[calc(100dvh-1.5rem)] flex flex-col rounded-3xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-sky-300/15 bg-[#0B1734]/98">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-300/30 flex items-center justify-center shrink-0">
              <SettingsIcon className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold tracking-wider text-amber-300">
                {t.gameTitle}
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white leading-tight truncate">
                {t.settingsTitle}
              </h2>
            </div>
          </div>

          <button
            type="button"
            aria-label={t.close}
            data-testid="settings-close"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-900/90 border border-sky-300/25 text-sky-100 hover:bg-slate-800 active:scale-95 transition-transform cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="modal-scroll flex-1 overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-4 space-y-3">
          {/* Language Segmented Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 sm:px-4 py-3 rounded-2xl bg-[#09142E]/85 border border-sky-300/15">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-300/20 flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4 text-cyan-300" />
              </div>
              <span className="text-sm font-bold text-white">{t.language}</span>
            </div>

            <div
              className="flex items-center gap-1 p-1 rounded-xl bg-slate-950/90 border border-sky-300/15 ml-auto"
              role="group"
              aria-label={t.language}
            >
              <button
                type="button"
                data-testid="settings-lang-fr"
                aria-pressed={saveData.language === 'fr'}
                onClick={() => onChangeLanguage('fr')}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  saveData.language === 'fr'
                    ? 'bg-cyan-400 text-slate-950 shadow-sm'
                    : 'text-sky-100/80 hover:text-white'
                }`}
              >
                Français
              </button>
              <button
                type="button"
                data-testid="settings-lang-en"
                aria-pressed={saveData.language === 'en'}
                onClick={() => onChangeLanguage('en')}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  saveData.language === 'en'
                    ? 'bg-cyan-400 text-slate-950 shadow-sm'
                    : 'text-sky-100/80 hover:text-white'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Audio Switch */}
          <SwitchRow
            icon={
              saveData.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-cyan-300" />
              ) : (
                <VolumeX className="w-4 h-4 text-rose-300" />
              )
            }
            label={t.sound}
            description={saveData.soundEnabled ? t.soundOn : t.soundOff}
            checked={saveData.soundEnabled}
            onLabel={t.onShort}
            offLabel={t.offShort}
            testId="settings-switch-sound"
            onToggle={onToggleSound}
          />

          {/* Screen Shake Switch */}
          <SwitchRow
            icon={<Vibrate className="w-4 h-4 text-cyan-300" />}
            label={t.screenShake}
            description={t.screenShakeDesc}
            checked={saveData.settings.screenShake}
            onLabel={t.onShort}
            offLabel={t.offShort}
            testId="settings-switch-shake"
            onToggle={() =>
              onUpdateSettings({ screenShake: !saveData.settings.screenShake })
            }
          />

          {/* Reduced Motion Switch */}
          <SwitchRow
            icon={<Sparkles className="w-4 h-4 text-amber-300" />}
            label={t.reducedMotion}
            description={t.reducedMotionDesc}
            checked={saveData.settings.reducedMotion}
            onLabel={t.onShort}
            offLabel={t.offShort}
            testId="settings-switch-motion"
            onToggle={() =>
              onUpdateSettings({ reducedMotion: !saveData.settings.reducedMotion })
            }
          />

          {/* Control Hints Switch */}
          <SwitchRow
            icon={<HelpCircle className="w-4 h-4 text-cyan-300" />}
            label={t.showHints}
            description={t.showHintsDesc}
            checked={saveData.settings.showControlHints}
            onLabel={t.onShort}
            offLabel={t.offShort}
            testId="settings-switch-hints"
            onToggle={() =>
              onUpdateSettings({ showControlHints: !saveData.settings.showControlHints })
            }
          />

          {/* Install PWA Row (hidden when already installed in standalone mode) */}
          {!pwaInstall.isInstalled && (
            <div className="flex items-center justify-between gap-3 px-3.5 sm:px-4 py-3 rounded-2xl bg-[#09142E]/85 border border-cyan-400/20">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-cyan-400/15 border border-cyan-300/25 flex items-center justify-center shrink-0 mt-0.5">
                  <Smartphone className="w-4 h-4 text-cyan-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white leading-snug">
                    {t.installSettingTitle}
                  </div>
                  <p className="text-xs text-sky-200/75 leading-snug mt-0.5">
                    {t.installSettingDesc}
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-testid="settings-install-btn"
                onClick={() => {
                  if (pwaInstall.canPromptNatively) {
                    void pwaInstall.install();
                  } else {
                    pwaInstall.setShowHelpDialog(true);
                  }
                }}
                className="shrink-0 min-h-[40px] px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {pwaInstall.canPromptNatively ? t.installAction : t.installHowTo}
              </button>
            </div>
          )}

          {/* Player Statistics Section */}
          <div className="pt-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-200/80 mb-2 px-1">
              {t.statisticsTitle}
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col justify-between px-3 sm:px-3.5 py-3 rounded-2xl bg-[#09142E]/90 border border-amber-300/25">
                <div className="flex items-start gap-1.5 text-amber-300 mb-1.5">
                  <Compass className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="text-[11px] font-bold text-sky-100/85 leading-tight">
                    {t.bestDistance}
                  </span>
                </div>
                <div
                  data-testid="settings-stat-distance"
                  className="text-2xl font-black text-amber-300 tabular-nums leading-tight"
                >
                  {saveData.bestDistance.toLocaleString()}
                  <span className="text-sm font-bold ml-1 text-amber-200/90">
                    {t.metersUnit}
                  </span>
                </div>
              </div>

              <div className="flex flex-col justify-between px-3 sm:px-3.5 py-3 rounded-2xl bg-[#09142E]/90 border border-cyan-400/25">
                <div className="flex items-start gap-1.5 text-cyan-300 mb-1.5">
                  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true">
                    <polygon points="12,2 20,12 12,22 4,12" fill="#22D3EE" stroke="#0C4A6E" strokeWidth="1.5" />
                    <polygon points="12,2 12,12 4,12" fill="#CFFAFE" />
                  </svg>
                  <span className="text-[11px] font-bold text-sky-100/85 leading-tight">
                    {t.totalShards}
                  </span>
                </div>
                <div
                  data-testid="settings-stat-shards"
                  className="text-2xl font-black text-cyan-300 tabular-nums leading-tight"
                >
                  {saveData.totalShards.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* Reset Records Trigger */}
          <div className="pt-1 pb-1">
            <button
              type="button"
              data-testid="settings-reset-btn"
              onClick={() => setConfirmingReset(true)}
              className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[#3B0D1D]/90 border border-rose-500/45 text-rose-100 hover:bg-[#4F1227] active:scale-[0.99] transition-all text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 text-rose-300 shrink-0" />
              {t.resetData}
            </button>
          </div>
        </div>

        {/* Reset Confirmation Dialog Overlay */}
        {confirmingReset && (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center p-5 bg-[#040A1C]/88"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="reset-dialog-title"
            aria-describedby="reset-dialog-desc"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#0D1A3B] border border-rose-400/40 p-5 shadow-2xl text-center">
              <div className="w-11 h-11 rounded-full bg-rose-500/20 border border-rose-400/35 flex items-center justify-center mx-auto mb-3">
                <AlertTriangle className="w-5 h-5 text-rose-300" />
              </div>
              <h3 id="reset-dialog-title" className="text-lg font-black text-white">
                {t.resetConfirmTitle}
              </h3>
              <p id="reset-dialog-desc" className="mt-2 text-sm text-sky-100/85 leading-relaxed">
                {t.resetConfirmMessage}
              </p>

              <div className="mt-5 flex items-center gap-2.5">
                <button
                  type="button"
                  data-testid="settings-reset-cancel"
                  onClick={() => setConfirmingReset(false)}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-600/60 text-slate-100 hover:bg-slate-700 text-sm font-bold cursor-pointer"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  data-testid="settings-reset-confirm"
                  onClick={() => {
                    onResetRecords();
                    setConfirmingReset(false);
                  }}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-black cursor-pointer"
                >
                  {t.resetConfirmAction}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
