import test from 'node:test';
import assert from 'node:assert/strict';
import { Unicorn } from '../../entities/Unicorn';
import type { Platform } from '../../entities/Platform';
import { getObstacleHitbox, type Obstacle } from '../../entities/Obstacle';
import type { Crystal } from '../../entities/Crystal';
import { stepUnicornPhysics, FALL_DEATH_Y, PHYSICS_CONFIG } from '../Physics';
import { resolveEntityCollisions } from '../Collision';
import { ObstacleSpawner } from '../ObstacleSpawner';
import { DifficultySystem } from '../../systems/DifficultySystem';

function makePlatform(x: number, width: number, y = 0): Platform {
  return {
    id: 1,
    kind: 'main_island',
    x,
    y,
    width,
    height: 120,
    hasLeftBridgePost: false,
    hasRightBridgePost: false,
    seed: 1,
  };
}

test('Unicorn jumps once from ground and double-jumps exactly once mid-air', () => {
  const u = new Unicorn();
  u.reset(50, 0);
  const platforms = [makePlatform(-100, 1200, 0)];

  // Ground jump
  const e1 = stepUnicornPhysics(u, {
    dt: 1 / 60,
    baseSpeed: 360,
    overchargeActive: false,
    jumpTriggered: true,
    dashTriggered: false,
    platforms,
  });
  assert.equal(e1.jumped, true);
  assert.equal(u.grounded, false);
  assert.equal(u.airJumpsRemaining, 1);

  // Air double jump
  const e2 = stepUnicornPhysics(u, {
    dt: 1 / 60,
    baseSpeed: 360,
    overchargeActive: false,
    jumpTriggered: true,
    dashTriggered: false,
    platforms,
  });
  assert.equal(e2.doubleJumped, true);
  assert.equal(u.airJumpsRemaining, 0);

  // Third jump while still airborne must NOT fire
  const e3 = stepUnicornPhysics(u, {
    dt: 1 / 60,
    baseSpeed: 360,
    overchargeActive: false,
    jumpTriggered: true,
    dashTriggered: false,
    platforms,
  });
  assert.equal(e3.jumped, false);
  assert.equal(e3.doubleJumped, false);
});

test('Unicorn lands back on platform after jump arc and detects gap fall', () => {
  const u = new Unicorn();
  u.reset(50, 0);
  const platforms = [makePlatform(0, 350, 0)];

  stepUnicornPhysics(u, {
    dt: 1 / 60,
    baseSpeed: 360,
    overchargeActive: false,
    jumpTriggered: true,
    dashTriggered: false,
    platforms,
  });

  let landed = false;
  for (let i = 0; i < 65; i++) {
    const ev = stepUnicornPhysics(u, {
      dt: 1 / 60,
      baseSpeed: 360,
      overchargeActive: false,
      jumpTriggered: false,
      dashTriggered: false,
      platforms,
    });
    if (ev.landed) {
      landed = true;
      break;
    }
  }
  assert.equal(landed, true);
  assert.equal(u.grounded, true);
  assert.equal(u.y, 0);

  // Run off the edge into the gap
  let fell = false;
  for (let i = 0; i < 120; i++) {
    const ev = stepUnicornPhysics(u, {
      dt: 1 / 60,
      baseSpeed: 360,
      overchargeActive: false,
      jumpTriggered: false,
      dashTriggered: false,
      platforms,
    });
    if (ev.fellInGap) {
      fell = true;
      break;
    }
  }
  assert.equal(fell, true);
  assert.ok(u.y > FALL_DEATH_Y);
});

