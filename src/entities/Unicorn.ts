export type UnicornAnimState =
  | 'running'
  | 'jumping'
  | 'doubleJump'
  | 'dashing'
  | 'landing'
  | 'overcharge'
  | 'gameover';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DashAfterimage {
  active: boolean;
  x: number;
  y: number;
  alpha: number;
  tilt: number;
}

const AFTERIMAGE_POOL_SIZE = 8;

export class Unicorn {
  // Position represents bottom-center feet coordinate in world space
  x = 0;
  y = 0;
  vx = 315;
  vy = 0;

  // Visual dimensions (~50% larger for mobile readability, separate from collision hitbox)
  readonly visualWidth = 132;
  readonly visualHeight = 102;

  // Forgiving arcade collision dimensions (~71% of visual sprite size)
  readonly hitboxWidth = 94;
  readonly hitboxHeight = 72;

  grounded = true;
  airJumpsRemaining = 1;
  coyoteTimer = 0;
  jumpBufferTimer = 0;
  dashBufferTimer = 0;

  isDashing = false;
  dashTimer = 0;
  dashCooldownTimer = 0;

  landingTimer = 0;
  squashX = 1;
  squashY = 1;
  spinAngle = 0;
  runCycle = 0;
  eyeBlinkTimer = 2.6;
  isBlinking = false;
  defeated = false;
  defeatTimer = 0;

  readonly afterimages: DashAfterimage[] = Array.from({ length: AFTERIMAGE_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    alpha: 0,
    tilt: 0,
  }));
  private afterimageCursor = 0;
  private afterimageSpawnTimer = 0;

  static readonly JUMP_VELOCITY = -690;
  static readonly DOUBLE_JUMP_VELOCITY = -635;
  static readonly DASH_DURATION = 0.22;
  static readonly DASH_COOLDOWN = 0.9;
  static readonly DASH_SPEED_MULT = 2.2;
  static readonly COYOTE_TIME = 0.11;
  static readonly INPUT_BUFFER_TIME = 0.125;

  reset(startX = 0, startY = 0): void {
    this.x = startX;
    this.y = startY;
    this.vx = 315;
    this.vy = 0;
    this.grounded = true;
    this.airJumpsRemaining = 1;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.dashBufferTimer = 0;
    this.isDashing = false;
    this.dashTimer = 0;
    this.dashCooldownTimer = 0;
    this.landingTimer = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.spinAngle = 0;
    this.runCycle = 0;
    this.eyeBlinkTimer = 2.4;
    this.isBlinking = false;
    this.defeated = false;
    this.defeatTimer = 0;
    for (let i = 0; i < this.afterimages.length; i++) {
      this.afterimages[i].active = false;
    }
    this.afterimageCursor = 0;
    this.afterimageSpawnTimer = 0;
  }

  getHitbox(): Rect {
    const w = this.isDashing ? this.hitboxWidth + 10 : this.hitboxWidth;
    const h = this.isDashing ? this.hitboxHeight - 10 : this.hitboxHeight;
    return {
      x: this.x - w * 0.5,
      y: this.y - h,
      width: w,
      height: h,
    };
  }

  getDashPickupBox(): Rect {
    // Slightly more generous pickup box during dash
    const box = this.getHitbox();
    return {
      x: box.x - 16,
      y: box.y - 16,
      width: box.width + 32,
      height: box.height + 28,
    };
  }

  getAnimState(overchargeActive: boolean): UnicornAnimState {
    if (this.defeated) return 'gameover';
    if (this.isDashing) return 'dashing';
    if (!this.grounded && this.airJumpsRemaining === 0 && this.spinAngle > 0.01) {
      return 'doubleJump';
    }
    if (!this.grounded) return 'jumping';
    if (this.landingTimer > 0) return 'landing';
    if (overchargeActive) return 'overcharge';
    return 'running';
  }

  getDashCooldownRatio(): number {
    if (this.dashCooldownTimer <= 0) return 0;
    return Math.min(1, this.dashCooldownTimer / Unicorn.DASH_COOLDOWN);
  }

  isDashReady(): boolean {
    return !this.isDashing && this.dashCooldownTimer <= 0;
  }

  triggerDefeat(): void {
    this.defeated = true;
    this.defeatTimer = 0;
    this.isDashing = false;
    this.vy = -260;
    this.vx = -60;
  }

  spawnAfterimage(): void {
    this.afterimageSpawnTimer = 0.028;
    const slot = this.afterimages[this.afterimageCursor];
    this.afterimageCursor = (this.afterimageCursor + 1) % AFTERIMAGE_POOL_SIZE;
    slot.active = true;
    slot.x = this.x;
    slot.y = this.y;
    slot.alpha = 0.75;
    slot.tilt = this.isDashing ? 0.14 : 0;
  }

  tickVisualTimers(dt: number, horizontalDist: number): void {
    if (this.grounded && !this.defeated) {
      this.runCycle += horizontalDist * 0.036;
    }

    if (this.landingTimer > 0) {
      this.landingTimer = Math.max(0, this.landingTimer - dt);
    }

    // Damped squash & stretch recovery
    const damp = 1 - Math.exp(-16 * dt);
    this.squashX += (1 - this.squashX) * damp;
    this.squashY += (1 - this.squashY) * damp;

    // Double jump spin decay
    if (this.spinAngle > 0) {
      this.spinAngle += dt * 15;
      if (this.spinAngle >= Math.PI * 2) {
        this.spinAngle = 0;
      }
    }

    // Blink animation
    this.eyeBlinkTimer -= dt;
    if (this.eyeBlinkTimer <= 0) {
      if (this.isBlinking) {
        this.isBlinking = false;
        this.eyeBlinkTimer = 2.2 + Math.random() * 2.4;
      } else {
        this.isBlinking = true;
        this.eyeBlinkTimer = 0.11;
      }
    }

    // Dash afterimages
    if (this.isDashing) {
      this.afterimageSpawnTimer -= dt;
      if (this.afterimageSpawnTimer <= 0) {
        this.spawnAfterimage();
      }
    }
    for (let i = 0; i < this.afterimages.length; i++) {
      const ghost = this.afterimages[i];
      if (!ghost.active) continue;
      ghost.alpha -= dt * 3.4;
      if (ghost.alpha <= 0) {
        ghost.active = false;
      }
    }
  }
}
