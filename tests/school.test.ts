import { describe, expect, it } from 'vitest';
import { Heightfield } from '../src/core/seabed.ts';
import { SpatialHash } from '../src/core/spatialHash.ts';
import { mulberry32 } from '../src/core/rng.ts';
import { resolveParams } from '../src/core/content/schema.ts';
import { planGroups } from '../src/core/spawnPlan.ts';
import { school } from '../src/entities/behaviours/school.ts';
import type { BehaviourContext, CreatureState, GroupState } from '../src/entities/behaviours/types.ts';
import { smallFish } from '../src/data/species/smallFish.ts';
import { WORLD } from '../src/data/world.ts';

function makeSchool(n: number) {
  const ground = new Heightfield([[0, 1200], [4000, 1200]], 4000, 8);
  const group: GroupState = { index: 0, homeX: 2000, homeY: 600, homeR: 300, tx: 2000, ty: 600, retarget: 0, minY: 100, maxY: 1100, awake: true };
  const creatures: CreatureState[] = [];
  const rng = mulberry32(5);
  for (let i = 0; i < n; i++) {
    creatures.push({ index: i, group: 0, x: 2000 + rng() * 200, y: 600 + rng() * 100, vx: 0, vy: 0, heading: 0, facing: 1, scale: 1, phase: 0, seed: rng(), a: 0, b: 0 });
  }
  const ctx: BehaviourContext = {
    time: 0, random: rng, ground, hash: new SpatialHash(90, n), creatures, groups: [group],
    swimmers: [{ x: 0, y: 0, vx: 0, vy: 0 }], neighbours: new Int32Array(64), surfaceY: 0,
  };
  const params = resolveParams(school.params, smallFish.movement.params, {});
  for (const c of creatures) school.init(c, params, ctx);
  return { ctx, params, creatures, group, ground };
}

function step(s: ReturnType<typeof makeSchool>, seconds: number, dt = 1 / 60): void {
  for (let t = 0; t < seconds; t += dt) {
    s.ctx.hash.clear();
    for (const c of s.creatures) s.ctx.hash.insert(c.index, c.x, c.y);
    s.group.retarget -= dt;
    for (const c of s.creatures) school.update(c, s.params, dt, s.ctx);
  }
}

describe('school behaviour', () => {
  it('keeps the school together near home, between surface and seabed', () => {
    const s = makeSchool(14);
    step(s, 30);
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
    const s = makeSchool(14);
    step(s, 10);
    let close = 0;
    for (const a of s.creatures) for (const b of s.creatures) if (a !== b && Math.hypot(a.x - b.x, a.y - b.y) < 8) close++;
    expect(close).toBeLessThan(6);
  });

  it('gives way to a swimmer passing through', () => {
    const s = makeSchool(14);
    step(s, 3);
    const sw = s.ctx.swimmers[0] as { x: number; y: number };
    let cx = 0;
    let cy = 0;
    for (const c of s.creatures) {
      cx += c.x / 14;
      cy += c.y / 14;
    }
    sw.x = cx;
    sw.y = cy;
    step(s, 1.5);
    const near = s.creatures.filter((c) => Math.hypot(c.x - sw.x, c.y - sw.y) < 60).length;
    expect(near).toBeLessThan(3);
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
    }
    expect(plans).toEqual(planGroups(smallFish, WORLD, (x) => ground.groundY(x)));
  });
});
