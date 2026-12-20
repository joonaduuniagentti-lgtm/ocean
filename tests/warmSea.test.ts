import { describe, expect, it } from 'vitest';
import { Heightfield } from '../src/core/seabed.ts';
import { WORLD } from '../src/data/world.ts';

const sand = new Heightfield(WORLD.seabed, WORLD.width, 8);
const zone = (id: string) => WORLD.zones.find((z) => z.id === id)!;

describe('the coral valley', () => {
  it('its reefs are whole pictures standing on the sand, with unseen solid rock where their blocks are', () => {
    const valley = zone('coralValley');
    const reefs = WORLD.props.filter((p) => /^reef\/(bommie|pinnacle|ledge|patch)/.test(p.art));
    expect(reefs.length).toBeGreaterThanOrEqual(5);
    for (const p of reefs) {
      expect(p.x).toBeGreaterThan(valley.x0);
      expect(p.x).toBeLessThan(valley.x1);
      // Behind the seabed, on the deepest sand under it: the sand covers its foot and no side hangs in the water.
      expect(p.layer).toBe('under');
      expect(p.y as number, p.art).toBeGreaterThanOrEqual(sand.groundY(p.x));
      // Its blocks of rock are solid, not drawn (the picture shows them) and rise out of the sand.
      const blocks = WORLD.rocks.filter((r) => r.unseen && r.art === p.art && Math.abs(r.x - p.x) < 500);
      expect(blocks.length, p.art).toBeGreaterThanOrEqual(2);
      for (const r of blocks) {
        expect(r.collide).toBe(true);
        expect(r.h, `${p.art} block at ${r.x}`).toBeGreaterThan(20);
        expect(r.h).toBeLessThan(460);
      }
    }
    // Formations keep clear of each other, of the arch and of the cave.
    const big = WORLD.props.filter((p) => /^reef\/(bommie|pinnacle|ledge|patch|arch|cave)/.test(p.art)).sort((a, b) => a.x - b.x);
    for (let i = 1; i < big.length; i++) expect((big[i]!.x - big[i - 1]!.x), `${big[i - 1]!.art} and ${big[i]!.art}`).toBeGreaterThan(380);
    // Coral heads on the sand between them: their feet are in the sand.
    const heads = WORLD.props.filter((p) => p.art.startsWith('reef/head-') && p.x > valley.x0 && p.x < valley.x1);
    expect(heads.length).toBeGreaterThan(20);
    for (const h of heads) {
      expect(h.layer).toBe('under');
      expect(h.onSand).toBe(true);
      expect(h.lift ?? 0).toBeLessThan(0);
    }
  });

  it('has cleaning stations on its big reefs', () => {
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
