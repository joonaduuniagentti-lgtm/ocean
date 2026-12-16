import { describe, expect, it } from 'vitest';
import { Atmosphere, daylight } from '../src/core/atmosphere.ts';
import { luma } from '../src/core/color.ts';
import { buildAtmosphere } from '../src/core/world/buildAtmosphere.ts';
import { WORLD } from '../src/data/world.ts';

describe('atmosphere', () => {
  const atm = buildAtmosphere(WORLD);

  it('matches the shallow palette at the surface', () => {
    expect(atm.waterColor(1000, 0)).toBe(0xb4f3f2);
  });

  it('gets darker with depth down to the trench colours', () => {
    const l = [0, 900, 1800, 2700, 4200].map((y) => luma(atm.waterColor(23000, y)));
    for (let i = 1; i < l.length; i++) expect(l[i]).toBeLessThan(l[i - 1] as number);
    expect(atm.waterColor(23000, 4300)).toBe(0x030b1e);
  });

  it('kelp forest water is greener than the shallows at the same depth', () => {
    const kelp = atm.waterColor(13000, 1300);
    const shallow = atm.waterColor(1000, 1300);
    const g = (c: number): number => ((c >> 8) & 255) - (c & 255);
    expect(g(kelp)).toBeGreaterThan(g(shallow));
  });

  it('blends smoothly across zone borders', () => {
    let prev = atm.waterColor(3000, 900);
    for (let x = 3000; x <= 6000; x += 20) {
      const c = atm.waterColor(x, 900);
      const d = Math.abs(((c >> 8) & 255) - ((prev >> 8) & 255));
      expect(d).toBeLessThan(8);
      prev = c;
    }
  });

  it('light rays only in the lit zones', () => {
    expect(atm.rays(1000, 100)).toBeGreaterThan(0.9);
    expect(atm.rays(23000, 3000)).toBeLessThan(0.05);
  });

  it('daylight fades between 12 m and 28 m', () => {
    expect(daylight(10 * 90, 12 * 90, 28 * 90)).toBe(1);
    expect(daylight(30 * 90, 12 * 90, 28 * 90)).toBe(0);
    expect(new Atmosphere(atm.zones).tint(1000, 0)).toBe(0xffffff);
  });
});
