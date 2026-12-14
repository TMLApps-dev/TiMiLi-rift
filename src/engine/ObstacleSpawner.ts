import type { Crystal, CrystalKind } from '../entities/Crystal';
import type { Obstacle, ObstacleType } from '../entities/Obstacle';
import type { Platform } from '../entities/Platform';
import { ScoreSystem } from '../systems/ScoreSystem';
import type { DifficultyState } from '../systems/DifficultySystem';

export interface SpawnedWorldChunk {
  platforms: Platform[];
  obstacles: Obstacle[];
  crystals: Crystal[];
}

export class ObstacleSpawner {
  private nextId = 1;
  private frontierX = 0;
  private lastCrystalWallX = -2000;
  private chunkIndex = 0;
  private lastMainPlatform: Platform | null = null;

  reset(): void {
    this.nextId = 1;
    this.frontierX = 0;
    this.lastCrystalWallX = -2000;
    this.chunkIndex = 0;
    this.lastMainPlatform = null;
  }

  createStarterWorld(): SpawnedWorldChunk {
    this.reset();
    const platforms: Platform[] = [];
    const obstacles: Obstacle[] = [];
    const crystals: Crystal[] = [];

    // Long safe starter floating island so the player sees Volt run immediately
    const starterWidth = 1050;
    const starterPlat: Platform = {
      id: this.nextId++,
      kind: 'main_island',
      x: -220,
      y: 0,
      width: starterWidth + 220,
      height: 120,
      hasLeftBridgePost: false,
      hasRightBridgePost: false,
      seed: 1,
    };
    platforms.push(starterPlat);
    this.lastMainPlatform = starterPlat;

    // Beginner-friendly welcoming crystal line and gentle jump arc
    for (let i = 0; i < 4; i++) {
      crystals.push(this.makeCrystal(260 + i * 56, -42, 'cyan'));
    }
    for (let i = 0; i < 3; i++) {
      crystals.push(this.makeCrystal(610 + i * 52, -108 - (i === 1 ? 26 : 0), i === 1 ? 'gold' : 'cyan'));
    }

    this.frontierX = starterWidth;
    this.chunkIndex = 1;
    return { platforms, obstacles, crystals };
  }

  getFrontierX(): number {
    return this.frontierX;
  }

  advanceFrontierTo(nextFrontierX: number): void {
    if (nextFrontierX > this.frontierX) {
      this.frontierX = nextFrontierX;
      this.lastMainPlatform = null;
    }
  }

  ensureAhead(
    targetRightX: number,
    difficulty: DifficultyState,
    rng: () => number = Math.random
  ): SpawnedWorldChunk {
    const platforms: Platform[] = [];
    const obstacles: Obstacle[] = [];
    const crystals: Crystal[] = [];

    while (this.frontierX < targetRightX) {
      const chunk = this.generateNextChunk(difficulty, rng);
      platforms.push(...chunk.platforms);
      obstacles.push(...chunk.obstacles);
      crystals.push(...chunk.crystals);
    }

    return { platforms, obstacles, crystals };
  }

