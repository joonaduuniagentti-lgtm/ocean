/**
 * Fish book progress (DESIGN §8): three stars per species — met (swam close), played (its play
 * happened once) and friend (played `friendPlays` times). Pure functions over the save data.
 */
import type { BookEntry, SaveData } from './save.ts';

export interface Stars {
  met: boolean;
  played: boolean;
  friend: boolean;
}

export function starsOf(entry: BookEntry | undefined, friendPlays: number, out: Stars = { met: false, played: false, friend: false }): Stars {
  out.met = !!entry && (entry.met || entry.played > 0);
  out.played = !!entry && entry.played > 0;
  out.friend = !!entry && entry.played >= friendPlays;
  return out;
}

export function starCount(entry: BookEntry | undefined, friendPlays: number): number {
  const s = starsOf(entry, friendPlays);
  return (s.met ? 1 : 0) + (s.played ? 1 : 0) + (s.friend ? 1 : 0);
}

export interface BookChange {
  /** The species was met for the first time. */
  newSpecies: boolean;
  /** A star was earned. */
  newStar: boolean;
  /** It just became a friend. */
  newFriend: boolean;
}

function entry(save: SaveData, id: string): BookEntry {
  let e = save.book[id];
  if (!e) {
    e = { met: false, played: 0 };
    save.book[id] = e;
  }
  return e;
}

/** Records meeting a species. */
export function recordMet(save: SaveData, id: string): BookChange {
  const e = entry(save, id);
  const isNew = !e.met;
  e.met = true;
  return { newSpecies: isNew, newStar: isNew, newFriend: false };
}

/** Records that a species' play happened (also meets it). */
export function recordPlayed(save: SaveData, id: string, friendPlays: number): BookChange {
  const e = entry(save, id);
  const isNew = !e.met;
  const before = e.played;
  e.met = true;
  // Counting stops once it is a friend; the number is kept small and meaningful.
  if (e.played < friendPlays) e.played++;
  const newFriend = before < friendPlays && e.played >= friendPlays;
  return { newSpecies: isNew, newStar: isNew || before === 0 || newFriend, newFriend };
}

/** Every listed species has all three stars. */
export function bookComplete(save: SaveData, ids: readonly string[], friendPlays: number): boolean {
  return ids.length > 0 && ids.every((id) => starCount(save.book[id], friendPlays) === 3);
}

/** Total stars and the maximum. */
export function bookProgress(save: SaveData, ids: readonly string[], friendPlays: number): { stars: number; max: number; met: number } {
  let stars = 0;
  let met = 0;
  for (const id of ids) {
    const n = starCount(save.book[id], friendPlays);
    stars += n;
    if (n > 0) met++;
  }
  return { stars, max: ids.length * 3, met };
}

/** The celebration on the dock is due: the book is complete and has not been celebrated at this size. */
export function celebrationDue(save: SaveData, ids: readonly string[], friendPlays: number): boolean {
  return bookComplete(save, ids, friendPlays) && save.celebrated < ids.length;
}