test('Dash breaks crystal walls and collects crystals, but does not break spikes', () => {
  const u = new Unicorn();
  u.reset(100, 0);
  u.isDashing = true;

  const crystal: Crystal = {
    id: 1,
    x: 110,
    y: -25,
    kind: 'cyan',
    radius: 13,
    shardValue: 1,
    basePoints: 10,
    overchargeValue: 9,
    collected: false,
    bobPhase: 0,
  };

  const wall: Obstacle = {
    id: 2,
    type: 'crystal_wall',
    x: 90,
    y: 0,
    width: 46,
    height: 132,
    destructibleByDash: true,
    destroyed: false,
    bobPhase: 0,
  };

  const res1 = resolveEntityCollisions(u, [crystal], [wall], false);
  assert.equal(res1.collectedCrystals.length, 1);
  assert.equal(res1.smashedObstacles.length, 1);
  assert.equal(res1.fatalObstacle, null);
  assert.equal(wall.destroyed, true);

  // Spikes cannot be broken by dash (unless Overcharge is active)
  const spikes: Obstacle = {
    id: 3,
    type: 'spikes',
    x: 85,
    y: 0,
    width: 62,
    height: 44,
    destructibleByDash: false,
    destroyed: false,
    bobPhase: 0,
  };

  const res2 = resolveEntityCollisions(u, [], [spikes], false);
  assert.equal(res2.fatalObstacle?.id, 3);

  const res3 = resolveEntityCollisions(u, [], [spikes], true);
  assert.equal(res3.fatalObstacle, null);
  assert.equal(res3.smashedObstacles.length, 1);
});

test('ObstacleSpawner generates fair gaps and safe margins deterministically', () => {
  const spawner = new ObstacleSpawner();
  const diffSys = new DifficultySystem();
  spawner.createStarterWorld();
  const diff = diffSys.getState(500, 5000);
  const chunk = spawner.ensureAhead(6000, diff, () => 0.2);

  assert.ok(chunk.platforms.length >= 3);
  assert.ok(chunk.crystals.length > 0);
  assert.ok(chunk.obstacles.length > 0);

  // Verify every main island gap is safely clearable (< 260px)
  const mainPlatforms = chunk.platforms
    .filter((p) => p.kind === 'main_island')
    .sort((a, b) => a.x - b.x);
  for (let i = 1; i < mainPlatforms.length; i++) {
    const gap = mainPlatforms[i].x - (mainPlatforms[i - 1].x + mainPlatforms[i - 1].width);
    assert.ok(gap >= 0 && gap <= 260, `Gap ${gap} must be fair`);
  }
});

test('110ms coyote time allows ground jump right after leaving platform edge and expires cleanly', () => {
  const u = new Unicorn();
  u.reset(235, 0);
  const platforms = [makePlatform(0, 200, 0)];

  // Step 5 frames (83ms) past edge -> still within 110ms coyote window
  for (let i = 0; i < 5; i++) {
    stepUnicornPhysics(u, {
      dt: 1 / 60,
      baseSpeed: 360,
      overchargeActive: false,
      jumpTriggered: false,
      dashTriggered: false,
      platforms,
    });
  }
  assert.equal(u.grounded, false);
  assert.ok(u.coyoteTimer > 0);

  const coyoteJump = stepUnicornPhysics(u, {
    dt: 1 / 60,
    baseSpeed: 360,
    overchargeActive: false,
    jumpTriggered: true,
    dashTriggered: false,
    platforms,
  });
  assert.equal(coyoteJump.jumped, true);
  assert.equal(coyoteJump.doubleJumped, false);
  assert.equal(u.airJumpsRemaining, 1);

  // Verify coyote expires if left unpressed beyond 110ms
  const u2 = new Unicorn();
  u2.reset(235, 0);
  for (let i = 0; i < 12; i++) {
    stepUnicornPhysics(u2, {
      dt: 1 / 60,
      baseSpeed: 360,
      overchargeActive: false,
      jumpTriggered: false,
      dashTriggered: false,
      platforms,
    });
  }
  assert.equal(u2.coyoteTimer, 0);
  const expiredJump = stepUnicornPhysics(u2, {
    dt: 1 / 60,
    baseSpeed: 360,
    overchargeActive: false,
    jumpTriggered: true,
    dashTriggered: false,
    platforms,
  });
  assert.equal(expiredJump.jumped, false);
  assert.equal(expiredJump.doubleJumped, true);
});

