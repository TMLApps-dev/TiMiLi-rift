import type { Crystal } from '../entities/Crystal';
import type { Obstacle } from '../entities/Obstacle';
import type { Platform } from '../entities/Platform';

export type WeaveState =
  | 'NORMAL_RUN'
  | 'RIFT_WARNING'
  | 'WEAVING_MODE'
  | 'PATH_VALIDATION'
  | 'UNICORN_PATH_FOLLOWING'
  | 'RIFT_COMPLETION'
  | 'FAILED_WEAVE'
  | 'INTERRUPTED_INPUT';

export type RiftPatternType = 'bridge' | 'spiral' | 'star';

export interface WeavePoint {
  x: number;
  y: number;
}

export interface RiftAnchor {
  id: number;
  order: number; // 1-based sequence order (1, 2, 3, ...)
  x: number;
  y: number;
  radius: number;
  activated: boolean;
  activatedTime: number;
  pulsePhase: number;
}

export interface RiftZone {
  id: number;
  pattern: RiftPatternType;
  theme: 'turquoise' | 'gold' | 'star';
  entryX: number;
  exitX: number;
  warningX: number;
  weaveTriggerX: number;
  startPoint: WeavePoint;
  finishPoint: WeavePoint;
  anchors: RiftAnchor[];
  guidePoints: WeavePoint[];
  timeLimitSeconds: number;
  timeRemainingSeconds: number;
  obstacleIds: number[];
  bonusCrystalIds: number[];
}

export interface GeneratedRiftSegment {
  zone: RiftZone;
  platforms: Platform[];
  obstacles: Obstacle[];
  crystals: Crystal[];
  endFrontierX: number;
}

export interface WeaveRewardSummary {
  scoreBonus: number;
  crystalBonus: number;
  comboBoost: number;
  precisionBonus: boolean;
  perfectSequence: boolean;
}

export interface WeaveHudState {
  state: WeaveState;
  pattern: RiftPatternType | null;
  warningPhase: 0 | 1 | 2; // 1 = RIFT DETECTED, 2 = WEAVE THE MAGIC
  anchorsActivated: number;
  anchorsTotal: number;
  timeRatio: number;
  feedbackKind: 'none' | 'success' | 'retry';
  lastRewardScore: number;
  riftsRestoredRun: number;
}

export const WEAVE_CONFIG = {
  firstZoneDelaySeconds: 16,
  cooldownMinSeconds: 18,
  cooldownMaxSeconds: 24,
  warningLeadDistance: 720,
  weaveTriggerOffset: 90,
  slowMotionTimeScale: 0.22,
  rideMinSpeed: 540,
  rideSpeedMultiplier: 1.48,
  retryRecoverySeconds: 0.35,
  completionDisplaySeconds: 1.05,
  riftsRestorationGoal: 10,
} as const;
