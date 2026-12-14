export const OVERCHARGE_MAX_CHARGE = 100;
export const OVERCHARGE_DURATION_SECONDS = 5.0;
export const OVERCHARGE_MAGNET_RADIUS = 230;
export const OVERCHARGE_SPEED_MULTIPLIER = 1.28;

export interface OverchargeTickResult {
  activated: boolean;
  ended: boolean;
}

export class OverchargeSystem {
  private charge = 0;
  private active = false;
  private timeRemaining = 0;

  reset(): void {
    this.charge = 0;
    this.active = false;
    this.timeRemaining = 0;
  }

  addCharge(amount: number): boolean {
    if (this.active) return false;
    this.charge = Math.min(OVERCHARGE_MAX_CHARGE, this.charge + amount);
    if (this.charge >= OVERCHARGE_MAX_CHARGE) {
      this.active = true;
      this.timeRemaining = OVERCHARGE_DURATION_SECONDS;
      this.charge = OVERCHARGE_MAX_CHARGE;
      return true;
    }
    return false;
  }

  update(dt: number): OverchargeTickResult {
    if (!this.active) {
      return { activated: false, ended: false };
    }
    this.timeRemaining -= dt;
    if (this.timeRemaining <= 0) {
      this.active = false;
      this.timeRemaining = 0;
      this.charge = 0;
      return { activated: false, ended: true };
    }
    return { activated: false, ended: false };
  }

  isActive(): boolean {
    return this.active;
  }

  getChargeRatio(): number {
    if (this.active) {
      return Math.max(0, Math.min(1, this.timeRemaining / OVERCHARGE_DURATION_SECONDS));
    }
    return Math.max(0, Math.min(1, this.charge / OVERCHARGE_MAX_CHARGE));
  }

  getChargePercent(): number {
    return Math.round(this.getChargeRatio() * 100);
  }

  getTimeRemaining(): number {
    return this.active ? Math.max(0, this.timeRemaining) : 0;
  }
}
