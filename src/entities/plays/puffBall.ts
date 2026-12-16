/**
 * `puffBall`: tap or bump into it and it puffs up into a round ball that both sisters can nudge
 * around: it bounces off them, the seabed and the surface, rolls and slows down. After a while
 * untouched it lets the air out and swims off.
 */
import { clamp, damp } from '../../core/math.ts';
import type { CreatureContext, CreatureState, SwimmerInfo } from '../behaviours/types.ts';
import type { Params, PlayDef } from './types.ts';

const IDLE = 0;
const BALL = 1;
const DEFLATE = 2;

/** Distance from a point to a segment; writes the closest point to `out`. */
function closest(px: number, py: number, ax: number, ay: number, bx: number, by: number, out: { x: number; y: number }): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  out.x = ax + dx * t;
  out.y = ay + dy * t;
  return Math.hypot(px - out.x, py - out.y);
}

const pt = { x: 0, y: 0 };

function radius(c: CreatureState, p: Params): number {
  return (p.radius as number) * c.scale * c.size;
}

function puff(c: CreatureState, p: Params, ctx: CreatureContext): void {
  c.mode = BALL;
  c.held = true;
  c.t = 0;
  c.t2 = 0;
  c.py = c.y;
  ctx.played(c);
  ctx.fx.bubbles(c.x, c.y, 6);
  void p;
}

export const puffBall: PlayDef = {
  id: 'puffBall',
  doc: 'puffs up into a ball that both sisters can nudge around; deflates after a while untouched',
  trigger: 'tap it or bump into it',
  params: {
    radius: { min: 5, max: 200, default: 26, doc: 'body radius in units at normal size (contact distance)' },
    bumpSpeed: { min: 0, max: 600, default: 110, doc: 'a sister bumping into it faster than this puffs it up' },
    size: { min: 1, max: 4, default: 1.75, doc: 'size when puffed up' },
    puffTime: { min: 1, max: 60, default: 7, doc: 'seconds untouched before it deflates' },
    drag: { min: 0, max: 10, default: 0.8, doc: 'how quickly the ball slows down, per second' },
    bounce: { min: 0, max: 1.2, default: 0.6, doc: 'bounciness against the sisters and the seabed' },
    kick: { min: 0, max: 3, default: 0.55, doc: "how much of a sister's speed goes into a nudge" },
    cooldown: { min: 0, max: 30, default: 1.5, doc: 'seconds before it can puff again' },
  },

  update(c, p, dt, ctx) {
    if (c.mode === IDLE) {
      c.size = damp(c.size, 1, 4, dt);
      c.act = damp(c.act, 0, 5, dt);
      if (c.t2 > 0) {
        c.t2 -= dt;
        return;
      }
      const r = radius(c, p);
      for (let i = 0; i < ctx.swimmers.length; i++) {
        const s = ctx.swimmers[i] as SwimmerInfo;
        const d = closest(c.x, c.y, s.hx, s.hy, s.tx, s.ty, pt);
        if (d < r + s.r && s.speed > (p.bumpSpeed as number)) {
          puff(c, p, ctx);
          return;
        }
      }
      return;
    }
    if (c.mode === BALL) {
      c.t += dt;
      c.t2 += dt;
      // Pop up with a little overshoot.
      const pop = Math.min(1, c.t / 0.35);
      const target = p.size as number;
      c.size = 1 + (target - 1) * (pop < 1 ? 1 - (1 - pop) ** 3 * (1 - 2.2 * pop) : 1);
      c.act = Math.min(1, c.t / 0.25);
      c.squash = Math.sin(Math.min(1, c.t / 0.5) * Math.PI * 3) * 0.12 * (1 - Math.min(1, c.t / 0.5));
      const r = radius(c, p);
      const k = Math.exp(-(p.drag as number) * dt);
      c.vx *= k;
      c.vy *= k;
      // Gently back toward the depth where it puffed up.
      c.vy += clamp((c.py - c.y) * 0.4, -30, 30) * dt;
      for (let i = 0; i < ctx.swimmers.length; i++) {
        const s = ctx.swimmers[i] as SwimmerInfo;
        const d = closest(c.x, c.y, s.hx, s.hy, s.tx, s.ty, pt);
        const reach = r + s.r;
        if (d >= reach) continue;
        const nx = d > 1e-6 ? (c.x - pt.x) / d : 0;
        const ny = d > 1e-6 ? (c.y - pt.y) / d : -1;
        c.x += nx * (reach - d);
        c.y += ny * (reach - d);
        const rel = (c.vx - s.vx) * nx + (c.vy - s.vy) * ny;
        if (rel < 0) {
          const b = 1 + (p.bounce as number);
          c.vx -= rel * b * nx;
          c.vy -= rel * b * ny;
        }
        const kick = (p.kick as number) * s.speed * 0.5;
        c.vx += nx * kick * dt * 8;
        c.vy += ny * kick * dt * 8;
        c.t2 = 0;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      const floor = ctx.ground.groundY(c.x) - r;
      if (c.y > floor) {
        c.y = floor;
        if (c.vy > 0) c.vy = -c.vy * (p.bounce as number);
      }
      const top = ctx.surfaceY + r * 0.6;
      if (c.y < top) {
        c.y = top;
        if (c.vy < 0) c.vy = -c.vy * (p.bounce as number);
      }
      c.spin += (c.vx / Math.max(10, r)) * dt;
      if (Math.abs(c.vx) > 20) c.facing = c.vx > 0 ? 1 : -1;
      c.heading = 0;
      if (c.t2 >= (p.puffTime as number)) {
        c.mode = DEFLATE;
        c.t = 0;
        ctx.fx.bubbles(c.x, c.y, 5);
      }
      return;
    }
    // DEFLATE: shrink with a little wobble, settle the spin, then swim on.
    c.t += dt;
    c.size = damp(c.size, 1, 3, dt);
    c.act = damp(c.act, 0, 4, dt);
    c.squash = Math.sin(c.t * 22) * 0.06 * Math.max(0, 1 - c.t);
    const full = Math.round(c.spin / (Math.PI * 2)) * Math.PI * 2;
    c.spin = damp(c.spin, full, 5, dt);
    c.vx *= Math.exp(-2 * dt);
    c.vy *= Math.exp(-2 * dt);
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (c.size < 1.03 && c.t > 0.8) {
      c.size = 1;
      c.spin = 0;
      c.squash = 0;
      c.mode = IDLE;
      c.held = false;
      c.t2 = p.cooldown as number;
    }
  },

  tap(c, p, ctx) {
    if (c.mode === BALL) {
      // A tap on the ball gives it a little hop.
      c.vy -= 120;
      c.t2 = 0;
      return true;
    }
    if (c.mode !== IDLE || c.t2 > 0) return false;
    puff(c, p, ctx);
    return true;
  },

  reset(c) {
    c.mode = IDLE;
    c.held = false;
    c.size = 1;
    c.act = 0;
    c.spin = 0;
    c.squash = 0;
    c.t2 = 0;
  },
};
