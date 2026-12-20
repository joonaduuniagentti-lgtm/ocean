import { describe, expect, it } from 'vitest';
import { Heightfield, bumpTop, collideWithGround, footprintDrop, profileY, restingY, ROCK_SPREAD } from '../src/core/seabed.ts';
import { WORLD } from '../src/data/world.ts';

const profile = [[0, 100], [100, 200], [200, 200], [300, 400]] as const;

describe('seabed', () => {
  it('passes through the profile points and is smooth between them', () => {
    expect(profileY(profile, 0)).toBe(100);
    expect(profileY(profile, 100)).toBeCloseTo(200, 6);
    expect(profileY(profile, 300)).toBe(400);
    const a = profileY(profile, 99.9);
    const b = profileY(profile, 100.1);
    expect(Math.abs(a - b)).toBeLessThan(0.5);
  });

  it('rock bumps raise the ground', () => {
    const hf = new Heightfield(profile, 300, 4, [{ x: 150, baseY: 200, w: 80, h: 40 }]);
    expect(hf.groundY(150)).toBeCloseTo(160, 0);
    expect(hf.groundY(60)).toBeCloseTo(profileY(profile, 60), 0);
    expect(bumpTop({ x: 0, baseY: 0, w: 10, h: 5 }, 20)).toBe(Number.POSITIVE_INFINITY);
  });

  it('a bump with an outline follows it: flat tops, steep ramps, nothing outside it', () => {
    const outline = [[-100, 0], [-80, 120], [20, 120], [40, 40], [100, 40], [110, 0]] as const;
    const hf = new Heightfield([[0, 500], [1000, 500]], 1000, 4, [{ x: 500, baseY: 500, w: 220, h: 120, outline }]);
    expect(hf.groundY(460)).toBeCloseTo(380, 0);
    expect(hf.groundY(500)).toBeCloseTo(380, 0);
    expect(hf.groundY(580)).toBeCloseTo(460, 0);
    // Half way up the ramp.
    expect(hf.groundY(410)).toBeCloseTo(440, 0);
    // Outside the outline the sand is untouched.
    expect(hf.groundY(380)).toBeCloseTo(500, 3);
    expect(hf.groundY(620)).toBeCloseTo(500, 3);
  });

  it('pushes a swimmer out of the ground and stops her sinking', () => {
    const hf = new Heightfield(profile, 300, 4);
    const body = { x: 150, y: 210, vx: 50, vy: 120, angle: 0, facing: 1 };
    const out = { hit: false, x: 0, y: 0, impact: 0 };
    collideWithGround(body, [{ ox: 0, oy: 0, r: 20 }], 1, hf, out);
    expect(out.hit).toBe(true);
    expect(out.impact).toBe(120);
    expect(body.y + 20).toBeLessThanOrEqual(hf.groundY(150) + 1e-6);
    expect(body.vy).toBe(0);
    expect(body.vx).toBe(50);
  });

  it('the world seabed slopes from the shore down to the trench floor', () => {
    const hf = new Heightfield(WORLD.seabed, WORLD.width, 8);
    expect(hf.groundY(100)).toBeLessThan(0);
    expect(hf.groundY(1200) / 90).toBeGreaterThan(3);
    expect(hf.groundY(1200) / 90).toBeLessThan(8);
    expect(hf.groundY(24000) / 90).toBeGreaterThan(44);
    expect(hf.groundY(24000)).toBeLessThanOrEqual(WORLD.bottom);
    // A long way: the deepest point is more than 22 000 units (about 250 m) from the dock.
    let deepest = 0;
    for (let x = 0; x <= WORLD.width; x += 50) if (hf.groundY(x) > hf.groundY(deepest)) deepest = x;
    expect(deepest).toBeGreaterThan(22000);
  });

  it('no rock hangs in the water: each rests on the deepest ground under it and still shows uphill', () => {
    const hf = new Heightfield(WORLD.seabed, WORLD.width, 8);
    let onSlope = 0;
    for (const r of WORLD.rocks) {
      const base = restingY(hf, r.x, r.w, ROCK_SPREAD);
      // Its flat underside is at or below the ground all the way across.
      for (let k = -0.5; k <= 0.5; k += 0.05) expect(base).toBeGreaterThanOrEqual(hf.groundY(r.x + r.w * k) - 0.01);
      // ...and it stands at least 40 units above the highest ground under it (unless it is the unseen
      // solid shape of a picture, which has nothing of its own to show).
      const drop = footprintDrop(hf, r.x, r.w, ROCK_SPREAD) + (r.sink ?? 0);
      if (!r.unseen) expect(r.h - drop).toBeGreaterThanOrEqual(40);
      if (drop > 60) onSlope++;
    }
    // Rocks and cliffs stand on the slopes too (the drop-off, the rise), not only on level ground.
    expect(onSlope).toBeGreaterThan(10);
  });
});
