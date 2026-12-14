import type { MagicAbilityId } from '../core/GameConfig';

export interface AbilitySlotView {
  id: MagicAbilityId;
  unlocked: boolean;
  active: boolean;
}

export interface HudViewState {
  levelId: string;
  score: number;
  starsPossible: number;
  completedObjectives: number;
  totalObjectives: number;
  activeAbility: MagicAbilityId;
  abilities: readonly AbilitySlotView[];
  soundMuted: boolean;
  isPaused: boolean;
}

export interface UIBridgeContract {
  updateHud(state: HudViewState): void;
  showTutorialHint(hintKey: string): void;
  hideTutorialHint(): void;
}