test('125ms jump buffer triggers immediate ground jump upon landing and caps fall speed', () => {
  const u = new Unicorn();
  u.reset(100, -18);
  u.grounded = false;
  u.coyoteTimer = 0;
  u.airJumpsRemaining = 0; // exhausted double jump so buffered input waits for landing
  u.vy = 260;
  const platforms = [makePlatform(0, 800, 0)];

  // Press jump just before touching ground (buffered)
  const preLand = stepUnicornPhysics(u, {
    dt: 1 / 60,
    baseSpeed: 360,
    overchargeActive: false,
    jumpTriggered: true,
    dashTriggered: false,
    platforms,
  });
  assert.equal(preLand.jumped, false);
  assert.ok(u.jumpBufferTimer > 0);

  let autoJumped = false;
  for (let i = 0; i < 6; i++) {
    const step = stepUnicornPhysics(u, {
      dt: 1 / 60,
      baseSpeed: 360,
      overchargeActive: false,
      jumpTriggered: false,
      dashTriggered: false,
      platforms,
    });
    if (step.jumped) {
      autoJumped = true;
      break;
    }
  }
  assert.equal(autoJumped, true);

  // Fall speed cap check
  const uFall = new Unicorn();
  uFall.reset(100, -1500);
  uFall.grounded = false;
  uFall.vy = 880;
  for (let i = 0; i < 30; i++) {
    stepUnicornPhysics(uFall, {
      dt: 1 / 60,
      baseSpeed: 360,
      overchargeActive: false,
      jumpTriggered: false,
      dashTriggered: false,
      platforms: [],
    });
  }
  assert.ok(uFall.vy <= PHYSICS_CONFIG.maxFallSpeed + 0.01);
});

test('ObstacleSpawner maintains speed-scaled fair spacing across all difficulty levels', () => {
  const diffSys = new DifficultySystem();
  for (const dist of [120, 650, 2200]) {
    const spawner = new ObstacleSpawner();
    spawner.createStarterWorld();
    const diff = diffSys.getState(dist, dist * 10);
    const chunk = spawner.ensureAhead(9000, diff, () => 0.35);
    const sorted = [...chunk.obstacles].sort((a, b) => a.x - b.x);
    const minExpected = Math.max(diff.minObstacleSpacing, diff.baseSpeed * 0.68);
    for (let i = 1; i < sorted.length; i++) {
      const spacing = sorted[i].x - sorted[i - 1].x;
      assert.ok(
        spacing >= minExpected - 1,
        `Obstacle spacing ${spacing} at ${dist}m must be >= ${minExpected}`
      );
    }
  }
});

test('Unicorn hitbox is 70-75% of visual size and obstacle hitboxes are inset inside drawings', () => {
  const u = new Unicorn();
  const widthRatio = u.hitboxWidth / u.visualWidth;
  const heightRatio = u.hitboxHeight / u.visualHeight;
  assert.ok(widthRatio >= 0.7 && widthRatio <= 0.75, `widthRatio=${widthRatio}`);
  assert.ok(heightRatio >= 0.7 && heightRatio <= 0.75, `heightRatio=${heightRatio}`);
  assert.equal(Unicorn.DASH_COOLDOWN, 0.9);

  const samples: Obstacle[] = [
    { id: 1, type: 'spikes', x: 100, y: 0, width: 64, height: 48, destructibleByDash: false, destroyed: false, bobPhase: 0 },
    { id: 2, type: 'floating_rock', x: 300, y: -108, width: 76, height: 56, destructibleByDash: false, destroyed: false, bobPhase: 0 },
    { id: 3, type: 'energy_barrier', x: 500, y: 0, width: 32, height: 86, destructibleByDash: false, destroyed: false, bobPhase: 0 },
    { id: 4, type: 'crystal_wall', x: 700, y: 0, width: 48, height: 148, destructibleByDash: true, destroyed: false, bobPhase: 0 },
  ];

  for (const obs of samples) {
    const hb = getObstacleHitbox(obs);
    assert.ok(hb.width < obs.width, `${obs.type} hitbox width must be smaller than sprite`);
    assert.ok(hb.height < obs.height, `${obs.type} hitbox height must be smaller than sprite`);
    assert.ok(hb.x > obs.x, `${obs.type} hitbox left must be inset`);
    assert.ok(hb.y > obs.y - obs.height, `${obs.type} hitbox top must be inset`);
  }
});

import { LINEAGE_CONFIGS } from '../../customization/lineages';

