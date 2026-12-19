import { describe, expect, it } from 'vitest';
import { applyLift, ventLift } from '../src/core/vent.ts';
import { VENT } from '../src/config/tuning.ts';
import { WORLD } from '../src/data/world.ts';
import { Heightfield } from '../src/core/seabed.ts';

const flat = (): number => 1000;
const vents = [{ x: 500, height: 600, width: 200, scale: 1 }];

describe('hot springs', () => {
  it('lift strongest in the middle of the column, fading to its sides and top, none outside', () => {
    expect(ventLift(vents, flat, 500, 800)).toBeCloseTo(1);
    expect(ventLift(vents, flat, 580, 800)).toBeLessThan(0.6);
    expect(ventLift(vents, flat, 620, 800)).toBe(0);
    expect(ventLift(vents, flat, 500, 450)).toBeLessThan(0.5);
    expect(ventLift(vents, flat, 500, 300)).toBe(0);
  });

  it('carries a sister up, never faster than the column rises', () => {
    let vy = 0;
    let y = 950;
    for (let i = 0; i < 120; i++) {
      vy = applyLift(vy, ventLift(vents, flat, 500, y), VENT.lift, VENT.rise, 1 / 60);
      y += vy / 60;
      expect(vy).toBeGreaterThanOrEqual(-VENT.rise - 1e-6);
    }
    expect(y).toBeLessThan(700);
    // A sister already shooting up faster keeps her speed (the column never slows her).
    expect(applyLift(-900, 1, VENT.lift, VENT.rise, 1 / 60)).toBe(-900);
  });

  it('the hot springs stand on the deep trench floor and their columns stay in the water', () => {
    const hot = WORLD.vents.filter((v) => v.color === undefined);
    expect(hot.length).toBeGreaterThanOrEqual(3);
    const hf = new Heightfield(WORLD.seabed, WORLD.width, 8);
    for (const v of hot) {
      const g = hf.groundY(v.x);
      expect(g / 90).toBeGreaterThan(38);
      expect(g - v.height).toBeGreaterThan(400);
    }
  });

  it("the sunken city's fountain lifts the sisters from the square almost to the surface", () => {
    const fountain = WORLD.vents.find((v) => v.color !== undefined);
    expect(fountain).toBeDefined();
    const f = fountain as (typeof WORLD.vents)[number];
    const hf = new Heightfield(WORLD.seabed, WORLD.width, 8);
    const g = hf.groundY(f.x);
    expect(f.x).toBeGreaterThan(72700);
    expect(g - f.height).toBeGreaterThan(60);
    expect(g - f.height).toBeLessThan(400);
    expect(ventLift(WORLD.vents, (x) => hf.groundY(x), f.x, g - 400)).toBeGreaterThan(0.9);
  });
});
