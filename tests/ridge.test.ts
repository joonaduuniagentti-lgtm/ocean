import { describe, expect, it } from 'vitest';
import { Ridge } from '../src/core/ridge.ts';
import { WORLD } from '../src/data/world.ts';
import { Heightfield } from '../src/core/seabed.ts';
import { SURFACE } from '../src/config/tuning.ts';

const ridge = new Ridge(WORLD.ridges[0] as NonNullable<(typeof WORLD.ridges)[0]>);
const hf = new Heightfield(WORLD.seabed, WORLD.width, 8);
const out = { dx: 0, dy: 0 };

describe('the island ridge and its tunnel', () => {
  it('its ends meet the seabed, it stands out of the water, and the tunnel runs inside it above the floor', () => {
    expect(Math.abs(ridge.topAt(ridge.x0) - hf.groundY(ridge.x0))).toBeLessThan(30);
    expect(Math.abs(ridge.topAt(ridge.x1) - hf.groundY(ridge.x1))).toBeLessThan(30);
    expect(Math.min(...WORLD.ridges[0]!.top.map((p) => p[1]))).toBeLessThan(-100);
    for (let x = ridge.x0 + 150; x < ridge.x1 - 260; x += 25) {
      const c = ridge.tunnelAt(x);
      const h = ridge.tunnelHalf(x);
      // Rock above the tunnel and the seabed well below it.
      expect(ridge.topAt(x)).toBeLessThan(c - h);
      expect(hf.groundY(x)).toBeGreaterThan(c + h + 60);
      expect(ridge.solid(x, c)).toBe(false);
      expect(ridge.solid(x, c - h - 20)).toBe(true);
    }
  });

  it('nobody can swim over it at the surface: the island blocks the water from top to bottom outside the tunnel', () => {
    for (let x = 43900; x < 45900; x += 50) expect(ridge.topAt(x)).toBeLessThan(SURFACE.minY - 60);
  });

  it('a circle is pushed out of the rock: out of the face, back into the tunnel, but straight into the mouth', () => {
    // Pressed against the warm cliff face, well above the tunnel: pushed out (leftwards).
    ridge.push(43560, 1500, 30, out);
    expect(out.dx).toBeLessThan(0);
    // In the tunnel touching its ceiling: pushed down; touching its floor: pushed up.
    const x = 44500;
    const c = ridge.tunnelAt(x);
    const h = ridge.tunnelHalf(x);
    ridge.push(x, c - h + 10, 30, out);
    expect(out.dy).toBeGreaterThan(0);
    ridge.push(x, c + h - 10, 30, out);
    expect(out.dy).toBeLessThan(0);
    ridge.push(x, c, 30, out);
    expect(out.dx === 0 && out.dy === 0).toBe(true);
    // Lined up with the mouth: free to swim in.
    const mx = 43360;
    ridge.push(mx, ridge.tunnelAt(mx), 30, out);
    expect(out.dx === 0 && out.dy === 0).toBe(true);
    // Deep in the rock next to the tunnel: back into the tunnel, not out to the far surface.
    ridge.push(x, c + h + 25, 30, out);
    expect(out.dy).toBeLessThan(0);
    expect(Math.abs(out.dy)).toBeLessThan(120);
  });
});
