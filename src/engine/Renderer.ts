import { getAvatarTheme, type AvatarTheme } from '../customization/avatarThemes';
import type { LineageId } from '../customization/lineages';
import type { Crystal } from '../entities/Crystal';
import type { Obstacle } from '../entities/Obstacle';
import type { Platform } from '../entities/Platform';
import { Unicorn } from '../entities/Unicorn';
import type { Camera } from './Camera';
import type { ParticleSystem } from './ParticleSystem';
import { getSkylandsEnvironment, type SkylandsEnvironment } from './SkylandsTheme';
import { WeaveEffects } from '../weaving/WeaveEffects';
import type { SampledPathPoint } from '../weaving/WeavePath';
import type { RiftZone, WeavePoint, WeaveState } from '../weaving/WeaveTypes';

export interface WeaveRenderData {
  zone: RiftZone | null;
  state: WeaveState;
  strokePoints: readonly WeavePoint[];
  completedPathPoints: readonly SampledPathPoint[];
  rideProgress: number;
  completionAlpha: number;
  failFlashTimer: number;
  nextExpectedOrder: number;
}

export interface RenderContextData {
  camera: Camera;
  unicorn: Unicorn;
  platforms: Platform[];
  obstacles: Obstacle[];
  crystals: Crystal[];
  particles: ParticleSystem;
  worldTime: number;
  distanceMeters?: number;
  overchargeActive: boolean;
  overchargeRatio: number;
  defeatFlashAlpha?: number;
  reducedMotion: boolean;
  avatarTheme?: AvatarTheme;
  lineageId?: LineageId;
  shieldActive?: boolean;
  invulnerable?: boolean;
  weaveRender?: WeaveRenderData;
}

export class Renderer {
  private sunCacheCanvas: HTMLCanvasElement | null = null;
  private sunCacheSize = 0;
  private sunCachePhaseKey = '';
  private skyStripCanvas: HTMLCanvasElement | null = null;
  private lastSkyDist = -999;
  private overchargeAuraCanvas: HTMLCanvasElement | null = null;
  private readonly weaveEffects = new WeaveEffects();