test('Floating rocks leave safe running clearance underneath and crystal walls respect dash cooldown', () => {
  const u = new Unicorn();
  const spawner = new ObstacleSpawner();
  const diffSys = new DifficultySystem();
  spawner.createStarterWorld();
  const diff = diffSys.getState(800, 8000, 55);
  const chunk = spawner.ensureAhead(16000, diff, () => 0.52);

  const rocks = chunk.obstacles.filter((o) => o.type === 'floating_rock');
  for (const rock of rocks) {
    assert.ok(
      Math.abs(rock.y) >= u.hitboxHeight + 25,
      `Floating rock bottom y=${rock.y} must clear hitboxHeight=${u.hitboxHeight}`
    );
  }

  const walls = chunk.obstacles
    .filter((o) => o.type === 'crystal_wall')
    .sort((a, b) => a.x - b.x);
  const minDashRecoveryDist = diff.baseSpeed * Unicorn.DASH_COOLDOWN;
  for (let i = 1; i < walls.length; i++) {
    assert.ok(
      walls[i].x - walls[i - 1].x >= minDashRecoveryDist,
      'Consecutive crystal walls must allow Dash cooldown recovery'
    );
  }
});

test('Reinforced obstacles require Magma dash or Overcharge to smash, and Cryo slows double-jump descent', () => {
  const u = new Unicorn();
  u.reset(100, 0);
  u.isDashing = true;

  const reinforced: Obstacle = {
    id: 99,
    type: 'energy_barrier',
    x: 85,
    y: 0,
    width: 46,
    height: 84,
    destructibleByDash: false,
    reinforced: true,
    destroyed: false,
    bobPhase: 0,
  };

  // Standard Volt dash does NOT break reinforced obstacles (must jump over)
  const voltRes = resolveEntityCollisions(u, [], [reinforced], false, {
    breaksReinforcedObstacles: LINEAGE_CONFIGS.volt.dash.breaksReinforcedObstacles,
  });
  assert.equal(voltRes.fatalObstacle?.id, 99);
  assert.equal(reinforced.destroyed, false);

  // Magma fire charge dash DOES break reinforced obstacles
  const magmaRes = resolveEntityCollisions(u, [], [reinforced], false, {
    breaksReinforcedObstacles: LINEAGE_CONFIGS.magma.dash.breaksReinforcedObstacles,
  });
  assert.equal(magmaRes.fatalObstacle, null);
  assert.equal(magmaRes.smashedObstacles.length, 1);
  assert.equal(reinforced.destroyed, true);

  // Cryo double-jump glide slows descent compared to standard gravity
  const cryoUnicorn = new Unicorn();
  cryoUnicorn.reset(0, -140);
  cryoUnicorn.grounded = false;
  cryoUnicorn.airJumpsRemaining = 0;
  cryoUnicorn.vy = 120;

  const voltUnicorn = new Unicorn();
  voltUnicorn.reset(0, -140);
  voltUnicorn.grounded = false;
  voltUnicorn.airJumpsRemaining = 0;
  voltUnicorn.vy = 120;

  for (let i = 0; i < 12; i++) {
    stepUnicornPhysics(cryoUnicorn, {
      dt: 1 / 60,
      baseSpeed: 360,
      overchargeActive: false,
      jumpTriggered: false,
      dashTriggered: false,
      platforms: [],
      doubleJumpGlideGravityFactor: LINEAGE_CONFIGS.cryo.passive.doubleJumpGlideGravityFactor,
    });
    stepUnicornPhysics(voltUnicorn, {
      dt: 1 / 60,
      baseSpeed: 360,
      overchargeActive: false,
      jumpTriggered: false,
      dashTriggered: false,
      platforms: [],
      doubleJumpGlideGravityFactor: LINEAGE_CONFIGS.volt.passive.doubleJumpGlideGravityFactor,
    });
  }
  assert.ok(
    cryoUnicorn.y < voltUnicorn.y,
    `Cryo glide y=${cryoUnicorn.y} should stay higher longer than standard fall y=${voltUnicorn.y}`
  );

  // Verify every spawned reinforced obstacle is cleanly jumpable (height <= 92px)
  const spawner = new ObstacleSpawner();
  const diffSys = new DifficultySystem();
  spawner.createStarterWorld();
  const chunk = spawner.ensureAhead(18000, diffSys.getState(400, 4000, 40), () => 0.25);
  const spawnedReinforced = chunk.obstacles.filter((o) => o.reinforced);
  assert.ok(spawnedReinforced.length > 0, 'Spawner should emit reinforced obstacles past 75m');
  for (const obs of spawnedReinforced) {
    assert.ok(obs.height <= 92, `Reinforced obstacle height ${obs.height} must be jumpable`);
  }
});

