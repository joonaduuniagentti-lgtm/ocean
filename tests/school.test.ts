import { describe, expect, it } from 'vitest';
import { Heightfield } from '../src/core/seabed.ts';
import { planGroups } from '../src/core/spawnPlan.ts';
import { smallFish } from '../src/data/species/smallFish.ts';
import { WORLD } from '../src/data/world.ts';
import { makeWorld, moveSwimmer } from './helpers/creatures.ts';

const noPlay = { ...smallFish, play: undefined };

describe('school behaviour', () => {
  it('keeps the school together near home, between surface and seabed', () => {
    const s = makeWorld(noPlay, 14);
    s.step(30);
    let cx = 0;
    for (const c of s.creatures) {
      expect(Number.isFinite(c.x) && Number.isFinite(c.y)).toBe(true);
      expect(c.y).toBeGreaterThan(0);
      expect(c.y).toBeLessThan(s.ground.groundY(c.x));
      cx += c.x;
    }
    cx /= s.creatures.length;
    expect(Math.abs(cx - 2000)).toBeLessThan(700);
    const spread = Math.max(...s.creatures.map((c) => Math.hypot(c.x - cx, c.y - 600)));
    expect(spread).toBeLessThan(900);
  });

  it('members keep some distance from each other', () => {
    const s = makeWorld(noPlay, 14);
    s.step(10);
    let close = 0;
    for (const a of s.creatures) for (const b of s.creatures) if (a !== b && Math.hypot(a.x - b.x, a.y - b.y) < 8) close++;
    expect(close).toBeLessThan(6);
  });

  it('gives way to a swimmer passing through', () => {
    const s = makeWorld(noPlay, 14);
    s.step(3);
    const sw = s.ctx.swimmers[0];
    if (!sw) throw new Error('no swimmer');
    let cx = 0;
    let cy = 0;
    for (const c of s.creatures) {
      cx += c.x / 14;
      cy += c.y / 14;
    }
    moveSwimmer(sw, cx, cy, 0, 0);
    s.step(1.5);
    const near = s.creatures.filter((c) => Math.hypot(c.x - sw.x, c.y - sw.y) < 60).length;
    expect(near).toBeLessThan(3);
  });

  it('darts into cover while the shark is around', () => {
    const s = makeWorld(noPlay, 12);
    s.step(2);
    s.ctx.alarm = 1;
    s.step(4);
    const g = s.groups[0];
    if (!g) throw new Error('no group');
    const avg = s.creatures.reduce((a, c) => a + Math.hypot(c.x - g.coverX, c.y - g.coverY), 0) / s.creatures.length;
    expect(avg).toBeLessThan(260);
  });
});

describe('spawn planning', () => {
  it('places small-fish groups in lit zones, in open water', () => {
    const ground = new Heightfield(WORLD.seabed, WORLD.width, 8);
    const plans = planGroups(smallFish, WORLD, (x) => ground.groundY(x));
    expect(plans.length).toBeGreaterThanOrEqual(smallFish.habitat.groups - 2);
    for (const p of plans) {
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(ground.groundY(p.x));
      expect(p.y / 90).toBeLessThanOrEqual(smallFish.habitat.depth[1]);
      expect(p.count).toBeGreaterThanOrEqual(smallFish.habitat.perGroup[0]);
      expect(p.homes.length).toBe(p.count);
    }
    expect(plans).toEqual(planGroups(smallFish, WORLD, (x) => ground.groundY(x)));
  });
});
