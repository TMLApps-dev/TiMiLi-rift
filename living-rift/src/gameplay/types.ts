import type { MagicAbilityId } from '../core/GameConfig';

export interface Vec2 {
  x: number;
  y: number;
}

export type PlayerMoodState =
  | 'idle'
  | 'walking'
  | 'jumping'
  | 'weaving'
  | 'celebrating'
  | 'startled';

export interface InputIntent {
  moveAxisX: number;
  jumpPressed: boolean;
  weavePointerDown: boolean;
  weavePointerPos: Vec2 | null;
  activeAbility: MagicAbilityId;
}

export interface WeaveAnchorNode {
  id: string;
  objectId: string;
  position: Vec2;
  radius: number;
  kind: 'bridge_socket' | 'energy_source' | 'energy_receiver' | 'mechanism' | 'barrier_post';
  acceptedAbilities: readonly MagicAbilityId[];
  connectedToIds: readonly string[];
}

export interface WeaveStrokeState {
  active: boolean;
  ability: MagicAbilityId;
  startAnchor: WeaveAnchorNode | null;
  points: Vec2[];
  hoveredTargetAnchor: WeaveAnchorNode | null;
  validCandidate: boolean;
}

export interface PathValidationResult {
  valid: boolean;
  reason: 'ok' | 'out_of_range' | 'blocked_by_obstacle' | 'incompatible_anchor' | 'same_anchor';
  distance: number;
}

export interface AnchorDetectorContract {
  findAnchorAtPoint(point: Vec2, anchors: readonly WeaveAnchorNode[], toleranceMultiplier?: number): WeaveAnchorNode | null;
}

export interface PathValidatorContract {
  validateConnection(
    from: WeaveAnchorNode,
    to: WeaveAnchorNode,
    ability: MagicAbilityId,
    maxLength: number
  ): PathValidationResult;
}
