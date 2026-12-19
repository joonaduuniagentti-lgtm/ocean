import { describe, expect, it } from 'vitest';
import { SHORE, SURFACE } from '../src/config/tuning.ts';
import { shoreStop, shoreStopFront } from '../src/core/shore.ts';
import { Heightfield } from '../src/core/seabed.ts';
import { WORLD } from '../src/data/world.ts';

describe('the snowy shore: the sisters stop in the water, they do not swim up onto land', () => {
  const g = new Heightfield(WORLD.seabed, WORLD.width, 8);
  const ground = (x: number): number => g.groundY(x);
  const need = SURFACE.minY + SHORE.minDepth;

  it('the sea really ends in dry land', () => {
    expect(ground(WORLD.width - 10)).toBeLessThan(0);
  });

  it('out at sea nothing changes', () => {
    for (const x of [1000, 20000, 50000, 54000]) expect(shoreStop(ground, x, need)).toBe(x);
  });

  it('out at sea her front never moves her, not even by a rounding hair (she would stop dead)', () => {
    // Where x + reach crosses a power of two (just after the dive, near x = 1950) x + front - front
    // is not always x.
    for (const reach of [SHORE.reach, SHORE.reach * 0.8]) {
      for (let x = 860; x < 2100; x += 0.37) {
        for (const facing of [1, -1]) expect(shoreStopFront(ground, x, facing, reach, need)).toBe(x);
      }
    }
  });

  /** The first x from `from` going `dir` where the water is too shallow: the water's edge. */
  const edgeFrom = (from: number, dir: number): number => {
    for (let x = from; x > 0 && x < WORLD.width; x += dir * 10) if (ground(x) < need) return x;
    return Infinity;
  };
  // The land bridge between the polar sea and the warm sea (from either side), and the last beach.
  const shores = [
    { name: 'the snowy shore', from: 54000, dir: 1 },
    { name: 'the warm beach under the palms', from: 60000, dir: -1 },
    { name: 'the last beach', from: 84000, dir: 1 },
  ];

  it('anywhere up a beach, she is put back where the water is deep enough, close to the edge', () => {
    for (const sh of shores) {
      const edge = edgeFrom(sh.from, sh.dir);
      expect(Number.isFinite(edge), sh.name).toBe(true);
      for (let k = 0; k < 8; k++) {
        const x = edge + sh.dir * k * 120;
        if (ground(x) >= need || x > WORLD.width - 20) continue;
        const s = shoreStop(ground, x, need);
        expect(Math.abs(s - edge), sh.name).toBeLessThan(41);
        expect((s - edge) * sh.dir, sh.name).toBeLessThanOrEqual(0);
        expect(ground(s)).toBeGreaterThanOrEqual(need);
      }
    }
  });

  it('even her reaching hands stay in the water: facing the beach she stops a body length short', () => {
    const reach = SHORE.reach;
    for (const sh of shores) {
      const edge = edgeFrom(sh.from, sh.dir);
      for (let k = -6; k < 6; k++) {
        const x = edge + sh.dir * k * 90;
        if (x > WORLD.width - 200) continue;
        const s = shoreStopFront(ground, x, sh.dir, reach, need);
        expect(ground(s + sh.dir * reach), sh.name).toBeGreaterThanOrEqual(need - 1);
        expect((s - x) * sh.dir, sh.name).toBeLessThanOrEqual(0);
      }
      // Facing the sea, nothing pushes her (her front is in deep water).
      const sea = edge - sh.dir * 1500;
      expect(shoreStopFront(ground, sea, -sh.dir, reach, need)).toBe(sea);
    }
  });
});
