import { ENGINE_BASE_CONFIG, type MagicAbilityId } from '../core/GameConfig';

export interface LevelProgressRecord {
  completed: boolean;
  bestScore: number;
  bestStars: 0 | 1 | 2 | 3;
}

export interface LivingRiftSaveProfile {
  version: 1;
  language: 'fr' | 'en';
  muted: boolean;
  unlockedAbilities: MagicAbilityId[];
  levels: Record<string, LevelProgressRecord>;
}

export interface PersistenceAdapterContract {
  load(): LivingRiftSaveProfile;
  save(profile: LivingRiftSaveProfile): void;
  reset(): LivingRiftSaveProfile;
}

export function createDefaultSaveProfile(): LivingRiftSaveProfile {
  return {
    version: 1,
    language: 'en',
    muted: false,
    unlockedAbilities: ['connect'],
    levels: {},
  };
}

export class LocalPersistenceAdapter implements PersistenceAdapterContract {
  private readonly storageKey: string;

  constructor(storageKey = ENGINE_BASE_CONFIG.saveStorageKey) {
    this.storageKey = storageKey;
  }

  load(): LivingRiftSaveProfile {
    try {
      if (typeof localStorage === 'undefined') {
        return createDefaultSaveProfile();
      }
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return createDefaultSaveProfile();
      const parsed = JSON.parse(raw) as Partial<LivingRiftSaveProfile>;
      const defaults = createDefaultSaveProfile();
      return {
        version: 1,
        language: parsed.language === 'fr' ? 'fr' : 'en',
        muted: Boolean(parsed.muted),
        unlockedAbilities: Array.isArray(parsed.unlockedAbilities)
          ? (parsed.unlockedAbilities as MagicAbilityId[])
          : defaults.unlockedAbilities,
        levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
      };
    } catch {
      return createDefaultSaveProfile();
    }
  }

  save(profile: LivingRiftSaveProfile): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(this.storageKey, JSON.stringify(profile));
    } catch {
      // Ignore storage quota or sandbox errors cleanly on portals
    }
  }

  reset(): LivingRiftSaveProfile {
    const fresh = createDefaultSaveProfile();
    this.save(fresh);
    return fresh;
  }
}
