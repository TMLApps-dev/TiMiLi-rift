export interface DifficultyState {
  level: number;
  baseSpeed: number;
  gapChance: number;
  obstacleDensity: number;
  minObstacleSpacing: number;
  crystalWallAllowed: boolean;
  isIntroPhase: boolean;
}

export class DifficultySystem {
  static readonly BASE_RUN_SPEED = 315;
  static readonly EARLY_30S_CAP_SPEED = 365;
  static readonly MAX_RUN_SPEED = 620;
  static readonly EARLY_WINDOW_SECONDS = 30;
  static readonly INTRO_DISTANCE_METERS = 90;

  getState(distanceMeters: number, score: number, elapsedSeconds?: number): DifficultyState {
    // Fallback estimate keeps pure distance-based callers compatible
    const effectiveTime =
      elapsedSeconds !== undefined ? Math.max(0, elapsedSeconds) : distanceMeters / 9;

    const isIntroPhase = effectiveTime < 14 && distanceMeters < DifficultySystem.INTRO_DISTANCE_METERS;
    const earlyRatio = Math.min(1, effectiveTime / DifficultySystem.EARLY_WINDOW_SECONDS);

    let baseSpeed: number;
    let progress: number;

    if (effectiveTime <= DifficultySystem.EARLY_WINDOW_SECONDS) {
      // Gentle start for the first 30 seconds
      const easedEarly = earlyRatio * earlyRatio * (3 - 2 * earlyRatio);
      baseSpeed =
        DifficultySystem.BASE_RUN_SPEED +
        (DifficultySystem.EARLY_30S_CAP_SPEED - DifficultySystem.BASE_RUN_SPEED) * easedEarly;
      progress = easedEarly * 0.16;
    } else {
      const postSeconds = effectiveTime - DifficultySystem.EARLY_WINDOW_SECONDS;
      const timeProgress = Math.min(1, postSeconds / 150);
      const distScoreProgress = Math.min(1, (distanceMeters / 2200) * 0.7 + (score / 22000) * 0.3);
      const postProgress = Math.min(1, timeProgress * 0.6 + distScoreProgress * 0.4);
      progress = 0.16 + postProgress * 0.84;
      baseSpeed =
        DifficultySystem.EARLY_30S_CAP_SPEED +
        (DifficultySystem.MAX_RUN_SPEED - DifficultySystem.EARLY_30S_CAP_SPEED) *
          Math.pow(postProgress, 0.92);
    }

    const level = 1 + Math.floor(progress * 9);
    const gapChance = isIntroPhase ? 0.07 : 0.13 + progress * 0.17;
    const obstacleDensity = isIntroPhase ? 0.22 : 0.34 + progress * 0.48;
    const minObstacleSpacing = isIntroPhase
      ? 480
      : Math.max(295, 450 - progress * 150);
    const crystalWallAllowed = distanceMeters >= 55 && effectiveTime >= 8;

    return {
      level,
      baseSpeed,
      gapChance,
      obstacleDensity,
      minObstacleSpacing,
      crystalWallAllowed,
      isIntroPhase,
    };
  }
}
