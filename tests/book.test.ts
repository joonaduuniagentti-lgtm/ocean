import { describe, expect, it } from 'vitest';
import { bookComplete, bookProgress, celebrationDue, recordMet, recordPlayed, starCount, starsOf } from '../src/core/book.ts';
import { defaultSave, migrate } from '../src/core/save.ts';

const FP = 3;

describe('fish book', () => {
  it('earns met, played and friend stars', () => {
    const save = defaultSave();
    expect(starCount(save.book.crab, FP)).toBe(0);
    expect(recordMet(save, 'crab')).toEqual({ newSpecies: true, newStar: true, newFriend: false });
    expect(recordMet(save, 'crab').newSpecies).toBe(false);
    expect(starsOf(save.book.crab, FP)).toEqual({ met: true, played: false, friend: false });
    expect(recordPlayed(save, 'crab', FP).newStar).toBe(true);
    expect(recordPlayed(save, 'crab', FP).newStar).toBe(false);
    const third = recordPlayed(save, 'crab', FP);
    expect(third.newFriend).toBe(true);
    expect(starCount(save.book.crab, FP)).toBe(3);
    // Counting stops at friend.
    recordPlayed(save, 'crab', FP);
    expect(save.book.crab?.played).toBe(FP);
  });

  it('a play also meets the species', () => {
    const save = defaultSave();
    const c = recordPlayed(save, 'octopus', FP);
    expect(c.newSpecies).toBe(true);
    expect(starsOf(save.book.octopus, FP)).toEqual({ met: true, played: true, friend: false });
  });

  it('knows when the book is complete and when to celebrate', () => {
    const save = defaultSave();
    const ids = ['a', 'b'];
    expect(bookComplete(save, ids, FP)).toBe(false);
    for (const id of ids) for (let i = 0; i < FP; i++) recordPlayed(save, id, FP);
    expect(bookComplete(save, ids, FP)).toBe(true);
    expect(bookProgress(save, ids, FP)).toEqual({ stars: 6, max: 6, met: 2 });
    expect(celebrationDue(save, ids, FP)).toBe(true);
    save.celebrated = ids.length;
    expect(celebrationDue(save, ids, FP)).toBe(false);
    // A new species makes the book incomplete; completing it again celebrates again.
    const more = [...ids, 'c'];
    expect(celebrationDue(save, more, FP)).toBe(false);
    for (let i = 0; i < FP; i++) recordPlayed(save, 'c', FP);
    expect(celebrationDue(save, more, FP)).toBe(true);
  });

  it('progress and the celebration marker survive a save round trip', () => {
    const save = defaultSave();
    recordPlayed(save, 'turtle', FP);
    save.celebrated = 4;
    const back = migrate(JSON.parse(JSON.stringify(save)));
    expect(back.book.turtle).toEqual({ met: true, played: 1 });
    expect(back.celebrated).toBe(4);
    expect(migrate({ ...save, celebrated: 'x' }).celebrated).toBe(0);
  });
});
