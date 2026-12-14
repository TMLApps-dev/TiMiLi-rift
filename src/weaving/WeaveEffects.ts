import type { ParticleSystem } from '../engine/ParticleSystem';
import type { SampledPathPoint } from './WeavePath';
import type { RiftAnchor, RiftZone, WeavePoint, WeaveState } from './WeaveTypes';

export interface RibbonPalette {
  outerGlow: string;
  midBeam: string;
  coreLine: string;
  accentSecondary: string;
  particleColors: string[];
}

const PALETTES: Record<RiftZone['theme'], RibbonPalette> = {
  turquoise: {
    outerGlow: 'rgba(34, 211, 238, 0.34)',
    midBeam: '#22D3EE',
    coreLine: '#FDE047',
    accentSecondary: '#A5F3FC',
    particleColors: ['#22D3EE', '#67E8F9', '#FDE047', '#FFFFFF'],
  },
  gold: {
    outerGlow: 'rgba(250, 204, 21, 0.38)',
    midBeam: '#FACC15',
    coreLine: '#FFFBEB',
    accentSecondary: '#38BDF8',
    particleColors: ['#FACC15', '#FDE047', '#38BDF8', '#FFFFFF'],
  },
  star: {
    outerGlow: 'rgba(254, 240, 138, 0.42)',
    midBeam: '#FDE047',
    coreLine: '#FFFFFF',
    accentSecondary: '#E0F2FE',
    particleColors: ['#FFFFFF', '#FEF08A', '#FACC15', '#BAE6FD'],
  },
};

export function getRibbonPalette(theme: RiftZone['theme']): RibbonPalette {
  return PALETTES[theme];
}

/**
 * Renders the Rift Zone anchors, suggested energy routes, live weaving stroke,
 * completed luminous ribbon, and triggers pooled ParticleSystem bursts.
 */
export class WeaveEffects {
  emitAnchorActivatedBurst(
    particles: ParticleSystem,
    anchor: RiftAnchor,
    theme: RiftZone['theme'],
    reducedMotion: boolean
  ): void {
    const palette = PALETTES[theme];
    particles.spawnRing(anchor.x, anchor.y, palette.midBeam, anchor.radius * 0.72);
    particles.spawnBurst(anchor.x, anchor.y, 12, palette.particleColors, {
      speedMin: 80,
      speedMax: 220,
      gravity: 40,
      shape: 'shard',
      additive: true,
      reducedMotion,
    });
  }

  emitCompletionBurst(
    particles: ParticleSystem,
    zone: RiftZone,
    reducedMotion: boolean
  ): void {
    const palette = PALETTES[zone.theme];
    for (let i = 0; i < zone.anchors.length; i++) {
      const a = zone.anchors[i];
      particles.spawnRing(a.x, a.y, palette.coreLine, a.radius * 0.9);
    }
    particles.spawnRing(zone.finishPoint.x, zone.finishPoint.y, palette.midBeam, 42);
    particles.spawnBurst(zone.finishPoint.x, zone.finishPoint.y, 18, palette.particleColors, {
      speedMin: 110,
      speedMax: 290,
      gravity: 20,
      shape: 'spark',
      additive: true,
      reducedMotion,
    });
  }

  emitDrawSparkle(
    particles: ParticleSystem,
    x: number,
    y: number,
    theme: RiftZone['theme'],
    reducedMotion: boolean
  ): void {
    if (reducedMotion) return;
    const palette = PALETTES[theme];
    particles.spawnBurst(x, y, 2, palette.particleColors, {
      speedMin: 24,
      speedMax: 78,
      sizeMin: 2.2,
      sizeMax: 4.2,
      lifeMin: 0.16,
      lifeMax: 0.3,
      gravity: -25,
      shape: 'spark',
      additive: true,
      reducedMotion: false,
    });
  }

