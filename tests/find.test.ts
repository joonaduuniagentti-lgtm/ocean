import { describe, expect, it } from 'vitest';
import { createFind, stepFind } from '../src/core/find.ts';

const p = { openTime: 0.6, closeTime: 1, closeAfter: 4 };

describe('finds (the wreck chest)', () => {
  it('opens once when a sister comes near, stays open while she is near, closes after she leaves', () => {
    const s = createFind();
    let found = 0;
    const run = (near: boolean, seconds: number): void => {
      for (let t = 0; t < seconds; t += 1 / 60) if (stepFind(s, near, p, 1 / 60)) found++;
    };
    run(false, 1);
    expect(s.open).toBe(0);
    run(true, 1);
    expect(s.open).toBe(1);
    expect(found).toBe(1);
    run(false, 3);
    expect(s.open).toBe(1);
    run(false, 3);
    expect(s.open).toBe(0);
    run(true, 0.2);
    expect(found).toBe(2);
  });
});
