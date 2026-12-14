export const COMBO_WINDOW_SECONDS = 2.0;
export const MAX_COMBO_MULTIPLIER = 5;

export interface ComboUpdateResult {
  multiplier: number;
  streak: number;
  multiplierIncreased: boolean;
}

export class ComboSystem {
  private streak = 0;
  private multiplier = 1;
  private maxMultiplierThisRun = 1;
  private timer = 0;
  private activeWindowSeconds = COMBO_WINDOW_SECONDS;

  reset(): void {
    this.streak = 0;
    this.multiplier = 1;
    this.maxMultiplierThisRun = 1;
    this.timer = 0;
    this.activeWindowSeconds = COMBO_WINDOW_SECONDS;
  }

  registerCollection(
    windowSeconds = COMBO_WINDOW_SECONDS,
    bonusMultiplierLevels = 0
  ): ComboUpdateResult {
    const prevMultiplier = this.multiplier;
    this.streak += 1;
    this.activeWindowSeconds = Math.max(0.5, windowSeconds);
    this.timer = this.activeWindowSeconds;

    let nextMultiplier = Math.max(
      this.multiplier,
      ComboSystem.multiplierForStreak(this.streak)
    );
    if (bonusMultiplierLevels > 0) {
      nextMultiplier = Math.min(MAX_COMBO_MULTIPLIER, nextMultiplier + bonusMultiplierLevels);
      this.streak = Math.max(this.streak, ComboSystem.minStreakForMultiplier(nextMultiplier));
    }

    this.multiplier = nextMultiplier;
    if (this.multiplier > this.maxMultiplierThisRun) {
      this.maxMultiplierThisRun = this.multiplier;
    }
    return {
      multiplier: this.multiplier,
      streak: this.streak,
      multiplierIncreased: this.multiplier > prevMultiplier,
    };
  }

  update(dt: number): boolean {
    if (this.streak === 0) return false;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0;
      this.streak = 0;
      const hadCombo = this.multiplier > 1;
      this.multiplier = 1;
      return hadCombo;
    }
    return false;
  }

  getMultiplier(): number {
    return this.multiplier;
  }

  getStreak(): number {
    return this.streak;
  }

  getMaxMultiplier(): number {
    return this.maxMultiplierThisRun;
  }

  getRemainingTime(): number {
    return this.timer;
  }

  getTimerRatio(windowSeconds = this.activeWindowSeconds): number {
    return this.streak > 0
      ? Math.max(0, Math.min(1, this.timer / Math.max(0.5, windowSeconds)))
      : 0;
  }

  static multiplierForStreak(streak: number): number {
    if (streak >= 14) return 5;
    if (streak >= 9) return 4;
    if (streak >= 5) return 3;
    if (streak >= 2) return 2;
    return 1;
  }

  static minStreakForMultiplier(mult: number): number {
    if (mult >= 5) return 14;
    if (mult >= 4) return 9;
    if (mult >= 3) return 5;
    if (mult >= 2) return 2;
    return 1;
  }
}
