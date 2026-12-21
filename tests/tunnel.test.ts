import { describe, expect, it } from 'vitest';
import { collideWithTunnels, floorAt, pushOut, Tunnel, type TunnelBounds } from '../src/core/tunnel.ts';
import { Heightfield } from '../src/core/seabed.ts';
import { planGroups } from '../src/core/spawnPlan.ts';
import { WORLD } from '../src/data/world.ts';
import { SPECIES } from '../src/data/species/index.ts';

const sand = new Heightfield(WORLD.seabed, WORLD.width, 8);
const ground = (x: number): number => sand.groundY(x);
const tunnels = WORLD.tunnels.map((d) => new Tunnel(d));
const t = tunnels[0] as Tunnel;
const snow = tunnels[1] as Tunnel;
const b: TunnelBounds = { top: 0, bottom: 0 };
const zone = (id: string): { x0: number; x1: number } => WORLD.zones.find((z) => z.id === id) as { x0: number; x1: number };

/** Swims a sister along a tunnel's middle line from mouth to mouth; true if she stayed in the passage and came out. */
function swimThrough(tn: Tunnel): void {
  const body = { x: tn.x0 - 100, y: tn.centreAt(tn.x0), vx: 0, vy: 0, angle: 0, facing: 1 };
  const circles = [{ ox: 52, oy: -22, r: 27 }, { ox: 8, oy: 0, r: 22 }, { ox: -40, oy: 6, r: 17 }, { ox: -112, oy: 6, r: 9 }];
  const hit = { hit: false, x: 0, y: 0, impact: 0 };
  const dt = 1 / 60;
  let time = 0;
  while (body.x < tn.x1 + 100 && time < 200) {
    // Steering at a point a little ahead on the passage's middle line, like a player would.
    const ax = body.x + 160;
    const ay = tn.has(ax) ? tn.centreAt(ax) : body.y;
    const d = Math.hypot(ax - body.x, ay - body.y) || 1;
    body.vx = ((ax - body.x) / d) * 300;
    body.vy = ((ay - body.y) / d) * 300;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle = Math.atan2(body.vy, body.vx) * 0.5;
    collideWithTunnels(body, circles, 1, ground, tunnels, b, hit);
    if (body.x > tn.x0 + 900 && body.x < tn.x1 - 600) {
      // Always in the passage, never above it.
      expect(Math.abs(body.y - tn.centreAt(body.x))).toBeLessThan(tn.halfAt(body.x));
    }
    time += dt;
  }
  expect(body.x).toBeGreaterThan(tn.x1);
  // Out in open water.
  expect(body.y).toBeLessThan(ground(body.x));
}

