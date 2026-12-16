/**
 * `shyFollow`: swim slowly past and the creature (a seahorse) shyly follows at a distance,
 * darting home if a sister rushes. Tap it and it does a flip.
 */
import { clamp01 } from '../../core/math.ts';
import { swimToward, type SwimmerInfo } from '../behaviours/types.ts';
import type { PlayDef } from './types.ts';

const IDLE = 0;
const FOLLOW = 1;
const HOME = 2;

const FLIP_TIME = 0.9;

export const shyFollow: PlayDef = {
  id: 'shyFollow',
  doc: 'follows a slow sister shyly at a distance and darts home if she rushes; does a flip when tapped',
  trigger: 'swim slowly past; tap it for a flip',
  params: {
    radius: { min: 30, max: 900, default: 300, doc: 'how close the sister must pass' },
    slowSpeed: { min: 0, max: 400, default: 150, doc: 'it follows a sister slower than this' },
    fleeSpeed: { min: 0, max: 900, default: 270, doc: 'it darts home when she goes faster than this' },
    keep: { min: 20, max: 600, default: 135, doc: 'distance it keeps from her' },
    speed: { min: 10, max: 600, default: 95, doc: 'its swimming speed while following' },
    followTime: { min: 1, max: 120, default: 14, doc: 'seconds before it goes home on its own' },
    countAfter: { min: 0, max: 20, default: 1.5, doc: 'seconds of following that count as played' },
    spin: { min: -4, max: 4, default: 1, doc: 'turns in the flip' },
    hop: { min: 0, max: 200, default: 36, doc: 'height of the flip' },
  },

  update(c, p, dt, ctx) {
    // The flip runs on top of whatever it is doing.
    if (c.t2 > 0) {
      c.t2 = Math.max(0, c.t2 - dt);
      const u = 1 - c.t2 / FLIP_TIME;
      const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      c.spin = (p.spin as number) * Math.PI * 2 * e * c.facing;
      c.lift = -(p.hop as number) * Math.sin(Math.PI * u);
      if (c.t2 === 0) {
        c.spin = 0;
        c.lift = 0;
      }
    }
    if (c.mode === IDLE) {
      for (let i = 0; i < ctx.swimmers.length; i++) {
        const s = ctx.swimmers[i] as SwimmerInfo;
        if (s.riding || s.speed > (p.slowSpeed as number)) continue;
        if (Math.hypot(s.x - c.x, s.y - c.y) < (p.radius as number)) {
          c.mode = FOLLOW;
          c.held = true;
          c.target = i;
          c.t = 0;
          c.px = 0;
          return;
        }
      }
      return;
    }
    if (c.mode === FOLLOW) {
      const s = ctx.swimmers[c.target] as SwimmerInfo | undefined;
      if (!s || s.speed > (p.fleeSpeed as number) || s.riding || ctx.alarm > 0) {
        c.mode = HOME;
        return;
      }
      c.t += dt;
      if (c.px === 0 && c.t >= (p.countAfter as number)) {
        c.px = 1;
        ctx.played(c);
      }
      const dx = c.x - s.x;
      const dy = c.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      const keep = p.keep as number;
      const tx = s.x + (dx / d) * keep;
      const ty = s.y + (dy / d) * keep * 0.7 + Math.sin(ctx.time * 1.7 + c.seed * 6) * 10;
      // Shy: slower when she is close.
      const shy = clamp01((d - keep * 0.7) / keep);
      swimToward(c, tx, ty, (p.speed as number) * (0.3 + 0.7 * shy), 2.5, dt);
      c.facing = s.x > c.x ? 1 : -1;
      c.y = Math.max(c.y, ctx.surfaceY + 30);
      const floor = ctx.ground.groundY(c.x) - 30;
      if (c.y > floor) c.y = floor;
      c.phase += dt * 6;
      if (c.t >= (p.followTime as number)) c.mode = HOME;
      return;
    }
    // HOME: dart back to its plant.
    const d = swimToward(c, c.hx, c.hy, (p.speed as number) * 1.8, 3, dt);
    c.phase += dt * 10;
    if (d < 20) {
      c.mode = IDLE;
      c.held = false;
    }
  },

  tap(c, _p, ctx) {
    if (c.t2 > 0) return true;
    c.t2 = FLIP_TIME;
    ctx.played(c);
    ctx.fx.bubbles(c.x, c.y, 3);
    return true;
  },

  reset(c) {
    c.mode = IDLE;
    c.held = false;
    c.t2 = 0;
    c.spin = 0;
    c.lift = 0;
    c.x = c.hx;
    c.y = c.hy;
    c.vx = 0;
    c.vy = 0;
  },
};
