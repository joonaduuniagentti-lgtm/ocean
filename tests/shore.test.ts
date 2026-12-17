import { describe, expect, it } from 'vitest';
import { SHORE, SURFACE } from '../src/config/tuning.ts';
import { shoreStop } from '../src/core/shore.ts';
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

  it('anywhere up the beach, she is put back where the water is deep enough, close to the edge', () => {
    let edge = Infinity;
    for (let x = 54000; x < WORLD.width; x += 10) {
      if (ground(x) < need) {
        edge = x;
        break;
      }
    }
    expect(edge).toBeLessThan(WORLD.width);
    for (let x = edge; x < WORLD.width - 20; x += 120) {
      const s = shoreStop(ground, x, need);
      expect(s).toBeLessThan(edge + 1);
      expect(s).toBeGreaterThan(edge - 40);
      expect(ground(s)).toBeGreaterThanOrEqual(need);
    }
  });
});