  private generateNextChunk(
    difficulty: DifficultyState,
    rng: () => number
  ): SpawnedWorldChunk {
    const platforms: Platform[] = [];
    const obstacles: Obstacle[] = [];
    const crystals: Crystal[] = [];

    const idx = this.chunkIndex++;
    const distanceMeters = this.frontierX / ScoreSystem.PIXELS_PER_METER;

    // Decide if a gap precedes this island (keep gaps fair and capped well under max jump)
    const shouldHaveGap = idx > 1 && rng() < difficulty.gapChance;
    if (shouldHaveGap) {
      if (this.lastMainPlatform) {
        this.lastMainPlatform.hasRightBridgePost = true;
      }
      const minGap = difficulty.isIntroPhase ? 125 : 145;
      const maxGap = difficulty.isIntroPhase ? 165 : Math.min(245, 165 + difficulty.level * 9);
      const gapWidth = minGap + rng() * (maxGap - minGap);

      // Place a rewarding crystal arc guiding the player cleanly across the gap
      const gapMidX = this.frontierX + gapWidth * 0.5;
      const arcCount = 4;
      for (let i = 0; i < arcCount; i++) {
        const t = (i / (arcCount - 1)) * 2 - 1; // -1..1
        const cx = gapMidX + t * (gapWidth * 0.44);
        const cy = -126 + t * t * 52;
        crystals.push(this.makeCrystal(cx, cy, i === 1 || i === 2 ? 'gold' : 'cyan'));
      }

      this.frontierX += gapWidth;
    }

    // Island width (always plenty of landing & takeoff runway)
    const islandWidth = difficulty.isIntroPhase
      ? 720 + rng() * 240
      : 680 + rng() * 520;

    const islandStart = this.frontierX;
    const islandY = 0;

    const mainPlat: Platform = {
      id: this.nextId++,
      kind: 'main_island',
      x: islandStart,
      y: islandY,
      width: islandWidth,
      height: 120,
      hasLeftBridgePost: shouldHaveGap,
      hasRightBridgePost: false,
      seed: idx + 10,
    };
    platforms.push(mainPlat);
    this.lastMainPlatform = mainPlat;

    // Safe margins at island edges so landings and jumps are never unfair
    const safeStartMargin = shouldHaveGap ? Math.max(250, difficulty.baseSpeed * 0.65) : 140;
    const safeEndMargin = Math.max(200, difficulty.baseSpeed * 0.5);
    let cursorX = islandStart + safeStartMargin;
    const limitX = islandStart + islandWidth - safeEndMargin;

    let bridgeStart = -1;
    let bridgeEnd = -1;

    // Optional elevated sky bridge with high crystals (requires jump or double jump from ground)
    if (!difficulty.isIntroPhase && islandWidth > 860 && rng() < 0.42) {
      const bridgeW = 240;
      const bridgeX = islandStart + islandWidth * 0.36;
      const bridgeY = -128;
      bridgeStart = bridgeX - 60;
      bridgeEnd = bridgeX + bridgeW + 60;
      platforms.push({
        id: this.nextId++,
        kind: 'elevated_bridge',
        x: bridgeX,
        y: bridgeY,
        width: bridgeW,
        height: 26,
        hasLeftBridgePost: false,
        hasRightBridgePost: false,
        seed: idx + 100,
      });

      // Sky crystals above elevated bridge
      for (let i = 0; i < 4; i++) {
        const isGold = i === 1 || i === 2;
        crystals.push(
          this.makeCrystal(bridgeX + 35 + i * 55, bridgeY - 48, isGold ? 'gold' : 'cyan')
        );
      }
    }

    const fairSpacing = Math.max(difficulty.minObstacleSpacing, difficulty.baseSpeed * 0.92);

    // Populate obstacles & crystal formations along the island
    while (cursorX < limitX - 65) {
      const roll = rng();
      if (roll < difficulty.obstacleDensity) {
        let obsType = this.pickObstacleType(cursorX, distanceMeters, difficulty, rng);
        // Never spawn an overhead floating rock overlapping an elevated bridge
        if (obsType === 'floating_rock' && cursorX >= bridgeStart && cursorX <= bridgeEnd) {
          obsType = 'spikes';
        }
        const canReinforce =
          !difficulty.isIntroPhase &&
          distanceMeters >= 75 &&
          (obsType === 'energy_barrier' || obsType === 'spikes') &&
          rng() < 0.28;
        const obs = this.createObstacle(obsType, cursorX, islandY, canReinforce);
        obstacles.push(obs);

        // Pair every obstacle with crystal trails guiding the ideal jump / dash path
        if (obsType === 'crystal_wall') {
          this.lastCrystalWallX = cursorX;
          // Lead-in crystal + 3 reward crystals behind for dashing through
          crystals.push(this.makeCrystal(cursorX - 48, -50, 'cyan'));
          for (let i = 0; i < 3; i++) {
            crystals.push(
              this.makeCrystal(
                cursorX + obs.width + 44 + i * 44,
                -50,
                i === 2 ? 'gold' : 'cyan'
              )
            );
          }
        } else if (obsType === 'floating_rock') {
          // Guide either safely underneath on ground or high double-jump arc above
          if (rng() < 0.5) {
            for (let i = 0; i < 3; i++) {
              crystals.push(this.makeCrystal(cursorX - 24 + i * 56, -42, 'cyan'));
            }
          } else {
            for (let i = 0; i < 3; i++) {
              const t = i - 1;
              crystals.push(
                this.makeCrystal(
                  cursorX + obs.width * 0.5 + t * 58,
                  -224 + t * t * 24,
                  i === 1 ? 'gold' : 'cyan'
                )
              );
            }
          }
        } else {
          // Parabolic jump arc crystals guiding the player cleanly over spikes / energy barrier
          const peakY = obs.height + 72;
          const midX = cursorX + obs.width * 0.5;
          crystals.push(this.makeCrystal(midX - 56, -(peakY - 26), 'cyan'));
          crystals.push(this.makeCrystal(midX, -peakY, rng() < 0.4 ? 'gold' : 'cyan'));
          crystals.push(this.makeCrystal(midX + 56, -(peakY - 26), 'cyan'));
        }

        cursorX += obs.width + fairSpacing + rng() * 110;
      } else {
        // Pure crystal cluster (ground run or high double-jump arc)
        if (rng() < 0.45) {
          for (let i = 0; i < 3; i++) {
            crystals.push(
              this.makeCrystal(cursorX + i * 52, -162 - (i === 1 ? 30 : 0), i === 1 ? 'gold' : 'cyan')
            );
          }
        } else {
          for (let i = 0; i < 4; i++) {
            crystals.push(this.makeCrystal(cursorX + i * 48, -44, 'cyan'));
          }
        }
        cursorX += 265 + rng() * 90;
      }
    }

    this.frontierX += islandWidth;
    return { platforms, obstacles, crystals };
  }

