import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Pause, Shield, Sparkles, Volume2, VolumeX, Zap } from 'lucide-react';
import type { HudSnapshot } from '../engine/GameState';
import type { Translations } from '../localization/i18n';
import { WEAVE_CONFIG } from '../weaving/WeaveTypes';
import { LineageIcon } from './LineageIcon';

interface GameHUDProps {
  hud: HudSnapshot;
  t: Translations;
  soundEnabled: boolean;
  showControlHints: boolean;
  reducedMotion: boolean;
  isMobile: boolean;
  riftsRestoredTotal: number;
  onPause: () => void;
  onToggleSound: () => void;
  onJump: () => void;
  onDash: () => void;
}

const DASH_RING_RADIUS = 33;
const DASH_RING_CIRCUMFERENCE = 2 * Math.PI * DASH_RING_RADIUS;

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  t,
  soundEnabled,
  showControlHints,
  reducedMotion,
  isMobile,
  riftsRestoredTotal,
  onPause,
  onToggleSound,
  onJump,
  onDash,
}) => {
  const [jumpPressed, setJumpPressed] = useState(false);
  const [dashPressed, setDashPressed] = useState(false);
  const [dashJustReady, setDashJustReady] = useState(false);

  const activeJumpPointerRef = useRef<number | null>(null);
  const activeDashPointerRef = useRef<number | null>(null);
  const prevDashReadyRef = useRef<boolean>(hud.dashReady);

  useEffect(() => {
    const wasReady = prevDashReadyRef.current;
    prevDashReadyRef.current = hud.dashReady;
    if (!wasReady && hud.dashReady && !reducedMotion) {
      setDashJustReady(true);
      const timer = window.setTimeout(() => setDashJustReady(false), 380);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [hud.dashReady, reducedMotion]);

  const overchargePct = Math.round(hud.overchargeRatio * 100);
  const dashProgress = hud.dashReady ? 1 : Math.max(0, Math.min(1, 1 - hud.dashCooldownRatio));
  const dashStrokeOffset = DASH_RING_CIRCUMFERENCE * (1 - dashProgress);

  const weave = hud.weave;
  const isWeavingActive =
    weave.state === 'WEAVING_MODE' ||
    weave.state === 'FAILED_WEAVE' ||
    weave.state === 'INTERRUPTED_INPUT';
  const isFollowingPath =
    weave.state === 'UNICORN_PATH_FOLLOWING' || weave.state === 'PATH_VALIDATION';
  const hideMovementControls = isWeavingActive || isFollowingPath;
  const totalRestoredDisplay = riftsRestoredTotal + weave.riftsRestoredRun;
  const restorationProgress = Math.min(WEAVE_CONFIG.riftsRestorationGoal, totalRestoredDisplay);

  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5 select-none touch-none"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      {/* Top HUD Area */}
      <div className="flex flex-col gap-2 w-full">
        <div className="flex items-start justify-between gap-2 sm:gap-4 w-full">
          {/* Top-Left: Score, Shards & Distance */}
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-4 px-3 py-2 rounded-xl bg-[#0B1734]/88 border border-sky-300/25 shadow-lg">
              <div className="shrink-0">
                <div className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-sky-200/80">
                  {t.score}
                </div>
                <div
                  data-testid="hud-score"
                  className="text-lg sm:text-3xl font-black text-white tabular-nums leading-none hud-text-shadow"
                >
                  {hud.score.toLocaleString()}
                </div>
              </div>

              <div className="h-7 w-px bg-sky-300/20 shrink-0" aria-hidden="true" />

              <div className="flex items-center gap-1.5 shrink-0">
                <svg viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" aria-hidden="true">
                  <polygon points="12,2 20,12 12,22 4,12" fill="#22D3EE" stroke="#0C4A6E" strokeWidth="1.5" />
                  <polygon points="12,2 12,12 4,12" fill="#CFFAFE" />
                </svg>
                <div>
                  <div className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider text-cyan-200/80">
                    {t.crystals}
                  </div>
                  <div
                    data-testid="hud-shards"
                    className="text-base sm:text-xl font-extrabold text-cyan-200 tabular-nums leading-none"
                  >
                    {hud.shards}
                  </div>
                </div>
              </div>

              <div className="hidden sm:block h-7 w-px bg-sky-300/20 shrink-0" aria-hidden="true" />

              <div className="hidden sm:block shrink-0">
                <div className="text-xs font-semibold uppercase tracking-wider text-sky-200/80">
                  {t.distance}
                </div>
                <div className="text-xl font-extrabold text-white tabular-nums leading-none">
                  {hud.distance}
                  {t.metersUnit}
                </div>
              </div>
            </div>

            {/* Desktop Combo Indicator */}
            {hud.comboTimerRatio > 0 && (
              <div
                data-testid="hud-combo"
                className="hidden sm:inline-flex items-center gap-2 self-start px-3 py-1 rounded-lg bg-[#0B1734]/90 border border-amber-400/50 shadow-md"
              >
                <span className="text-xs font-bold uppercase tracking-wider text-amber-200">
                  {t.combo}
                </span>
                <span className="text-lg font-black text-amber-300 tabular-nums">
                  {t.comboLabel(hud.comboMultiplier)}
                </span>
                <div className="w-20 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-none"
                    style={{ width: `${Math.round(hud.comboTimerRatio * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Desktop Top-Center: Active Lineage Badge + Overcharge Meter */}
          <div className="hidden sm:flex items-center gap-2.5 flex-1 max-w-[320px] mx-auto px-3 py-2 rounded-xl bg-[#0B1734]/88 border border-sky-300/25 shadow-lg">
            <div
              data-testid="hud-lineage-badge"
              title={t.lineages[hud.lineageId].name}
              className="shrink-0 flex items-center gap-1.5"
            >
              <LineageIcon lineageId={hud.lineageId} className="w-7 h-7" />
              {hud.shieldRemaining > 0 && (
                <span
                  data-testid="hud-ember-shield"
                  title={t.emberShieldActive}
                  className="w-6 h-6 rounded-lg bg-orange-500/25 border border-orange-400/70 flex items-center justify-center"
                >
                  <Shield className="w-3.5 h-3.5 text-orange-300" />
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-sky-100 truncate">
                  <Zap
                    className={`w-3.5 h-3.5 shrink-0 ${
                      hud.overchargeActive ? 'text-amber-300' : 'text-cyan-300'
                    }`}
                  />
                  {hud.overchargeActive ? t.overchargeActive : t.overcharge}
                </span>
                <span className="text-xs font-extrabold tabular-nums text-amber-300 shrink-0">
                  {hud.overchargeActive
                    ? `${hud.overchargeTimeRemaining.toFixed(1)}${t.secondsUnit}`
                    : `${overchargePct}%`}
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-900/90 border border-sky-200/15 overflow-hidden">
                <div
                  className={`h-full transition-none ${
                    hud.overchargeActive ? 'bg-amber-300' : 'bg-cyan-400'
                  }`}
                  style={{ width: `${overchargePct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Top-Right: Sound & Pause Buttons */}
          <div className="flex items-center gap-2 shrink-0 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={soundEnabled ? t.soundOff : t.soundOn}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleSound();
              }}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#0B1734]/88 border border-sky-300/30 text-sky-100 hover:bg-[#162D60] active:scale-95 transition-transform cursor-pointer touch-none"
            >
              {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-rose-300" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={t.pause}
              data-testid="pause-button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#0B1734]/88 border border-sky-300/30 text-white hover:bg-[#162D60] active:scale-95 transition-transform cursor-pointer touch-none"
            >
              <Pause className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mobile Second Row: Lineage Icon + Overcharge + Combo cleanly separated with zero overlap */}
        <div className="flex sm:hidden items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-2 flex-1 max-w-[232px] px-2.5 py-1.5 rounded-xl bg-[#0B1734]/88 border border-sky-300/25 shadow-md">
            <LineageIcon
              lineageId={hud.lineageId}
              className="w-6 h-6 shrink-0"
            />
            {hud.shieldRemaining > 0 && (
              <Shield className="w-3.5 h-3.5 text-orange-300 shrink-0" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sky-100 truncate">
                  <Zap
                    className={`w-3 h-3 shrink-0 ${
                      hud.overchargeActive ? 'text-amber-300' : 'text-cyan-300'
                    }`}
                  />
                  {hud.overchargeActive ? t.overchargeActive : t.overcharge}
                </span>
                <span className="text-[11px] font-extrabold tabular-nums text-amber-300 shrink-0">
                  {hud.overchargeActive
                    ? `${hud.overchargeTimeRemaining.toFixed(1)}${t.secondsUnit}`
                    : `${overchargePct}%`}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-900/90 overflow-hidden">
                <div
                  className={`h-full transition-none ${
                    hud.overchargeActive ? 'bg-amber-300' : 'bg-cyan-400'
                  }`}
                  style={{ width: `${overchargePct}%` }}
                />
              </div>
            </div>
          </div>

          {hud.comboTimerRatio > 0 && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0B1734]/90 border border-amber-400/50 shadow-md shrink-0">
              <span className="text-[10px] font-bold uppercase text-amber-200">{t.combo}</span>
              <span className="text-sm font-black text-amber-300 tabular-nums">
                {t.comboLabel(hud.comboMultiplier)}
              </span>
            </div>
          )}
        </div>

        {/* Non-Blocking Rift Weaving Compact Status Banner */}
        {weave.state === 'RIFT_WARNING' && (
          <div
            data-testid="rift-warning-banner"
            className="mx-auto mt-1 px-4 py-2 rounded-2xl bg-[#0B1734]/92 border border-amber-300/70 shadow-xl flex items-center gap-2.5"
          >
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <div className="text-center">
              <div className="text-xs sm:text-sm font-black tracking-wider text-amber-300 uppercase">
                {weave.warningPhase === 2 ? t.weaveTheMagic : t.riftDetected}
              </div>
              {weave.pattern && (
                <div className="text-[10px] sm:text-xs font-semibold text-cyan-200">
                  {t.riftPatternNames[weave.pattern]}
                </div>
              )}
            </div>
          </div>
        )}

        {isWeavingActive && (
          <div
            data-testid="rift-weaving-banner"
            className="mx-auto mt-1 w-full max-w-xs sm:max-w-sm px-3.5 py-2 rounded-2xl bg-[#0B1734]/92 border border-cyan-300/70 shadow-xl"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] sm:text-xs font-black uppercase tracking-wide text-cyan-100 truncate">
                {weave.feedbackKind === 'retry' ? t.tryAgainWeave : t.dragThroughAnchors}
              </span>
              <span
                data-testid="rift-anchor-progress"
                className={`text-xs sm:text-sm font-black tabular-nums shrink-0 ${
                  weave.feedbackKind === 'retry' ? 'text-rose-300' : 'text-amber-300'
                }`}
              >
                {weave.anchorsActivated} / {weave.anchorsTotal}
              </span>
            </div>
            <div className="mt-1.5 w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
              <div
                className={`h-full transition-none ${
                  weave.feedbackKind === 'retry' ? 'bg-rose-400' : 'bg-amber-300'
                }`}
                style={{ width: `${Math.round(weave.timeRatio * 100)}%` }}
              />
            </div>
          </div>
        )}

        {weave.state === 'RIFT_COMPLETION' && (
          <div
            data-testid="rift-restored-banner"
            className="mx-auto mt-1 px-4 py-2 rounded-2xl bg-[#0B1734]/92 border border-amber-300/80 shadow-xl text-center"
          >
            <div className="text-xs sm:text-sm font-black uppercase tracking-wider text-amber-300">
              {t.riftRestored}
            </div>
            <div className="text-[11px] font-bold text-cyan-200 tabular-nums">
              +{weave.lastRewardScore} · {t.riftRestorationLabel}: {restorationProgress} /{' '}
              {WEAVE_CONFIG.riftsRestorationGoal}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Row: Permanent JUMP Button (Bottom-Left) + Hints + DASH Button (Bottom-Right) */}
      <div className="flex items-end justify-between gap-3 w-full pb-1 sm:pb-2">
        {/* Dedicated Touch & Click JUMP Zone (Bottom-Left, generous thumb target) */}
        <div
          className={`shrink-0 p-1 transition-opacity duration-150 ${
            hideMovementControls ? 'opacity-20 pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          <button
            type="button"
            tabIndex={-1}
            data-testid="jump-button"
            aria-label={t.jump}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              if (activeJumpPointerRef.current !== null) return;
              activeJumpPointerRef.current = e.pointerId;
              setJumpPressed(true);
              onJump();
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              if (activeJumpPointerRef.current === e.pointerId) {
                activeJumpPointerRef.current = null;
              }
              setJumpPressed(false);
            }}
            onPointerCancel={(e) => {
              if (activeJumpPointerRef.current === e.pointerId) {
                activeJumpPointerRef.current = null;
              }
              setJumpPressed(false);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') {
                activeJumpPointerRef.current = null;
                setJumpPressed(false);
              }
            }}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
            }}
            className={`relative overflow-hidden w-[76px] h-[76px] sm:w-20 sm:h-20 rounded-full flex flex-col items-center justify-center border-2 shadow-xl transition-transform cursor-pointer touch-none select-none ${
              jumpPressed
                ? 'scale-92 bg-[#11336E]/95 border-cyan-200 ring-4 ring-cyan-300/40'
                : 'scale-100 bg-[#0B1734]/88 border-cyan-300/85 hover:bg-[#13295C]/90'
            } text-cyan-100`}
          >
            <ArrowUp className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-300 stroke-[2.75]" />
            <span className="text-[11px] sm:text-xs font-black uppercase tracking-wider mt-0.5 text-cyan-100">
              {t.jump}
            </span>
          </button>
        </div>

        {/* Center Hint Bar: Keyboard instructions on desktop, concise label on mobile */}
        <div className="min-w-0 flex-1 text-center px-1 pb-2">
          {showControlHints && !isMobile && (
            <p
              data-testid="hud-control-hints"
              className="hidden md:block text-xs font-medium text-sky-100/85 hud-text-shadow truncate"
            >
              {t.controlHintBar}
            </p>
          )}
          {showControlHints && isMobile && (
            <p
              data-testid="hud-control-hints-mobile"
              className="text-[11px] font-medium text-sky-100/80 hud-text-shadow leading-snug"
            >
              {t.controlsMobile}
            </p>
          )}
        </div>

        {/* Dedicated Touch & Click DASH Zone (Bottom-Right, live circular cooldown ring) */}
        <div
          className={`shrink-0 p-1 transition-opacity duration-150 ${
            hideMovementControls ? 'opacity-20 pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          <button
            type="button"
            tabIndex={-1}
            data-testid="dash-button"
            data-dash-ready={hud.dashReady ? 'true' : 'false'}
            aria-label={t.dash}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              if (activeDashPointerRef.current !== null) return;
              activeDashPointerRef.current = e.pointerId;
              setDashPressed(true);
              onDash();
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              if (activeDashPointerRef.current === e.pointerId) {
                activeDashPointerRef.current = null;
              }
              setDashPressed(false);
            }}
            onPointerCancel={(e) => {
              if (activeDashPointerRef.current === e.pointerId) {
                activeDashPointerRef.current = null;
              }
              setDashPressed(false);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') {
                activeDashPointerRef.current = null;
                setDashPressed(false);
              }
            }}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
            }}
            className={`relative overflow-hidden w-[76px] h-[76px] sm:w-20 sm:h-20 rounded-full flex flex-col items-center justify-center border-2 shadow-xl transition-transform cursor-pointer touch-none select-none ${
              dashPressed ? 'scale-92 ring-4 ring-amber-300/40' : 'scale-100'
            } ${
              dashJustReady ? 'ring-4 ring-amber-300/65 scale-105' : ''
            } ${
              hud.dashReady
                ? 'bg-[#0B1734]/88 border-amber-300 text-amber-200 hover:bg-[#133D82]/90'
                : 'bg-[#091632]/88 border-sky-400/30 text-sky-300/75'
            }`}
          >
            {/* Circular SVG Cooldown Fill + Progress Ring */}
            <svg
              viewBox="0 0 76 76"
              className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
              aria-hidden="true"
              data-testid="dash-cooldown-ring"
            >
              {!hud.dashReady && (
                <circle
                  cx="38"
                  cy="38"
                  r="18"
                  fill="none"
                  stroke="rgba(56, 189, 248, 0.24)"
                  strokeWidth="36"
                  strokeDasharray={2 * Math.PI * 18}
                  strokeDashoffset={2 * Math.PI * 18 * (1 - dashProgress)}
                />
              )}
              <circle
                cx="38"
                cy="38"
                r={DASH_RING_RADIUS}
                fill="none"
                stroke="rgba(56, 189, 248, 0.18)"
                strokeWidth="4.5"
              />
              <circle
                cx="38"
                cy="38"
                r={DASH_RING_RADIUS}
                fill="none"
                stroke={hud.dashReady ? '#FDE047' : '#38BDF8'}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={DASH_RING_CIRCUMFERENCE}
                strokeDashoffset={dashStrokeOffset}
              />
            </svg>

            <Zap
              className={`w-6 h-6 sm:w-7 sm:h-7 relative z-10 ${
                hud.dashReady ? 'text-amber-300' : 'text-sky-400/65'
              }`}
            />
            <span className="relative z-10 text-[11px] sm:text-xs font-black uppercase tracking-wider mt-0.5">
              {t.dash}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
