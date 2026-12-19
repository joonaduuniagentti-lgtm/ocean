import { describe, expect, it } from 'vitest';
import { Heightfield } from '../src/core/seabed.ts';
import { WORLD } from '../src/data/world.ts';

const sand = new Heightfield(WORLD.seabed, WORLD.width, 8);
const zone = (id: string) => WORLD.zones.find((z) => z.id === id)!;

describe('the coral valley', () => {
  it('its corals grow out of the reefs and the sand: hidden feet, or a lump of rock in front of them', () => {
    const valley = zone('coralValley');
    const inValley = WORLD.corals.filter((c) => c.x > valley.x0 && c.x < valley.x1);
    expect(inValley.length).toBeGreaterThan(100);
    const knobs = inValley.filter((c) => c.art.startsWith('decor/reef-knob'));
    for (const c of inValley) {
      if (c.behind || c.art.startsWith('decor/reef-knob')) continue;
      // A coral in front of a reef rock's face has a lump of the rock over its foot.
      const k = knobs.find((n) => Math.abs(n.x - c.x) <= 14 && (n.lift ?? 0) < (c.lift ?? 0));
      expect(k, `coral at ${c.x}`).toBeDefined();
    }
    // Sunk into what they grow from, never perched on top: up on an arch or a cave only behind it.
    const covers = WORLD.props.filter((p) => p.cover);
    for (const c of inValley) {
      if (!c.behind || (c.lift ?? 0) < 0) continue;
      expect(covers.some((p) => Math.abs(p.x - c.x) < 300 * p.scale), `coral at ${c.x}`).toBe(true);
    }
  });

  it('has cleaning stations on top of its reefs', () => {
    expect(WORLD.stations.length).toBeGreaterThan(0);
    for (const st of WORLD.stations) {
      const rock = WORLD.rocks.find((r) => Math.abs(r.x - st.x) < r.w / 2);
      expect(rock, `station at ${st.x}`).toBeDefined();
      expect(st.x).toBeGreaterThan(zone('coralValley').x0);
      expect(st.x).toBeLessThan(zone('coralValley').x1);
    }
  });
});

describe('the sunken city', () => {
  it('has creatures peeking out of windows, drawn between a building inside and its walls', () => {
    const peeks = WORLD.props.map((p, i) => ({ p, i })).filter(({ p }) => p.peek);
    expect(peeks.length).toBeGreaterThanOrEqual(4);
    for (const { p, i } of peeks) {
      expect(p.layer).toBe('under');
      const before = WORLD.props.slice(0, i).reverse().find((q) => !q.peek);
      const after = WORLD.props.slice(i + 1).find((q) => !q.peek);
      expect(before?.art.endsWith('-inside'), p.art).toBe(true);
      expect(after?.art, p.art).toBe(before?.art.replace('-inside', ''));
      // Up in a wall, above the street.
      expect(p.y as number).toBeLessThan(sand.groundY(p.x) - 80);
    }
  });

  it('the palace hall holds no crown any more (the pelican now collects pearls)', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('art/city/palace-inside.svg', 'utf8')).not.toMatch(/crown/i);
  });
});