  private pickObstacleType(
    x: number,
    distanceMeters: number,
    difficulty: DifficultyState,
    rng: () => number
  ): ObstacleType {
    // Guarantee Dash cooldown (0.9s) has always recovered before the next crystal wall
    const minCrystalWallCooldownDist = difficulty.baseSpeed * 1.65;
    const canSpawnCrystalWall =
      difficulty.crystalWallAllowed && x - this.lastCrystalWallX > minCrystalWallCooldownDist;

    if (distanceMeters < 45) {
      return 'spikes';
    }

    const r = rng();
    if (canSpawnCrystalWall && r < 0.24) {
      return 'crystal_wall';
    }
    if (r < 0.48) {
      return 'spikes';
    }
    if (r < 0.74) {
      return 'energy_barrier';
    }
    return 'floating_rock';
  }

  private createObstacle(
    type: ObstacleType,
    x: number,
    groundY: number,
    reinforced = false
  ): Obstacle {
    switch (type) {
      case 'spikes':
        return {
          id: this.nextId++,
          type,
          x,
          y: groundY,
          width: reinforced ? 68 : 64,
          height: reinforced ? 48 : 44,
          destructibleByDash: false,
          reinforced,
          destroyed: false,
          bobPhase: 0,
        };
      case 'energy_barrier':
        return {
          id: this.nextId++,
          type,
          x,
          y: groundY,
          width: reinforced ? 46 : 40,
          height: reinforced ? 84 : 76,
          destructibleByDash: false,
          reinforced,
          destroyed: false,
          bobPhase: x * 0.01,
        };
      case 'floating_rock':
        // Bottom sits at groundY - 108: Volt (72px tall hitbox) clears safely underneath OR double-jumps over!
        return {
          id: this.nextId++,
          type,
          x,
          y: groundY - 108,
          width: 74,
          height: 56,
          destructibleByDash: false,
          reinforced: false,
          destroyed: false,
          bobPhase: x * 0.02,
        };
      case 'crystal_wall':
        return {
          id: this.nextId++,
          type,
          x,
          y: groundY,
          width: 48,
          height: 148,
          destructibleByDash: true,
          reinforced: false,
          destroyed: false,
          bobPhase: x * 0.01,
        };
    }
  }

  private makeCrystal(x: number, y: number, kind: CrystalKind): Crystal {
    const isGold = kind === 'gold';
    return {
      id: this.nextId++,
      x,
      y,
      kind,
      radius: isGold ? 16 : 13,
      shardValue: isGold ? 3 : 1,
      basePoints: isGold ? 30 : 10,
      overchargeValue: isGold ? 16 : 9,
      collected: false,
      bobPhase: x * 0.025,
    };
  }
}
