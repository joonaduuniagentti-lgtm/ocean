import { describe, expect, it } from 'vitest';
import { hex, mixRgb, mulRgb, sampleRamp } from '../src/core/color.ts';
import { dampAngle, wrapAngle } from '../src/core/math.ts';
import { hideZoneAt, shapeContains } from '../src/core/world/hide.ts';
import { WORLD } from '../src/data/world.ts';
import { allKelp, expandKelpField } from '../src/core/world/expand.ts';

describe('colour helpers', () => {
  it('parses, mixes and multiplies', () => {
    expect(hex('#FF8000')).toBe(0xff8000);
    expect(() => hex('red')).toThrow();
    expect(mixRgb(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(mulRgb(0xffffff, 0x123456)).toBe(0x123456);
    expect(sampleRamp([{ at: 0, color: 0 }, { at: 10, color: 0xff0000 }], 5)).toBe(0x800000);
  });
});

describe('angles', () => {
  it('wraps and damps along the shortest arc', () => {
    expect(wrapAngle(Math.PI * 3)).toBeCloseTo(-Math.PI, 6);
    const a = dampAngle(3, -3, 100, 1);
    expect(Math.abs(wrapAngle(a - -3))).toBeLessThan(1e-6);
  });
});

describe('hide zones', () => {
  it('rect, ellipse and polygon tests', () => {
    expect(shapeContains({ type: 'rect', x: 0, y: 0, w: 10, h: 10 }, 5, 5)).toBe(true);
    expect(shapeContains({ type: 'ellipse', x: 0, y: 0, rx: 10, ry: 5 }, 9, 4)).toBe(false);
    expect(shapeContains({ type: 'poly', points: [[0, 0], [10, 0], [0, 10]] }, 2, 2)).toBe(true);
    expect(shapeContains({ type: 'poly', points: [[0, 0], [10, 0], [0, 10]] }, 8, 8)).toBe(false);
  });

  it('the world has hide zones at the dock, by the rocks, in the seagrass, the caves, the kelp and the wreck', () => {
    const kinds = new Set(WORLD.hideZones.map((h) => h.kind));
    for (const k of ['dockPosts', 'rocks', 'seagrass', 'cave', 'kelp', 'wreck']) expect(kinds.has(k)).toBe(true);
    expect(hideZoneAt(WORLD.hideZones, 450, 120)).toBeGreaterThanOrEqual(0);
    expect(hideZoneAt(WORLD.hideZones, 9000, 300)).toBe(-1);
  });
});

describe('world expansion', () => {
  it('kelp fields expand deterministically', () => {
    const f = WORLD.kelpFields[0];
    expect(f).toBeDefined();
    if (!f) return;
    expect(expandKelpField(f)).toEqual(expandKelpField(f));
    const all = allKelp(WORLD);
    expect(all.length).toBeGreaterThan(30);
    for (let i = 1; i < all.length; i++) expect((all[i] as { x: number }).x).toBeGreaterThanOrEqual((all[i - 1] as { x: number }).x);
  });
});
