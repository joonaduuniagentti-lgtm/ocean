import { describe, expect, it } from 'vitest';
import { Heightfield } from '../src/core/seabed.ts';
import { WORLD } from '../src/data/world.ts';
import { REEF_FORMS, type ReefFormId } from '../src/data/reefForms.ts';
import { rockBumps } from '../src/core/world/expand.ts';
import { CaveShape } from '../src/core/cave.ts';

const sand = new Heightfield(WORLD.seabed, WORLD.width, 8);
const ground = new Heightfield(WORLD.seabed, WORLD.width, 8, rockBumps(WORLD.rocks, sand));
const zone = (id: string) => WORLD.zones.find((z) => z.id === id)!;

describe('the coral valley', () => {
  it('its reefs are whole pictures standing on the sand, solid exactly where their rock is drawn', () => {
    const valley = zone('coralValley');
    const solid = Object.entries(REEF_FORMS).filter(([, f]) => f.outline.length > 0);
    const reefs = WORLD.props.filter((p) => solid.some(([art]) => art === p.art));
    // Every formation that was drawn stands somewhere.
    for (const [art] of solid) expect(reefs.some((p) => p.art === art), art).toBe(true);
    for (const p of reefs) {
      const form = REEF_FORMS[p.art as ReefFormId];
      expect(p.x).toBeGreaterThan(valley.x0);
      expect(p.x).toBeLessThan(valley.x1);
      // Behind the seabed, on the deepest sand under its rock: the sand covers its foot and no side hangs in the water.
      expect(p.layer).toBe('under');
      for (let dx = -form.w / 2; dx <= form.w / 2; dx += 20) expect(p.y as number, p.art).toBeGreaterThanOrEqual(sand.groundY(p.x + dx));
      // Its rock is one unseen solid rock with the picture's outline, mirrored with the picture.
      const rock = WORLD.rocks.find((r) => r.unseen && r.x === p.x && r.art === p.art);
      expect(rock?.collide, p.art).toBe(true);
      expect(rock?.outline?.length).toBe(form.outline.length);
      // The ground is where the picture's rock is: at each point of the outline (unless a neighbour stands higher there).
      // (On its flat tops to a few units; on the steep ramps of its walls the ground is sampled more coarsely.)
      form.outline.forEach(([dx, h], k) => {
        const x = p.x + (p.flip ? -dx : dx);
        const want = Math.min(sand.groundY(x), (p.y as number) - h);
        const flat = [form.outline[k - 1], form.outline[k + 1]].every((q) => !q || Math.abs(q[1] - h) < 12);
        const slack = flat ? 6 : 45;
        expect(ground.groundY(x), `${p.art} at dx ${dx}`).toBeLessThanOrEqual(want + slack);
        const alone = !reefs.some((q) => q !== p && Math.abs(q.x - x) < REEF_FORMS[q.art as ReefFormId].w / 2 + 10);
        if (alone) expect(ground.groundY(x), `${p.art} at dx ${dx}`).toBeGreaterThanOrEqual(want - slack);
      });
    }
  });

  it('anemones and coral heads stand on the sand, never on a reef', () => {
    const valley = zone('coralValley');
    const anemones = WORLD.anemones.filter((a) => a.x > valley.x0 && a.x < valley.x1);
    expect(anemones.length).toBeGreaterThanOrEqual(6);
    for (const a of anemones) expect(Math.abs(ground.groundY(a.x) - sand.groundY(a.x)), `anemone at ${a.x}`).toBeLessThan(3);
    const heads = WORLD.props.filter((p) => p.art.startsWith('reef/head-') && p.x > valley.x0 && p.x < valley.x1);
    expect(heads.length).toBeGreaterThanOrEqual(6);
    for (const h of heads) {
      expect(h.layer).toBe('under');
      expect(h.onSand).toBe(true);
      expect(h.lift ?? 0).toBeLessThan(0);
      expect(Math.abs(ground.groundY(h.x) - sand.groundY(h.x)), `head at ${h.x}`).toBeLessThan(3);
    }
  });

  it('shoals of small fish hover over its reefs, each with a hiding place near by', () => {
    const valley = zone('coralValley');
    expect(WORLD.shoals.length).toBeGreaterThanOrEqual(6);
    for (const sh of WORLD.shoals) {
      expect(sh.x).toBeGreaterThan(valley.x0);
      expect(sh.x).toBeLessThan(valley.x1);
      // In open water well above the sand (over a table coral), its hiding place within a quick dart.
      expect(sh.y, `shoal at ${sh.x}`).toBeLessThan(sand.groundY(sh.x) - 150);
      expect(sh.y).toBeGreaterThan(300);
      const d = Math.hypot(sh.hideX - sh.x, sh.hideY - sh.y);
      expect(d).toBeGreaterThan(80);
      expect(d).toBeLessThan(420);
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
    expect(xs.filter((x) => x >= 56600 && x < WORLD.width).length).toBeGreaterThanOrEqual(5);
    expect(xs.filter((x) => x >= WORLD.cave.x0).length).toBeGreaterThanOrEqual(5);
    const cave = new CaveShape(WORLD.cave);
    for (const p of DEV_PLACES) {
      const y = p.depth * 90;
      expect(y, p.id).toBeGreaterThan(0);
      if (p.x >= WORLD.cave.x0) expect(cave.distance(p.x, y), p.id).toBeGreaterThan(120);
      else expect(y, p.id).toBeLessThan(sand.groundY(p.x) - 60);
    }
  });
});
