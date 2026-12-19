/** A small creature world for unit tests of behaviours and plays (no rendering). */
import { resolveParams, type SpeciesDef } from '../../src/core/content/schema.ts';
import { mulberry32 } from '../../src/core/rng.ts';
import { Heightfield } from '../../src/core/seabed.ts';
import { SpatialHash } from '../../src/core/spatialHash.ts';
import { getBehaviour } from '../../src/entities/behaviours/registry.ts';
import {
  createCreature,
  createRideState,
  type CreatureContext,
  type CreatureState,
  type GroupState,
  type SwimmerInfo,
} from '../../src/entities/behaviours/types.ts';
import { getPlay } from '../../src/entities/plays/registry.ts';

export interface FakeFx {
  sparkles: number;
  bubbles: number;
  puffs: number;
  splashes: number;
  rings: number;
  hearts: number;
  notes: number[];
  /** Sisters tickled (index), in order. */
  tickles: number[];
  bounces: { i: number; vx: number; vy: number }[];
}

export function swimmer(x: number, y: number, lead = true): SwimmerInfo {
  return {
    x, y, vx: 0, vy: 0, speed: 0, still: 0, scale: 1, hx: x + 50, hy: y - 20, tx: x - 40, ty: y + 6, r: 26, lead, riding: false, facing: 1,
    lamp: 0, lampX: x, lampY: y, lampDX: 1, lampDY: 0, lampRange: 600, lampCos: Math.cos((15 * Math.PI) / 180),
  };
}

/** Moves a test swimmer, keeping its capsule and speed consistent. */
export function moveSwimmer(s: SwimmerInfo, x: number, y: number, vx: number, vy: number): void {
  s.x = x;
  s.y = y;
  s.vx = vx;
  s.vy = vy;
  s.speed = Math.hypot(vx, vy);
  const f = vx < 0 ? -1 : 1;
  s.facing = f;
  s.hx = x + 50 * f;
  s.hy = y - 20;
  s.tx = x - 40 * f;
  s.ty = y + 6;
}

export interface World {
  ctx: CreatureContext;
  creatures: CreatureState[];
  groups: GroupState[];
  fx: FakeFx;
  played: number[];
  ground: Heightfield;
  species: SpeciesDef;
  bParams: Record<string, number>;
  pParams: Record<string, number>;
  step(seconds: number, dt?: number, each?: () => void): void;
}

/**
 * One group of `n` members of a species at (x, y) on flat ground at `groundY`, with two sisters
 * far away (move them with `moveSwimmer`).
 */
export function makeWorld(species: SpeciesDef, n: number, x = 2000, y = 600, groundY = 1200): World {
  const ground = new Heightfield([[0, groundY], [6000, groundY]], 6000, 8);
  const rng = mulberry32(5);
  const group: GroupState = {
    index: 0, homeX: x, homeY: y, homeR: 200, tx: x, ty: y, retarget: 0, minY: 60, maxY: groundY - 60, coverX: x - 400, coverY: groundY - 80, awake: true,
    busy: 0, playT: -1e9,
  };
  const creatures: CreatureState[] = [];
  const fx: FakeFx = { sparkles: 0, bubbles: 0, puffs: 0, splashes: 0, rings: 0, hearts: 0, notes: [], tickles: [], bounces: [] };
  const played: number[] = [];
  const onGround = species.habitat.placement === 'seabed';
  for (let i = 0; i < n; i++) {
    const c = createCreature(i, 0, 0);
    c.x = c.hx = x + (n > 1 ? (rng() - 0.5) * 200 : 0);
    c.y = c.hy = onGround ? groundY : y + (n > 1 ? (rng() - 0.5) * 60 : 0);
    c.seed = rng();
    creatures.push(c);
  }
  const ctx: CreatureContext = {
    time: 0,
    random: rng,
    ground,
    floorAt: (x) => ground.groundY(x),
    ceilingAt: () => 0,
    hash: new SpatialHash(90, Math.max(1, n)),
    creatures,
    groups: [group],
    swimmers: [swimmer(-1e5, -1e5, true), swimmer(-1e5, -1e5, false)],
    neighbours: new Int32Array(64),
    surfaceY: 0,
    view: { left: x - 640, top: y - 360, width: 1280, height: 720 },
    alarm: 0,
    ride: createRideState(),
    chain: { ids: new Int32Array(64), count: 0, counted: false },
    fx: {
      sparkle: () => void fx.sparkles++,
      bubbles: () => void fx.bubbles++,
      sandPuff: () => void fx.puffs++,
      splash: () => void fx.splashes++,
      ring: () => void fx.rings++,
      hearts: () => void fx.hearts++,
      note: (_x, _y, n) => void fx.notes.push(n),
      tickle: (i) => void fx.tickles.push(i),
    },
    played: (c) => void played.push(c.index),
    coverColor: () => 0xf3dfa8,
    bodyLength: (c) => species.art.length * c.scale * c.size,
    bounce: (i, vx, vy) => void fx.bounces.push({ i, vx, vy }),
  };
  const behaviour = getBehaviour(species.movement.id);
  if (!behaviour) throw new Error(`no behaviour ${species.movement.id}`);
  const play = species.play ? getPlay(species.play.id) : undefined;
  const bParams = resolveParams(behaviour.params, species.movement.params, {});
  const pParams = play && species.play ? resolveParams(play.params, species.play.params, {}) : {};
  for (const c of creatures) {
    behaviour.init(c, bParams, ctx);
    play?.init?.(c, pParams, ctx);
  }
  const world: World = {
    ctx, creatures, groups: [group], fx, played, ground, species, bParams, pParams,
    step(seconds, dt = 1 / 60, each) {
      for (let t = 0; t < seconds - 1e-9; t += dt) {
        ctx.time += dt;
        ctx.hash.clear();
        for (const c of creatures) ctx.hash.insert(c.index, c.x, c.y);
        group.retarget -= dt;
        for (const c of creatures) {
          if (!c.held) behaviour.update(c, bParams, dt, ctx);
          play?.update(c, pParams, dt, ctx);
        }
        each?.();
      }
    },
  };
  return world;
}

/** Taps member `i` (as the creature system would). */
export function tap(w: World, i: number): boolean {
  const play = w.species.play ? getPlay(w.species.play.id) : undefined;
  return play?.tap?.(w.creatures[i] as CreatureState, w.pParams, w.ctx) ?? false;
}
