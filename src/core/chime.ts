/**
 * Singing crystals (a tunnel with `chime`): each crystal rings a note as a sister swims past,
 * like the bars of a xylophone. The notes are pentatonic, so any run of them sounds like a tune.
 */
import { clamp01 } from './math.ts';

/** Semitones above the base note, low to high. */
export const PENTATONIC: readonly number[] = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

/** A crystal's note by its size between `small` and `big`: the biggest ring lowest. */
export function crystalNote(size: number, small: number, big: number): number {
  const u = clamp01((size - small) / (big - small));
  return PENTATONIC[Math.round((1 - u) * (PENTATONIC.length - 1))] as number;
}
