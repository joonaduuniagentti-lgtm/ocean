import { describe, expect, it } from 'vitest';
import { Heightfield } from '../src/core/seabed.ts';
import { WORLD } from '../src/data/world.ts';

const sand = new Heightfield(WORLD.seabed, WORLD.width, 8);
const zone = (id: string) => WORLD.zones.find((z) => z.id === id)!;

describe('the coral valley', () => {
  it('its reefs are built of coral colonies, row over row down to the sand, so no bare rock face shows', async () => {
    const { restingY, ROCK_SPREAD, bumpTop } = await import('../src/core/seabed.ts');
    const valley = zone('coralValley');
    const inValley = WORLD.corals.filter((c) => c.x > valley.x0 && c.x < valley.x1);
    const colonies = inValley.filter((c) => c.art.startsWith('decor/colony-'));
    expect(colonies.length).toBeGreaterThan(120);
    const reefRocks = WORLD.rocks.filter((r) => r.x > valley.x0 && r.x < valley.x1 && r.art.startsWith('decor/reef-rock'));
    const bumps = reefRocks.map((r) => ({ x: r.x, baseY: restingY(sand, r.x, r.w, ROCK_SPREAD) + (r.sink ?? 0), w: r.w * 0.9, h: r.h * 0.95 }));
    const top = (x: number): number => Math.min(sand.groundY(x), ...bumps.map((b) => bumpTop(b, x)));
    // Over the middle of every reef rock: colonies whose feet lie at several depths on its face.
    for (const r of reefRocks) {
      for (let x = r.x - r.w * 0.3; x <= r.x + r.w * 0.3; x += 40) {
        const feet = colonies.filter((c) => Math.abs(c.x - x) < 90 && !c.behind).map((c) => top(c.x) - (c.lift ?? 0));
        expect(feet.length, `reef at ${r.x}, x ${Math.round(x)}`).toBeGreaterThanOrEqual(2);
        // Never below the sand (no colony hangs under the seabed).
        for (const c of colonies) if (Math.abs(c.x - x) < 90 && !c.behind) expect(top(c.x) - (c.lift ?? 0)).toBeLessThanOrEqual(sand.groundY(c.x) + 6);
      }
    }
    // Corals on the sand grow from behind it, sunk into it.
    const covers = WORLD.props.filter((p) => p.cover);
    for (const c of inValley) {
      if (!c.behind || (c.lift ?? 0) < 0) continue;
      // Up on an arch or a cave only behind it.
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

describe('the developer menu', () => {
  it('lists places from every area, in world order, each in open water', async () => {
    const { DEV_PLACES } = await import('../src/data/devPlaces.ts');
    const xs = DEV_PLACES.map((p) => p.x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    // At least two from the first sea, the polar sea and the warm sea each.
    expect(xs.filter((x) => x < 45000).length).toBeGreaterThanOrEqual(8);
    expect(xs.filter((x) => x >= 45000 && x < 56600).length).toBeGreaterThanOrEqual(3);
    expect(xs.filter((x) => x >= 56600).length).toBeGreaterThanOrEqual(5);
    for (const p of DEV_PLACES) {
      const y = p.depth * 90;
      expect(y, p.id).toBeGreaterThan(0);
      expect(y, p.id).toBeLessThan(sand.groundY(p.x) - 60);
    }
  });
});
