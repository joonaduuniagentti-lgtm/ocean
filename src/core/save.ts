/**
 * Local save (DESIGN §13): one JSON entry in localStorage, versioned, migrated on load, with safe
 * defaults when storage is missing, blocked or holds something unexpected.
 */

export const SAVE_KEY = 'ocean.save.v1';
export const SAVE_VERSION = 1;

export type QualitySetting = 'auto' | 'high' | 'medium' | 'low';

export interface BookEntry {
  /** Swam close at least once. */
  met: boolean;
  /** How many times its play was triggered. */
  played: number;
}

export interface SaveData {
  version: typeof SAVE_VERSION;
  /** Player-typed names; an empty string means "use the default display name". */
  names: { big: string; little: string };
  settings: { sound: boolean; music: boolean; calmMode: boolean; quality: QualitySetting };
  book: Record<string, BookEntry>;
  /** Number of species the book had when its completion was last celebrated (0 = never). */
  celebrated: number;
  /** One-time things already shown: the names panel and the two first-run hints. */
  seen: { names: boolean; swimHint: boolean; tapHint: boolean };
  /** Night mode is on (the day/night button). */
  night: boolean;
  /** Helping in the sea: things brought back to their owners (quest id → item ids). */
  quests: Record<string, string[]>;
  /** Lost babies brought back to their mothers (ids). */
  reunions: string[];
  /** The hide-and-seek octopus: how many rounds have been played through. */
  seekRounds: number;
}

/** The part of the Web Storage API the save needs. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    names: { big: '', little: '' },
    settings: { sound: true, music: true, calmMode: false, quality: 'auto' },
    book: {},
    celebrated: 0,
    seen: { names: false, swimHint: false, tapHint: false },
    night: false,
    quests: {},
    reunions: [],
    seekRounds: 0,
  };
}

const MAX_NAME = 24;
const QUALITIES: readonly QualitySetting[] = ['auto', 'high', 'medium', 'low'];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function cleanName(v: unknown): string {
  return typeof v === 'string' ? v.trim().slice(0, MAX_NAME) : '';
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

/**
 * Turns anything read from storage into valid current-version save data. Unknown or broken
 * fields fall back to defaults; known older versions are upgraded step by step.
 */
export function migrate(raw: unknown): SaveData {
  const out = defaultSave();
  if (!isRecord(raw)) return out;
  // Data written by a newer game version is not understood: start fresh rather than guess.
  // Future versions add their upgrade steps here, oldest first, before the field checks below.
  const v = typeof raw.version === 'number' ? raw.version : SAVE_VERSION;
  if (v > SAVE_VERSION) return out;
  const source = raw;

  if (isRecord(source.names)) {
    out.names.big = cleanName(source.names.big);
    out.names.little = cleanName(source.names.little);
  }
  if (isRecord(source.settings)) {
    const s = source.settings;
    out.settings.sound = bool(s.sound, out.settings.sound);
    out.settings.music = bool(s.music, out.settings.music);
    out.settings.calmMode = bool(s.calmMode, out.settings.calmMode);
    if (QUALITIES.includes(s.quality as QualitySetting)) out.settings.quality = s.quality as QualitySetting;
  }
  if (isRecord(source.book)) {
    for (const [id, entry] of Object.entries(source.book)) {
      if (!isRecord(entry) || !/^[a-z][a-zA-Z0-9]*$/.test(id)) continue;
      const played = typeof entry.played === 'number' && Number.isFinite(entry.played) ? Math.max(0, Math.floor(entry.played)) : 0;
      out.book[id] = { met: bool(entry.met, false) || played > 0, played };
    }
  }
  if (typeof source.celebrated === 'number' && Number.isFinite(source.celebrated)) out.celebrated = Math.max(0, Math.floor(source.celebrated));
  if (isRecord(source.seen)) {
    out.seen.names = bool(source.seen.names, false);
    out.seen.swimHint = bool(source.seen.swimHint, false);
    out.seen.tapHint = bool(source.seen.tapHint, false);
  }
  out.night = bool(source.night, false);
  const ID = /^[a-z][a-zA-Z0-9]*$/;
  if (isRecord(source.quests)) {
    for (const [id, items] of Object.entries(source.quests)) {
      if (!ID.test(id) || !Array.isArray(items)) continue;
      out.quests[id] = [...new Set(items.filter((x): x is string => typeof x === 'string' && ID.test(x)))];
    }
  }
  if (Array.isArray(source.reunions)) out.reunions = [...new Set(source.reunions.filter((x): x is string => typeof x === 'string' && ID.test(x)))];
  if (typeof source.seekRounds === 'number' && Number.isFinite(source.seekRounds)) out.seekRounds = Math.max(0, Math.floor(source.seekRounds));
  return out;
}

/** Clears the fish book and the helping progress (settings: start again). Names, settings, night mode and seen hints stay. */
export function resetProgress(save: SaveData): void {
  save.book = {};
  save.celebrated = 0;
  save.quests = {};
  save.reunions = [];
  save.seekRounds = 0;
}

/** The name to show for a sister: the typed one, or the default display name. */
export function displayName(typed: string, fallback: string): string {
  const t = typed.trim();
  return t === '' ? fallback : t;
}

/** Stores a typed name: trimmed and capped; the default itself (or nothing) is stored as ''. */
export function cleanTypedName(typed: string, fallback: string): string {
  const t = typed.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
  return t === fallback ? '' : t;
}

export function loadSave(storage: StorageLike | null | undefined): SaveData {
  if (!storage) return defaultSave();
  try {
    const text = storage.getItem(SAVE_KEY);
    return text ? migrate(JSON.parse(text)) : defaultSave();
  } catch {
    return defaultSave();
  }
}

/** Returns false when the data could not be stored (private mode, quota, blocked storage). */
export function writeSave(storage: StorageLike | null | undefined, data: SaveData): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** Safely gets window.localStorage, which can throw when blocked. */
export function browserStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
