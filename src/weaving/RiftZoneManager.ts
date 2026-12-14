import type { Crystal, CrystalKind } from '../entities/Crystal';
import type { Obstacle } from '../entities/Obstacle';
import type { Platform } from '../entities/Platform';
import type { Unicorn } from '../entities/Unicorn';
import { AnchorSystem } from './AnchorSystem';
import { WeavePath } from './WeavePath';
import { WeavePhysics } from './WeavePhysics';
import {
  WEAVE_CONFIG,
  type GeneratedRiftSegment,
  type RiftAnchor,
  type RiftPatternType,
  type RiftZone,
  type WeaveHudState,
  type WeavePoint,
  type WeaveRewardSummary,
  type WeaveState,
} from './WeaveTypes';

export interface RiftManagerTickEvents {
  stateChanged: boolean;
  enteredWarning: boolean;
  enteredWeaving: boolean;
  enteredFollowing: boolean;
  completedRift: boolean;
  failedAttempt: boolean;
  activatedAnchorOrder: number | null;
  emergedWithSafeHop: boolean;
  reward: WeaveRewardSummary | null;
}

const PATTERN_ROTATION: readonly RiftPatternType[] = ['bridge', 'spiral', 'star'];

export class RiftZoneManager {
  readonly anchorSystem = new AnchorSystem();
  readonly activePath = new WeavePath();
  readonly weavePhysics = new WeavePhysics();

  private state: WeaveState = 'NORMAL_RUN';
  private activeZone: RiftZone | null = null;
  private queuedZone: RiftZone | null = null;

  private strokePoints: WeavePoint[] = [];
  private isDrawing = false;
  private retryTimer = 0;
  private completionTimer = 0;
  private warningTimer = 0;
  private cooldownTimer: number = WEAVE_CONFIG.firstZoneDelaySeconds;

  private riftsSpawnedRun = 0;
  private riftsCompletedRun = 0;
  private failedAttemptsOnZone = 0;
  private lastRewardScore = 0;
  private feedbackKind: 'none' | 'success' | 'retry' = 'none';
  private nextZoneId = 1;
  private nextEntityId = 900000;

  reset(): void {
    this.state = 'NORMAL_RUN';
    this.activeZone = null;
    this.queuedZone = null;
    this.activePath.clear();
    this.strokePoints.length = 0;
    this.isDrawing = false;
    this.retryTimer = 0;
    this.completionTimer = 0;
    this.warningTimer = 0;
    this.cooldownTimer = WEAVE_CONFIG.firstZoneDelaySeconds;
    this.riftsSpawnedRun = 0;
    this.riftsCompletedRun = 0;
    this.failedAttemptsOnZone = 0;
    this.lastRewardScore = 0;
    this.feedbackKind = 'none';
  }

  setCooldownForTest(seconds: number): void {
    this.cooldownTimer = Math.max(0, seconds);
  }

  getState(): WeaveState {
    return this.state;
  }

  getActiveZone(): RiftZone | null {
    return this.activeZone;
  }

  getQueuedZone(): RiftZone | null {
    return this.queuedZone;
  }

  getStrokePoints(): readonly WeavePoint[] {
    return this.strokePoints;
  }

  getRiftsCompletedThisRun(): number {
    return this.riftsCompletedRun;
  }

  getCompletionFadeAlpha(): number {
    if (this.state !== 'RIFT_COMPLETION') return 1;
    return Math.max(0, Math.min(1, this.completionTimer / WEAVE_CONFIG.completionDisplaySeconds));
  }

  getRetryFlashTimer(): number {
    return this.state === 'FAILED_WEAVE' || this.state === 'INTERRUPTED_INPUT'
      ? this.retryTimer
      : 0;
  }

  isWeavingInputActive(): boolean {
    return (
      this.state === 'WEAVING_MODE' ||
      this.state === 'FAILED_WEAVE' ||
      this.state === 'INTERRUPTED_INPUT'
    );
  }

  isUnicornPathFollowing(): boolean {
    return this.state === 'UNICORN_PATH_FOLLOWING' || this.state === 'PATH_VALIDATION';
  }

