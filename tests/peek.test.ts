import { describe, expect, it } from 'vitest';
import { PEEK } from '../src/config/tuning.ts';
import { crystalNote, PENTATONIC } from '../src/core/chime.ts';
import { createPeek, stepPeek } from '../src/core/peek.ts';


describe('a creature peeking out of a window', () => {
  it('peeks out now and then and ducks back down on its own', () => {
    const st = createPeek(0.5, PEEK);
    let up = 0;
    let down = 0;
    for (let i = 0; i < 60 * 40; i++) {
      stepPeek(st, false, false, 1 / 60, PEEK, () => 0.5);
      if (st.k >= 1) up++;
      if (st.k <= 0) down++;
    }
    expect(up).toBeGreaterThan(60);
    expect(down).toBeGreaterThan(60);
  });

  it('ducks at once when a sister rushes close, and peeks out at one who waits still', () => {
    const st = createPeek(0, PEEK);
    st.want = 1;
    st.k = 1;
    // Rushing: down within its duck time and stays down while she rushes about.
    for (let i = 0; i < 30; i++) stepPeek(st, true, false, 1 / 60, PEEK, () => 0.5);
    expect(st.k).toBe(0);
    for (let i = 0; i < 600; i++) stepPeek(st, true, false, 1 / 60, PEEK, () => 0.5);
    expect(st.k).toBe(0);
    // Waiting still near it: it comes up after a moment and stays up while she waits.
    for (let i = 0; i < 60 * (PEEK.stillTime + PEEK.rise + 0.2); i++) stepPeek(st, false, true, 1 / 60, PEEK, () => 0.5);
    expect(st.k).toBe(1);
    for (let i = 0; i < 60 * 20; i++) stepPeek(st, false, true, 1 / 60, PEEK, () => 0.5);
    expect(st.k).toBe(1);
  });
});

describe('singing crystals', () => {
  it('ring pentatonic notes, the biggest lowest', () => {
    expect(crystalNote(1.35, 0.55, 1.35)).toBe(0);
    expect(crystalNote(0.55, 0.55, 1.35)).toBe(24);
    let last = Infinity;
    for (let s = 0.5; s <= 1.4; s += 0.05) {
      const n = crystalNote(s, 0.55, 1.35);
      expect(PENTATONIC).toContain(n);
      expect(n).toBeLessThanOrEqual(last);
      last = n;
    }
  });
});
