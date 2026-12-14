import type { MagicAbilityId } from '../core/GameConfig';

export interface ChapterDefinition {
  id: number;
  titleKey: string;
  featuredAbility: MagicAbilityId;
  levelIds: readonly string[];
  requiredStarsToUnlock: number;
}

export interface WorldProgressionState {
  currentChapter: number;
  currentLevelId: string;
  unlockedAbilities: readonly MagicAbilityId[];
  totalStars: number;
  completedLevelIds: readonly string[];
}