  renderZone(
    ctx: CanvasRenderingContext2D,
    zone: RiftZone,
    state: WeaveState,
    strokePoints: readonly WeavePoint[],
    completedPathPoints: readonly SampledPathPoint[],
    worldTime: number,
    rideProgress: number,
    completionAlpha: number,
    failFlashTimer: number,
    nextExpectedOrder: number,
    reducedMotion: boolean
  ): void {
    const palette = PALETTES[zone.theme];

    // 1. Subtle Rift Edge Pillar Glows framing entry & exit
    this.drawRiftThresholdGlow(ctx, zone, palette, worldTime, state);

    // 2. Suggested route guide during WEAVING_MODE / FAILED_WEAVE / RIFT_WARNING
    if (
      state === 'RIFT_WARNING' ||
      state === 'WEAVING_MODE' ||
      state === 'FAILED_WEAVE' ||
      state === 'INTERRUPTED_INPUT'
    ) {
      this.drawSuggestedGuide(ctx, zone.guidePoints, palette, worldTime, failFlashTimer > 0, reducedMotion);
    }

    // 3. Completed glowing ribbon (during PATH_VALIDATION, UNICORN_PATH_FOLLOWING, RIFT_COMPLETION)
    if (
      completedPathPoints.length >= 2 &&
      (state === 'PATH_VALIDATION' ||
        state === 'UNICORN_PATH_FOLLOWING' ||
        state === 'RIFT_COMPLETION')
    ) {
      const fade = state === 'RIFT_COMPLETION' ? Math.max(0, completionAlpha) : 1;
      this.drawLuminousRibbon(ctx, completedPathPoints, palette, worldTime, fade, rideProgress, zone.pattern === 'star');
    } else if (strokePoints.length >= 2 && (state === 'WEAVING_MODE' || state === 'FAILED_WEAVE')) {
      // 4. Live finger/pointer preview ribbon
      this.drawLivePreviewStroke(
        ctx,
        strokePoints,
        palette,
        failFlashTimer > 0 ? '#FB7185' : null,
        worldTime
      );
    }

    // 5. Anchors + Start/Finish beacons (drawn clearly above ribbon)
    if (
      state === 'RIFT_WARNING' ||
      state === 'WEAVING_MODE' ||
      state === 'FAILED_WEAVE' ||
      state === 'INTERRUPTED_INPUT' ||
      state === 'PATH_VALIDATION' ||
      state === 'UNICORN_PATH_FOLLOWING'
    ) {
      this.drawStartAndFinishBeacons(
        ctx,
        zone,
        palette,
        worldTime,
        nextExpectedOrder > zone.anchors.length
      );
      for (let i = 0; i < zone.anchors.length; i++) {
        this.drawAnchor(
          ctx,
          zone.anchors[i],
          zone.pattern,
          palette,
          worldTime,
          zone.anchors[i].order === nextExpectedOrder,
          failFlashTimer > 0 && zone.anchors[i].order === nextExpectedOrder,
          reducedMotion
        );
      }
    }
  }

  private drawRiftThresholdGlow(
    ctx: CanvasRenderingContext2D,
    zone: RiftZone,
    palette: RibbonPalette,
    worldTime: number,
    state: WeaveState
  ): void {
    const alpha = state === 'RIFT_COMPLETION' ? 0.2 : 0.42 + Math.sin(worldTime * 4) * 0.1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = palette.outerGlow;
    ctx.fillRect(zone.entryX - 8, -220, 16, 220);
    ctx.fillRect(zone.exitX - 8, -220, 16, 220);
    ctx.fillStyle = palette.midBeam;
    ctx.fillRect(zone.entryX - 2, -210, 4, 210);
    ctx.fillRect(zone.exitX - 2, -210, 4, 210);
    ctx.restore();
  }

