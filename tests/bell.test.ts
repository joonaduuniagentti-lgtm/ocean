import { describe, expect, it } from 'vitest';
import { createBell, pushBell, stepBell } from '../src/core/bell.ts';
import { BELL } from '../src/config/tuning.ts';
import { Heightfield } from '../src/core/seabed.ts';
import { WORLD } from '../src/data/world.ts';

describe('the bells of the sunken city', () => {
  it('a push swings the bell; it rings at the ends of its swings, softer each time, then hangs still', () => {
    const b = createBell();
    expect(pushBell(b, 300, 300, BELL)).toBe(true);
    const rings: number[] = [];
    let maxAngle = 0;
    for (let i = 0; i < 60 * 20; i++) {
      if (stepBell(b, BELL, 1 / 60)) rings.push(b.strength);
      maxAngle = Math.max(maxAngle, Math.abs(b.angle));
    }
    expect(rings.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < rings.length; i++) expect(rings[i]).toBeLessThanOrEqual((rings[i - 1] as number) + 1e-9);
    expect(maxAngle).toBeLessThanOrEqual(BELL.maxAngle);
    expect(Math.abs(b.angle)).toBeLessThan(0.02);
  });

  it('swings the way the sister swims; a slow touch or a second push right away does nothing', () => {
    const b = createBell();
    expect(pushBell(b, 10, 20, BELL)).toBe(false);
    expect(pushBell(b, -300, 300, BELL)).toBe(true);
    stepBell(b, BELL, 1 / 60);
    expect(b.angle).toBeLessThan(0);
    expect(pushBell(b, -300, 300, BELL)).toBe(false);
    for (let i = 0; i < 60 * BELL.cooldown + 2; i++) stepBell(b, BELL, 1 / 60);
    expect(pushBell(b, 300, 300, BELL)).toBe(true);
  });

  it('they hang in the water of the city: one in the bell tower, one under the gate', () => {
    const hf = new Heightfield(WORLD.seabed, WORLD.width, 8);
    expect(WORLD.bells.length).toBe(2);
    for (const bell of WORLD.bells) {
      expect(bell.x).toBeGreaterThan(72700);
      expect(bell.x).toBeLessThan(82800);
      // Clear of the street below, with room for a sister to swim into it.
      expect(hf.groundY(bell.x) - (bell.y + 110 * bell.scale)).toBeGreaterThan(80);
    }
  });
});