describe('the tunnel from the warm trench to the polar abyss (DESIGN §7)', () => {
  it('starts in the trench by the hot springs and comes out in the polar abyss, deep under the ground in between', () => {
    expect(tunnels.length).toBe(2);
    const springs = WORLD.vents.filter((v) => v.color === undefined);
    expect(t.x0).toBeGreaterThan(springs[springs.length - 1]!.x);
    expect(t.x0).toBeLessThan(28000);
    expect(t.x1).toBeGreaterThan(47000);
    // Both ends out in the water, clear of the seabed.
    for (const x of [t.x0, t.x1]) expect(t.centreAt(x) + t.halfAt(x)).toBeLessThan(ground(x));
    // Under the rise, the reefs and the lagoon there is rock above the ceiling, metres of it.
    for (let x = 29000; x < 46500; x += 100) expect(t.centreAt(x) - t.halfAt(x) - ground(x)).toBeGreaterThan(400);
  });

  it('both tunnels wind gently: never straight for long, never too steep', () => {
    for (const tn of tunnels) {
      const slope = (x: number): number => (tn.centreAt(x + 25) - tn.centreAt(x - 25)) / 50;
      for (let x = tn.x0 + 50; x < tn.x1 - 50; x += 50) expect(Math.abs(slope(x))).toBeLessThan(1);
      // In every stretch of 1200 units its slope changes: it waves up and down, never a straight pipe.
      for (let x0 = tn.x0 + 600; x0 < tn.x1 - 1800; x0 += 600) {
        let lo = Infinity;
        let hi = -Infinity;
        for (let x = x0; x < x0 + 1200; x += 50) {
          lo = Math.min(lo, slope(x));
          hi = Math.max(hi, slope(x));
        }
        expect(hi - lo, `${tn.def.id} at ${x0}`).toBeGreaterThan(0.12);
      }
    }
  });

  it('has grottos, wider than the passage elsewhere', () => {
    let wide = 0;
    for (let x = t.x0; x < t.x1; x += 100) if (t.radiusAt(x) > 280) wide++;
    expect(wide).toBeGreaterThan(10);
    expect(t.radiusAt(30000)).toBeLessThan(200);
  });

  it('keeps a circle inside the passage: free in the middle, pushed back in from the rock above and below', () => {
    const x = 36000;
    const c = t.centreAt(x);
    const h = t.halfAt(x);
    const g = ground(x);
    expect(pushOut(tunnels, x, c, 20, g, b)).toBe(0);
    expect(pushOut(tunnels, x, c - h + 5, 20, g, b)).toBeGreaterThan(0);
    expect(pushOut(tunnels, x, c + h - 5, 20, g, b)).toBeLessThan(0);
    // A little way into the rock above or below: back into the passage, not up to the seabed.
    expect(c - h - 60 + pushOut(tunnels, x, c - h - 60, 20, g, b)).toBeGreaterThan(c - h);
    expect(c + h + 60 + pushOut(tunnels, x, c + h + 60, 20, g, b)).toBeLessThan(c + h);
    expect(floorAt(tunnels, x, c, g, b)).toBeCloseTo(c + h, 5);
    // Up in the lagoon above, the ground is the floor as always.
    expect(floorAt(tunnels, x, g - 100, g, b)).toBe(g);
    expect(pushOut(tunnels, x, g - 5, 20, g, b)).toBeLessThan(0);
  });

  it('a sister can swim all the way through either tunnel, from mouth to mouth, without getting stuck or popping up through the rock', () => {
    for (const tn of tunnels) swimThrough(tn);
  });

  it('cave creatures are placed inside the passage', () => {
    const cave = SPECIES.filter((s) => s.habitat.placement === 'tunnel');
    expect(cave.map((s) => s.id).sort()).toEqual(['caveFish', 'crystalJelly']);
    for (const s of cave) {
      // (They live in the caves too: those groups are tested in cave.test.ts.)
      const groups = planGroups(s, WORLD, ground).filter((g) => g.x < WORLD.width);
      expect(groups.length).toBe(s.habitat.groups);
      for (const g of groups) {
        for (const home of g.homes) {
          const tn = tunnels.find((k) => k.has(home.x)) as Tunnel;
          expect(tn).toBeDefined();
          expect(Math.abs(home.y - tn.centreAt(home.x))).toBeLessThan(tn.halfAt(home.x));
        }
      }
    }
  });
});

describe('the snow tunnel from the polar abyss to the coral valley (DESIGN §7)', () => {
  it('starts in the polar abyss wall under the snowy shore and comes out in the coral valley', () => {
    const polar = zone('polar');
    const valley = zone('coralValley');
    expect(snow.x0).toBeGreaterThan(polar.x0);
    expect(snow.x0).toBeLessThan(polar.x1);
    expect(snow.x1).toBeGreaterThan(valley.x0);
    expect(snow.x1).toBeLessThan(valley.x1);
    for (const x of [snow.x0, snow.x1]) expect(snow.centreAt(x) + snow.halfAt(x)).toBeLessThan(ground(x));
    // Dark down by the polar mouth, up in the light by the valley's.
    expect(snow.centreAt(snow.x0) / 90).toBeGreaterThan(22);
    expect(snow.centreAt(snow.x1) / 90).toBeLessThan(16);
  });

  it('is the only way into the warm sea: the land above it is dry', () => {
    let dry = 0;
    for (let x = snow.x0; x < snow.x1; x += 100) if (ground(x) < 0) dry++;
    expect(dry).toBeGreaterThan(20);
    // Under the land and the shallows: metres of rock over the ceiling.
    for (let x = 54000; x < 60600; x += 100) expect(snow.centreAt(x) - snow.halfAt(x) - ground(x)).toBeGreaterThan(300);
  });

  it('has a big grotto under the land', () => {
    expect(snow.radiusAt(57100)).toBeGreaterThan(300);
    expect(snow.radiusAt(55000)).toBeLessThan(200);
  });
});
