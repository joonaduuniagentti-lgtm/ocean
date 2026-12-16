import { describe, expect, it } from 'vitest';
import { SpatialHash } from '../src/core/spatialHash.ts';
import { mulberry32 } from '../src/core/rng.ts';

describe('spatial hash', () => {
  it('finds every point within the radius (and no far ones)', () => {
    const rng = mulberry32(3);
    const h = new SpatialHash(50, 500);
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < 500; i++) {
      xs.push(rng() * 2000 - 1000);
      ys.push(rng() * 2000 - 1000);
      h.insert(i, xs[i] as number, ys[i] as number);
    }
    const out = new Int32Array(500);
    for (let q = 0; q < 50; q++) {
      const qx = rng() * 2000 - 1000;
      const qy = rng() * 2000 - 1000;
      const n = h.query(qx, qy, 80, out);
      const found = new Set(Array.from(out.subarray(0, n)));
      expect(found.size).toBe(n);
      for (let i = 0; i < 500; i++) {
        const d = Math.hypot((xs[i] as number) - qx, (ys[i] as number) - qy);
        if (d <= 80) expect(found.has(i)).toBe(true);
        if (d > 80 * 1.5 + 50 * 1.5) expect(found.has(i)).toBe(false);
      }
    }
  });

  it('clear empties it', () => {
    const h = new SpatialHash(50, 10);
    h.insert(0, 1, 1);
    h.clear();
    expect(h.query(1, 1, 10, new Int32Array(4))).toBe(0);
  });
});
