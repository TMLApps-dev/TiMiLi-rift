import type { Crystal } from '../entities/Crystal';
import { getCrystalHitbox } from '../entities/Crystal';
import type { Obstacle } from '../entities/Obstacle';
import { getObstacleHitbox } from '../entities/Obstacle';
import type { Rect, Unicorn } from '../entities/Unicorn';

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export interface CollisionResolution {
  collectedCrystals: Crystal[];
  smashedObstacles: Obstacle[];
  fatalObstacle: Obstacle | null;
}

export interface CollisionLineageOptions {
  dashPickupPaddingBonus?: number;
  breaksReinforcedObstacles?: boolean;
  invulnerable?: boolean;
}

export function resolveEntityCollisions(
  unicorn: Unicorn,
  crystals: Crystal[],
  obstacles: Obstacle[],
  overchargeActive: boolean,
  options?: CollisionLineageOptions
): CollisionResolution {
  const result: CollisionResolution = {
    collectedCrystals: [],
    smashedObstacles: [],
    fatalObstacle: null,
  };

  if (unicorn.defeated) return result;

  const playerBox = unicorn.getHitbox();
  let pickupBox =
    unicorn.isDashing || overchargeActive ? unicorn.getDashPickupBox() : playerBox;

  const extraDashPad = unicorn.isDashing ? options?.dashPickupPaddingBonus ?? 0 : 0;
  if (extraDashPad > 0) {
    pickupBox = {
      x: pickupBox.x - extraDashPad * 0.5,
      y: pickupBox.y - extraDashPad * 0.65,
      width: pickupBox.width + extraDashPad * 1.4,
      height: pickupBox.height + extraDashPad * 1.3,
    };
  }

  // Crystals
  for (let i = 0; i < crystals.length; i++) {
    const crystal = crystals[i];
    if (crystal.collected) continue;
    if (rectsIntersect(pickupBox, getCrystalHitbox(crystal))) {
      crystal.collected = true;
      result.collectedCrystals.push(crystal);
    }
  }

  // Obstacles
  const breaksReinforced = Boolean(options?.breaksReinforcedObstacles);
  const invulnerable = Boolean(options?.invulnerable);

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.destroyed) continue;
    const obsBox = getObstacleHitbox(obs);
    if (!rectsIntersect(playerBox, obsBox)) continue;

    if (overchargeActive) {
      // Overcharge smashes safely through any obstacle (including reinforced)
      obs.destroyed = true;
      result.smashedObstacles.push(obs);
      continue;
    }

    if (unicorn.isDashing) {
      if (obs.reinforced) {
        if (breaksReinforced) {
          obs.destroyed = true;
          result.smashedObstacles.push(obs);
          continue;
        }
      } else if (obs.destructibleByDash) {
        // Standard dash breaks weak crystal walls
        obs.destroyed = true;
        result.smashedObstacles.push(obs);
        continue;
      }
    }

    if (invulnerable) {
      continue;
    }

    // Fatal hit (or shield-absorbed in GameEngine if passive shield remains)
    result.fatalObstacle = obs;
    break;
  }

  return result;
}