  private drawSuggestedGuide(
    ctx: CanvasRenderingContext2D,
    guidePoints: readonly WeavePoint[],
    palette: RibbonPalette,
    worldTime: number,
    isRetryHighlight: boolean,
    reducedMotion: boolean
  ): void {
    if (guidePoints.length < 2) return;
    ctx.save();
    ctx.strokeStyle = isRetryHighlight ? 'rgba(251, 113, 133, 0.72)' : palette.accentSecondary;
    ctx.globalAlpha = isRetryHighlight ? 0.72 : 0.42;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([12, 12]);
    ctx.lineDashOffset = reducedMotion ? 0 : -worldTime * 44;

    ctx.beginPath();
    ctx.moveTo(guidePoints[0].x, guidePoints[0].y);
    for (let i = 1; i < guidePoints.length; i++) {
      const prev = guidePoints[i - 1];
      const curr = guidePoints[i];
      const mx = (prev.x + curr.x) * 0.5;
      const my = (prev.y + curr.y) * 0.5;
      ctx.quadraticCurveTo(prev.x, prev.y, mx, my);
    }
    const last = guidePoints[guidePoints.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
    ctx.restore();
  }

  private drawLivePreviewStroke(
    ctx: CanvasRenderingContext2D,
    pts: readonly WeavePoint[],
    palette: RibbonPalette,
    overrideColor: string | null,
    worldTime: number
  ): void {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const buildPath = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) * 0.5;
        const my = (pts[i].y + pts[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    };

    // Soft outer glow
    buildPath();
    ctx.strokeStyle = overrideColor ? 'rgba(251, 113, 133, 0.35)' : palette.outerGlow;
    ctx.lineWidth = 24;
    ctx.stroke();

    // Main mid ribbon beam
    buildPath();
    ctx.strokeStyle = overrideColor ?? palette.midBeam;
    ctx.lineWidth = 10;
    ctx.stroke();

    // Bright inner core
    buildPath();
    ctx.strokeStyle = overrideColor ? '#FFF1F2' : palette.coreLine;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Glowing tip orb following pointer
    const tip = pts[pts.length - 1];
    const pulse = 9 + Math.sin(worldTime * 14) * 2;
    ctx.fillStyle = overrideColor ?? palette.coreLine;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawLuminousRibbon(
    ctx: CanvasRenderingContext2D,
    pts: readonly SampledPathPoint[],
    palette: RibbonPalette,
    worldTime: number,
    fadeAlpha: number,
    rideProgress: number,
    isStarConstellation: boolean
  ): void {
    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
    };

    // Outer magical aura
    trace();
    ctx.strokeStyle = palette.outerGlow;
    ctx.lineWidth = 30;
    ctx.stroke();

    // Mid turquoise / golden gradient ribbon
    const first = pts[0];
    const last = pts[pts.length - 1];
    const grad = ctx.createLinearGradient(first.x, first.y, last.x, last.y);
    grad.addColorStop(0, palette.midBeam);
    grad.addColorStop(0.5, palette.accentSecondary);
    grad.addColorStop(1, palette.coreLine);

    trace();
    ctx.strokeStyle = grad;
    ctx.lineWidth = 12;
    ctx.stroke();

    // Crisp luminous center line
    trace();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Flowing light beads along the ribbon
    const total = pts[pts.length - 1].dist;
    const beadCount = isStarConstellation ? 6 : 5;
    for (let b = 0; b < beadCount; b++) {
      const targetRatio = ((worldTime * 0.75 + b / beadCount) % 1);
      const idx = Math.min(pts.length - 1, Math.floor(targetRatio * (pts.length - 1)));
      const p = pts[idx];
      ctx.fillStyle = targetRatio <= rideProgress ? '#FFFFFF' : palette.coreLine;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isStarConstellation ? 5.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (total > 0 && rideProgress > 0 && rideProgress < 1) {
      const activeIdx = Math.min(pts.length - 1, Math.floor(rideProgress * (pts.length - 1)));
      const head = pts[activeIdx];
      ctx.fillStyle = palette.outerGlow;
      ctx.beginPath();
      ctx.arc(head.x, head.y, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawStartAndFinishBeacons(
    ctx: CanvasRenderingContext2D,
    zone: RiftZone,
    palette: RibbonPalette,
    worldTime: number,
    finishReady: boolean
  ): void {
    const pulse = 1 + Math.sin(worldTime * 6) * 0.1;

    // START beacon
    ctx.save();
    ctx.translate(zone.startPoint.x, zone.startPoint.y);
    ctx.fillStyle = 'rgba(11, 25, 56, 0.72)';
    ctx.strokeStyle = palette.midBeam;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.coreLine;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // FINISH beacon
    ctx.save();
    ctx.translate(zone.finishPoint.x, zone.finishPoint.y);
    const finR = finishReady ? 26 * pulse : 20;
    ctx.fillStyle = finishReady ? palette.outerGlow : 'rgba(11, 25, 56, 0.78)';
    ctx.beginPath();
    ctx.arc(0, 0, finR + 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0B1734';
    ctx.strokeStyle = finishReady ? '#FDE047' : palette.accentSecondary;
    ctx.lineWidth = finishReady ? 4 : 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, finR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Portal inner diamond
    ctx.fillStyle = finishReady ? '#FFFFFF' : palette.midBeam;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawAnchor(
    ctx: CanvasRenderingContext2D,
    anchor: RiftAnchor,
    pattern: RiftZone['pattern'],
    palette: RibbonPalette,
    worldTime: number,
    isNextTarget: boolean,
    isRetryFlash: boolean,
    reducedMotion: boolean
  ): void {
    const bob = reducedMotion ? 0 : Math.sin(worldTime * 3.6 + anchor.pulsePhase) * 3.5;
    const pulseScale = isNextTarget && !reducedMotion
      ? 1 + Math.sin(worldTime * 7.5 + anchor.pulsePhase) * 0.09
      : 1;
    const visRadius = 24 * pulseScale;

    ctx.save();
    ctx.translate(anchor.x, anchor.y + bob);

    // Subtle generous touch-zone halo ring for next target
    if (!anchor.activated) {
      ctx.strokeStyle = isRetryFlash
        ? 'rgba(251, 113, 133, 0.85)'
        : isNextTarget
        ? palette.coreLine
        : 'rgba(186, 230, 253, 0.32)';
      ctx.lineWidth = isNextTarget ? 2.6 : 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, anchor.radius * (isNextTarget ? 0.82 : 0.68), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Outer glow aura
    ctx.fillStyle = anchor.activated
      ? palette.coreLine
      : isRetryFlash
      ? 'rgba(251, 113, 133, 0.36)'
      : palette.outerGlow;
    ctx.globalAlpha = anchor.activated ? 0.52 : 0.45;
    ctx.beginPath();
    ctx.arc(0, 0, visRadius + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Core dark midnight medallion
    ctx.fillStyle = anchor.activated ? palette.midBeam : '#0B1734';
    ctx.strokeStyle = anchor.activated
      ? '#FFFFFF'
      : isNextTarget
      ? '#FDE047'
      : palette.midBeam;
    ctx.lineWidth = isNextTarget || anchor.activated ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, visRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pattern-specific ornament (star flare for Star Weave)
    if (pattern === 'star') {
      ctx.fillStyle = anchor.activated ? '#FFFFFF' : 'rgba(254, 240, 138, 0.35)';
      ctx.beginPath();
      for (let p = 0; p < 8; p++) {
        const ang = (p * Math.PI) / 4 + (reducedMotion ? 0 : worldTime * 0.8);
        const r = p % 2 === 0 ? visRadius * 0.78 : visRadius * 0.34;
        if (p === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Clear anchor order numeral (1, 2, 3...)
    ctx.fillStyle = anchor.activated ? '#0B1734' : '#FFFFFF';
    ctx.font = '900 18px "Avenir Next", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(anchor.order), 0, 1);

    ctx.restore();
  }
}
