import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Lock, Palette, Sparkles, X } from 'lucide-react';
import { getAvatarTheme, type AvatarThemeId } from '../customization/avatarThemes';
import {
  getLineageConfig,
  getRemainingScoreToUnlock,
  getThemesForLineage,
  isLineageUnlocked,
  LINEAGES,
  type LineageId,
} from '../customization/lineages';
import { ParticleSystem } from '../engine/ParticleSystem';
import { Renderer } from '../engine/Renderer';
import { Unicorn } from '../entities/Unicorn';
import type { Translations } from '../localization/i18n';
import { LineageIcon } from './LineageIcon';

interface CustomizeAvatarProps {
  t: Translations;
  currentLineageId: LineageId;
  currentThemeId: AvatarThemeId;
  cumulativeScore: number;
  uncelebratedUnlocks: LineageId[];
  reducedMotion: boolean;
  onApply: (lineageId: LineageId, themeId: AvatarThemeId) => void;
  onCelebrateSeen: (ids: LineageId[]) => void;
  onBack: () => void;
}

export const CustomizeAvatar: React.FC<CustomizeAvatarProps> = ({
  t,
  currentLineageId,
  currentThemeId,
  cumulativeScore,
  uncelebratedUnlocks,
  reducedMotion,
  onApply,
  onCelebrateSeen,
  onBack,
}) => {
  const safeInitialLineage = isLineageUnlocked(currentLineageId, cumulativeScore)
    ? currentLineageId
    : 'volt';
  const [selectedLineage, setSelectedLineage] = useState<LineageId>(safeInitialLineage);
  const [selectedThemeByLineage, setSelectedThemeByLineage] = useState<
    Record<LineageId, AvatarThemeId>
  >(() => {
    const map: Record<LineageId, AvatarThemeId> = {
      volt: LINEAGES[0].defaultThemeId,
      magma: LINEAGES[1].defaultThemeId,
      cryo: LINEAGES[2].defaultThemeId,
      aether: LINEAGES[3].defaultThemeId,
    };
    const cfg = getLineageConfig(safeInitialLineage);
    if (cfg.variantThemeIds.includes(currentThemeId)) {
      map[safeInitialLineage] = currentThemeId;
    }
    return map;
  });

  const spotlightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniCanvasRefs = useRef<Record<LineageId, HTMLCanvasElement | null>>({
    volt: null,
    magma: null,
    cryo: null,
    aether: null,
  });

  const selectedThemeId = selectedThemeByLineage[selectedLineage];
  const selectedUnlocked = isLineageUnlocked(selectedLineage, cumulativeScore);
  const selectedLineageConfig = useMemo(
    () => getLineageConfig(selectedLineage),
    [selectedLineage]
  );
  const lineageVariants = useMemo(
    () => getThemesForLineage(selectedLineage),
    [selectedLineage]
  );

  const selectionRef = useRef({
    lineageId: selectedLineage,
    themeId: selectedThemeId,
    themeByLineage: selectedThemeByLineage,
  });
  selectionRef.current = {
    lineageId: selectedLineage,
    themeId: selectedThemeId,
    themeByLineage: selectedThemeByLineage,
  };

  useEffect(() => {
    if (uncelebratedUnlocks.length > 0) {
      const timer = window.setTimeout(() => {
        onCelebrateSeen(uncelebratedUnlocks);
      }, 4500);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [uncelebratedUnlocks, onCelebrateSeen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  useEffect(() => {
    const renderer = new Renderer();
    const previewUnicorn = new Unicorn();
    previewUnicorn.reset(0, 0);
    const previewParticles = new ParticleSystem();

    let rafId = 0;
    let lastTime = performance.now();
    let worldTime = 0;
    let trailAccum = 0;

    const drawMiniCardCanvas = (lineageId: LineageId, dt: number) => {
      const mini = miniCanvasRefs.current[lineageId];
      if (!mini) return;
      const mctx = mini.getContext('2d');
      if (!mctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = 68;
      const h = 52;
      if (mini.width !== Math.floor(w * dpr) || mini.height !== Math.floor(h * dpr)) {
        mini.width = Math.floor(w * dpr);
        mini.height = Math.floor(h * dpr);
      }

      mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mctx.clearRect(0, 0, w, h);

      const cfg = getLineageConfig(lineageId);
      const theme = getAvatarTheme(selectionRef.current.themeByLineage[lineageId]);

      mctx.fillStyle = `${cfg.accentColor}24`;
      mctx.beginPath();
      mctx.ellipse(w * 0.5, h * 0.82, 24, 5, 0, 0, Math.PI * 2);
      mctx.fill();

      mctx.save();
      mctx.translate(w * 0.45, h * 0.8);
      renderer.drawUnicorn(
        mctx,
        previewUnicorn,
        0,
        0,
        worldTime + dt,
        false,
        false,
        0,
        theme,
        0.54,
        lineageId,
        cfg.passive.hitsShieldPerRun > 0
      );
      mctx.restore();
    };

    const drawFrame = (now: number) => {
      const rawDt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;

      const active = selectionRef.current;
      const cfg = getLineageConfig(active.lineageId);
      const theme = getAvatarTheme(active.themeId);

      if (!reducedMotion) {
        worldTime += rawDt;
        previewUnicorn.tickVisualTimers(rawDt, 260 * rawDt);
        trailAccum += rawDt;
        if (trailAccum >= 0.055) {
          trailAccum = 0;
          previewParticles.spawnLineageTrail(
            -38,
            -34,
            cfg.trailStyle,
            cfg.trailColors,
            false
          );
        }
        previewParticles.update(rawDt);
      }

      // 1. Draw main spotlight preview canvas
      const canvas = spotlightCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const rect = canvas.getBoundingClientRect();
          const w = Math.max(260, Math.floor(rect.width || 320));
          const h = Math.max(120, Math.floor(rect.height || 148));
          const dpr = Math.min(window.devicePixelRatio || 1, 2);

          if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
            canvas.width = Math.floor(w * dpr);
            canvas.height = Math.floor(h * dpr);
          }

          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);

          const spot = ctx.createRadialGradient(
            w * 0.5,
            h * 0.52,
            8,
            w * 0.5,
            h * 0.52,
            w * 0.44
          );
          spot.addColorStop(0, `${theme.swatchSecondary}46`);
          spot.addColorStop(0.55, `${theme.swatchPrimary}26`);
          spot.addColorStop(1, 'rgba(9, 20, 46, 0)');
          ctx.fillStyle = spot;
          ctx.fillRect(0, 0, w, h);

          // Pedestal
          const groundY = Math.round(h * 0.81);
          const pedW = Math.min(210, w * 0.62);
          const pedX = (w - pedW) * 0.5;
          ctx.fillStyle = '#1E3A6E';
          ctx.beginPath();
          ctx.moveTo(pedX + 14, groundY + 10);
          ctx.lineTo(pedX + pedW - 14, groundY + 10);
          ctx.lineTo(pedX + pedW * 0.55, groundY + 32);
          ctx.lineTo(pedX + pedW * 0.4, groundY + 26);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#0EA5E9';
          ctx.beginPath();
          ctx.roundRect(pedX, groundY + 2, pedW, 9, 5);
          ctx.fill();
          ctx.fillStyle = '#34D399';
          ctx.beginPath();
          ctx.roundRect(pedX, groundY, pedW, 4, 3);
          ctx.fill();

          // Render pooled trail particles + unicorn
          ctx.save();
          ctx.translate(w * 0.5, groundY);
          const scale = Math.min(1.04, Math.max(0.84, h / 146));
          ctx.scale(scale, scale);

          for (let i = 0; i < previewParticles.particles.length; i++) {
            const p = previewParticles.particles[i];
            if (!p.active) continue;
            const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.fillStyle = p.color;
            if (p.shape === 'shard') {
              ctx.beginPath();
              ctx.moveTo(0, -p.size);
              ctx.lineTo(p.size * 0.7, 0);
              ctx.lineTo(0, p.size);
              ctx.lineTo(-p.size * 0.7, 0);
              ctx.closePath();
              ctx.fill();
            } else if (p.shape === 'spark') {
              ctx.fillRect(-p.size * 1.2, -1.5, p.size * 2.4, 3);
            } else {
              ctx.beginPath();
              ctx.arc(0, 0, p.size * 0.6, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          renderer.drawUnicorn(
            ctx,
            previewUnicorn,
            0,
            0,
            worldTime,
            false,
            false,
            0,
            theme,
            1.35,
            active.lineageId,
            cfg.passive.hitsShieldPerRun > 0
          );
          ctx.restore();
        }
      }

      // 2. Draw 4 mini animated preview canvases (one per lineage card)
      for (let i = 0; i < LINEAGES.length; i++) {
        drawMiniCardCanvas(LINEAGES[i].id, rawDt);
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(lastTime);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const handleSelectVariant = (themeId: AvatarThemeId) => {
    setSelectedThemeByLineage((prev) => ({
      ...prev,
      [selectedLineage]: themeId,
    }));
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5 bg-[#040A1C]/84 pointer-events-auto select-none overflow-hidden"
      style={{
        paddingTop: 'max(0.65rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t.customizeTitle}
      onClick={onBack}
    >
      <div
        className="game-panel relative w-full max-w-3xl max-h-[calc(100dvh-1.25rem)] flex flex-col rounded-3xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-sky-300/15 bg-[#0B1734]/98">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-cyan-400/15 border border-cyan-300/30 flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold tracking-wider text-amber-300">
                {t.gameTitle} · {t.cumulativeScoreLabel}: {cumulativeScore.toLocaleString()}
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white leading-tight truncate">
                {t.customizeTitle}
              </h2>
            </div>
          </div>

          <button
            type="button"
            aria-label={t.close}
            data-testid="customize-close"
            onClick={onBack}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-slate-900/90 border border-sky-300/25 text-sky-100 hover:bg-slate-800 active:scale-95 transition-transform cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="modal-scroll flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3.5 sm:px-6 py-3 sm:py-4 space-y-3">
          {/* Newly Unlocked Celebration Banner */}
          {uncelebratedUnlocks.length > 0 && (
            <div
              data-testid="lineage-unlock-banner"
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-amber-400/15 border border-amber-300/60 text-amber-100 animate-pulse"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                    {t.lineageUnlockedTitle}
                  </div>
                  <div className="text-sm font-bold text-white truncate">
                    {uncelebratedUnlocks.map((id) => t.lineages[id].name).join(' · ')}
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-[#0B1734] text-xs font-black uppercase shrink-0">
                {t.unlockedBadge}
              </span>
            </div>
          )}

          {/* Live Spotlight Preview */}
          <div className="relative rounded-2xl overflow-hidden border border-sky-300/25 bg-[linear-gradient(180deg,#0D2149_0%,#1B4F91_62%,#276AB5_100%)]">
            <canvas
              ref={spotlightCanvasRef}
              data-testid="avatar-preview-canvas"
              className="block w-full h-32 sm:h-40"
            />
            <div className="px-3.5 py-2 bg-[#081229]/92 border-t border-sky-300/15 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <LineageIcon lineageId={selectedLineage} className="w-5 h-5 shrink-0" />
                <span
                  data-testid="customize-selected-name"
                  className="text-sm font-black text-white truncate"
                >
                  {t.lineages[selectedLineage].name} · {t.avatarThemeNames[selectedThemeId]}
                </span>
              </div>
              <span className="text-xs font-semibold text-cyan-200/85 truncate">
                {selectedUnlocked
                  ? t.lineages[selectedLineage].element
                  : t.unlockRemaining(
                      getRemainingScoreToUnlock(selectedLineage, cumulativeScore)
                    )}
              </span>
            </div>
          </div>

          {/* Four Elemental Lineage Cards */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-sky-200/80 mb-2 px-0.5">
              {t.lineageSectionTitle}
            </p>
            <div
              className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5"
              role="radiogroup"
              aria-label={t.lineageSectionTitle}
            >
              {LINEAGES.map((lineage) => {
                const unlocked = isLineageUnlocked(lineage.id, cumulativeScore);
                const remaining = getRemainingScoreToUnlock(lineage.id, cumulativeScore);
                const isSelected = selectedLineage === lineage.id;
                const isNewlyUnlocked = uncelebratedUnlocks.includes(lineage.id);
                const copy = t.lineages[lineage.id];

                return (
                  <button
                    key={lineage.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    data-testid={`lineage-card-${lineage.id}`}
                    data-unlocked={unlocked ? 'true' : 'false'}
                    onClick={() => setSelectedLineage(lineage.id)}
                    className={`relative text-left flex items-center gap-2.5 p-2.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#13295C] border-cyan-300 ring-2 ring-cyan-300/65 shadow-lg'
                        : 'bg-[#09142E]/88 border-sky-300/20 hover:border-sky-300/45'
                    } ${!unlocked ? 'opacity-75 grayscale-[35%]' : ''}`}
                  >
                    {/* Animated Mini Unicorn Preview */}
                    <div
                      className="relative shrink-0 w-[68px] h-[52px] rounded-xl border border-white/15 bg-[#08142E]/90 overflow-hidden flex items-center justify-center"
                      style={{
                        borderColor: isSelected ? lineage.accentColor : undefined,
                      }}
                    >
                      <canvas
                        ref={(el) => {
                          miniCanvasRefs.current[lineage.id] = el;
                        }}
                        width={68}
                        height={52}
                        className="block w-[68px] h-[52px]"
                      />
                      {!unlocked && (
                        <div className="absolute inset-0 bg-slate-950/55 flex items-center justify-center">
                          <Lock className="w-4 h-4 text-slate-200" />
                        </div>
                      )}
                    </div>

                    {/* Name, Element Icon, 2-Line Passive/Dash Description & Unlock Status */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5 mb-0.5">
                        <div className="flex items-center gap-1.5 min-w-0 shrink-0">
                          <LineageIcon lineageId={lineage.id} className="w-4 h-4 shrink-0" />
                          <span className="text-sm font-black text-white">
                            {copy.name}
                          </span>
                          {unlocked && (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-200/80">
                              · {copy.element}
                            </span>
                          )}
                        </div>

                        {isNewlyUnlocked ? (
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-400 text-[#0B1734] text-[10px] font-black uppercase shrink-0 animate-bounce">
                            {t.unlockedBadge}
                          </span>
                        ) : !unlocked ? (
                          <span
                            data-testid={`lineage-locked-remaining-${lineage.id}`}
                            className="text-[10px] font-bold text-amber-300 shrink-0 tabular-nums"
                          >
                            {t.unlockRemaining(remaining)}
                          </span>
                        ) : isSelected ? (
                          <Check className="w-4 h-4 text-cyan-300 shrink-0 stroke-[3]" />
                        ) : null}
                      </div>

                      <p className="text-[11px] leading-snug text-sky-100/90">
                        {copy.passiveLine}
                      </p>
                      <p className="text-[11px] leading-snug text-cyan-200/85">
                        {copy.dashLine}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cosmetic Color Variants for Selected Lineage (2-3 variants each) */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-sky-200/80 mb-2 px-0.5">
              {t.variantSectionTitle} · {t.lineages[selectedLineage].name}
            </p>
            <div
              className="grid grid-cols-2 sm:grid-cols-3 gap-2"
              role="radiogroup"
              aria-label={t.variantSectionTitle}
            >
              {lineageVariants.map((theme) => {
                const isVariantSelected = theme.id === selectedThemeId;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    role="radio"
                    aria-checked={isVariantSelected}
                    data-testid={`avatar-swatch-${theme.id}`}
                    onClick={() => handleSelectVariant(theme.id)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-2xl border transition-all cursor-pointer ${
                      isVariantSelected
                        ? 'bg-[#13295C] border-cyan-300 ring-2 ring-cyan-300/60 shadow-md'
                        : 'bg-[#09142E]/85 border-sky-300/15 hover:border-sky-300/40'
                    }`}
                  >
                    <div
                      className="relative w-8 h-8 rounded-full border-2 border-white/80 shrink-0 flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${theme.swatchPrimary} 52%, ${theme.swatchSecondary} 52%)`,
                      }}
                    >
                      {isVariantSelected && (
                        <span className="w-4 h-4 rounded-full bg-[#09142E]/85 flex items-center justify-center">
                          <Check className="w-3 h-3 text-cyan-300 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 text-left">
                      <div className="text-xs font-black text-white truncate">
                        {t.avatarThemeNames[theme.id]}
                      </div>
                      <div className="text-[10px] font-semibold text-sky-200/75 truncate">
                        {t.avatarThemeSubtitles[theme.id]}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sticky Action Footer */}
        <div className="shrink-0 px-4 sm:px-6 py-3 border-t border-sky-300/15 bg-[#0B1734]/98 flex items-center gap-3">
          <button
            type="button"
            data-testid="customize-back-btn"
            onClick={onBack}
            className="game-btn-secondary flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-sky-300" />
            {t.back}
          </button>

          <button
            type="button"
            data-testid="customize-apply-btn"
            disabled={!selectedUnlocked}
            onClick={() => {
              if (!selectedUnlocked) return;
              onApply(selectedLineageConfig.id, selectedThemeId);
            }}
            className={`flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl font-black text-sm sm:text-base flex items-center justify-center gap-2 transition-all ${
              selectedUnlocked
                ? 'game-btn-primary cursor-pointer'
                : 'bg-slate-800/80 border border-slate-600/50 text-slate-400 cursor-not-allowed'
            }`}
          >
            {selectedUnlocked ? (
              <>
                <Check className="w-5 h-5" />
                {t.apply}
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                {t.unlockRemaining(
                  getRemainingScoreToUnlock(selectedLineage, cumulativeScore)
                )}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
