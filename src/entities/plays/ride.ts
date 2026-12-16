/**
 * `ride`: tap it while a sister is close and both sisters hold on and ride along its route (a
 * turtle) or race along the surface and leap out of the water (a dolphin). The ride ends after
 * a while, or when the player steers away. The framework turns the hold points into world
 * positions every frame (`RideState`), and the swim phase keeps the sisters there.
 */
import { nearestSwimmer } from '../behaviours/types.ts';
import type { CreatureContext, CreatureState } from '../behaviours/types.ts';
import type { PlayDef } from './types.ts';

const IDLE = 0;
const RIDE = 1;
const REST = 2;

const near = { d: 0 };

function end(c: CreatureState, ctx: CreatureContext): void {
  const r = ctx.ride;
  if (r.creature === c.index) {
    r.active = false;
    r.creature = -1;
    r.letGo = false;
  }
  c.pace = 1;
  c.leap = false;
}

export const ride: PlayDef = {
  id: 'ride',
  doc: 'both sisters hold on and ride along; can go fast and leap out of the water',
  trigger: 'tap it when a sister is close',
  params: {
    reach: { min: 30, max: 1000, default: 200, doc: 'how close a sister must be (from the edge of its body)' },
    time: { min: 1, max: 120, default: 14, doc: 'seconds of riding before the sisters let go' },
    pace: { min: 0.2, max: 10, default: 1.6, doc: 'speed multiplier while ridden' },
    leapInterval: { min: 0, max: 60, default: 0, doc: 'seconds between leaps during the ride (0 = none)' },
    holdX: { min: -600, max: 600, default: 0, doc: "where the lead sister's hands hold on, body units along it" },
    holdY: { min: -600, max: 600, default: -30, doc: '...and across it (negative is the top)' },
    hold2X: { min: -600, max: 600, default: -60, doc: "where the follower's hands hold on" },
    hold2Y: { min: -600, max: 600, default: -24, doc: '...and across it' },
    cooldown: { min: 0, max: 60, default: 2, doc: 'seconds before it can be ridden again' },
  },

  update(c, p, dt, ctx) {
    if (c.mode === IDLE) return;
    if (c.mode === REST) {
      c.t -= dt;
      if (c.t <= 0) c.mode = IDLE;
      return;
    }
    const r = ctx.ride;
    if (r.creature !== c.index) {
      // Someone else ended it (a catch, back to the dock).
      c.mode = REST;
      c.t = p.cooldown as number;
      c.pace = 1;
      c.leap = false;
      return;
    }
    r.t += dt;
    const interval = p.leapInterval as number;
    if (interval > 0) {
      c.t2 -= dt;
      if (c.t2 <= 0 && !c.air) {
        c.leap = true;
        c.t2 = interval;
      }
    }
    if ((r.letGo || r.t >= (p.time as number)) && !c.air) {
      end(c, ctx);
      c.mode = REST;
      c.t = p.cooldown as number;
    }
  },

  tap(c, p, ctx) {
    if (c.mode !== IDLE || ctx.ride.active) return c.mode === RIDE;
    nearestSwimmer(ctx, c.x, c.y, near);
    // Distance from the centre, less half its length: "close to its body".
    if (near.d - ctx.bodyLength(c) / 2 > (p.reach as number)) return false;
    const r = ctx.ride;
    r.active = true;
    r.creature = c.index;
    r.t = 0;
    r.letGo = false;
    r.holdX = p.holdX as number;
    r.holdY = p.holdY as number;
    r.hold2X = p.hold2X as number;
    r.hold2Y = p.hold2Y as number;
    c.mode = RIDE;
    c.pace = p.pace as number;
    c.t2 = (p.leapInterval as number) * 0.4;
    ctx.played(c);
    ctx.fx.bubbles(c.x, c.y, 6);
    return true;
  },

  reset(c, _p, ctx) {
    end(c, ctx);
    c.mode = IDLE;
    c.t = 0;
  },
};
