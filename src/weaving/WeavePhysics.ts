import { Unicorn } from '../entities/Unicorn';
import type { WeavePath } from './WeavePath';

export interface WeavePhysicsStepResult {
  dx: number;
  completed: boolean;
  tangentX: number;
  tangentY: number;
}

/**
 * Smoothly moves the unicorn along a completed magical ribbon at consistent
 * arc-length velocity without teleportation or positional snaps.
 */
export class WeavePhysics {
  private distanceAlongPath = 0;
  private rideSpeed = 540;
  private readonly sampleOut = { x: 0, y: 0, tx: 1, ty: 0 };

  beginRide(rideSpeed: number): void {
    this.distanceAlongPath = 0;
    this.rideSpeed = Math.max(420, rideSpeed);
  }

  getProgressRatio(path: WeavePath): number {
    const total = path.getTotalLength();
    if (total <= 1) return 1;
    return Math.max(0, Math.min(1, this.distanceAlongPath / total));
  }

  step(unicorn: Unicorn, path: WeavePath, dt: number): WeavePhysicsStepResult {
    const total = path.getTotalLength();
    if (total <= 1 || path.isEmpty()) {
      return { dx: 0, completed: true, tangentX: 1, tangentY: 0 };
    }

    const prevX = unicorn.x;
    this.distanceAlongPath = Math.min(total, this.distanceAlongPath + this.rideSpeed * dt);
    path.sampleAtDistance(this.distanceAlongPath, this.sampleOut);

    unicorn.x = this.sampleOut.x;
    unicorn.y = this.sampleOut.y;
    unicorn.vx = this.sampleOut.tx * this.rideSpeed;
    unicorn.vy = this.sampleOut.ty * this.rideSpeed;
    unicorn.grounded = false;
    unicorn.isDashing = false;
    unicorn.spinAngle = 0;
    unicorn.airJumpsRemaining = 1;

    const dx = Math.max(0, unicorn.x - prevX);
    unicorn.tickVisualTimers(dt, dx);

    const completed = this.distanceAlongPath >= total - 0.5;
    if (completed) {
      unicorn.y = Math.min(0, unicorn.y);
      if (Math.abs(unicorn.y) < 28) {
        unicorn.y = 0;
        unicorn.grounded = true;
      }
      unicorn.vy = 0;
      unicorn.coyoteTimer = Unicorn.COYOTE_TIME;
      unicorn.airJumpsRemaining = 1;
      unicorn.squashX = 1.14;
      unicorn.squashY = 0.88;
    }

    return {
      dx,
      completed,
      tangentX: this.sampleOut.tx,
      tangentY: this.sampleOut.ty,
    };
  }
}
