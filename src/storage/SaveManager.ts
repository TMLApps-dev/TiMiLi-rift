import { isValidAvatarThemeId, type AvatarThemeId } from '../customization/avatarThemes';
import {
  getLineageForThemeId,
  getNewlyUnlockedLineages,
  isValidLineageId,
  type LineageId,
} from '../customization/lineages';
import type { Language } from '../localization/i18n';

export const SAVE_STORAGE_KEY = 'timili_rift_horn_save_v1';
export const SAVE_SCHEMA_VERSION = 3;

export interface GameSettings {
  reducedMotion: boolean;
  screenShake: boolean;
  showControlHints: boolean;
}

export interface SaveData {
  version: number;
  bestScore: number;
  cumulativeScore: number;
  bestDistance: number;
  totalShards: number;
  bestCombo: number;
  riftsRestored: number;
  soundEnabled: boolean;
  language: Language;
  lineage: LineageId;
  avatarTheme: AvatarThemeId;
  celebratedUnlocks: LineageId[];
  settings: GameSettings;
}

export function createDefaultSaveData(): SaveData {
  let prefersReduced = false;
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {
    prefersReduced = false;
  }

  return {
    version: SAVE_SCHEMA_VERSION,
    bestScore: 0,
    cumulativeScore: 0,
    bestDistance: 0,
    totalShards: 0,
    bestCombo: 1,
    riftsRestored: 0,
    soundEnabled: true,
    language: 'fr',
    lineage: 'volt',
    avatarTheme: 'volt',
    celebratedUnlocks: ['volt'],
    settings: {
      reducedMotion: prefersReduced,
      screenShake: true,
      showControlHints: true,
    },
  };
}

function sanitizeNonNegInt(value: unknown, fallback: number, min = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.floor(value));
}

function sanitizeBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function validateSaveData(raw: unknown): SaveData {
  const defaults = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') return defaults;

  const obj = raw as Record<string, unknown>;
  const rawSettings =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Record<string, unknown>)
      : {};

  const bestScore = sanitizeNonNegInt(obj.bestScore, defaults.bestScore, 0);
  // Migrate v1 saves smoothly: seed cumulativeScore from bestScore if absent
  const cumulativeScore = Math.max(
    bestScore,
    sanitizeNonNegInt(obj.cumulativeScore, bestScore, 0)
  );

  const language: Language = obj.language === 'en' ? 'en' : 'fr';
  const avatarTheme: AvatarThemeId = isValidAvatarThemeId(obj.avatarTheme)
    ? obj.avatarTheme
    : 'volt';

  const lineage: LineageId = isValidLineageId(obj.lineage)
    ? obj.lineage
    : getLineageForThemeId(avatarTheme);

  const rawCelebrated = Array.isArray(obj.celebratedUnlocks) ? obj.celebratedUnlocks : [];
  const celebratedSet = new Set<LineageId>(['volt']);
  for (let i = 0; i < rawCelebrated.length; i++) {
    const item = rawCelebrated[i];
    if (isValidLineageId(item)) {
      celebratedSet.add(item);
    }
  }

  return {
    version: SAVE_SCHEMA_VERSION,
    bestScore,
    cumulativeScore,
    bestDistance: sanitizeNonNegInt(obj.bestDistance, defaults.bestDistance, 0),
    totalShards: sanitizeNonNegInt(obj.totalShards, defaults.totalShards, 0),
    bestCombo: Math.min(5, sanitizeNonNegInt(obj.bestCombo, defaults.bestCombo, 1)),
    riftsRestored: sanitizeNonNegInt(obj.riftsRestored, defaults.riftsRestored, 0),
    soundEnabled: sanitizeBool(obj.soundEnabled, defaults.soundEnabled),
    language,
    lineage,
    avatarTheme,
    celebratedUnlocks: Array.from(celebratedSet),
    settings: {
      reducedMotion: sanitizeBool(rawSettings.reducedMotion, defaults.settings.reducedMotion),
      screenShake: sanitizeBool(rawSettings.screenShake, defaults.settings.screenShake),
      showControlHints: sanitizeBool(
        rawSettings.showControlHints,
        defaults.settings.showControlHints
      ),
    },
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function isLocalStorageAvailable(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const probeKey = '__timili_storage_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

export class SaveManager {
  private storage: StorageLike | null;
  private storageAvailable: boolean;

  constructor(storage?: StorageLike | null) {
    if (storage !== undefined) {
      this.storage = storage;
      this.storageAvailable = storage !== null;
    } else {
      const available = isLocalStorageAvailable();
      this.storageAvailable = available;
      try {
        this.storage = available && typeof window !== 'undefined' ? window.localStorage : null;
      } catch {
        this.storage = null;
        this.storageAvailable = false;
      }
    }
  }

  isStorageAvailable(): boolean {
    return this.storageAvailable;
  }

  load(): SaveData {
    if (!this.storage) return createDefaultSaveData();
    try {
      const raw = this.storage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return createDefaultSaveData();
      const parsed = JSON.parse(raw) as unknown;
      return validateSaveData(parsed);
    } catch {
      return createDefaultSaveData();
    }
  }

  save(data: SaveData): boolean {
    if (!this.storage) return false;
    try {
      const validated = validateSaveData(data);
      this.storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(validated));
      return true;
    } catch {
      return false;
    }
  }

  recordRun(
    current: SaveData,
    run: {
      score: number;
      distance: number;
      shards: number;
      maxCombo: number;
      riftsRestored?: number;
    }
  ): { updated: SaveData; isNewBestScore: boolean; newlyUnlockedLineages: LineageId[] } {
    const score = Math.max(0, Math.floor(run.score));
    const distance = Math.max(0, Math.floor(run.distance));
    const shards = Math.max(0, Math.floor(run.shards));
    const maxCombo = Math.max(1, Math.min(5, Math.floor(run.maxCombo)));
    const riftsAdded = Math.max(0, Math.floor(run.riftsRestored ?? 0));

    const isNewBestScore = score > current.bestScore;
    const prevCumulative = Math.max(current.bestScore, current.cumulativeScore);
    const nextCumulative = prevCumulative + score;
    const newlyUnlockedLineages = getNewlyUnlockedLineages(prevCumulative, nextCumulative);

    const updated: SaveData = {
      ...current,
      version: SAVE_SCHEMA_VERSION,
      bestScore: Math.max(current.bestScore, score),
      cumulativeScore: nextCumulative,
      bestDistance: Math.max(current.bestDistance, distance),
      totalShards: current.totalShards + shards,
      bestCombo: Math.max(current.bestCombo, maxCombo),
      riftsRestored: (current.riftsRestored ?? 0) + riftsAdded,
    };
    this.save(updated);
    return { updated, isNewBestScore, newlyUnlockedLineages };
  }

  markLineagesCelebrated(current: SaveData, ids: LineageId[]): SaveData {
    const merged = new Set<LineageId>([...current.celebratedUnlocks, ...ids]);
    const updated: SaveData = {
      ...current,
      celebratedUnlocks: Array.from(merged),
    };
    this.save(updated);
    return updated;
  }

  resetRecords(current: SaveData): SaveData {
    const updated: SaveData = {
      ...current,
      version: SAVE_SCHEMA_VERSION,
      bestScore: 0,
      cumulativeScore: 0,
      bestDistance: 0,
      totalShards: 0,
      bestCombo: 1,
      riftsRestored: 0,
      celebratedUnlocks: ['volt'],
    };
    this.save(updated);
    return updated;
  }
}
