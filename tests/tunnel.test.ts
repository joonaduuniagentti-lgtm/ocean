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
const b: TunnelBounds = { top: 0, bottom: 0 };

describe('the tunnel from the warm trench to the polar abyss (DESIGN §7)', () => {
  it('starts in the trench by the hot springs and comes out in the polar abyss, deep under the ground in between', () => {
    expect(tunnels.length).toBe(1);
    expect(t.x0).toBeGreaterThan(WORLD.vents[WORLD.vents.length - 1]!.x);
    expect(t.x0).toBeLessThan(28000);
    expect(t.x1).toBeGreaterThan(47000);
    // Both ends out in the water, clear of the seabed.
    for (const x of [t.x0, t.x1]) expect(t.centreAt(x) + t.halfAt(x)).toBeLessThan(ground(x));
    // Under the rise, the reefs and the lagoon there is rock above the ceiling, metres of it.
    for (let x = 29000; x < 46500; x += 100) expect(t.centreAt(x) - t.halfAt(x) - ground(x)).toBeGreaterThan(400);
  });

  it('winds gently: never straight for long, never too steep', () => {
    let turns = 0;
    let prev = 0;
    for (let x = t.x0 + 50; x < t.x1 - 50; x += 50) {
      const s = (t.centreAt(x + 25) - t.centreAt(x - 25)) / 50;
      expect(Math.abs(s)).toBeLessThan(1);
      if (Math.sign(s) !== Math.sign(prev) && prev !== 0) turns++;
      prev = s;
    }
    expect(turns).toBeGreaterThan(20);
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

  it('a sister can swim all the way through, from mouth to mouth, without getting stuck or popping up through the rock', () => {
    const body = { x: t.x0 - 100, y: t.centreAt(t.x0), vx: 0, vy: 0, angle: 0, facing: 1 };
    const circles = [{ ox: 52, oy: -22, r: 27 }, { ox: 8, oy: 0, r: 22 }, { ox: -40, oy: 6, r: 17 }, { ox: -112, oy: 6, r: 9 }];
    const hit = { hit: false, x: 0, y: 0, impact: 0 };
    const dt = 1 / 60;
    let time = 0;
    while (body.x < t.x1 + 100 && time < 200) {
      // Steering at a point a little ahead on the passage's middle line, like a player would.
      const ax = body.x + 160;
      const ay = t.has(ax) ? t.centreAt(ax) : body.y;
      const d = Math.hypot(ax - body.x, ay - body.y) || 1;
      body.vx = ((ax - body.x) / d) * 300;
      body.vy = ((ay - body.y) / d) * 300;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.angle = Math.atan2(body.vy, body.vx) * 0.5;
      collideWithTunnels(body, circles, 1, ground, tunnels, b, hit);
      if (body.x > t.x0 + 900 && body.x < t.x1 - 600) {
        // Always in the passage, never above it.
        expect(Math.abs(body.y - t.centreAt(body.x))).toBeLessThan(t.halfAt(body.x));
      }
      time += dt;
    }
    expect(body.x).toBeGreaterThan(t.x1);
    // Out in the abyss's open water.
    expect(body.y).toBeLessThan(ground(body.x));
  });

  it('cave creatures are placed inside the passage', () => {
    const cave = SPECIES.filter((s) => s.habitat.placement === 'tunnel');
    expect(cave.map((s) => s.id).sort()).toEqual(['caveFish', 'crystalJelly']);
    for (const s of cave) {
      const groups = planGroups(s, WORLD, ground);
      expect(groups.length).toBe(s.habitat.groups);
      for (const g of groups) {
        for (const home of g.homes) expect(Math.abs(home.y - t.centreAt(home.x))).toBeLessThan(t.halfAt(home.x));
      }
    }
  });
});
