import type { Platform } from '../entities/Platform';
import { Unicorn } from '../entities/Unicorn';
import { OVERCHARGE_SPEED_MULTIPLIER } from '../systems/OverchargeSystem';

export const PHYSICS_CONFIG = {
  gravity: 1780,
  apexVelocityThreshold: 145,
  apexGravityFactor: 0.62,
  maxFallSpeed: 920,
  coyoteTimeSeconds: Unicorn.COYOTE_TIME,
  jumpBufferSeconds: Unicorn.INPUT_BUFFER_TIME,
  dashBufferSeconds: 0.12,
} as const;

export const GRAVITY = PHYSICS_CONFIG.gravity;
export const MAX_FALL_SPEED = PHYSICS_CONFIG.maxFallSpeed;
export const FALL_DEATH_Y = 310;

export interface PhysicsStepInput {
  dt: number;
  baseSpeed: number;
  overchargeActive: boolean;
  jumpTriggered: boolean;
  dashTriggered: boolean;
  platforms: Platform[];
  dashSpeedMultiplier?: number;
  doubleJumpGlideGravityFactor?: number;
}

export interface PhysicsStepEvents {
  jumped: boolean;
  doubleJumped: boolean;
  dashed: boolean;
  landed: boolean;
  fellInGap: boolean;
  dx: number;
}

