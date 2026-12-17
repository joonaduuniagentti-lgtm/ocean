import { describe, expect, it } from 'vitest';
import { buildPath, nearestOnPath, pointAt } from '../src/core/current.ts';
import { Currents } from '../src/systems/Currents.ts';
import { CURRENT } from '../src/config/tuning.ts';
import { WORLD } from '../src/data/world.ts';
import { Heightfield } from '../src/core/seabed.ts';

const def = { id: 't', radius: 100, speed: 1000, turtles: 0, points: [[0, 500], [2000, 500], [4000, 700]] as const };

describe('sea currents', () => {
  it('a path runs smoothly through its points, evenly sampled', () => {
    const p = buildPath(def.points);
    const a = pointAt(p, 0, { x: 0, y: 0, dx: 0, dy: 0 });
    expect(a.x).toBeCloseTo(0);
    expect(a.y).toBeCloseTo(500);
    const b = pointAt(p, p.length, { x: 0, y: 0, dx: 0, dy: 0 });
    expect(Math.hypot(b.x - 4000, b.y - 700)).toBeLessThan(45);
    expect(p.length).toBeGreaterThan(4000);
    for (let i = 1; i < p.n - 1; i++) {
      const d = Math.hypot((p.pts[i * 2] as number) - (p.pts[i * 2 - 2] as number), (p.pts[i * 2 + 1] as number) - (p.pts[i * 2 - 1] as number));
      expect(Math.abs(d - p.step)).toBeLessThan(2);
    }
    const near = { s: 0, d: 0 };
    nearestOnPath(p, 1000, 530, 300, near);
    expect(near.d).toBeLessThan(60);
    expect(Math.abs(near.s - 1000)).toBeLessThan(80);
    nearestOnPath(p, 1000, 2000, 300, near);
    expect(near.d).toBe(Infinity);
  });

  it('catches the lead swimming in, carries her to the end at its speed, and lets go', () => {
    const c = new Currents([def]);
    const lead = { x: 300, y: 700, vx: 0, vy: -200 };
    c.update(1 / 60, lead, false);
    expect(c.active).toBe(false);
    lead.y = 520;
    c.update(1 / 60, lead, false);
    expect(c.active).toBe(true);
    let t = 0;
    let top = 0;
    while (c.active && t < 20) {
      c.update(1 / 60, lead, false);
      top = Math.max(top, Math.hypot(c.ride.vx, c.ride.vy));
      // The follower rides behind the lead, the way the stream flows.
      if (c.active) expect(c.ride.bx).toBeLessThan(c.ride.ax);
      t += 1 / 60;
    }
    expect(c.active).toBe(false);
    expect(top).toBeCloseTo(def.speed, 0);
    expect(t).toBeLessThan(6);
    expect(t).toBeGreaterThan(3.5);
  });

  it('a tap lets go, and the same stream does not catch her again until she has left it', () => {
    const c = new Currents([def]);
    const lead = { x: 300, y: 500, vx: 300, vy: 0 };
    c.update(1 / 60, lead, false);
    expect(c.active).toBe(true);
    c.ride.letGo = true;
    c.update(1 / 60, lead, false);
    expect(c.active).toBe(false);
    for (let i = 0; i < 200; i++) c.update(1 / 60, lead, false);
    expect(c.active).toBe(false);
    lead.y = 800;
    c.update(1 / 60, lead, false);
    lead.y = 500;
    for (let i = 0; i < Math.ceil(CURRENT.cooldown * 60) + 2; i++) c.update(1 / 60, lead, false);
    expect(c.active).toBe(true);
  });

  it('does not catch her while she rides a creature', () => {
    const c = new Currents([def]);
    c.update(1 / 60, { x: 300, y: 500, vx: 0, vy: 0 }, true);
    expect(c.active).toBe(false);
  });

  it("the world's currents run through open water from end to end", () => {
    expect(WORLD.currents.length).toBe(2);
    const hf = new Heightfield(WORLD.seabed, WORLD.width, 8);
    for (const d of WORLD.currents) {
      const p = buildPath(d.points);
      for (let i = 0; i < p.n; i++) {
        const x = p.pts[i * 2] as number;
        const y = p.pts[i * 2 + 1] as number;
        expect(y - d.radius).toBeGreaterThan(20);
        expect(y + d.radius).toBeLessThan(hf.groundY(x) - 40);
      }
    }
  });
});
