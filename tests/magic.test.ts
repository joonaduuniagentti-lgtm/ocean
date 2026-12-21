import { describe, expect, it } from 'vitest';
import { createMagic, resetMagic, stepMagic } from '../src/core/magic.ts';

const T = { changeTime: 0.5 };

describe('mermaid magic', () => {
  it('one touch switches it on however long it lasts, and the next touch switches it off', () => {
    const s = createMagic();
    expect(stepMagic(s, true, false, T, 0.1)).toBe(1);
    for (let i = 0; i < 40; i++) expect(stepMagic(s, true, false, T, 0.1)).toBe(0);
    expect(s.on).toBe(true);
    expect(s.w).toBe(1);
    // Not touching any more but not away yet: the shell stays quiet.
    stepMagic(s, false, false, T, 0.1);
    expect(stepMagic(s, true, false, T, 0.1)).toBe(0);
    stepMagic(s, false, true, T, 0.1);
    expect(stepMagic(s, true, false, T, 0.1)).toBe(-1);
    for (let i = 0; i < 10; i++) stepMagic(s, false, true, T, 0.1);
    expect(s.w).toBe(0);
  });

  it('the dock gives the legs back at once', () => {
    const s = createMagic();
    stepMagic(s, true, false, T, 1);
    resetMagic(s);
    expect(s).toEqual({ on: false, w: 0, armed: true });
  });
});