export function stepUnicornPhysics(
  unicorn: Unicorn,
  input: PhysicsStepInput
): PhysicsStepEvents {
  const { dt, baseSpeed, overchargeActive, jumpTriggered, dashTriggered, platforms } = input;
  const events: PhysicsStepEvents = {
    jumped: false,
    doubleJumped: false,
    dashed: false,
    landed: false,
    fellInGap: false,
    dx: 0,
  };

  if (unicorn.defeated) {
    unicorn.defeatTimer += dt;
    unicorn.vy += PHYSICS_CONFIG.gravity * 0.75 * dt;
    unicorn.x += unicorn.vx * dt;
    unicorn.y += unicorn.vy * dt;
    return events;
  }

  // Update timers
  if (unicorn.dashCooldownTimer > 0) {
    unicorn.dashCooldownTimer = Math.max(0, unicorn.dashCooldownTimer - dt);
  }
  if (unicorn.coyoteTimer > 0) {
    unicorn.coyoteTimer = Math.max(0, unicorn.coyoteTimer - dt);
  }
  if (unicorn.jumpBufferTimer > 0) {
    unicorn.jumpBufferTimer = Math.max(0, unicorn.jumpBufferTimer - dt);
  }
  if (unicorn.dashBufferTimer > 0) {
    unicorn.dashBufferTimer = Math.max(0, unicorn.dashBufferTimer - dt);
  }

  if (jumpTriggered) {
    unicorn.jumpBufferTimer = PHYSICS_CONFIG.jumpBufferSeconds;
  }
  if (dashTriggered) {
    unicorn.dashBufferTimer = PHYSICS_CONFIG.dashBufferSeconds;
  }

  // Dash activation
  if (unicorn.dashBufferTimer > 0 && unicorn.isDashReady()) {
    unicorn.dashBufferTimer = 0;
    unicorn.isDashing = true;
    unicorn.dashTimer = Unicorn.DASH_DURATION;
    unicorn.dashCooldownTimer = Unicorn.DASH_COOLDOWN;
    unicorn.vy = Math.min(unicorn.vy, 0) * 0.15;
    unicorn.squashX = 1.25;
    unicorn.squashY = 0.8;
    unicorn.spawnAfterimage();
    events.dashed = true;
  }

  // Jump / Double Jump activation
  if (unicorn.jumpBufferTimer > 0) {
    if (unicorn.grounded || unicorn.coyoteTimer > 0) {
      unicorn.jumpBufferTimer = 0;
      unicorn.grounded = false;
      unicorn.coyoteTimer = 0;
      unicorn.airJumpsRemaining = 1;
      unicorn.vy = Unicorn.JUMP_VELOCITY;
      unicorn.squashX = 0.82;
      unicorn.squashY = 1.2;
      events.jumped = true;
    } else if (unicorn.airJumpsRemaining > 0) {
      unicorn.jumpBufferTimer = 0;
      unicorn.airJumpsRemaining = 0;
      unicorn.vy = Unicorn.DOUBLE_JUMP_VELOCITY;
      unicorn.spinAngle = 0.08;
      unicorn.squashX = 0.86;
      unicorn.squashY = 1.16;
      events.doubleJumped = true;
    }
  }

  // Horizontal speed
  let speedMult = overchargeActive ? OVERCHARGE_SPEED_MULTIPLIER : 1;
  if (unicorn.isDashing) {
    speedMult *= input.dashSpeedMultiplier ?? Unicorn.DASH_SPEED_MULT;
    unicorn.dashTimer -= dt;
    if (unicorn.dashTimer <= 0) {
      unicorn.isDashing = false;
      unicorn.dashTimer = 0;
    }
  }

  unicorn.vx = baseSpeed * speedMult;
  const dx = unicorn.vx * dt;
  events.dx = dx;

  // Vertical integration with apex hang time, Cryo double-jump glide, and controlled fall speed
  const prevY = unicorn.y;
  const wasGrounded = unicorn.grounded;

  if (unicorn.isDashing) {
    unicorn.vy *= Math.exp(-12 * dt);
  } else {
    const isNearApex =
      !unicorn.grounded && Math.abs(unicorn.vy) < PHYSICS_CONFIG.apexVelocityThreshold;
    const isDoubleJumpGliding =
      !unicorn.grounded && unicorn.airJumpsRemaining === 0 && unicorn.vy > 0;
    let gravityFactor = isNearApex ? PHYSICS_CONFIG.apexGravityFactor : 1;
    if (isDoubleJumpGliding && input.doubleJumpGlideGravityFactor !== undefined) {
      gravityFactor = Math.min(gravityFactor, input.doubleJumpGlideGravityFactor);
    }
    const effectiveGravity = PHYSICS_CONFIG.gravity * gravityFactor;
    const maxFall = isDoubleJumpGliding && (input.doubleJumpGlideGravityFactor ?? 1) < 1
      ? PHYSICS_CONFIG.maxFallSpeed * 0.65
      : PHYSICS_CONFIG.maxFallSpeed;
    unicorn.vy = Math.min(maxFall, unicorn.vy + effectiveGravity * dt);
  }

  unicorn.x += dx;
  unicorn.y += unicorn.vy * dt;

  // Platform collision (one-way top landing)
  const footHalfWidth = unicorn.hitboxWidth * 0.42;
  let landedPlatform: Platform | null = null;

  if (unicorn.vy >= 0) {
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (
        unicorn.x + footHalfWidth > p.x &&
        unicorn.x - footHalfWidth < p.x + p.width
      ) {
        if (prevY <= p.y + 16 && unicorn.y >= p.y) {
          if (!landedPlatform || p.y < landedPlatform.y) {
            landedPlatform = p;
          }
        }
      }
    }
  }

  if (landedPlatform) {
    unicorn.y = landedPlatform.y;
    unicorn.vy = 0;
    unicorn.grounded = true;
    unicorn.coyoteTimer = Unicorn.COYOTE_TIME;
    unicorn.airJumpsRemaining = 1;
    unicorn.spinAngle = 0;
    if (!wasGrounded) {
      unicorn.landingTimer = 0.12;
      unicorn.squashX = 1.2;
      unicorn.squashY = 0.82;
      events.landed = true;
    }
  } else {
    if (wasGrounded) {
      unicorn.grounded = false;
      unicorn.coyoteTimer = Unicorn.COYOTE_TIME;
    }
  }

  if (unicorn.y > FALL_DEATH_Y) {
    events.fellInGap = true;
  }

  unicorn.tickVisualTimers(dt, dx);
  return events;
}
