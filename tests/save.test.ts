import { describe, expect, it } from 'vitest';
import { SAVE_KEY, defaultSave, loadSave, migrate, writeSave, type StorageLike } from '../src/core/save.ts';

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  getItem(k: string): string | null {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.data.set(k, v);
  }
}

describe('save', () => {
  it('uses the agreed key and has names, settings and book fields', () => {
    expect(SAVE_KEY).toBe('ocean.save.v1');
    const d = defaultSave();
    expect(d.version).toBe(1);
    expect(d.names).toEqual({ big: '', little: '' });
    expect(d.settings).toEqual({ sound: true, music: true, calmMode: false, quality: 'auto' });
    expect(d.book).toEqual({});
  });

  it('round-trips through storage', () => {
    const s = new MemoryStorage();
    const d = defaultSave();
    d.names.big = 'A';
    d.settings.calmMode = true;
    d.book.smallFish = { met: true, played: 2 };
    expect(writeSave(s, d)).toBe(true);
    expect(loadSave(s)).toEqual(d);
  });

  it('falls back to defaults when storage is missing, throws or holds junk', () => {
    expect(loadSave(null)).toEqual(defaultSave());
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadSave(throwing)).toEqual(defaultSave());
    expect(writeSave(throwing, defaultSave())).toBe(false);
    const s = new MemoryStorage();
    s.setItem(SAVE_KEY, '{not json');
    expect(loadSave(s)).toEqual(defaultSave());
  });

  it('repairs bad fields and keeps good ones', () => {
    const d = migrate({
      version: 1,
      names: { big: '  Name  ', little: 42 },
      settings: { sound: 'yes', music: false, quality: 'ultra' },
      book: { smallFish: { met: false, played: 3.7 }, 'bad id': { met: true }, crab: 'x' },
    });
    expect(d.names).toEqual({ big: 'Name', little: '' });
    expect(d.settings).toEqual({ sound: true, music: false, calmMode: false, quality: 'auto' });
    expect(d.book).toEqual({ smallFish: { met: true, played: 3 } });
  });

  it('does not guess at data from a newer version', () => {
    expect(migrate({ version: 99, names: { big: 'X', little: 'Y' } })).toEqual(defaultSave());
  });
});
