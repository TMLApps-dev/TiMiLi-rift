export const LIVING_RIFT_PALETTE = {
  midnightBlue: 0x0b1938,
  midnightDeep: 0x071026,
  turquoise: 0x22d3ee,
  turquoiseBright: 0x67e8f9,
  softGold: 0xfacc15,
  softGoldWarm: 0xfef08a,
  mintGreen: 0x6ee7b7,
  lavender: 0xc4b5fd,
  skyBlue: 0x38bdf8,
  coralWarning: 0xfb7185,
  creamWhite: 0xf8fafc,
} as const;

export const LIVING_RIFT_CSS_PALETTE = {
  midnightBlue: '#0B1938',
  turquoise: '#22D3EE',
  softGold: '#FACC15',
  mintGreen: '#6EE7B7',
  lavender: '#C4B5FD',
  skyBlue: '#38BDF8',
} as const;

export type MagicAbilityId =
  | 'connect'
  | 'redirect'
  | 'rotate'
  | 'protect'
  | 'activate';

export interface MagicAbilityMeta {
  id: MagicAbilityId;
  order: number;
  accentHex: number;
  unlockStage: number;
  implementedInPrototype: boolean;
}

export const MAGIC_ABILITIES: readonly MagicAbilityMeta[] = [
  {
    id: 'connect',
    order: 1,
    accentHex: LIVING_RIFT_PALETTE.turquoise,
    unlockStage: 1,
    implementedInPrototype: true,
  },
  {
    id: 'redirect',
    order: 2,
    accentHex: LIVING_RIFT_PALETTE.softGold,
    unlockStage: 2,
    implementedInPrototype: false,
  },
  {
    id: 'rotate',
    order: 3,
    accentHex: LIVING_RIFT_PALETTE.lavender,
    unlockStage: 3,
    implementedInPrototype: false,
  },
  {
    id: 'protect',
    order: 4,
    accentHex: LIVING_RIFT_PALETTE.mintGreen,
    unlockStage: 4,
    implementedInPrototype: false,
  },
  {
    id: 'activate',
    order: 5,
    accentHex: LIVING_RIFT_PALETTE.skyBlue,
    unlockStage: 5,
    implementedInPrototype: false,
  },
] as const;

export const ENGINE_BASE_CONFIG = {
  logicalWidth: 1280,
  logicalHeight: 720,
  maxDpr: 2,
  backgroundColor: '#0B1938',
  saveStorageKey: 'timili_living_rift_save_v1',
} as const;
