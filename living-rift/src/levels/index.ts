import type { LevelDefinition } from '../puzzles/types';

/**
 * Reusable level registry for TiMiLi: The Living Rift.
 * Populated progressively starting in Stage 1 (CONNECT ability prototype levels).
 */
export const LEVEL_REGISTRY: readonly LevelDefinition[] = [];

export function getLevelById(levelId: string): LevelDefinition | undefined {
  return LEVEL_REGISTRY.find((lvl) => lvl.id === levelId);
}
