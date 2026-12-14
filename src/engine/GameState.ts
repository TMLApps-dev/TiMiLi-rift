import type { LineageId } from '../customization/lineages';
import type { WeaveHudState } from '../weaving/WeaveTypes';

export type GamePhase = 'title' | 'ready' | 'playing' | 'paused' | 'gameover';

export interface RunSummary {
  score: number;
  distance: number;
  shards: number;
  maxCombo: number;
  durationMs?: number;
  riftsRestored?: number;
  isNewRecord: boolean;
  newlyUnlockedLineages?: LineageId[];
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  distance: number;
  shards: number;
  comboMultiplier: number;
  comboTimerRatio: number;
  overchargeRatio: number;
  overchargeActive: boolean;
  overchargeTimeRemaining: number;
  dashCooldownRatio: number;
  dashReady: boolean;
  speedLevel: number;
  lineageId: LineageId;
  shieldRemaining: number;
  frostSlowActive: boolean;
  weave: WeaveHudState;
  runSummary: RunSummary | null;
}
