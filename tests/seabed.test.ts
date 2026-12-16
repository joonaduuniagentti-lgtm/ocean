import { describe, expect, it } from 'vitest';
import { Heightfield, bumpTop, collideWithGround, profileY } from '../src/core/seabed.ts';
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
    expect(hf.groundY(9000) / 90).toBeGreaterThan(44);
    expect(hf.groundY(9000)).toBeLessThanOrEqual(WORLD.bottom);
  });
});