  shouldScheduleNextRiftZone(): boolean {
    return (
      this.state === 'NORMAL_RUN' &&
      this.activeZone === null &&
      this.queuedZone === null &&
      this.cooldownTimer <= 0
    );
  }

  getTimeDilation(): number {
    if (
      this.state === 'WEAVING_MODE' ||
      this.state === 'FAILED_WEAVE' ||
      this.state === 'INTERRUPTED_INPUT'
    ) {
      return WEAVE_CONFIG.slowMotionTimeScale;
    }
    return 1;
  }

  /**
   * Generates a complete Rift Zone world segment starting at `startFrontierX`.
   * Kept well inside a single portrait phone width (~480 world px challenge span)
   * so all 3-4 anchors stay clearly visible on 360x800 and desktop screens.
   */
  spawnRiftZoneSegment(
    startFrontierX: number,
    runActiveSeconds: number,
    rng: () => number = Math.random
  ): GeneratedRiftSegment {
    const pattern = PATTERN_ROTATION[this.riftsSpawnedRun % PATTERN_ROTATION.length];
    this.riftsSpawnedRun += 1;

    // Progressive difficulty scaling across the run
    const tier =
      this.riftsCompletedRun >= 3 || runActiveSeconds >= 105
        ? 2
        : this.riftsCompletedRun >= 1 || runActiveSeconds >= 45
        ? 1
        : 0;

    const anchorRadius = tier === 0 ? 54 : tier === 1 ? 48 : 44;
    const anchorCount = tier === 2 && pattern !== 'bridge' ? 4 : 3;
    const timeLimitSeconds = tier === 0 ? 7.0 : tier === 1 ? 5.8 : 5.0;

    const platforms: Platform[] = [];
    const obstacles: Obstacle[] = [];
    const crystals: Crystal[] = [];
    const obstacleIds: number[] = [];
    const bonusCrystalIds: number[] = [];

    // Safe flat entry runway so the player enters Weaving Mode smoothly
    const preRunwayWidth = 340;
    const entryX = startFrontierX + preRunwayWidth;
    const challengeSpan = pattern === 'bridge' ? 390 : 415;
    const exitX = entryX + challengeSpan;
    const postRunwayWidth = 420;

    const theme: RiftZone['theme'] =
      pattern === 'bridge' ? 'turquoise' : pattern === 'spiral' ? 'gold' : 'star';

    const anchors: RiftAnchor[] = [];
    const startPoint: WeavePoint = { x: entryX + 18, y: -42 };
    const finishPoint: WeavePoint = { x: exitX - 18, y: -42 };

    if (pattern === 'bridge') {
      const gapStart = entryX + 26;
      const gapEnd = exitX - 26;

      platforms.push({
        id: this.nextEntityId++,
        kind: 'main_island',
        x: startFrontierX,
        y: 0,
        width: gapStart - startFrontierX,
        height: 120,
        hasLeftBridgePost: false,
        hasRightBridgePost: true,
        seed: 500 + this.nextZoneId,
      });

      platforms.push({
        id: this.nextEntityId++,
        kind: 'main_island',
        x: gapEnd,
        y: 0,
        width: exitX - gapEnd + postRunwayWidth,
        height: 120,
        hasLeftBridgePost: true,
        hasRightBridgePost: false,
        seed: 600 + this.nextZoneId,
      });

      const midY = tier === 0 ? -98 : -118;
      anchors.push(
        this.makeAnchor(1, entryX + 115, -74, anchorRadius),
        this.makeAnchor(2, (entryX + exitX) * 0.5, midY, anchorRadius),
        this.makeAnchor(3, exitX - 115, -74, anchorRadius)
      );

      for (let i = 0; i < 4; i++) {
        const t = i / 3;
        const cx = entryX + 95 + t * (challengeSpan - 190);
        const arcLift = Math.sin(t * Math.PI) * 58;
        const c = this.makeCrystal(cx, -58 - arcLift, i === 1 || i === 2 ? 'gold' : 'cyan');
        crystals.push(c);
        bonusCrystalIds.push(c.id);
      }
    } else if (pattern === 'spiral') {
      platforms.push({
        id: this.nextEntityId++,
        kind: 'main_island',
        x: startFrontierX,
        y: 0,
        width: preRunwayWidth + challengeSpan + postRunwayWidth,
        height: 120,
        hasLeftBridgePost: false,
        hasRightBridgePost: false,
        seed: 700 + this.nextZoneId,
      });

      // Hazard cluster on the ground right inside the Spiral Zone
      const midX = (entryX + exitX) * 0.5;
      const barrierA: Obstacle = {
        id: this.nextEntityId++,
        type: 'energy_barrier',
        x: midX - 88,
        y: 0,
        width: 42,
        height: 82,
        destructibleByDash: false,
        destroyed: false,
        bobPhase: 0.4,
      };
      const spikesMid: Obstacle = {
        id: this.nextEntityId++,
        type: 'spikes',
        x: midX - 28,
        y: 0,
        width: 66,
        height: 48,
        destructibleByDash: false,
        destroyed: false,
        bobPhase: 0,
      };
      const barrierB: Obstacle = {
        id: this.nextEntityId++,
        type: 'energy_barrier',
        x: midX + 54,
        y: 0,
        width: 42,
        height: 82,
        destructibleByDash: false,
        destroyed: false,
        bobPhase: 1.6,
      };
      obstacles.push(barrierA, spikesMid, barrierB);
      obstacleIds.push(barrierA.id, spikesMid.id, barrierB.id);

      if (anchorCount === 4) {
        anchors.push(
          this.makeAnchor(1, entryX + 105, -135, anchorRadius),
          this.makeAnchor(2, entryX + 195, -210, anchorRadius),
          this.makeAnchor(3, entryX + 295, -185, anchorRadius),
          this.makeAnchor(4, exitX - 95, -110, anchorRadius)
        );
      } else {
        anchors.push(
          this.makeAnchor(1, entryX + 115, -142, anchorRadius),
          this.makeAnchor(2, midX, -214, anchorRadius),
          this.makeAnchor(3, exitX - 115, -132, anchorRadius)
        );
      }

      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        const c = this.makeCrystal(a.x, a.y, i === 1 ? 'gold' : 'cyan');
        crystals.push(c);
        bonusCrystalIds.push(c.id);
      }
    } else {
      // TYPE C — STAR WEAVE (constellation pattern)
      platforms.push({
        id: this.nextEntityId++,
        kind: 'main_island',
        x: startFrontierX,
        y: 0,
        width: preRunwayWidth + challengeSpan + postRunwayWidth,
        height: 120,
        hasLeftBridgePost: false,
        hasRightBridgePost: false,
        seed: 800 + this.nextZoneId,
      });

      const zigFlip = rng() < 0.5 ? 1 : -1;
      if (anchorCount === 4) {
        anchors.push(
          this.makeAnchor(1, entryX + 105, -88, anchorRadius),
          this.makeAnchor(2, entryX + 195, -205, anchorRadius),
          this.makeAnchor(3, entryX + 295, -112, anchorRadius),
          this.makeAnchor(4, exitX - 92, -195, anchorRadius)
        );
      } else {
        anchors.push(
          this.makeAnchor(1, entryX + 112, zigFlip > 0 ? -92 : -186, anchorRadius),
          this.makeAnchor(2, (entryX + exitX) * 0.5, zigFlip > 0 ? -212 : -94, anchorRadius),
          this.makeAnchor(3, exitX - 112, zigFlip > 0 ? -105 : -196, anchorRadius)
        );
      }

      // Bonus star crystals placed along the constellation vertices
      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        const c = this.makeCrystal(a.x, a.y, 'gold');
        crystals.push(c);
        bonusCrystalIds.push(c.id);
      }
    }

    const guidePoints: WeavePoint[] = [
      startPoint,
      ...anchors.map((a) => ({ x: a.x, y: a.y })),
      finishPoint,
    ];

    const zone: RiftZone = {
      id: this.nextZoneId++,
      pattern,
      theme,
      entryX,
      exitX,
      warningX: entryX - WEAVE_CONFIG.warningLeadDistance,
      weaveTriggerX: entryX - WEAVE_CONFIG.weaveTriggerOffset,
      startPoint,
      finishPoint,
      anchors,
      guidePoints,
      timeLimitSeconds,
      timeRemainingSeconds: timeLimitSeconds,
      obstacleIds,
      bonusCrystalIds,
    };

    this.queuedZone = zone;

    return {
      zone,
      platforms,
      obstacles,
      crystals,
      endFrontierX: exitX + postRunwayWidth,
    };
  }

  /**
   * Advances the Rift Weaving state machine each fixed step.
   */
  update(
    dt: number,
    unicorn: Unicorn,
    baseSpeed: number,
    obstacles: Obstacle[],
    worldTime: number,
    rng: () => number = Math.random
  ): RiftManagerTickEvents {
    const events: RiftManagerTickEvents = {
      stateChanged: false,
      enteredWarning: false,
      enteredWeaving: false,
      enteredFollowing: false,
      completedRift: false,
      failedAttempt: false,
      activatedAnchorOrder: null,
      emergedWithSafeHop: false,
      reward: null,
    };

    if (unicorn.defeated) {
      this.abortForGameOver();
      return events;
    }

    if (this.state === 'NORMAL_RUN') {
      if (this.cooldownTimer > 0) {
        this.cooldownTimer = Math.max(0, this.cooldownTimer - dt);
      }

      if (this.queuedZone && unicorn.x >= this.queuedZone.warningX) {
        this.activeZone = this.queuedZone;
        this.queuedZone = null;
        this.state = 'RIFT_WARNING';
        this.warningTimer = 0;
        this.failedAttemptsOnZone = 0;
        events.stateChanged = true;
        events.enteredWarning = true;
      }
      return events;
    }

    if (this.state === 'RIFT_WARNING') {
      this.warningTimer += dt;
      if (this.activeZone && unicorn.x >= this.activeZone.weaveTriggerX) {
        this.state = 'WEAVING_MODE';
        this.activeZone.timeRemainingSeconds = this.activeZone.timeLimitSeconds;
        this.anchorSystem.resetZoneAnchors(this.activeZone);
        this.strokePoints.length = 0;
        this.activePath.clear();
        this.isDrawing = false;
        this.feedbackKind = 'none';
        // Anchor startPoint directly ahead of unicorn's current world height
        this.activeZone.startPoint = {
          x: this.activeZone.entryX + 12,
          y: Math.min(-28, unicorn.y - 36),
        };
        this.activeZone.guidePoints[0] = this.activeZone.startPoint;

        events.stateChanged = true;
        events.enteredWeaving = true;
      }
      return events;
    }

    if (
      this.state === 'WEAVING_MODE' ||
      this.state === 'FAILED_WEAVE' ||
      this.state === 'INTERRUPTED_INPUT'
    ) {
      const zone = this.activeZone;
      if (!zone) {
        this.state = 'NORMAL_RUN';
        events.stateChanged = true;
        return events;
      }

      zone.timeRemainingSeconds = Math.max(0, zone.timeRemainingSeconds - dt);

      if (this.state === 'FAILED_WEAVE' || this.state === 'INTERRUPTED_INPUT') {
        this.retryTimer -= dt;
        if (this.retryTimer <= 0 && zone.timeRemainingSeconds > 0.2) {
          this.state = 'WEAVING_MODE';
          this.anchorSystem.resetZoneAnchors(zone);
          this.strokePoints.length = 0;
          this.feedbackKind = 'none';
          events.stateChanged = true;
        }
      }

      // If timer runs out without completion, never instant-kill the player:
      // safely catapult Volt over the Rift Zone with "TRY AGAIN" feedback and no weave reward.
      if (zone.timeRemainingSeconds <= 0) {
        this.triggerSafeTimeoutExit(unicorn, zone, obstacles, rng);
        events.stateChanged = true;
        events.failedAttempt = true;
        events.emergedWithSafeHop = true;
      }
      return events;
    }

    if (this.state === 'UNICORN_PATH_FOLLOWING') {
      const zone = this.activeZone;
      if (!zone) {
        this.state = 'NORMAL_RUN';
        events.stateChanged = true;
        return events;
      }

      const stepRes = this.weavePhysics.step(unicorn, this.activePath, dt);
      if (stepRes.completed) {
        // Clear any Spiral/Zone obstacles so normal running resumes cleanly
        this.neutralizeZoneObstacles(zone, obstacles);
        this.riftsCompletedRun += 1;

        const reward = this.computeReward(zone, worldTime);
        this.lastRewardScore = reward.scoreBonus;
        this.feedbackKind = 'success';
        this.state = 'RIFT_COMPLETION';
        this.completionTimer = WEAVE_CONFIG.completionDisplaySeconds;
        this.cooldownTimer = this.rollNextCooldown(rng);

        events.stateChanged = true;
        events.completedRift = true;
        events.reward = reward;
      }
      return events;
    }

    if (this.state === 'RIFT_COMPLETION') {
      this.completionTimer -= dt;
      if (this.completionTimer <= 0) {
        this.state = 'NORMAL_RUN';
        this.activeZone = null;
        this.activePath.clear();
        this.strokePoints.length = 0;
        this.feedbackKind = 'none';
        events.stateChanged = true;
      }
      return events;
    }

    void baseSpeed;
    return events;
  }

  // --- Pointer Drawing Handlers (called by WeaveController) ---

  beginStroke(worldPt: WeavePoint, unicorn: Unicorn, worldTime: number): {
    accepted: boolean;
    activatedAnchorOrder: number | null;
    failed: boolean;
    completed: boolean;
  } {
    const out = { accepted: false, activatedAnchorOrder: null as number | null, failed: false, completed: false };
    if (this.state !== 'WEAVING_MODE' || !this.activeZone) {
      return out;
    }

    this.isDrawing = true;
    this.strokePoints.length = 0;
    this.anchorSystem.resetZoneAnchors(this.activeZone);

    // Anchor stroke smoothly from unicorn position/startPoint into user's touch point
    const origin: WeavePoint = {
      x: Math.min(unicorn.x + 20, this.activeZone.startPoint.x),
      y: Math.min(-24, unicorn.y - 34),
    };
    this.strokePoints.push(origin);
    if (Math.hypot(worldPt.x - origin.x, worldPt.y - origin.y) > 8) {
      this.strokePoints.push({ x: worldPt.x, y: worldPt.y });
    }
    out.accepted = true;

    // Check if initial tap landed directly on an anchor (point check so touching anchor 2/3 first fails properly)
    const step = this.anchorSystem.processStrokeSegment(
      this.activeZone,
      worldPt,
      worldPt,
      worldTime
    );
    if (step.wrongOrderAnchor) {
      this.enterRetryState('FAILED_WEAVE');
      out.failed = true;
      return out;
    }
    if (step.activatedAnchor) {
      out.activatedAnchorOrder = step.activatedAnchor.order;
    }
    return out;
  }

  extendStroke(
    worldPt: WeavePoint,
    unicorn: Unicorn,
    baseSpeed: number,
    worldTime: number
  ): {
    addedPoint: boolean;
    activatedAnchorOrder: number | null;
    failed: boolean;
    completed: boolean;
  } {
    const out = {
      addedPoint: false,
      activatedAnchorOrder: null as number | null,
      failed: false,
      completed: false,
    };
    if (!this.isDrawing || this.state !== 'WEAVING_MODE' || !this.activeZone) {
      return out;
    }

    const prev = this.strokePoints[this.strokePoints.length - 1] ?? this.activeZone.startPoint;
    const dist = Math.hypot(worldPt.x - prev.x, worldPt.y - prev.y);
    if (dist < 6) {
      return out;
    }

    this.strokePoints.push({ x: worldPt.x, y: worldPt.y });
    out.addedPoint = true;

    const step = this.anchorSystem.processStrokeSegment(
      this.activeZone,
      prev,
      worldPt,
      worldTime
    );

    if (step.wrongOrderAnchor) {
      this.enterRetryState('FAILED_WEAVE');
      out.failed = true;
      return out;
    }

    if (step.activatedAnchor) {
      out.activatedAnchorOrder = step.activatedAnchor.order;
    }

    if (step.reachedFinish) {
      this.commitValidatedPath(unicorn, baseSpeed);
      out.completed = true;
    }

    return out;
  }

  endStroke(
    worldPt: WeavePoint | null,
    unicorn: Unicorn,
    baseSpeed: number,
    interrupted = false
  ): {
    completed: boolean;
    failed: boolean;
  } {
    if (!this.isDrawing) {
      return { completed: false, failed: false };
    }
    this.isDrawing = false;

    if (this.state !== 'WEAVING_MODE' || !this.activeZone) {
      return { completed: false, failed: false };
    }

    if (interrupted) {
      this.enterRetryState('INTERRUPTED_INPUT');
      return { completed: false, failed: true };
    }

    const releasePt =
      worldPt ?? this.strokePoints[this.strokePoints.length - 1] ?? this.activeZone.startPoint;

    if (this.anchorSystem.canCompleteOnRelease(this.activeZone, releasePt)) {
      this.commitValidatedPath(unicorn, baseSpeed);
      return { completed: true, failed: false };
    }

    this.enterRetryState('FAILED_WEAVE');
    return { completed: false, failed: true };
  }

  cancelActiveGestureForPause(): void {
    this.isDrawing = false;
    if (this.state === 'WEAVING_MODE' && this.activeZone) {
      this.strokePoints.length = 0;
      this.anchorSystem.resetZoneAnchors(this.activeZone);
    }
  }

  abortForGameOver(): void {
    this.isDrawing = false;
    this.state = 'NORMAL_RUN';
    this.activeZone = null;
    this.queuedZone = null;
    this.activePath.clear();
    this.strokePoints.length = 0;
  }

  getHudState(): WeaveHudState {
    const zone = this.activeZone;
    const warningPhase: 0 | 1 | 2 =
      this.state === 'RIFT_WARNING' ? (this.warningTimer < 0.85 ? 1 : 2) : 0;

    return {
      state: this.state,
      pattern: zone ? zone.pattern : null,
      warningPhase,
      anchorsActivated: zone ? this.anchorSystem.getActivatedCount(zone) : 0,
      anchorsTotal: zone ? zone.anchors.length : 0,
      timeRatio:
        zone && zone.timeLimitSeconds > 0
          ? Math.max(0, Math.min(1, zone.timeRemainingSeconds / zone.timeLimitSeconds))
          : 0,
      feedbackKind: this.feedbackKind,
      lastRewardScore: this.lastRewardScore,
      riftsRestoredRun: this.riftsCompletedRun,
    };
  }

  private enterRetryState(nextState: 'FAILED_WEAVE' | 'INTERRUPTED_INPUT'): void {
    this.isDrawing = false;
    this.state = nextState;
    this.retryTimer = WEAVE_CONFIG.retryRecoverySeconds;
    this.failedAttemptsOnZone += 1;
    this.feedbackKind = 'retry';
  }

  private commitValidatedPath(unicorn: Unicorn, baseSpeed: number): void {
    const zone = this.activeZone;
    if (!zone) return;

    this.state = 'PATH_VALIDATION';

    // Build seamless path starting from the unicorn's exact current world coordinates
    // through each activated anchor (blended gently with user's curve) out to exitX/ground
    const controlPoints: WeavePoint[] = [{ x: unicorn.x, y: unicorn.y }];

    // Smooth lead-in toward entry point
    const entryLeadY = Math.min(-18, (unicorn.y + zone.anchors[0].y) * 0.5);
    if (zone.entryX - unicorn.x > 40) {
      controlPoints.push({ x: (unicorn.x + zone.anchors[0].x) * 0.5, y: entryLeadY });
    }

    for (let i = 0; i < zone.anchors.length; i++) {
      const a = zone.anchors[i];
      // Blend toward user's drawn stroke sample near this anchor for organic feel
      const nearUserPt = this.findNearestStrokePoint(a.x, a.y);
      if (nearUserPt) {
        controlPoints.push({
          x: a.x * 0.68 + nearUserPt.x * 0.32,
          y: Math.min(-24, a.y * 0.68 + nearUserPt.y * 0.32),
        });
      } else {
        controlPoints.push({ x: a.x, y: a.y });
      }
    }

    controlPoints.push({ x: zone.finishPoint.x, y: Math.min(-18, zone.finishPoint.y) });
    controlPoints.push({ x: zone.exitX + 20, y: 0 });

    this.activePath.buildFromControlPoints(controlPoints, 12);

    const rideSpeed = Math.max(WEAVE_CONFIG.rideMinSpeed, baseSpeed * WEAVE_CONFIG.rideSpeedMultiplier);
    this.weavePhysics.beginRide(rideSpeed);
    this.state = 'UNICORN_PATH_FOLLOWING';
    this.feedbackKind = 'none';
  }

  private findNearestStrokePoint(ax: number, ay: number): WeavePoint | null {
    let best: WeavePoint | null = null;
    let bestDistSq = 95 * 95;
    for (let i = 0; i < this.strokePoints.length; i++) {
      const pt = this.strokePoints[i];
      const dx = pt.x - ax;
      const dy = pt.y - ay;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = pt;
      }
    }
    return best;
  }

  private triggerSafeTimeoutExit(
    unicorn: Unicorn,
    zone: RiftZone,
    obstacles: Obstacle[],
    rng: () => number
  ): void {
    this.isDrawing = false;
    this.neutralizeZoneObstacles(zone, obstacles);
    // Construct a short safe astral leap arc so timeout never unfairly kills the unicorn
    this.activePath.buildFromControlPoints(
      [
        { x: unicorn.x, y: unicorn.y },
        { x: (unicorn.x + zone.exitX) * 0.5, y: -150 },
        { x: zone.exitX + 20, y: 0 },
      ],
      10
    );
    this.weavePhysics.beginRide(WEAVE_CONFIG.rideMinSpeed);
    const prevExit = zone.exitX;
    this.state = 'NORMAL_RUN';
    // Give unicorn a clean upward impulse across the zone toward safe runway
    unicorn.x = Math.max(unicorn.x, prevExit + 16);
    unicorn.y = 0;
    unicorn.vy = 0;
    unicorn.grounded = true;
    unicorn.airJumpsRemaining = 1;
    this.activeZone = null;
    this.activePath.clear();
    this.strokePoints.length = 0;
    this.feedbackKind = 'retry';
    this.cooldownTimer = this.rollNextCooldown(rng);
  }

  private neutralizeZoneObstacles(zone: RiftZone, obstacles: Obstacle[]): void {
    if (zone.obstacleIds.length === 0) return;
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (zone.obstacleIds.includes(obs.id)) {
        obs.destroyed = true;
      }
    }
  }

  private computeReward(zone: RiftZone, worldTime: number): WeaveRewardSummary {
    const baseScore = zone.pattern === 'bridge' ? 180 : zone.pattern === 'spiral' ? 220 : 250;
    const perfectSequence = this.failedAttemptsOnZone === 0;
    const alignment = this.activePath.computeGuideAlignmentScore(zone.guidePoints);
    const precisionBonus = alignment >= 0.55;

    let scoreBonus = baseScore;
    if (perfectSequence) scoreBonus += 60;
    if (precisionBonus) scoreBonus += 50;

    const crystalBonus = zone.pattern === 'star' ? 5 : 2;
    const comboBoost = zone.pattern === 'star' || this.riftsCompletedRun >= 2 ? 1 : 0;

    void worldTime;
    return {
      scoreBonus,
      crystalBonus,
      comboBoost,
      precisionBonus,
      perfectSequence,
    };
  }

  private rollNextCooldown(rng: () => number): number {
    return (
      WEAVE_CONFIG.cooldownMinSeconds +
      rng() * (WEAVE_CONFIG.cooldownMaxSeconds - WEAVE_CONFIG.cooldownMinSeconds)
    );
  }

  private makeAnchor(order: number, x: number, y: number, radius: number): RiftAnchor {
    return {
      id: this.nextEntityId++,
      order,
      x,
      y,
      radius,
      activated: false,
      activatedTime: 0,
      pulsePhase: order * 1.35,
    };
  }

  private makeCrystal(x: number, y: number, kind: CrystalKind): Crystal {
    const isGold = kind === 'gold';
    return {
      id: this.nextEntityId++,
      x,
      y,
      kind,
      radius: isGold ? 16 : 13,
      shardValue: isGold ? 3 : 1,
      basePoints: isGold ? 30 : 10,
      overchargeValue: isGold ? 16 : 9,
      collected: false,
      bobPhase: x * 0.025,
    };
  }
}