  render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    data: RenderContextData
  ): void {
    const {
      camera,
      unicorn,
      platforms,
      obstacles,
      crystals,
      particles,
      worldTime,
      overchargeActive,
      reducedMotion,
    } = data;

    const distanceMeters = data.distanceMeters ?? 0;
    const env = getSkylandsEnvironment(distanceMeters);

    ctx.save();

    const animTime = reducedMotion ? 0 : worldTime;

    // 1. Evolving Skylands Sky Backdrop (Dawn -> Neon Storm -> Eclipse)
    this.drawSkyBackdrop(ctx, width, height, animTime, distanceMeters, env, overchargeActive, reducedMotion);

    // 2. Three Parallax Layers (distant peaks, floating ruins, closer crystal spires)
    this.drawParallaxMountains(ctx, width, height, camera.x, animTime, env);
    this.drawParallaxFloatingRuins(ctx, width, height, camera.x, animTime, env);
    this.drawParallaxCrystalSpires(ctx, width, height, camera.x, animTime, env);

    // 3. World-Space Transform
    ctx.save();
    ctx.translate(camera.shakeOffsetX, camera.viewportHeight * 0.5 + camera.shakeOffsetY);
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(-camera.x, -camera.y);

    const viewLeft = camera.getWorldVisibleLeft() - 240;
    const worldVisibleRight = camera.getWorldVisibleRight();
    const viewRight = worldVisibleRight + 240;

    // 4. Platforms (Floating Skylands Islands & Elevated Bridges)
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.x + p.width < viewLeft || p.x > viewRight) continue;
      this.drawPlatform(ctx, p, animTime);
    }

    // 5. Crystals (strictly blue/cyan so collectibles never look like dangers)
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i];
      if (c.collected || c.x < viewLeft || c.x > viewRight) continue;
      this.drawCrystal(ctx, c, animTime, env.crystalGlowScale);
    }

    // 6. Obstacles (warm red/orange + light outlines for dangers; fractured blue/cyan for crystal walls)
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.destroyed || obs.x + obs.width < viewLeft || obs.x > viewRight) continue;
      this.drawObstacle(ctx, obs, animTime);
    }

    // 6b. Rift Weaving Anchors, Suggested Route & Luminous Ribbon
    const weave = data.weaveRender;
    if (weave && weave.zone) {
      this.weaveEffects.renderZone(
        ctx,
        weave.zone,
        weave.state,
        weave.strokePoints,
        weave.completedPathPoints,
        animTime,
        weave.rideProgress,
        weave.completionAlpha,
        weave.failFlashTimer,
        weave.nextExpectedOrder,
        reducedMotion
      );
    }

    const activeTheme = data.avatarTheme ?? getAvatarTheme('volt');
    const activeLineage: LineageId = data.lineageId ?? 'volt';
    const shieldActive = Boolean(data.shieldActive);

    // 7. Dash Afterimages (pooled, suppressed in reduced motion)
    if (!reducedMotion) {
      for (let i = 0; i < unicorn.afterimages.length; i++) {
        const ghost = unicorn.afterimages[i];
        if (!ghost.active) continue;
        ctx.save();
        ctx.globalAlpha = ghost.alpha * 0.45;
        this.drawUnicorn(
          ctx,
          unicorn,
          ghost.x,
          ghost.y,
          worldTime,
          false,
          true,
          ghost.tilt,
          activeTheme,
          1.5,
          activeLineage,
          false
        );
        ctx.restore();
      }
    }

    // 8. Main Character: TiMiLi Unicorn
    ctx.save();
    if (data.invulnerable && Math.floor(worldTime * 20) % 2 === 0) {
      ctx.globalAlpha = 0.65;
    }
    this.drawUnicorn(
      ctx,
      unicorn,
      unicorn.x,
      unicorn.y,
      worldTime,
      overchargeActive,
      false,
      0,
      activeTheme,
      1.5,
      activeLineage,
      shieldActive
    );
    ctx.restore();

    // 9. Particles & Floating Score Popups
    this.drawParticles(ctx, particles, viewLeft, viewRight);
    this.drawFloatingTexts(ctx, particles);

    ctx.restore();

    // 10. Right-Edge Visual Telegraph for upcoming gaps & obstacles
    this.drawRightEdgeTelegraphs(
      ctx,
      width,
      height,
      camera,
      worldVisibleRight,
      platforms,
      obstacles,
      animTime,
      reducedMotion
    );

    // 11. Overcharge Screen Edge Energy Aura
    if (overchargeActive && !reducedMotion) {
      this.drawOverchargeVignette(ctx, width, height, worldTime);
    }

    // 12. Subtle Defeat Impact Flash before Game Over
    const flashAlpha = data.defeatFlashAlpha ?? 0;
    if (flashAlpha > 0.01) {
      ctx.fillStyle = reducedMotion
        ? `rgba(239, 68, 68, ${(flashAlpha * 0.55).toFixed(3)})`
        : `rgba(255, 237, 213, ${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
  }

  private drawSkyBackdrop(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    worldTime: number,
    distanceMeters: number,
    env: SkylandsEnvironment,
    overchargeActive: boolean,
    reducedMotion: boolean
  ): void {
    // Cached 1x256 vertical gradient strip rebuilt only every ~2m of distance change
    if (typeof document !== 'undefined') {
      if (!this.skyStripCanvas) {
        this.skyStripCanvas = document.createElement('canvas');
        this.skyStripCanvas.width = 1;
        this.skyStripCanvas.height = 256;
        this.lastSkyDist = -999;
      }
      if (Math.abs(distanceMeters - this.lastSkyDist) >= 2) {
        this.lastSkyDist = distanceMeters;
        const gctx = this.skyStripCanvas.getContext('2d');
        if (gctx) {
          const grad = gctx.createLinearGradient(0, 0, 0, 256);
          grad.addColorStop(0, env.skyTop);
          grad.addColorStop(0.48, env.skyMid);
          grad.addColorStop(0.84, env.skyHorizon);
          grad.addColorStop(1, env.skyGlow);
          gctx.fillStyle = grad;
          gctx.fillRect(0, 0, 1, 256);
        }
      }
      ctx.drawImage(this.skyStripCanvas, 0, 0, width, height);
    } else {
      ctx.fillStyle = env.skyMid;
      ctx.fillRect(0, 0, width, height);
    }

    if (overchargeActive) {
      ctx.fillStyle = 'rgba(15, 30, 74, 0.22)';
      ctx.fillRect(0, 0, width, height);
    }

    // Eclipse Phase: Subtle Celestial Stars & Violet/Gold Sky Arc
    if (env.celestialAlpha > 0.06) {
      ctx.save();
      for (let i = 0; i < 18; i++) {
        const sx = ((i * 197 + 43) % 1000) * 0.001 * width;
        const sy = ((i * 113 + 29) % 520) * 0.001 * height;
        const twinkle = reducedMotion ? 0.85 : 0.55 + Math.sin(worldTime * 2.4 + i) * 0.35;
        ctx.fillStyle = i % 3 === 0
          ? `rgba(253, 224, 71, ${(env.celestialAlpha * twinkle).toFixed(3)})`
          : `rgba(165, 243, 252, ${(env.celestialAlpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 4 === 0 ? 2.1 : 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Celestial Sun / Storm Core / Eclipsed Corona
    const sunRadius = Math.round(Math.min(width, height) * 0.26);
    const cacheSize = sunRadius * 2;
    const phaseKey = `${env.phase}_${Math.round(env.stormWeight * 10)}_${Math.round(env.eclipseWeight * 10)}`;
    if (
      typeof document !== 'undefined' &&
      (!this.sunCacheCanvas || this.sunCacheSize !== cacheSize || this.sunCachePhaseKey !== phaseKey)
    ) {
      if (!this.sunCacheCanvas) {
        this.sunCacheCanvas = document.createElement('canvas');
      }
      this.sunCacheCanvas.width = cacheSize;
      this.sunCacheCanvas.height = cacheSize;
      this.sunCacheSize = cacheSize;
      this.sunCachePhaseKey = phaseKey;

      const sctx = this.sunCacheCanvas.getContext('2d');
      if (sctx) {
        sctx.clearRect(0, 0, cacheSize, cacheSize);
        const sunGrad = sctx.createRadialGradient(
          sunRadius,
          sunRadius,
          8,
          sunRadius,
          sunRadius,
          sunRadius
        );
        sunGrad.addColorStop(0, env.sunCore);
        sunGrad.addColorStop(0.32, env.sunMid);
        sunGrad.addColorStop(0.72, 'rgba(56, 189, 248, 0.14)');
        sunGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        sctx.fillStyle = sunGrad;
        sctx.fillRect(0, 0, cacheSize, cacheSize);

        // Dark lunar eclipse silhouette disc inside golden-cyan corona
        if (env.celestialAlpha > 0.25) {
          sctx.fillStyle = `rgba(10, 8, 34, ${(0.92 * env.celestialAlpha).toFixed(2)})`;
          sctx.beginPath();
          sctx.arc(sunRadius, sunRadius, sunRadius * 0.27, 0, Math.PI * 2);
          sctx.fill();
          sctx.strokeStyle = `rgba(250, 204, 21, ${(0.75 * env.celestialAlpha).toFixed(2)})`;
          sctx.lineWidth = 2.5;
          sctx.stroke();
        }
      }
    }

    const sunX = width * 0.76;
    const sunY = height * 0.24;
    if (this.sunCacheCanvas) {
      ctx.drawImage(this.sunCacheCanvas, sunX - sunRadius, sunY - sunRadius);
    }

    ctx.save();
    ctx.strokeStyle = env.sunCorona;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(
      sunX,
      sunY,
      sunRadius * 0.65,
      sunRadius * 0.22,
      -0.25 + Math.sin(worldTime * 0.2) * 0.03,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();

    // Neon Storm Phase: Subtle Distant Cyan Lightning Arcs (calm, non-flashing)
    if (env.lightningAlpha > 0.12 && !reducedMotion) {
      const boltCycle = worldTime * 1.45;
      const slot = Math.floor(boltCycle);
      const frac = boltCycle - slot;
      if (frac < 0.22) {
        const fade = Math.sin((frac / 0.22) * Math.PI) * env.lightningAlpha * 0.65;
        const bx = ((slot * 239 + 140) % Math.max(240, Math.floor(width * 0.7))) + width * 0.15;
        const by = height * 0.08;
        ctx.save();
        ctx.strokeStyle = `rgba(103, 232, 249, ${fade.toFixed(3)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - 16, by + 36);
        ctx.lineTo(bx + 8, by + 64);
        ctx.lineTo(bx - 12, by + 112);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawParallaxMountains(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camX: number,
    worldTime: number,
    env: SkylandsEnvironment
  ): void {
    const span = 460;
    const offset = ((camX * 0.08) % span + span) % span;
    const baseY = height * 0.68;

    ctx.fillStyle = env.mountainFill;
    for (let x = -span - offset; x < width + span; x += span) {
      ctx.beginPath();
      ctx.moveTo(x, height);
      ctx.lineTo(x + 90, baseY - 120);
      ctx.lineTo(x + 195, baseY - 40);
      ctx.lineTo(x + 310, baseY - 165);
      ctx.lineTo(x + span, baseY - 25);
      ctx.lineTo(x + span, height);
      ctx.closePath();
      ctx.fill();
    }

    const cloudSpan = 520;
    const cloudOffset = ((camX * 0.12 + worldTime * 14) % cloudSpan + cloudSpan) % cloudSpan;
    ctx.fillStyle = env.cloudFill;
    for (let x = -cloudSpan - cloudOffset; x < width + cloudSpan; x += cloudSpan) {
      const cy = height * 0.26 + Math.sin(x * 0.01) * 28;
      this.drawCloudShape(ctx, x + 80, cy, 1.0);
      this.drawCloudShape(ctx, x + 340, cy + 52, 0.72);
    }
  }

  private drawCloudShape(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.roundRect(-65, -14, 130, 28, 14);
    ctx.arc(-28, -14, 22, 0, Math.PI * 2);
    ctx.arc(8, -20, 28, 0, Math.PI * 2);
    ctx.arc(40, -10, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawParallaxFloatingRuins(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camX: number,
    worldTime: number,
    env: SkylandsEnvironment
  ): void {
    const span = 560;
    const offset = ((camX * 0.24) % span + span) % span;

    for (let i = -1; i < Math.ceil(width / span) + 2; i++) {
      const x = i * span - offset;
      const bob = Math.sin(worldTime * 1.1 + i * 1.7) * 7;
      const y = height * 0.5 + (i % 2 === 0 ? -36 : 18) + bob;

      ctx.fillStyle = env.ruinBody;
      ctx.beginPath();
      ctx.moveTo(x + 40, y);
      ctx.lineTo(x + 210, y);
      ctx.lineTo(x + 170, y + 68);
      ctx.lineTo(x + 122, y + 110);
      ctx.lineTo(x + 76, y + 58);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = env.ruinTrim;
      ctx.fillRect(x + 40, y - 4, 170, 6);

      ctx.fillStyle = env.ruinPillar;
      ctx.fillRect(x + 82, y - 58, 16, 58);
      ctx.fillRect(x + 150, y - 52, 16, 52);
      ctx.fillRect(x + 76, y - 64, 96, 12);

      ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.beginPath();
      ctx.moveTo(x + 118, y);
      ctx.lineTo(x + 126, y - 34);
      ctx.lineTo(x + 135, y);
      ctx.closePath();
      ctx.fill();

      // Lightweight stepped waterfall mist (no per-frame gradient allocation)
      ctx.fillStyle = 'rgba(125, 211, 252, 0.28)';
      ctx.fillRect(x + 180, y + 4, 14, 58);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.12)';
      ctx.fillRect(x + 180, y + 62, 14, 52);
    }
  }

  private drawParallaxCrystalSpires(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camX: number,
    worldTime: number,
    env: SkylandsEnvironment
  ): void {
    const span = 640;
    const offset = ((camX * 0.48) % span + span) % span;

    for (let i = -1; i < Math.ceil(width / span) + 2; i++) {
      const x = i * span - offset + 110;
      const bob = Math.cos(worldTime * 1.4 + i * 2.1) * 9;
      const y = height * 0.64 + (i % 2 === 0 ? 15 : -24) + bob;

      ctx.fillStyle = 'rgba(26, 54, 102, 0.52)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 76, y - 8);
      ctx.lineTo(x + 62, y + 52);
      ctx.lineTo(x + 28, y + 74);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = env.phase === 'eclipse' ? 'rgba(129, 140, 248, 0.32)' : 'rgba(56, 189, 248, 0.32)';
      ctx.beginPath();
      ctx.moveTo(x + 30, y - 4);
      ctx.lineTo(x + 40, y - 34);
      ctx.lineTo(x + 52, y - 5);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, p: Platform, worldTime: number): void {
    if (p.kind === 'elevated_bridge') {
      // Ornate ancient floating sky bridge
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.width, p.height, 8);
      ctx.fill();

      // Top golden-cyan rune deck
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(p.x + 6, p.y, p.width - 12, 5);
      ctx.fillStyle = '#FACC15';
      for (let rx = p.x + 24; rx < p.x + p.width - 24; rx += 42) {
        ctx.fillRect(rx, p.y + 10, 18, 4);
      }
      return;
    }

    // Main Floating Island
    const x = p.x;
    const y = p.y;
    const w = p.width;

    // Sculpted rock underside
    ctx.fillStyle = '#243B61';
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 18);
    ctx.lineTo(x + w - 8, y + 18);
    const segments = Math.max(3, Math.floor(w / 140));
    for (let s = segments; s >= 0; s--) {
      const sx = x + (w * s) / segments;
      const depth = s === 0 || s === segments ? 36 : 85 + ((p.seed * 31 + s * 17) % 70);
      ctx.lineTo(sx, y + depth);
    }
    ctx.closePath();
    ctx.fill();

    // Lighter stone facet shading
    ctx.fillStyle = '#325282';
    ctx.fillRect(x + 6, y + 14, w - 12, 20);

    // Glowing cyan crystal roots beneath island
    const rootCount = Math.max(2, Math.floor(w / 240));
    for (let r = 0; r < rootCount; r++) {
      const rx = x + 90 + r * 220;
      if (rx > x + w - 60) break;
      const pulse = 0.72 + Math.sin(worldTime * 3 + r) * 0.25;
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.beginPath();
      ctx.moveTo(rx - 10, y + 72);
      ctx.lineTo(rx, y + 114);
      ctx.lineTo(rx + 10, y + 72);
      ctx.closePath();
      ctx.fill();
    }

    // Vibrant sky-meadow top turf (layered fills instead of per-frame gradient)
    ctx.fillStyle = '#0369A1';
    ctx.beginPath();
    ctx.roundRect(x, y + 8, w, 14, 6);
    ctx.fill();

    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.roundRect(x, y + 3, w, 12, 6);
    ctx.fill();

    ctx.fillStyle = '#34D399';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 7, 4);
    ctx.fill();

    // Crisp sunlit top highlight line
    ctx.fillStyle = '#A7F3D0';
    ctx.fillRect(x + 8, y + 1, w - 16, 3);

    // Golden rune inlay stripe
    ctx.fillStyle = 'rgba(250, 204, 21, 0.75)';
    for (let gx = x + 44; gx < x + w - 60; gx += 120) {
      ctx.fillRect(gx, y + 24, 28, 4);
    }

    // Warm orange-red hazard rim & bridge posts at island chasm edges so gaps read instantly
    if (p.hasLeftBridgePost) {
      ctx.fillStyle = '#F97316';
      ctx.fillRect(x, y, 10, 20);
      ctx.fillStyle = '#FFF7ED';
      ctx.fillRect(x, y, 3, 18);
      this.drawBridgePost(ctx, x + 12, y);
    }
    if (p.hasRightBridgePost) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.fillRect(x + w - 42, y - 8, 42, 10);
      ctx.fillStyle = '#F97316';
      ctx.fillRect(x + w - 10, y, 10, 22);
      ctx.fillStyle = '#FFF7ED';
      ctx.fillRect(x + w - 3, y, 3, 20);
      this.drawBridgePost(ctx, x + w - 28, y);
    }
  }

  private drawBridgePost(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = '#334155';
    ctx.fillRect(x, y - 24, 14, 24);
    ctx.strokeStyle = '#FFEDD5';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y - 24, 14, 24);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(x - 2, y - 30, 18, 7);
    ctx.fillStyle = '#FDBA74';
    ctx.fillRect(x + 1, y - 28, 12, 3);
  }

  private drawCrystal(
    ctx: CanvasRenderingContext2D,
    c: Crystal,
    worldTime: number,
    glowScale = 1
  ): void {
    const bob = Math.sin(worldTime * 4.2 + c.bobPhase) * 5;
    const cx = c.x;
    const cy = c.y + bob;
    const r = c.radius;
    const isBonus = c.kind === 'gold';

    ctx.save();
    ctx.translate(cx, cy);

    // Strictly blue/cyan halo glow so crystals are never confused with warm dangers
    const haloAlpha = Math.min(0.45, (isBonus ? 0.28 : 0.22) * glowScale);
    ctx.fillStyle = isBonus
      ? `rgba(125, 211, 252, ${haloAlpha.toFixed(2)})`
      : `rgba(34, 211, 238, ${haloAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.6 + (glowScale - 1) * 0.4), 0, Math.PI * 2);
    ctx.fill();

    // Outer silhouette
    ctx.fillStyle = isBonus ? '#075985' : '#0C4A6E';
    ctx.beginPath();
    ctx.moveTo(0, -r - 3);
    ctx.lineTo(r * 0.78 + 2, 0);
    ctx.lineTo(0, r + 3);
    ctx.lineTo(-r * 0.78 - 2, 0);
    ctx.closePath();
    ctx.fill();

    // Inner faceted body (deep sapphire-sky for bonus, bright cyan for standard)
    ctx.fillStyle = isBonus ? '#38BDF8' : '#22D3EE';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.72, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.fill();

    // Crisp light outline on bonus crystals to signify higher value cleanly
    if (isBonus) {
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Bright upper-left highlight facet
    ctx.fillStyle = isBonus ? '#F0F9FF' : '#CFFAFE';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(0, 0);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle, worldTime: number): void {
    const isReinforced = Boolean(obs.reinforced);
    const isChilled = (obs.slowTimer ?? 0) > 0;

    switch (obs.type) {
      case 'spikes': {
        // Warm red/orange danger spikes (or darker thick-outlined armored spikes if reinforced)
        const count = 3;
        const spikeW = obs.width / count;
        ctx.fillStyle = isReinforced ? 'rgba(234, 88, 12, 0.48)' : 'rgba(249, 115, 22, 0.36)';
        ctx.fillRect(obs.x - 4, obs.y - 10, obs.width + 8, 10);

        for (let i = 0; i < count; i++) {
          const sx = obs.x + i * spikeW;
          const tipX = sx + spikeW * 0.5;
          const tipY = obs.y - obs.height + (i === 1 ? -4 : 3);

          // Dark obsidian/crimson base outline
          ctx.fillStyle = isReinforced ? '#18181B' : '#7F1D1D';
          ctx.beginPath();
          ctx.moveTo(sx - 1, obs.y);
          ctx.lineTo(tipX, tipY - 3);
          ctx.lineTo(sx + spikeW + 1, obs.y);
          ctx.closePath();
          ctx.fill();

          // Core body: darker obsidian slate if reinforced, vivid crimson-orange otherwise
          ctx.fillStyle = isReinforced ? '#27272A' : '#EF4444';
          ctx.beginPath();
          ctx.moveTo(sx + 2, obs.y);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(sx + spikeW - 2, obs.y);
          ctx.closePath();
          ctx.fill();

          // Warm orange accent facet
          ctx.fillStyle = isReinforced ? '#EA580C' : '#FB923C';
          ctx.beginPath();
          ctx.moveTo(sx + 3, obs.y);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(tipX, obs.y);
          ctx.closePath();
          ctx.fill();

          // Crisp light outer outline (thicker on reinforced obstacles)
          ctx.strokeStyle = isReinforced ? '#FDBA74' : 'rgba(255, 247, 237, 0.88)';
          ctx.lineWidth = isReinforced ? 3.8 : 1.8;
          ctx.beginPath();
          ctx.moveTo(sx + 1, obs.y);
          ctx.lineTo(tipX, tipY - 1);
          ctx.lineTo(sx + spikeW - 1, obs.y);
          ctx.stroke();
        }
        break;
      }

      case 'floating_rock': {
        const animSpeed = isChilled ? 1.1 : 3.2;
        const bob = Math.sin(worldTime * animSpeed + obs.bobPhase) * (isChilled ? 1.8 : 4);
        const rx = obs.x;
        const ry = obs.y - obs.height + bob;
        const rw = obs.width;
        const rh = obs.height;

        // Warm danger levitation aura beneath
        ctx.fillStyle = 'rgba(249, 115, 22, 0.42)';
        ctx.beginPath();
        ctx.ellipse(rx + rw * 0.5, ry + rh + 6, rw * 0.46, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        // Outer warm-orange hazard rim + crisp light edge
        ctx.fillStyle = '#2A1228';
        ctx.beginPath();
        ctx.roundRect(rx, ry, rw, rh, 14);
        ctx.fill();
        ctx.strokeStyle = '#FFEDD5';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Inner volcanic slate
        ctx.fillStyle = '#4A2538';
        ctx.beginPath();
        ctx.roundRect(rx + 4, ry + 4, rw - 8, rh - 8, 11);
        ctx.fill();

        // Glowing red-orange warning rune
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(rx + rw * 0.34, ry + rh * 0.5);
        ctx.lineTo(rx + rw * 0.5, ry + rh * 0.24);
        ctx.lineTo(rx + rw * 0.66, ry + rh * 0.5);
        ctx.lineTo(rx + rw * 0.5, ry + rh * 0.76);
        ctx.closePath();
        ctx.stroke();
        break;
      }

      case 'energy_barrier': {
        const topY = obs.y - obs.height;
        const pulseRate = isChilled ? 3 : 10;
        const pulse = 0.72 + Math.sin(worldTime * pulseRate + obs.bobPhase) * 0.28;

        // Warm hazard glow halo
        ctx.fillStyle = isReinforced ? 'rgba(234, 88, 12, 0.34)' : 'rgba(239, 68, 68, 0.26)';
        ctx.fillRect(obs.x - 5, topY - 5, obs.width + 10, obs.height + 5);

        // Heavy dark-iron base pylon
        ctx.fillStyle = isReinforced ? '#09090B' : '#1E293B';
        ctx.fillRect(obs.x - (isReinforced ? 2 : 0), obs.y - 18, obs.width + (isReinforced ? 4 : 0), 18);
        ctx.fillStyle = '#F97316';
        ctx.fillRect(obs.x + 4, obs.y - 14, obs.width - 8, 5);

        if (isReinforced) {
          // Darker obsidian armored barrier with thick high-contrast orange/cream border
          ctx.fillStyle = '#18181B';
          ctx.beginPath();
          ctx.roundRect(obs.x + 3, topY, obs.width - 6, obs.height - 14, 8);
          ctx.fill();
          ctx.strokeStyle = '#FDBA74';
          ctx.lineWidth = 4;
          ctx.stroke();

          // Glowing magma core stripe + iron cross-plates
          ctx.fillStyle = `rgba(249, 115, 22, ${(pulse * 0.92).toFixed(3)})`;
          ctx.fillRect(obs.x + obs.width * 0.5 - 4, topY + 8, 8, obs.height - 26);

          ctx.fillStyle = '#3F3F46';
          ctx.fillRect(obs.x + 1, topY + obs.height * 0.32, obs.width - 2, 7);
          ctx.fillRect(obs.x + 1, topY + obs.height * 0.62, obs.width - 2, 7);
        } else {
          // Standard crackling red-orange energy column
          ctx.fillStyle = `rgba(239, 68, 68, ${(pulse * 0.9).toFixed(3)})`;
          ctx.beginPath();
          ctx.roundRect(obs.x + 6, topY, obs.width - 12, obs.height - 14, 8);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 237, 213, 0.88)';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          ctx.fillStyle = '#FFF7ED';
          ctx.fillRect(obs.x + obs.width * 0.5 - 3, topY + 6, 6, obs.height - 24);
        }

        // Top orange-red emitter orb
        ctx.fillStyle = isReinforced ? '#EA580C' : '#F97316';
        ctx.beginPath();
        ctx.arc(obs.x + obs.width * 0.5, topY + 4, isReinforced ? 11 : 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFF7ED';
        ctx.lineWidth = isReinforced ? 2.4 : 1.6;
        ctx.stroke();
        break;
      }

      case 'crystal_wall': {
        // Destructible weak crystal wall (cool blue/cyan shards + bright dash chevron)
        const topY = obs.y - obs.height;
        const cx = obs.x + obs.width * 0.5;

        // Subtle cyan aura indicating dash-breakable target
        ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.fillRect(obs.x - 6, topY - 4, obs.width + 12, obs.height + 4);

        // Tall crystal column
        ctx.fillStyle = '#0369A1';
        ctx.beginPath();
        ctx.moveTo(obs.x, obs.y);
        ctx.lineTo(obs.x + 5, topY + 20);
        ctx.lineTo(cx, topY);
        ctx.lineTo(obs.x + obs.width - 5, topY + 18);
        ctx.lineTo(obs.x + obs.width, obs.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Bright translucent cyan face
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(obs.x + 5, obs.y);
        ctx.lineTo(obs.x + 8, topY + 24);
        ctx.lineTo(cx, topY + 6);
        ctx.lineTo(obs.x + obs.width - 8, topY + 22);
        ctx.lineTo(obs.x + obs.width - 5, obs.y);
        ctx.closePath();
        ctx.fill();

        // Cool white fracture lines
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(obs.x + 10, topY + 42);
        ctx.lineTo(cx + 4, topY + 64);
        ctx.lineTo(obs.x + 14, topY + 92);
        ctx.lineTo(cx + 6, topY + 118);
        ctx.stroke();

        // Dash chevron glyph at center
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(cx - 8, topY + obs.height * 0.5 - 8);
        ctx.lineTo(cx + 4, topY + obs.height * 0.5);
        ctx.lineTo(cx - 8, topY + obs.height * 0.5 + 8);
        ctx.stroke();
        break;
      }
    }

    // Cryo Frost Chill overlay when slowed by Cryo's Frost Dash
    if (isChilled) {
      const topY = obs.y - obs.height;
      ctx.save();
      ctx.strokeStyle = '#BAE6FD';
      ctx.fillStyle = 'rgba(125, 211, 252, 0.28)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(obs.x - 4, topY - 4, obs.width + 8, obs.height + 6, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawRightEdgeTelegraphs(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camera: Camera,
    worldVisibleRight: number,
    platforms: Platform[],
    obstacles: Obstacle[],
    worldTime: number,
    reducedMotion: boolean
  ): void {
    const leadMin = worldVisibleRight - 8;
    const leadMax = worldVisibleRight + 260;
    const pulse = reducedMotion ? 0.9 : 0.6 + Math.abs(Math.sin(worldTime * 11)) * 0.4;
    let shown = 0;

    // Telegraph upcoming gaps
    for (let i = 0; i < platforms.length && shown < 2; i++) {
      const p = platforms[i];
      if (!p.hasRightBridgePost) continue;
      const edgeX = p.x + p.width;
      if (edgeX >= leadMin && edgeX <= leadMax) {
        const sy = Math.max(88, Math.min(height - 110, camera.worldToScreenY(p.y - 24)));
        this.drawTelegraphBadge(ctx, width - 22, sy, pulse, true);
        shown++;
      }
    }

    // Telegraph upcoming obstacles (floating rocks, barriers, crystal walls, spikes)
    for (let i = 0; i < obstacles.length && shown < 2; i++) {
      const obs = obstacles[i];
      if (obs.destroyed) continue;
      if (obs.x >= leadMin && obs.x <= leadMax) {
        const midY = obs.y - obs.height * 0.5;
        const sy = Math.max(88, Math.min(height - 110, camera.worldToScreenY(midY)));
        this.drawTelegraphBadge(ctx, width - 22, sy, pulse, obs.type !== 'crystal_wall');
        shown++;
      }
    }
  }

  private drawTelegraphBadge(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    alpha: number,
    isDanger: boolean
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);

    ctx.fillStyle = isDanger ? '#EF4444' : '#0284C7';
    ctx.strokeStyle = '#FFF7ED';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(13, 0);
    ctx.lineTo(0, 13);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Exclamation mark
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-1.5, -7, 3, 8);
    ctx.fillRect(-1.5, 3, 3, 3);
    ctx.restore();
  }

  drawUnicorn(
    ctx: CanvasRenderingContext2D,
    u: Unicorn,
    x: number,
    y: number,
    worldTime: number,
    overchargeActive: boolean,
    isGhost: boolean,
    ghostTilt: number,
    theme: AvatarTheme = getAvatarTheme('volt'),
    scaleMultiplier = 1.5,
    lineageId: LineageId = 'volt',
    shieldActive = false
  ): void {
    const state = u.getAnimState(overchargeActive);

    ctx.save();
    ctx.translate(x, y);
    if (scaleMultiplier !== 1) {
      ctx.scale(scaleMultiplier, scaleMultiplier);
    }

    // Ground shadow anchored right at feet (y = 0)
    if (!isGhost && u.grounded && !u.defeated) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 1.5, 30 * u.squashX, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Overcharge radiant electric aura (cached offscreen canvas -> zero per-frame gradient allocation)
    if (overchargeActive && !isGhost) {
      if (typeof document !== 'undefined') {
        if (!this.overchargeAuraCanvas) {
          this.overchargeAuraCanvas = document.createElement('canvas');
          this.overchargeAuraCanvas.width = 128;
          this.overchargeAuraCanvas.height = 128;
          const actx = this.overchargeAuraCanvas.getContext('2d');
          if (actx) {
            const aura = actx.createRadialGradient(64, 64, 10, 64, 64, 62);
            aura.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
            aura.addColorStop(0.55, 'rgba(56, 189, 248, 0.35)');
            aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
            actx.fillStyle = aura;
            actx.fillRect(0, 0, 128, 128);
          }
        }
        const auraR = 56 + Math.sin(worldTime * 18) * 5;
        ctx.drawImage(this.overchargeAuraCanvas, -auraR, -30 - auraR, auraR * 2, auraR * 2);
      }
    }

    // Magma Ember Shield passive aura (survives 1 hit per run)
    if (shieldActive && !isGhost && !u.defeated) {
      const pulse = 0.55 + Math.sin(worldTime * 7) * 0.18;
      ctx.save();
      ctx.fillStyle = `rgba(249, 115, 22, ${(pulse * 0.22).toFixed(3)})`;
      ctx.strokeStyle = `rgba(251, 146, 60, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(2, -29, 44, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Orbiting ember specks
      for (let e = 0; e < 3; e++) {
        const ang = worldTime * 3.5 + (e * Math.PI * 2) / 3;
        const ex = 2 + Math.cos(ang) * 44;
        const ey = -29 + Math.sin(ang) * 32;
        ctx.fillStyle = '#FDBA74';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Apply center-body transform with exact hoof contact at y = 0 (no floating, no sinking)
    ctx.translate(0, -29.5);
    if (u.spinAngle > 0 && !isGhost) {
      ctx.rotate(u.spinAngle);
    } else if (state === 'dashing' || ghostTilt !== 0) {
      ctx.rotate(0.14 + ghostTilt);
      ctx.scale(1.14, 0.88);
    } else if (state === 'jumping') {
      const jumpTilt = Math.max(-0.24, Math.min(0.24, u.vy * 0.00032));
      ctx.rotate(jumpTilt);
    } else if (state === 'gameover') {
      ctx.rotate(-0.35);
    }

    ctx.scale(u.squashX, u.squashY);

    // Gallop bounce
    const bounce =
      state === 'running' || state === 'overcharge'
        ? Math.abs(Math.sin(u.runCycle)) * -4.2
        : 0;
    ctx.translate(0, bounce);

    const bodyBlue = isGhost
      ? theme.bodyHighlight
      : overchargeActive
      ? theme.bodyHighlight
      : theme.bodyPrimary;
    const bodyDark = isGhost ? theme.bodyPrimary : theme.bodyDark;
    const bodyBelly = theme.bodyHighlight;
    const goldColor = overchargeActive ? '#FEF08A' : theme.armorAccent;
    const cyanEnergy = theme.manePrimary;
    const maneDeep = isGhost ? theme.manePrimary : theme.maneSecondary;
    const hoofEnergy = theme.hoofEnergy;

    // Flowing Dynamic Tail (behind body)
    const tailWave = Math.sin(worldTime * 13 + u.runCycle * 0.6) * (state === 'dashing' ? 4 : 7);
    ctx.fillStyle = isGhost ? cyanEnergy : theme.manePrimary;
    ctx.beginPath();
    ctx.moveTo(-24, -4);
    ctx.quadraticCurveTo(-48, -14 + tailWave, -60, 2 + tailWave * 0.8);
    ctx.quadraticCurveTo(-44, 14 + tailWave * 0.5, -24, 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = goldColor;
    ctx.beginPath();
    ctx.moveTo(-25, -1);
    ctx.quadraticCurveTo(-44, -6 + tailWave * 0.7, -52, 4 + tailWave * 0.6);
    ctx.quadraticCurveTo(-38, 9, -24, 4);
    ctx.closePath();
    ctx.fill();

    // Articulated Thigh + Knee angles by animation state
    let backHipA = 0;
    let backKneeA = 0;
    let backHipB = 0;
    let backKneeB = 0;
    let frontHipA = 0;
    let frontKneeA = 0;
    let frontHipB = 0;
    let frontKneeB = 0;

    if (state === 'running' || state === 'overcharge') {
      const s1 = Math.sin(u.runCycle);
      const s2 = Math.sin(u.runCycle + 1.05);
      const f1 = Math.sin(u.runCycle + Math.PI);
      const f2 = Math.sin(u.runCycle + Math.PI + 0.95);
      backHipA = s1 * 0.62;
      backKneeA = Math.max(0, -s1) * 0.75 + 0.15;
      backHipB = s2 * 0.62;
      backKneeB = Math.max(0, -s2) * 0.75 + 0.15;
      frontHipA = f1 * 0.68;
      frontKneeA = Math.max(0, f1) * -0.7 - 0.15;
      frontHipB = f2 * 0.68;
      frontKneeB = Math.max(0, f2) * -0.7 - 0.15;
    } else if (state === 'jumping') {
      const rising = u.vy < 0;
      backHipA = rising ? 0.58 : 0.35;
      backKneeA = rising ? 0.55 : 0.25;
      backHipB = rising ? 0.72 : 0.45;
      backKneeB = rising ? 0.5 : 0.2;
      frontHipA = rising ? -0.68 : -0.38;
      frontKneeA = rising ? -0.82 : -0.35;
      frontHipB = rising ? -0.52 : -0.25;
      frontKneeB = rising ? -0.72 : -0.25;
    } else if (state === 'doubleJump') {
      // Compact tucked spin pose
      backHipA = 0.78;
      backKneeA = 0.95;
      backHipB = 0.85;
      backKneeB = 0.95;
      frontHipA = -0.85;
      frontKneeA = -1.05;
      frontHipB = -0.75;
      frontKneeB = -0.95;
    } else if (state === 'dashing') {
      // Full aerodynamic gallop stretch
      backHipA = 1.05;
      backKneeA = 0.22;
      backHipB = 0.92;
      backKneeB = 0.28;
      frontHipA = -1.02;
      frontKneeA = -0.18;
      frontHipB = -0.88;
      frontKneeB = -0.24;
    } else if (state === 'landing') {
      // Cushion bend absorbing landing impact
      backHipA = 0.38;
      backKneeA = 0.65;
      backHipB = -0.18;
      backKneeB = 0.45;
      frontHipA = -0.34;
      frontKneeA = -0.55;
      frontHipB = 0.22;
      frontKneeB = -0.45;
    } else if (state === 'gameover') {
      backHipA = 0.4;
      backKneeA = 0.35;
      backHipB = -0.3;
      backKneeB = 0.2;
      frontHipA = 0.2;
      frontKneeA = -0.3;
      frontHipB = -0.45;
      frontKneeB = -0.4;
    }

    // Back-side legs (darker)
    this.drawLeg(ctx, -16, 9, backHipB, backKneeB, bodyDark, goldColor, hoofEnergy);
    this.drawLeg(ctx, 14, 9, frontHipB, frontKneeB, bodyDark, goldColor, hoofEnergy);

    // Muscular Torso
    ctx.fillStyle = bodyBlue;
    ctx.beginPath();
    ctx.ellipse(0, 2, 26, 15, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Belly highlight / shading
    ctx.fillStyle = bodyBelly;
    ctx.beginPath();
    ctx.ellipse(2, -3, 21, 8, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Metallic Saddle / Chest Armor
    ctx.fillStyle = goldColor;
    ctx.beginPath();
    ctx.moveTo(10, -10);
    ctx.quadraticCurveTo(25, -4, 24, 10);
    ctx.lineTo(13, 12);
    ctx.quadraticCurveTo(10, 2, 10, -10);
    ctx.closePath();
    ctx.fill();

    // Front-side legs (brighter)
    this.drawLeg(ctx, -18, 10, backHipA, backKneeA, bodyBlue, goldColor, hoofEnergy);
    this.drawLeg(ctx, 16, 10, frontHipA, frontKneeA, bodyBlue, goldColor, hoofEnergy);

    // Curved Heroic Neck (smooth Bezier silhouettes)
    ctx.fillStyle = bodyBlue;
    ctx.beginPath();
    ctx.moveTo(11, -3);
    ctx.quadraticCurveTo(16, -15, 22, -25);
    ctx.lineTo(32, -21);
    ctx.quadraticCurveTo(28, -7, 23, 7);
    ctx.closePath();
    ctx.fill();

    // Dynamic Electric Mane (multi-wave locks synced to motion)
    const maneWave = Math.cos(worldTime * 15 + u.runCycle * 0.4) * (state === 'dashing' ? 2.5 : 4.2);
    ctx.fillStyle = cyanEnergy;
    ctx.beginPath();
    ctx.moveTo(20, -25);
    ctx.quadraticCurveTo(4, -25 + maneWave, 0, -12 + maneWave * 0.6);
    ctx.quadraticCurveTo(9, -11, 16, -10);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = maneDeep;
    ctx.beginPath();
    ctx.moveTo(17, -18);
    ctx.quadraticCurveTo(3, -14 - maneWave * 0.5, 3, -3);
    ctx.lineTo(15, -2);
    ctx.closePath();
    ctx.fill();

    // Sculpted Head & Muzzle
    ctx.save();
    ctx.translate(27, -23);
    ctx.rotate(state === 'dashing' ? 0.16 : state === 'landing' ? 0.08 : -0.06);

    // Expressive Ear (sweeps back slightly while dashing)
    ctx.fillStyle = bodyDark;
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(state === 'dashing' ? -13 : -10, state === 'dashing' ? -17 : -19);
    ctx.lineTo(-1, -11);
    ctx.closePath();
    ctx.fill();

    // Head shape
    ctx.fillStyle = bodyBlue;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.quadraticCurveTo(2, -13, 14, -4);
    ctx.quadraticCurveTo(19, 1, 16, 6);
    ctx.quadraticCurveTo(4, 9, -8, 4);
    ctx.closePath();
    ctx.fill();

    // Armor Cheek Plate
    ctx.fillStyle = goldColor;
    ctx.beginPath();
    ctx.moveTo(-7, -3);
    ctx.lineTo(2, -4);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 3);
    ctx.closePath();
    ctx.fill();

    // Glowing Horn with Lineage Effect
    const hornGlow = overchargeActive || state === 'dashing' ? 1 : 0.86;
    const hornRgb = overchargeActive ? '253, 224, 71' : theme.hornColor;
    ctx.fillStyle = `rgba(${hornRgb}, ${hornGlow})`;
    ctx.beginPath();
    ctx.moveTo(3, -8);
    ctx.lineTo(25, -27);
    ctx.lineTo(9, -3);
    ctx.closePath();
    ctx.fill();

    // Lineage-distinct horn tip aura (drawn in Canvas code, zero allocations)
    if (!isGhost) {
      const tipR = state === 'dashing' || overchargeActive ? 4.8 : 2.8;
      if (lineageId === 'magma') {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.45)';
        ctx.beginPath();
        ctx.arc(24, -26, tipR + 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (lineageId === 'cryo') {
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(24, -26 - tipR - 2.5);
        ctx.lineTo(24 + tipR + 2.5, -26);
        ctx.lineTo(24, -26 + tipR + 2.5);
        ctx.lineTo(24 - tipR - 2.5, -26);
        ctx.closePath();
        ctx.stroke();
      } else if (lineageId === 'aether') {
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(24, -26, tipR + 3, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(21, -29);
        ctx.lineTo(27, -23);
        ctx.stroke();
      }

      ctx.fillStyle = overchargeActive ? '#FFFFFF' : theme.hornTip;
      ctx.beginPath();
      ctx.arc(24, -26, tipR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expressive Animated Eye
    if (!isGhost) {
      if (state === 'gameover') {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(1, -4);
        ctx.lineTo(6, -1);
        ctx.moveTo(6, -4);
        ctx.lineTo(1, -1);
        ctx.stroke();
      } else if (u.isBlinking) {
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(1, -3);
        ctx.lineTo(7, -3);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(4, -3, 3.6, 2.8, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = overchargeActive ? '#FACC15' : theme.eyeIris;
        ctx.beginPath();
        ctx.arc(5, -3, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(5.4, -3, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    ctx.restore();
  }

  private drawLeg(
    ctx: CanvasRenderingContext2D,
    hipX: number,
    hipY: number,
    upperAngle: number,
    kneeAngle: number,
    legColor: string,
    armorColor: string,
    hoofEnergy: string
  ): void {
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(upperAngle);

    // Upper thigh segment
    ctx.fillStyle = legColor;
    ctx.beginPath();
    ctx.roundRect(-4.2, 0, 8.4, 10, 3);
    ctx.fill();

    // Knee joint & articulated lower shin
    ctx.translate(0, 8);
    ctx.rotate(kneeAngle);

    ctx.fillStyle = legColor;
    ctx.beginPath();
    ctx.roundRect(-3.6, -1, 7.2, 10, 2.5);
    ctx.fill();

    // Golden leg bracer
    ctx.fillStyle = armorColor;
    ctx.fillRect(-4.2, 1.5, 8.4, 4.5);

    // Glowing rounded hoof
    ctx.fillStyle = hoofEnergy;
    ctx.beginPath();
    ctx.roundRect(-4.4, 7.5, 8.8, 5, 2.5);
    ctx.fill();

    ctx.restore();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    particles: ParticleSystem,
    viewLeft: number,
    viewRight: number
  ): void {
    for (let i = 0; i < particles.particles.length; i++) {
      const p = particles.particles[i];
      if (!p.active || p.x < viewLeft || p.x > viewRight) continue;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));

      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.additive) {
        ctx.globalCompositeOperation = 'lighter';
      }
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'shard') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'spark') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 1.4, -1.5, p.size * 2.8, 3);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, particles: ParticleSystem): void {
    for (let i = 0; i < particles.floatingTexts.length; i++) {
      const t = particles.floatingTexts[i];
      if (!t.active) continue;
      const alpha = Math.max(0, Math.min(1, t.life / t.maxLife));

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(18 * t.scale)}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }

  private drawOverchargeVignette(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    worldTime: number
  ): void {
    const pulse = 0.2 + Math.sin(worldTime * 14) * 0.08;
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.32,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.68
    );
    grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    grad.addColorStop(0.75, `rgba(56, 189, 248, ${pulse * 0.45})`);
    grad.addColorStop(1, `rgba(250, 204, 21, ${pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }
}
