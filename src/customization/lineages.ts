import {
  getAvatarTheme,
  type AvatarTheme,
  type AvatarThemeId,
} from './avatarThemes';

export type LineageId = 'volt' | 'magma' | 'cryo' | 'aether';
export type LineageTrailStyle = 'electric' | 'embers' | 'ice' | 'prism';

export interface LineageConfig {
  id: LineageId;
  unlockScore: number;
  defaultThemeId: AvatarThemeId;
  variantThemeIds: readonly AvatarThemeId[];
  accentColor: string;
  badgeBg: string;
  badgeBorder: string;
  trailStyle: LineageTrailStyle;
  trailColors: readonly string[];
  passive: {
    crystalMagnetRadius: number;
    hitsShieldPerRun: number;
    doubleJumpGlideGravityFactor: number;
    comboWindowSeconds: number;
  };
  dash: {
    speedMultiplier: number;
    dashPickupPaddingBonus: number;
    breaksReinforcedObstacles: boolean;
    slowNearbyObstaclesSeconds: number;
    comboPerCrystalDuringDash: number;
  };
}

export const LINEAGES: readonly LineageConfig[] = [
  {
    id: 'volt',
    unlockScore: 0,
    defaultThemeId: 'volt',
    variantThemeIds: ['volt', 'emerald'],
    accentColor: '#38BDF8',
    badgeBg: 'rgba(14, 165, 233, 0.2)',
    badgeBorder: 'rgba(103, 232, 249, 0.55)',
    trailStyle: 'electric',
    trailColors: ['#38BDF8', '#FACC15', '#E0F2FE'],
    passive: {
      crystalMagnetRadius: 112,
      hitsShieldPerRun: 0,
      doubleJumpGlideGravityFactor: 1,
      comboWindowSeconds: 2.0,
    },
    dash: {
      speedMultiplier: 2.48,
      dashPickupPaddingBonus: 28,
      breaksReinforcedObstacles: false,
      slowNearbyObstaclesSeconds: 0,
      comboPerCrystalDuringDash: 0,
    },
  },
  {
    id: 'magma',
    unlockScore: 5000,
    defaultThemeId: 'magma',
    variantThemeIds: ['magma', 'solar', 'ruby'],
    accentColor: '#F97316',
    badgeBg: 'rgba(249, 115, 22, 0.2)',
    badgeBorder: 'rgba(251, 146, 60, 0.6)',
    trailStyle: 'embers',
    trailColors: ['#F97316', '#FDBA74', '#EF4444'],
    passive: {
      crystalMagnetRadius: 0,
      hitsShieldPerRun: 1,
      doubleJumpGlideGravityFactor: 1,
      comboWindowSeconds: 2.0,
    },
    dash: {
      speedMultiplier: 2.2,
      dashPickupPaddingBonus: 0,
      breaksReinforcedObstacles: true,
      slowNearbyObstaclesSeconds: 0,
      comboPerCrystalDuringDash: 0,
    },
  },
  {
    id: 'cryo',
    unlockScore: 15000,
    defaultThemeId: 'arctic',
    variantThemeIds: ['arctic', 'rose'],
    accentColor: '#BAE6FD',
    badgeBg: 'rgba(125, 211, 252, 0.2)',
    badgeBorder: 'rgba(224, 242, 254, 0.55)',
    trailStyle: 'ice',
    trailColors: ['#E0F2FE', '#7DD3FC', '#CBD5E1'],
    passive: {
      crystalMagnetRadius: 0,
      hitsShieldPerRun: 0,
      doubleJumpGlideGravityFactor: 0.54,
      comboWindowSeconds: 2.0,
    },
    dash: {
      speedMultiplier: 2.2,
      dashPickupPaddingBonus: 0,
      breaksReinforcedObstacles: false,
      slowNearbyObstaclesSeconds: 1.5,
      comboPerCrystalDuringDash: 0,
    },
  },
  {
    id: 'aether',
    unlockScore: 30000,
    defaultThemeId: 'amethyst',
    variantThemeIds: ['amethyst', 'shadow'],
    accentColor: '#C084FC',
    badgeBg: 'rgba(168, 85, 247, 0.22)',
    badgeBorder: 'rgba(232, 121, 249, 0.58)',
    trailStyle: 'prism',
    trailColors: ['#E879F9', '#38BDF8', '#FDE047'],
    passive: {
      crystalMagnetRadius: 0,
      hitsShieldPerRun: 0,
      doubleJumpGlideGravityFactor: 1,
      comboWindowSeconds: 3.0,
    },
    dash: {
      speedMultiplier: 2.2,
      dashPickupPaddingBonus: 0,
      breaksReinforcedObstacles: false,
      slowNearbyObstaclesSeconds: 0,
      comboPerCrystalDuringDash: 1,
    },
  },
] as const;

export const LINEAGE_CONFIGS: Record<LineageId, LineageConfig> = LINEAGES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<LineageId, LineageConfig>
);

export function isValidLineageId(value: unknown): value is LineageId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(LINEAGE_CONFIGS, value);
}

export function getLineageConfig(id: LineageId | undefined | null): LineageConfig {
  if (id && isValidLineageId(id)) {
    return LINEAGE_CONFIGS[id];
  }
  return LINEAGE_CONFIGS.volt;
}

export function getThemesForLineage(id: LineageId): AvatarTheme[] {
  const cfg = getLineageConfig(id);
  return cfg.variantThemeIds.map((themeId) => getAvatarTheme(themeId));
}

export function getLineageForThemeId(themeId: AvatarThemeId): LineageId {
  for (let i = 0; i < LINEAGES.length; i++) {
    const lineage = LINEAGES[i];
    if (lineage.variantThemeIds.includes(themeId)) {
      return lineage.id;
    }
  }
  return 'volt';
}

export function isLineageUnlocked(id: LineageId, cumulativeScore: number): boolean {
  return Math.max(0, cumulativeScore) >= getLineageConfig(id).unlockScore;
}

export function getRemainingScoreToUnlock(id: LineageId, cumulativeScore: number): number {
  const target = getLineageConfig(id).unlockScore;
  return Math.max(0, target - Math.max(0, Math.floor(cumulativeScore)));
}

export function getUnlockedLineages(cumulativeScore: number): LineageId[] {
  return LINEAGES.filter((l) => isLineageUnlocked(l.id, cumulativeScore)).map((l) => l.id);
}

export function getNewlyUnlockedLineages(
  previousCumulativeScore: number,
  nextCumulativeScore: number
): LineageId[] {
  return LINEAGES.filter(
    (l) =>
      l.unlockScore > 0 &&
      previousCumulativeScore < l.unlockScore &&
      nextCumulativeScore >= l.unlockScore
  ).map((l) => l.id);
}
