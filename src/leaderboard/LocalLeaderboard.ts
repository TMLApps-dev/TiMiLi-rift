export const LOCAL_LEADERBOARD_STORAGE_KEY = 'timili_local_leaderboard_v1';
export const MAX_LOCAL_LEADERBOARD_ENTRIES = 10;

export interface LocalLeaderboardEntry {
  id: string;
  score: number;
  distance: number;
  dateIso: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface RecordLeaderboardRunInput {
  score: number;
  distance: number;
  dateIso?: string;
}

export interface RecordLeaderboardRunResult {
  entries: LocalLeaderboardEntry[];
  insertedId: string | null;
  rank: number | null;
}

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore restricted storage access
  }
  return null;
}

function sanitizeNumber(value: unknown, min = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return min;
  return Math.max(min, Math.floor(value));
}

function sanitizeEntry(raw: unknown, fallbackIndex: number): LocalLeaderboardEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const score = sanitizeNumber(record.score, 0);
  const distance = sanitizeNumber(record.distance, 0);
  const rawDate = typeof record.dateIso === 'string' ? record.dateIso : '';
  const parsedTime = Date.parse(rawDate);
  const dateIso = Number.isFinite(parsedTime) ? new Date(parsedTime).toISOString() : new Date(0).toISOString();
  const id =
    typeof record.id === 'string' && record.id.trim().length > 0
      ? record.id.trim()
      : `entry-${parsedTime || 0}-${fallbackIndex}`;

  return {
    id,
    score,
    distance,
    dateIso,
  };
}

function compareEntries(a: LocalLeaderboardEntry, b: LocalLeaderboardEntry): number {
  if (b.score !== a.score) return b.score - a.score;
  if (b.distance !== a.distance) return b.distance - a.distance;
  return Date.parse(b.dateIso) - Date.parse(a.dateIso);
}

function createEntryId(dateIso: string): string {
  const rand = Math.floor(Math.random() * 1_000_000)
    .toString(36)
    .padStart(4, '0');
  return `run-${Date.parse(dateIso)}-${rand}`;
}

export class LocalLeaderboardManager {
  private readonly storage: StorageLike | null;

  constructor(storage?: StorageLike) {
    this.storage = storage ?? getBrowserStorage();
  }

  load(): LocalLeaderboardEntry[] {
    if (!this.storage) return [];
    try {
      const raw = this.storage.getItem(LOCAL_LEADERBOARD_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      const valid: LocalLeaderboardEntry[] = [];
      for (let i = 0; i < parsed.length; i++) {
        const clean = sanitizeEntry(parsed[i], i);
        if (clean) valid.push(clean);
      }
      valid.sort(compareEntries);
      return valid.slice(0, MAX_LOCAL_LEADERBOARD_ENTRIES);
    } catch {
      return [];
    }
  }

  save(entries: LocalLeaderboardEntry[]): LocalLeaderboardEntry[] {
    const normalized = entries
      .map((entry, idx) => sanitizeEntry(entry, idx))
      .filter((entry): entry is LocalLeaderboardEntry => entry !== null)
      .sort(compareEntries)
      .slice(0, MAX_LOCAL_LEADERBOARD_ENTRIES);

    if (this.storage) {
      try {
        this.storage.setItem(LOCAL_LEADERBOARD_STORAGE_KEY, JSON.stringify(normalized));
      } catch {
        // Ignore quota or storage errors
      }
    }
    return normalized;
  }

  recordRun(input: RecordLeaderboardRunInput): RecordLeaderboardRunResult {
    const current = this.load();
    const parsedInputTime = input.dateIso ? Date.parse(input.dateIso) : Date.now();
    const dateIso = Number.isFinite(parsedInputTime)
      ? new Date(parsedInputTime).toISOString()
      : new Date().toISOString();

    const newEntry: LocalLeaderboardEntry = {
      id: createEntryId(dateIso),
      score: sanitizeNumber(input.score, 0),
      distance: sanitizeNumber(input.distance, 0),
      dateIso,
    };

    const next = [...current, newEntry]
      .sort(compareEntries)
      .slice(0, MAX_LOCAL_LEADERBOARD_ENTRIES);

    this.save(next);
    const index = next.findIndex((item) => item.id === newEntry.id);
    return {
      entries: next,
      insertedId: index >= 0 ? newEntry.id : null,
      rank: index >= 0 ? index + 1 : null,
    };
  }

  reset(): LocalLeaderboardEntry[] {
    if (this.storage) {
      try {
        if (typeof this.storage.removeItem === 'function') {
          this.storage.removeItem(LOCAL_LEADERBOARD_STORAGE_KEY);
        } else {
          this.storage.setItem(LOCAL_LEADERBOARD_STORAGE_KEY, '[]');
        }
      } catch {
        // Ignore storage errors
      }
    }
    return [];
  }
}
