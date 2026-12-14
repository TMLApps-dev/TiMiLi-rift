import type { MagicAbilityId } from '../core/GameConfig';
import type { Vec2 } from '../gameplay/types';

export type PuzzleObjectType =
  | 'floating_island'
  | 'broken_bridge'
  | 'energy_crystal'
  | 'energy_beacon'
  | 'ancient_gate'
  | 'rotary_prism'
  | 'hazard_thorn'
  | 'ancient_mechanism';

export interface IslandPlatformDefinition {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  biomeTint?: 'meadow' | 'crystal' | 'sanctuary';
  hasFoliage?: boolean;
}

export interface PuzzleObjectDefinition {
  id: string;
  type: PuzzleObjectType;
  position: Vec2;
  size?: { width: number; height: number };
  anchorIds: readonly string[];
  requiredConnections?: number;
  initialActive?: boolean;
  metadata?: Record<string, string | number | boolean>;
}

export interface AnchorBlueprint {
  id: string;
  objectId: string;
  x: number;
  y: number;
  radius: number;
  kind: 'bridge_socket' | 'energy_source' | 'energy_receiver' | 'mechanism' | 'barrier_post';
  acceptedAbilities: readonly MagicAbilityId[];
}

export interface ConnectionLinkRule {
  fromAnchorId: string;
  toAnchorId: string;
  ability: MagicAbilityId;
  buildsBridge?: boolean;
  powersObjectId?: string;
}

export interface ObjectiveRule {
  id: string;
  type: 'restore_bridges' | 'power_beacons' | 'collect_star_shards' | 'reach_portal';
  targetCount: number;
  descriptionKey: string;
}

export interface LevelDefinition {
  id: string;
  chapter: number;
  orderInChapter: number;
  titleKey: string;
  unlockedAbilities: readonly MagicAbilityId[];
  bounds: { width: number; height: number };
  spawnPoint: Vec2;
  goalPortalPoint: Vec2;
  parMoves: number;
  islands: readonly IslandPlatformDefinition[];
  anchors: readonly AnchorBlueprint[];
  puzzleObjects: readonly PuzzleObjectDefinition[];
  validLinks: readonly ConnectionLinkRule[];
  objectives: readonly ObjectiveRule[];
}

export interface LevelObjectiveProgress {
  levelId: string;
  completedObjectives: number;
  totalObjectives: number;
  activeLinksCount: number;
  collectedShards: number;
}

export interface LevelResult {
  levelId: string;
  completed: boolean;
  starsEarned: 1 | 2 | 3;
  score: number;
  connectionsMade: number;
  elapsedMs: number;
}
