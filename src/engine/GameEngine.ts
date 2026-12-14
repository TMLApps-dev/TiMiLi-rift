import { getAvatarTheme, type AvatarTheme, type AvatarThemeId } from '../customization/avatarThemes';
import {
  getLineageConfig,
  type LineageConfig,
  type LineageId,
} from '../customization/lineages';
import type { Crystal } from '../entities/Crystal';
import type { Obstacle } from '../entities/Obstacle';
import type { Platform } from '../entities/Platform';
import { Unicorn } from '../entities/Unicorn';
import type { GameSettings } from '../storage/SaveManager';
import { ComboSystem } from '../systems/ComboSystem';
import { DifficultySystem } from '../systems/DifficultySystem';
import {
  OVERCHARGE_MAGNET_RADIUS,
  OverchargeSystem,
} from '../systems/OverchargeSystem';
import { ScoreSystem } from '../systems/ScoreSystem';
import { AudioManager } from './AudioManager';
import { Camera } from './Camera';
import { resolveEntityCollisions } from './Collision';
import type { GamePhase, HudSnapshot, RunSummary } from './GameState';
import { InputManager } from './InputManager';
import { ObstacleSpawner } from './ObstacleSpawner';
import { ParticleSystem } from './ParticleSystem';
import { stepUnicornPhysics } from './Physics';
import { Renderer } from './Renderer';
import { RiftZoneManager } from '../weaving/RiftZoneManager';
import { WeaveController } from '../weaving/WeaveController';
import { WeaveEffects } from '../weaving/WeaveEffects';
import type { WeaveRewardSummary } from '../weaving/WeaveTypes';

