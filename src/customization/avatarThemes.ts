export type AvatarThemeId =
  | 'volt'
  | 'magma'
  | 'ruby'
  | 'emerald'
  | 'amethyst'
  | 'solar'
  | 'arctic'
  | 'shadow'
  | 'rose';

export interface AvatarTheme {
  id: AvatarThemeId;
  bodyPrimary: string;
  bodyHighlight: string;
  bodyDark: string;
  manePrimary: string;
  maneSecondary: string;
  armorAccent: string;
  hornColor: string;
  hornTip: string;
  eyeIris: string;
  hoofEnergy: string;
  trailColor: string;
  swatchPrimary: string;
  swatchSecondary: string;
}

export const AVATAR_THEMES: readonly AvatarTheme[] = [
  {
    id: 'volt',
    bodyPrimary: '#0EA5E9',
    bodyHighlight: '#38BDF8',
    bodyDark: '#1E40AF',
    manePrimary: '#67E8F9',
    maneSecondary: '#0284C7',
    armorAccent: '#FACC15',
    hornColor: '253, 224, 71',
    hornTip: '#FFFFFF',
    eyeIris: '#0EA5E9',
    hoofEnergy: '#67E8F9',
    trailColor: '#67E8F9',
    swatchPrimary: '#0EA5E9',
    swatchSecondary: '#FACC15',
  },
  {
    id: 'magma',
    bodyPrimary: '#18181B',
    bodyHighlight: '#3F3F46',
    bodyDark: '#09090B',
    manePrimary: '#FB923C',
    maneSecondary: '#C2410C',
    armorAccent: '#F97316',
    hornColor: '251, 146, 60',
    hornTip: '#FFF7ED',
    eyeIris: '#F97316',
    hoofEnergy: '#FDBA74',
    trailColor: '#F97316',
    swatchPrimary: '#18181B',
    swatchSecondary: '#F97316',
  },
  {
    id: 'ruby',
    bodyPrimary: '#DC2626',
    bodyHighlight: '#F87171',
    bodyDark: '#7F1D1D',
    manePrimary: '#FDE047',
    maneSecondary: '#B91C1C',
    armorAccent: '#FACC15',
    hornColor: '253, 224, 71',
    hornTip: '#FEF9C3',
    eyeIris: '#F59E0B',
    hoofEnergy: '#FDE047',
    trailColor: '#FB7185',
    swatchPrimary: '#DC2626',
    swatchSecondary: '#FACC15',
  },
  {
    id: 'emerald',
    bodyPrimary: '#10B981',
    bodyHighlight: '#34D399',
    bodyDark: '#065F46',
    manePrimary: '#5EEAD4',
    maneSecondary: '#047857',
    armorAccent: '#A7F3D0',
    hornColor: '94, 234, 212',
    hornTip: '#ECFDF5',
    eyeIris: '#14B8A6',
    hoofEnergy: '#5EEAD4',
    trailColor: '#2DD4BF',
    swatchPrimary: '#10B981',
    swatchSecondary: '#2DD4BF',
  },
  {
    id: 'amethyst',
    bodyPrimary: '#8B5CF6',
    bodyHighlight: '#A78BFA',
    bodyDark: '#4C1D95',
    manePrimary: '#E879F9',
    maneSecondary: '#6D28D9',
    armorAccent: '#FDE047',
    hornColor: '240, 171, 252',
    hornTip: '#FFFFFF',
    eyeIris: '#C084FC',
    hoofEnergy: '#E879F9',
    trailColor: '#D946EF',
    swatchPrimary: '#8B5CF6',
    swatchSecondary: '#E879F9',
  },
  {
    id: 'solar',
    bodyPrimary: '#F59E0B',
    bodyHighlight: '#FBBF24',
    bodyDark: '#9A3412',
    manePrimary: '#FEF08A',
    maneSecondary: '#EA580C',
    armorAccent: '#FFFBEB',
    hornColor: '254, 240, 138',
    hornTip: '#FFFFFF',
    eyeIris: '#EA580C',
    hoofEnergy: '#FDE047',
    trailColor: '#FB923C',
    swatchPrimary: '#F59E0B',
    swatchSecondary: '#EA580C',
  },
  {
    id: 'arctic',
    bodyPrimary: '#7DD3FC',
    bodyHighlight: '#E0F2FE',
    bodyDark: '#0369A1',
    manePrimary: '#F8FAFC',
    maneSecondary: '#38BDF8',
    armorAccent: '#CBD5E1',
    hornColor: '224, 242, 254',
    hornTip: '#FFFFFF',
    eyeIris: '#0284C7',
    hoofEnergy: '#BAE6FD',
    trailColor: '#E0F2FE',
    swatchPrimary: '#7DD3FC',
    swatchSecondary: '#E2E8F0',
  },
  {
    id: 'shadow',
    bodyPrimary: '#1E293B',
    bodyHighlight: '#475569',
    bodyDark: '#0F172A',
    manePrimary: '#A855F7',
    maneSecondary: '#4C1D95',
    armorAccent: '#C084FC',
    hornColor: '192, 132, 252',
    hornTip: '#F3E8FF',
    eyeIris: '#A855F7',
    hoofEnergy: '#C084FC',
    trailColor: '#A855F7',
    swatchPrimary: '#1E293B',
    swatchSecondary: '#A855F7',
  },
  {
    id: 'rose',
    bodyPrimary: '#EC4899',
    bodyHighlight: '#F472B6',
    bodyDark: '#831843',
    manePrimary: '#F9A8D4',
    maneSecondary: '#DB2777',
    armorAccent: '#FDE047',
    hornColor: '249, 168, 212',
    hornTip: '#FFF1F2',
    eyeIris: '#DB2777',
    hoofEnergy: '#F472B6',
    trailColor: '#F472B6',
    swatchPrimary: '#EC4899',
    swatchSecondary: '#F43F5E',
  },
] as const;

const THEME_MAP: Record<AvatarThemeId, AvatarTheme> = AVATAR_THEMES.reduce(
  (acc, theme) => {
    acc[theme.id] = theme;
    return acc;
  },
  {} as Record<AvatarThemeId, AvatarTheme>
);

export function isValidAvatarThemeId(value: unknown): value is AvatarThemeId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(THEME_MAP, value);
}

export function getAvatarTheme(id: AvatarThemeId | undefined | null): AvatarTheme {
  if (id && isValidAvatarThemeId(id)) {
    return THEME_MAP[id];
  }
  return THEME_MAP.volt;
}