const FIXED_DT = 1 / 60;
const MAX_FRAME_DT = 0.05;

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRunStarted?: () => void;
  onRunComplete: (summary: Omit<RunSummary, 'isNewRecord'>) => boolean;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  readonly unicorn = new Unicorn();
  readonly camera = new Camera();
  readonly particles = new ParticleSystem();
  readonly renderer = new Renderer();
  readonly spawner = new ObstacleSpawner();
  readonly scoreSystem = new ScoreSystem();
  readonly comboSystem = new ComboSystem();
  readonly overchargeSystem = new OverchargeSystem();
  readonly difficultySystem = new DifficultySystem();
  readonly audio: AudioManager;
  readonly input: InputManager;
  readonly riftManager = new RiftZoneManager();
  readonly weaveEffects = new WeaveEffects();
  readonly weaveController: WeaveController;

  private platforms: Platform[] = [];
  private obstacles: Obstacle[] = [];
  private crystals: Crystal[] = [];

  private phase: GamePhase = 'title';
  private worldTime = 0;
  private runActiveSeconds = 0;
  private hitstopTimer = 0;
  private defeatPendingTimer = 0;
  private defeatFlashAlpha = 0;
  private shieldRemaining = 0;
  private invulnTimer = 0;
  private frostSlowTimer = 0;
  private lastDrawTickSoundTime = 0;
  private lastDrawSparkleTime = 0;
  private runSummary: RunSummary | null = null;
  private settings: GameSettings;
  private avatarTheme: AvatarTheme;
  private lineage: LineageConfig;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private hudEmitAccum = 0;
  private disposed = false;

  private viewportCssWidth = 1280;
  private viewportCssHeight = 720;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    container: HTMLElement,
    initialSoundEnabled: boolean,
    initialSettings: GameSettings,
    initialAvatarTheme: AvatarThemeId,
    initialLineage: LineageId,
    callbacks: EngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.container = container;
    this.callbacks = callbacks;
    this.settings = { ...initialSettings };
    this.avatarTheme = getAvatarTheme(initialAvatarTheme);
    this.lineage = getLineageConfig(initialLineage);

    this.audio = new AudioManager(initialSoundEnabled);
    this.input = new InputManager(() => this.audio.unlock());
    this.weaveController = new WeaveController(this.camera, {
      isWeavingActive: () =>
        this.phase === 'playing' &&
        !this.unicorn.defeated &&
        this.riftManager.isWeavingInputActive(),
      onUnlockAudio: () => this.audio.unlock(),
      onStrokeStart: (pt) => this.handleWeaveStrokeStart(pt),
      onStrokeMove: (pt) => this.handleWeaveStrokeMove(pt),
      onStrokeEnd: (pt, interrupted) => this.handleWeaveStrokeEnd(pt, interrupted),
    });
    this.input.attach(container);
    this.weaveController.attach(container);

    this.setupResize();
    this.setupVisibilityPause();
    this.initTitleShowcase();
    this.syncBodyState();
    this.emitHudSnapshot();

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private handleVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') {
      this.audio.suspend();
      if (this.phase === 'playing' && !this.unicorn.defeated) {
        this.pause();
      }
    }
  };

  private handlePageHide = (): void => {
    this.audio.suspend();
    if (this.phase === 'playing' && !this.unicorn.defeated) {
      this.pause();
    }
  };

  private setupVisibilityPause(): void {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', this.handlePageHide);
    }
  }

  private setupResize(): void {
    this.handleResize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.handleResize();
      });
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this.handleResize);
    }
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const cssW = Math.max(320, Math.floor(rect.width || window.innerWidth));
    const cssH = Math.max(320, Math.floor(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.viewportCssWidth = cssW;
    this.viewportCssHeight = cssH;

    this.canvas.width = Math.floor(cssW * dpr);
    this.canvas.height = Math.floor(cssH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.camera.resize(cssW, cssH);
    this.camera.snapTo(this.unicorn.x, this.unicorn.y);
  };

  setSoundEnabled(enabled: boolean): void {
    this.audio.setEnabled(enabled);
  }

  updateSettings(settings: GameSettings): void {
    this.settings = { ...settings };
  }

  setAvatarTheme(themeId: AvatarThemeId): void {
    this.avatarTheme = getAvatarTheme(themeId);
    this.needsStaticRedraw = true;
  }

  setAvatarCustomization(lineageId: LineageId, themeId: AvatarThemeId): void {
    this.lineage = getLineageConfig(lineageId);
    this.avatarTheme = getAvatarTheme(themeId);
    if (this.phase === 'title' || this.phase === 'ready') {
      this.shieldRemaining = this.lineage.passive.hitsShieldPerRun;
    }
    this.needsStaticRedraw = true;
    this.emitHudSnapshot();
  }

  getPhase(): GamePhase {
    return this.phase;
  }

  unlockAudio(): void {
    this.audio.unlock();
  }

  enterReady(): void {
    this.audio.unlock();
    this.resetRunEntities();
    this.phase = 'ready';
    this.input.clearQueued();
    this.syncBodyState();
    this.emitHudSnapshot();
  }

  startPlaying(fromUserGesture = false): void {
    if (fromUserGesture) {
      this.audio.unlock();
    }
    if (this.phase !== 'ready') {
      this.resetRunEntities();
    }
    this.runActiveSeconds = 0;
    this.phase = 'playing';
    this.input.clearQueued();
    this.syncBodyState();
    this.emitHudSnapshot();
    this.callbacks.onRunStarted?.();
  }

  pause(): void {
    if (this.phase !== 'playing' || this.unicorn.defeated) return;
    this.phase = 'paused';
    this.audio.resetPulse();
    this.input.clearQueued();
    this.riftManager.cancelActiveGestureForPause();
    this.weaveController.clearPointer();
    this.syncBodyState();
    this.emitHudSnapshot();
  }

  resume(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.phase = 'playing';
    this.input.clearQueued();
    this.lastTimestamp = performance.now();
    this.accumulator = 0;
    this.syncBodyState();
    this.emitHudSnapshot();
  }

  restart(): void {
    this.audio.unlock();
    this.audio.resetPulse();
    this.resetRunEntities();
    this.runActiveSeconds = 0;
    this.phase = 'playing';
    this.input.clearQueued();
    this.lastTimestamp = performance.now();
    this.accumulator = 0;
    this.syncBodyState();
    this.emitHudSnapshot();
    this.callbacks.onRunStarted?.();
  }

  returnToMenu(): void {
    this.audio.resetPulse();
    this.initTitleShowcase();
    this.phase = 'title';
    this.input.clearQueued();
    this.syncBodyState();
    this.emitHudSnapshot();
  }

  triggerDash(): void {
    if (this.phase === 'playing') {
      this.input.triggerDashFromButton();
    }
  }

  triggerJump(): void {
    if (this.phase === 'playing') {
      this.input.triggerJumpFromAction();
    } else if (this.phase === 'ready') {
      this.startPlaying();
    }
  }

  private initTitleShowcase(): void {
    this.resetRunEntities();
    // Clear obstacles on starter showcase so Volt trots endlessly on safe islands
    this.obstacles.length = 0;
  }

  private resetRunEntities(): void {
    this.unicorn.reset(0, 0);
    this.particles.reset();
    this.scoreSystem.reset();
    this.comboSystem.reset();
    this.overchargeSystem.reset();
    this.riftManager.reset();
    this.weaveController.clearPointer();
    this.input.setWeavingModeActive(false);
    this.hitstopTimer = 0;
    this.defeatPendingTimer = 0;
    this.defeatFlashAlpha = 0;
    this.shieldRemaining = this.lineage.passive.hitsShieldPerRun;
    this.invulnTimer = 0;
    this.frostSlowTimer = 0;
    this.lastDrawTickSoundTime = 0;
    this.lastDrawSparkleTime = 0;
    this.runSummary = null;

    let skipStarterAhead = false;
    if (typeof window !== 'undefined') {
      try {
        const delayParam = new URLSearchParams(window.location.search).get('riftDelay');
        if (delayParam !== null) {
          const parsed = Number(delayParam);
          if (Number.isFinite(parsed) && parsed >= 0) {
            this.riftManager.setCooldownForTest(parsed);
            skipStarterAhead = true;
          }
        }
      } catch {
        // Ignore query parse failures
      }
    }

    const starter = this.spawner.createStarterWorld();
    this.platforms = starter.platforms;
    this.obstacles = starter.obstacles;
    this.crystals = starter.crystals;

    if (!skipStarterAhead) {
      const diff = this.difficultySystem.getState(0, 0, 0);
      const ahead = this.spawner.ensureAhead(this.unicorn.x + 2200, diff);
      this.platforms.push(...ahead.platforms);
      this.obstacles.push(...ahead.obstacles);
      this.crystals.push(...ahead.crystals);
    }

    this.camera.snapTo(this.unicorn.x, this.unicorn.y);
  }

  private needsStaticRedraw = true;

  private loop = (timestamp: number): void => {
    if (this.disposed) return;

    const rawDt = Math.max(0, (timestamp - this.lastTimestamp) / 1000);
    this.lastTimestamp = timestamp;
    const clampedDt = Math.min(rawDt, MAX_FRAME_DT);

    if (this.phase !== 'paused') {
      this.accumulator += clampedDt;
      while (this.accumulator >= FIXED_DT) {
        this.fixedUpdate(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }

      this.hudEmitAccum += clampedDt;
      const hudInterval = !this.unicorn.isDashReady() ? 0.032 : 0.065;
      if (this.hudEmitAccum >= hudInterval) {
        this.hudEmitAccum = 0;
        this.emitHudSnapshot();
      }
      this.needsStaticRedraw = true;
    }

    if (this.phase !== 'paused' || this.needsStaticRedraw) {
      this.needsStaticRedraw = false;
      const activeZone = this.riftManager.getActiveZone();
      this.renderer.render(this.ctx, this.viewportCssWidth, this.viewportCssHeight, {
        camera: this.camera,
        unicorn: this.unicorn,
        platforms: this.platforms,
        obstacles: this.obstacles,
        crystals: this.crystals,
        particles: this.particles,
        worldTime: this.worldTime,
        distanceMeters: this.phase === 'title' ? 0 : this.scoreSystem.getDistanceMeters(),
        overchargeActive: this.overchargeSystem.isActive(),
        overchargeRatio: this.overchargeSystem.getChargeRatio(),
        defeatFlashAlpha: this.defeatFlashAlpha,
        reducedMotion: this.settings.reducedMotion,
        avatarTheme: this.avatarTheme,
        lineageId: this.lineage.id,
        shieldActive: this.shieldRemaining > 0,
        invulnerable: this.invulnTimer > 0,
        weaveRender: activeZone
          ? {
              zone: activeZone,
              state: this.riftManager.getState(),
              strokePoints: this.riftManager.getStrokePoints(),
              completedPathPoints: this.riftManager.activePath.getPoints(),
              rideProgress: this.riftManager.weavePhysics.getProgressRatio(
                this.riftManager.activePath
              ),
              completionAlpha: this.riftManager.getCompletionFadeAlpha(),
              failFlashTimer: this.riftManager.getRetryFlashTimer(),
              nextExpectedOrder: this.riftManager.anchorSystem.getNextExpectedOrder(activeZone),
            }
          : undefined,
      });
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private fixedUpdate(dt: number): void {
    const actions = this.input.consumeActions();

    // Global pause toggle
    if (actions.pauseToggle) {
      if (this.phase === 'playing' && !this.unicorn.defeated) {
        this.pause();
        return;
      } else if (this.phase === 'paused') {
        this.resume();
        return;
      }
    }

    if (this.phase === 'ready' && actions.startAction) {
      this.startPlaying(true);
      return;
    }

    this.worldTime += dt;
    this.camera.updateShake(dt, this.settings.screenShake && !this.settings.reducedMotion);

    // Hitstop pauses simulation physics briefly for crunchy impacts while keeping particles alive
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.particles.update(dt);
      return;
    }

    // Showcase mode in 'title' or 'ready' (auto-runs safely on flat ground)
    if (this.phase === 'title' || this.phase === 'ready') {
      this.updateShowcase(dt);
      return;
    }

    if (this.phase !== 'playing') {
      this.particles.update(dt);
      return;
    }

    // Handle defeat slow-motion & flash before Game Over modal
    if (this.unicorn.defeated) {
      const slowDt = dt * 0.38;
      this.defeatFlashAlpha = Math.max(0, this.defeatFlashAlpha - dt * 1.45);
      stepUnicornPhysics(this.unicorn, {
        dt: slowDt,
        baseSpeed: 0,
        overchargeActive: false,
        jumpTriggered: false,
        dashTriggered: false,
        platforms: [],
      });
      this.particles.update(slowDt);
      this.defeatPendingTimer -= dt;
      if (this.defeatPendingTimer <= 0) {
        this.defeatFlashAlpha = 0;
        this.finalizeGameOver();
      }
      return;
    }

    // Active Gameplay Simulation
    const difficulty = this.difficultySystem.getState(
      this.scoreSystem.getDistanceMeters(),
      this.scoreSystem.getScore(),
      this.runActiveSeconds
    );

    // Advance Rift Weaving state machine (ticks in real dt so weave countdown is crisp)
    const riftEvents = this.riftManager.update(
      dt,
      this.unicorn,
      difficulty.baseSpeed,
      this.obstacles,
      this.worldTime
    );

    if (riftEvents.enteredWarning) {
      this.audio.play('riftWarning');
      this.emitHudSnapshot();
    }
    if (riftEvents.enteredWeaving) {
      this.input.setWeavingModeActive(true);
      this.emitHudSnapshot();
    }
    if (riftEvents.emergedWithSafeHop) {
      this.input.setWeavingModeActive(false);
      this.weaveController.clearPointer();
      this.audio.play('weaveFail');
      this.particles.spawnRing(this.unicorn.x, this.unicorn.y - 38, '#FB7185', 28);
      this.emitHudSnapshot();
    }
    if (riftEvents.completedRift && riftEvents.reward) {
      this.input.setWeavingModeActive(false);
      this.applyWeaveReward(riftEvents.reward);
      this.emitHudSnapshot();
    }

    const timeDilation = this.riftManager.getTimeDilation();
    const simDt = dt * timeDilation;
    if (!this.riftManager.isWeavingInputActive()) {
      this.runActiveSeconds += dt;
    }

    // Overcharge update (slowed cleanly during time dilation so players don't lose buff while weaving)
    const ocTick = this.overchargeSystem.update(simDt);
    if (ocTick.ended) {
      this.audio.play('overchargeEnd');
      this.emitHudSnapshot();
    }
    const overchargeActive = this.overchargeSystem.isActive();

    // Combo window & temporary timers update
    this.comboSystem.update(simDt);
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - simDt);
    }
    if (this.frostSlowTimer > 0) {
      this.frostSlowTimer = Math.max(0, this.frostSlowTimer - simDt);
    }

    // Subtle speed-reactive rhythmic audio pulse during active gameplay
    if (!this.riftManager.isWeavingInputActive()) {
      this.audio.tickPulse(dt, difficulty.level, overchargeActive, this.settings.reducedMotion);
    }

    let phys = {
      jumped: false,
      doubleJumped: false,
      dashed: false,
      landed: false,
      fellInGap: false,
      dx: 0,
    };

    if (this.riftManager.isUnicornPathFollowing()) {
      // Unicorn smoothly glides along the completed magical ribbon (WeavePhysics stepped inside riftManager.update)
      this.scoreSystem.addDistance(Math.max(0, this.unicorn.vx * dt));
      this.particles.spawnLineageTrail(
        this.unicorn.x - 18,
        this.unicorn.y - 34,
        this.lineage.trailStyle,
        ['#22D3EE', '#FDE047', '#FFFFFF'],
        this.settings.reducedMotion
      );
    } else {
      // Normal running / slowed Rift Threshold glide physics
      phys = stepUnicornPhysics(this.unicorn, {
        dt: simDt,
        baseSpeed: difficulty.baseSpeed,
        overchargeActive,
        jumpTriggered: this.riftManager.isWeavingInputActive() ? false : actions.jump,
        dashTriggered: this.riftManager.isWeavingInputActive() ? false : actions.dash,
        platforms: this.platforms,
        dashSpeedMultiplier: this.lineage.dash.speedMultiplier,
        doubleJumpGlideGravityFactor: this.lineage.passive.doubleJumpGlideGravityFactor,
      });

      // Gently hold the unicorn at the Rift Threshold while player finishes weaving so it never walks into danger
      const activeZone = this.riftManager.getActiveZone();
      if (this.riftManager.isWeavingInputActive() && activeZone) {
        const thresholdX = activeZone.entryX - 18;
        if (this.unicorn.x > thresholdX) {
          this.unicorn.x = thresholdX;
        }
      }

      this.scoreSystem.addDistance(phys.dx);
    }

    if (phys.jumped) {
      this.audio.play('jump');
      this.particles.spawnBurst(this.unicorn.x, this.unicorn.y, 7, ['#38BDF8', '#E0F2FE'], {
        speedMin: 50,
        speedMax: 140,
        gravity: 240,
        reducedMotion: this.settings.reducedMotion,
      });
    }
    if (phys.doubleJumped) {
      this.audio.play('doubleJump');
      this.particles.spawnRing(this.unicorn.x, this.unicorn.y - 10, this.lineage.accentColor, 16);
      this.particles.spawnBurst(
        this.unicorn.x,
        this.unicorn.y - 10,
        12,
        [...this.lineage.trailColors],
        {
          speedMin: 70,
          speedMax: 210,
          gravity: 160,
          shape: 'spark',
          additive: true,
          reducedMotion: this.settings.reducedMotion,
        }
      );
    }
    if (phys.dashed) {
      this.audio.play('dash');
      this.emitHudSnapshot();
      this.camera.addTrauma(0.22);
      this.particles.spawnRing(this.unicorn.x, this.unicorn.y - 40, this.lineage.accentColor, 26);
      this.particles.spawnBurst(
        this.unicorn.x - 22,
        this.unicorn.y - 40,
        14,
        [...this.lineage.trailColors],
        {
          speedMin: 110,
          speedMax: 290,
          gravity: 40,
          shape: 'spark',
          additive: true,
          reducedMotion: this.settings.reducedMotion,
        }
      );

      // Data-driven frost slow on nearby upcoming obstacles
      const slowDuration = this.lineage.dash.slowNearbyObstaclesSeconds;
      if (slowDuration > 0) {
        this.frostSlowTimer = slowDuration;
        const slowMinX = this.unicorn.x - 20;
        const slowMaxX = this.unicorn.x + 760;
        for (let i = 0; i < this.obstacles.length; i++) {
          const obs = this.obstacles[i];
          if (obs.destroyed) continue;
          if (obs.x + obs.width >= slowMinX && obs.x <= slowMaxX) {
            obs.slowTimer = slowDuration;
            this.particles.spawnRing(
              obs.x + obs.width * 0.5,
              obs.y - obs.height * 0.5,
              '#BAE6FD',
              22
            );
          }
        }
      }
    }
    if (phys.landed) {
      this.audio.play('land');
      this.particles.spawnBurst(this.unicorn.x, this.unicorn.y, 6, ['#67E8F9', '#A7F3D0'], {
        speedMin: 40,
        speedMax: 120,
        gravity: 280,
        sizeMin: 2,
        sizeMax: 5,
        reducedMotion: this.settings.reducedMotion,
      });
    }

    // Update chilled obstacles (Cryo Frost Dash slows nearby obstacle approach safely)
    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];
      if (obs.destroyed || !obs.slowTimer || obs.slowTimer <= 0) continue;
      obs.slowTimer = Math.max(0, obs.slowTimer - dt);

      const driftDx = difficulty.baseSpeed * 0.32 * dt;
      let maxAllowedX = obs.x + driftDx;

      // Never drift past a supporting platform edge into a gap
      if (obs.type !== 'floating_rock') {
        for (let pIdx = 0; pIdx < this.platforms.length; pIdx++) {
          const plat = this.platforms[pIdx];
          if (
            plat.kind === 'main_island' &&
            obs.x >= plat.x - 10 &&
            obs.x + obs.width <= plat.x + plat.width + 10
          ) {
            maxAllowedX = Math.min(maxAllowedX, plat.x + plat.width - obs.width - 36);
            break;
          }
        }
      }

      // Never pile onto the next obstacle ahead
      for (let j = 0; j < this.obstacles.length; j++) {
        const other = this.obstacles[j];
        if (other.destroyed || other.id === obs.id || other.x <= obs.x) continue;
        maxAllowedX = Math.min(maxAllowedX, other.x - obs.width - 150);
      }

      if (maxAllowedX > obs.x) {
        obs.x = maxAllowedX;
      }
    }

    // Continuous lineage dash / overcharge / ground trails (pooled)
    if (this.unicorn.isDashing || overchargeActive) {
      this.particles.spawnLineageTrail(
        this.unicorn.x - 24,
        this.unicorn.y - 38,
        this.lineage.trailStyle,
        overchargeActive ? ['#7DD3FC', '#FDE047', '#FFFFFF'] : this.lineage.trailColors,
        this.settings.reducedMotion
      );
    } else if (this.unicorn.grounded && Math.random() < 0.35) {
      this.particles.spawnLineageTrail(
        this.unicorn.x - 16,
        this.unicorn.y - 5,
        this.lineage.trailStyle,
        this.lineage.trailColors,
        this.settings.reducedMotion
      );
    }

    // Data-driven crystal magnet (Overcharge 230px vs Volt passive radius)
    const magnetRadius = overchargeActive
      ? OVERCHARGE_MAGNET_RADIUS
      : this.lineage.passive.crystalMagnetRadius;
    if (magnetRadius > 0) {
      const targetX = this.unicorn.x;
      const targetY = this.unicorn.y - 38;
      const maxDistSq = magnetRadius * magnetRadius;
      const pullSpeed = overchargeActive ? 620 : 340;
      for (let i = 0; i < this.crystals.length; i++) {
        const c = this.crystals[i];
        if (c.collected) continue;
        const dx = targetX - c.x;
        const dy = targetY - c.y;
        const dSq = dx * dx + dy * dy;
        if (dSq < maxDistSq && dSq > 4) {
          const dist = Math.sqrt(dSq);
          const pull = pullSpeed * dt;
          c.x += (dx / dist) * pull;
          c.y += (dy / dist) * pull;
        }
      }
    }

    // Collisions driven by lineage dash & shield traits (safe from hazards while following woven ribbon)
    const collisions = resolveEntityCollisions(
      this.unicorn,
      this.crystals,
      this.obstacles,
      overchargeActive,
      {
        dashPickupPaddingBonus: this.lineage.dash.dashPickupPaddingBonus,
        breaksReinforcedObstacles: this.lineage.dash.breaksReinforcedObstacles,
        invulnerable:
          this.invulnTimer > 0 ||
          this.riftManager.isUnicornPathFollowing() ||
          this.riftManager.isWeavingInputActive(),
      }
    );

    for (let i = 0; i < collisions.collectedCrystals.length; i++) {
      const crystal = collisions.collectedCrystals[i];
      const dashBonusCombo = this.unicorn.isDashing
        ? this.lineage.dash.comboPerCrystalDuringDash
        : 0;
      const comboRes = this.comboSystem.registerCollection(
        this.lineage.passive.comboWindowSeconds,
        dashBonusCombo
      );
      const earned = this.scoreSystem.addCrystal(
        crystal.shardValue,
        crystal.basePoints,
        comboRes.multiplier,
        overchargeActive
      );
      const activatedOvercharge = this.overchargeSystem.addCharge(crystal.overchargeValue);

      this.audio.play('crystal', comboRes.multiplier);
      if (comboRes.multiplierIncreased) {
        this.audio.play('comboUp', comboRes.multiplier);
        this.particles.spawnFloatingText(
          this.unicorn.x + 36,
          this.unicorn.y - 115,
          `COMBO x${comboRes.multiplier}!`,
          dashBonusCombo > 0 ? '#E879F9' : '#67E8F9',
          1.25
        );
      } else {
        this.particles.spawnFloatingText(
          crystal.x,
          crystal.y - 16,
          `+${earned}`,
          crystal.kind === 'gold' ? '#E0F2FE' : '#67E8F9',
          1.0
        );
      }

      if (this.unicorn.isDashing) {
        this.camera.addTrauma(0.18);
        this.particles.spawnRing(crystal.x, crystal.y, this.lineage.accentColor, 18);
      }

      this.particles.spawnBurst(
        crystal.x,
        crystal.y,
        (this.unicorn.isDashing ? 12 : 8) + comboRes.multiplier * 2,
        crystal.kind === 'gold'
          ? ['#38BDF8', '#E0F2FE', '#FFFFFF']
          : ['#22D3EE', '#67E8F9', '#FFFFFF'],
        {
          speedMin: 80,
          speedMax: (this.unicorn.isDashing ? 290 : 230) + comboRes.multiplier * 22,
          shape: 'shard',
          additive: true,
          reducedMotion: this.settings.reducedMotion,
        }
      );

      if (activatedOvercharge) {
        this.audio.play('overchargeStart');
        this.camera.addTrauma(0.42);
        this.hitstopTimer = 0.04;
        this.particles.spawnRing(this.unicorn.x, this.unicorn.y - 40, '#7DD3FC', 32);
        this.emitHudSnapshot();
      }
    }

    for (let i = 0; i < collisions.smashedObstacles.length; i++) {
      const obs = collisions.smashedObstacles[i];
      const earned = this.scoreSystem.addSmashBonus(this.comboSystem.getMultiplier());
      this.audio.play('shatter');
      this.camera.addTrauma(0.46);
      this.hitstopTimer = 0.045;
      const smashColor = obs.reinforced ? '#F97316' : '#67E8F9';
      this.particles.spawnRing(
        obs.x + obs.width * 0.5,
        obs.y - obs.height * 0.5,
        smashColor,
        26
      );
      this.particles.spawnBurst(
        obs.x + obs.width * 0.5,
        obs.y - obs.height * 0.5,
        20,
        obs.reinforced
          ? ['#F97316', '#FDBA74', '#FFF7ED', '#EA580C']
          : ['#38BDF8', '#BAE6FD', '#FFFFFF', '#0EA5E9'],
        {
          speedMin: 120,
          speedMax: 360,
          sizeMin: 5,
          sizeMax: 11,
          shape: 'shard',
          additive: true,
          reducedMotion: this.settings.reducedMotion,
        }
      );
      this.particles.spawnFloatingText(
        obs.x + obs.width * 0.5,
        obs.y - obs.height - 10,
        `+${earned}`,
        smashColor,
        1.25
      );
    }

    // Magma Ember Shield absorbs 1 obstacle hit cleanly per run (gaps still end run)
    if (collisions.fatalObstacle && !phys.fellInGap && this.shieldRemaining > 0) {
      const obs = collisions.fatalObstacle;
      this.shieldRemaining -= 1;
      obs.destroyed = true;
      this.invulnTimer = 0.75;
      this.hitstopTimer = 0.05;
      this.camera.addTrauma(0.45);
      this.audio.play('shatter');
      this.particles.spawnRing(this.unicorn.x, this.unicorn.y - 42, '#F97316', 34);
      this.particles.spawnBurst(
        this.unicorn.x,
        this.unicorn.y - 42,
        18,
        ['#F97316', '#FDBA74', '#FFFFFF', '#EF4444'],
        {
          speedMin: 120,
          speedMax: 340,
          shape: 'spark',
          additive: true,
          reducedMotion: this.settings.reducedMotion,
        }
      );
      this.emitHudSnapshot();
    } else if (collisions.fatalObstacle || phys.fellInGap) {
      this.triggerDefeat(phys.fellInGap);
      return;
    }

    // Procedural world streaming & Rift Zone scheduling
    this.camera.follow(this.unicorn.x, this.unicorn.y, dt);
    const spawnTargetX = this.camera.getWorldVisibleRight() + 900;
    if (spawnTargetX > this.getFrontierX()) {
      if (this.riftManager.shouldScheduleNextRiftZone()) {
        const segment = this.riftManager.spawnRiftZoneSegment(
          Math.max(this.getFrontierX(), this.spawner.getFrontierX()),
          this.runActiveSeconds
        );
        this.platforms.push(...segment.platforms);
        this.obstacles.push(...segment.obstacles);
        this.crystals.push(...segment.crystals);
        this.spawner.advanceFrontierTo(segment.endFrontierX);
      } else {
        const next = this.spawner.ensureAhead(spawnTargetX, difficulty);
        this.platforms.push(...next.platforms);
        this.obstacles.push(...next.obstacles);
        this.crystals.push(...next.crystals);
      }
    }

    this.pruneBehindCamera();
    this.particles.update(dt);
  }

  private handleWeaveStrokeStart(pt: { x: number; y: number }): void {
    const res = this.riftManager.beginStroke(pt, this.unicorn, this.worldTime);
    if (res.activatedAnchorOrder !== null) {
      this.audio.play('anchorActivate', res.activatedAnchorOrder);
      this.vibrate(14);
      const zone = this.riftManager.getActiveZone();
      const anchor = zone?.anchors.find((a) => a.order === res.activatedAnchorOrder);
      if (zone && anchor) {
        this.weaveEffects.emitAnchorActivatedBurst(
          this.particles,
          anchor,
          zone.theme,
          this.settings.reducedMotion
        );
      }
    } else if (res.failed) {
      this.audio.play('weaveFail');
    }
    this.emitHudSnapshot();
  }

  private handleWeaveStrokeMove(pt: { x: number; y: number }): void {
    const diff = this.difficultySystem.getState(
      this.scoreSystem.getDistanceMeters(),
      this.scoreSystem.getScore(),
      this.runActiveSeconds
    );
    const res = this.riftManager.extendStroke(
      pt,
      this.unicorn,
      diff.baseSpeed,
      this.worldTime
    );
    if (res.addedPoint) {
      if (this.worldTime - this.lastDrawTickSoundTime >= 0.095) {
        this.lastDrawTickSoundTime = this.worldTime;
        this.audio.play('weaveDrawTick');
      }
      const zone = this.riftManager.getActiveZone();
      if (zone && this.worldTime - this.lastDrawSparkleTime >= 0.04) {
        this.lastDrawSparkleTime = this.worldTime;
        this.weaveEffects.emitDrawSparkle(
          this.particles,
          pt.x,
          pt.y,
          zone.theme,
          this.settings.reducedMotion
        );
      }
    }
    if (res.activatedAnchorOrder !== null) {
      this.audio.play('anchorActivate', res.activatedAnchorOrder);
      this.vibrate(14);
      const zone = this.riftManager.getActiveZone();
      const anchor = zone?.anchors.find((a) => a.order === res.activatedAnchorOrder);
      if (zone && anchor) {
        this.weaveEffects.emitAnchorActivatedBurst(
          this.particles,
          anchor,
          zone.theme,
          this.settings.reducedMotion
        );
      }
    }
    if (res.failed) {
      this.audio.play('weaveFail');
    } else if (res.completed) {
      this.onWeavePathActivated();
    }
    if (res.activatedAnchorOrder !== null || res.failed || res.completed) {
      this.emitHudSnapshot();
    }
  }

  private handleWeaveStrokeEnd(pt: { x: number; y: number } | null, interrupted: boolean): void {
    const diff = this.difficultySystem.getState(
      this.scoreSystem.getDistanceMeters(),
      this.scoreSystem.getScore(),
      this.runActiveSeconds
    );
    const res = this.riftManager.endStroke(pt, this.unicorn, diff.baseSpeed, interrupted);
    if (res.completed) {
      this.onWeavePathActivated();
    } else if (res.failed) {
      this.audio.play('weaveFail');
    }
    this.emitHudSnapshot();
  }

  private onWeavePathActivated(): void {
    this.audio.play('weaveSuccess');
    this.vibrate(24);
    this.camera.addTrauma(0.22);
    const zone = this.riftManager.getActiveZone();
    if (zone) {
      this.weaveEffects.emitCompletionBurst(this.particles, zone, this.settings.reducedMotion);
    }
  }

  private applyWeaveReward(reward: WeaveRewardSummary): void {
    let comboMult = this.comboSystem.getMultiplier();
    if (reward.comboBoost > 0) {
      const cRes = this.comboSystem.registerCollection(
        this.lineage.passive.comboWindowSeconds,
        reward.comboBoost
      );
      comboMult = cRes.multiplier;
      if (cRes.multiplierIncreased) {
        this.audio.play('comboUp', comboMult);
      }
    }
    const earned = this.scoreSystem.addRiftWeaveBonus(reward.scoreBonus, reward.crystalBonus);
    this.overchargeSystem.addCharge(reward.crystalBonus * 4);
    this.vibrate([16, 28, 20]);
    this.particles.spawnFloatingText(
      this.unicorn.x + 28,
      this.unicorn.y - 105,
      `+${earned}`,
      '#FDE047',
      1.3
    );
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.settings.screenShake || this.settings.reducedMotion) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore vibration permission/unsupported errors
    }
  }

  private updateShowcase(dt: number): void {
    const speed = 260;
    const dx = speed * dt;
    this.unicorn.x += dx;
    this.unicorn.y = 0;
    this.unicorn.grounded = true;
    this.unicorn.tickVisualTimers(dt, dx);

    if (Math.random() < 0.28) {
      this.particles.spawnLineageTrail(
        this.unicorn.x - 14,
        this.unicorn.y - 4,
        this.lineage.trailStyle,
        this.lineage.trailColors,
        this.settings.reducedMotion
      );
    }

    this.camera.follow(this.unicorn.x, this.unicorn.y, dt);
    const lastPlat = this.platforms[this.platforms.length - 1];
    const targetRight = this.camera.getWorldVisibleRight() + 900;
    if (!lastPlat || lastPlat.x + lastPlat.width < targetRight) {
      const startX = lastPlat ? lastPlat.x + lastPlat.width : 0;
      this.platforms.push({
        id: Date.now() + Math.floor(Math.random() * 10000),
        kind: 'main_island',
        x: startX,
        y: 0,
        width: 900,
        height: 120,
        hasLeftBridgePost: false,
        hasRightBridgePost: false,
        seed: Math.floor(startX),
      });
    }
    this.pruneBehindCamera();
    this.particles.update(dt);
  }

  private triggerDefeat(fellInGap: boolean): void {
    this.unicorn.triggerDefeat();
    this.audio.play('collision');
    this.camera.addTrauma(0.65);
    this.hitstopTimer = fellInGap ? 0 : 0.06;
    this.defeatPendingTimer = fellInGap ? 0.36 : 0.55;
    this.defeatFlashAlpha = this.settings.reducedMotion ? 0.24 : 0.58;

    if (!fellInGap) {
      this.particles.spawnBurst(
        this.unicorn.x,
        this.unicorn.y - 36,
        18,
        ['#EF4444', '#F97316', '#FFF7ED'],
        {
          speedMin: 100,
          speedMax: 320,
          shape: 'shard',
          reducedMotion: this.settings.reducedMotion,
        }
      );
    }
  }

  private finalizeGameOver(): void {
    if (this.phase === 'gameover') return;
    this.phase = 'gameover';
    this.audio.resetPulse();
    this.audio.play('gameOver');

    this.riftManager.abortForGameOver();
    this.weaveController.clearPointer();
    this.input.setWeavingModeActive(false);

    const snapshotSummary = {
      score: this.scoreSystem.getScore(),
      distance: this.scoreSystem.getDistanceMeters(),
      shards: this.scoreSystem.getShards(),
      maxCombo: this.comboSystem.getMaxMultiplier(),
      durationMs: Math.round(this.runActiveSeconds * 1000),
      riftsRestored: this.riftManager.getRiftsCompletedThisRun(),
    };
    const isNewRecord = this.callbacks.onRunComplete(snapshotSummary);
    this.runSummary = {
      ...snapshotSummary,
      isNewRecord,
    };

    this.syncBodyState();
    this.emitHudSnapshot();
  }

  private getFrontierX(): number {
    if (this.platforms.length === 0) return 0;
    let maxRight = 0;
    for (let i = 0; i < this.platforms.length; i++) {
      const right = this.platforms[i].x + this.platforms[i].width;
      if (right > maxRight) maxRight = right;
    }
    return maxRight;
  }

  private pruneBehindCamera(): void {
    const cutoff = this.camera.getWorldVisibleLeft() - 450;

    let pw = 0;
    for (let i = 0; i < this.platforms.length; i++) {
      const p = this.platforms[i];
      if (p.x + p.width >= cutoff) {
        this.platforms[pw++] = p;
      }
    }
    this.platforms.length = pw;

    let ow = 0;
    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i];
      if (!o.destroyed && o.x + o.width >= cutoff) {
        this.obstacles[ow++] = o;
      }
    }
    this.obstacles.length = ow;

    let cw = 0;
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      if (!c.collected && c.x + c.radius >= cutoff) {
        this.crystals[cw++] = c;
      }
    }
    this.crystals.length = cw;
  }

  private syncBodyState(): void {
    this.input.setGameplayInputEnabled(this.phase === 'playing' || this.phase === 'ready');
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.phase;
    }
  }

  private emitHudSnapshot(): void {
    const score = this.scoreSystem.getScore();
    const distance = this.scoreSystem.getDistanceMeters();
    const diff = this.difficultySystem.getState(distance, score, this.runActiveSeconds);
    const weave = this.riftManager.getHudState();

    const snapshot: HudSnapshot = {
      phase: this.phase,
      score,
      distance,
      shards: this.scoreSystem.getShards(),
      comboMultiplier: this.comboSystem.getMultiplier(),
      comboTimerRatio: this.comboSystem.getTimerRatio(
        this.lineage.passive.comboWindowSeconds
      ),
      overchargeRatio: this.overchargeSystem.getChargeRatio(),
      overchargeActive: this.overchargeSystem.isActive(),
      overchargeTimeRemaining: this.overchargeSystem.getTimeRemaining(),
      dashCooldownRatio: this.unicorn.getDashCooldownRatio(),
      dashReady: this.unicorn.isDashReady(),
      speedLevel: diff.level,
      lineageId: this.lineage.id,
      shieldRemaining: this.shieldRemaining,
      frostSlowActive: this.frostSlowTimer > 0,
      weave,
      runSummary: this.runSummary,
    };

    if (typeof document !== 'undefined') {
      document.body.dataset.score = String(snapshot.score);
      document.body.dataset.shards = String(snapshot.shards);
      document.body.dataset.combo = String(snapshot.comboMultiplier);
      document.body.dataset.weave = weave.state;
      const activeZone = this.riftManager.getActiveZone();
      if (weave.state === 'WEAVING_MODE' && activeZone) {
        const pts = [
          activeZone.startPoint,
          ...activeZone.anchors,
          activeZone.finishPoint,
        ].map((p) => ({
          x: Math.round(this.camera.worldToScreenX(p.x)),
          y: Math.round(this.camera.worldToScreenY(p.y)),
        }));
        document.body.dataset.weaveAnchors = JSON.stringify(pts);
      } else {
        delete document.body.dataset.weaveAnchors;
      }
    }

    this.callbacks.onHudUpdate(snapshot);
  }

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    } else {
      window.removeEventListener('resize', this.handleResize);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.handlePageHide);
    }
    this.input.detach();
    this.weaveController.detach();
    this.audio.dispose();
  }
}
