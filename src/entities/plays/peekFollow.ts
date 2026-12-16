/**
 * `peekFollow`: lives tucked inside a plant (a clownfish in its anemone) and peeks out now and
 * then. Wait quietly nearby and it comes out and tags along with the sisters for a while,
 * circling them, then swims home and tucks itself in again.
 */
import { smoothstep } from '../../core/math.ts';
import { nearestSwimmer, swimToward, type SwimmerInfo } from '../behaviours/types.ts';
import type { PlayDef } from './types.ts';

const IDLE = 0;
const OUT = 1;
const TAG = 2;
const HOME = 3;

const PEEK_TIME = 1.7;
const near = { d: 0 };

export const peekFollow: PlayDef = {
  id: 'peekFollow',
  doc: 'hides in its plant and peeks out; comes out and tags along when a sister waits quietly nearby',
  trigger: 'wait quietly near its home',
  params: {
    radius: { min: 30, max: 800, default: 260, doc: 'how close the sister must wait' },
    calmSpeed: { min: 0, max: 400, default: 110, doc: 'counts as quiet below this speed' },
    waitTime: { min: 0, max: 10, default: 1.2, doc: 'seconds of quiet before it comes out' },
    followTime: { min: 1, max: 60, default: 9, doc: 'seconds it tags along' },
    peekInterval: { min: 0.5, max: 30, default: 3, doc: 'seconds between peeks while hiding' },
    peekHeight: { min: 0, max: 120, default: 30, doc: 'how far it rises when peeking' },
    speed: { min: 20, max: 800, default: 190, doc: 'swimming speed while out' },
    keep: { min: 30, max: 400, default: 95, doc: 'distance from the sister while tagging along' },
  },

  init(c, p, ctx) {
    c.behind = true;
    c.t2 = ctx.random() * (p.peekInterval as number);
  },

  update(c, p, dt, ctx) {
    if (c.mode === IDLE) {
      c.behind = true;
      // Peeking: rise above the tentacles for a moment, looking toward the nearest sister.
      c.t2 -= dt;
      if (c.t2 < -PEEK_TIME) c.t2 = (p.peekInterval as number) * (0.7 + c.seed * 0.6);
      const u = c.t2 < 0 ? -c.t2 / PEEK_TIME : 0;
      c.lift = -(p.peekHeight as number) * Math.sin(Math.PI * u) ** 0.6;
      const who = nearestSwimmer(ctx, c.x, c.y, near);
      const s = ctx.swimmers[who];
      if (s && u > 0) c.facing = s.x > c.x ? 1 : -1;
      if (s && near.d < (p.radius as number) && s.speed < (p.calmSpeed as number)) c.t += dt;
      else c.t = Math.max(0, c.t - dt);
      if (c.t >= (p.waitTime as number)) {
        c.mode = OUT;
        c.held = true;
        c.t = 0;
        c.target = who;
        c.py = c.y;
        ctx.played(c);
        ctx.fx.bubbles(c.x, c.y - 20, 4);
      }
      return;
    }
    if (c.mode === OUT) {
      c.t += dt;
      const u = Math.min(1, c.t / 0.6);
      c.lift = 0;
      c.y = c.py - 80 * smoothstep(0, 1, u);
      c.behind = u < 0.5;
      c.phase += dt * 14;
      if (u >= 1) {
        c.mode = TAG;
        c.t = p.followTime as number;
      }
      return;
    }
    if (c.mode === TAG) {
      const s = (ctx.swimmers[c.target] ?? ctx.swimmers[0]) as SwimmerInfo;
      const a = ctx.time * 1.6 + c.seed * 6;
      const keep = (p.keep as number) * s.scale;
      // Circle near her face.
      const tx = (s.hx + s.x) / 2 + Math.cos(a) * keep;
      const ty = (s.hy + s.y) / 2 + Math.sin(a) * keep * 0.6;
      swimToward(c, tx, ty, p.speed as number, 4, dt);
      c.y = Math.max(c.y, ctx.surfaceY + 16);
      c.phase += dt * 12;
      c.t -= dt;
      if (c.t <= 0 || ctx.alarm > 0) c.mode = HOME;
      return;
    }
    // HOME
    const d = swimToward(c, c.hx, c.hy, (p.speed as number) * 1.2, 3, dt);
    c.phase += dt * 12;
    c.behind = d < 50;
    if (d < 8) {
      c.mode = IDLE;
      c.held = false;
      c.vx = 0;
      c.vy = 0;
      c.t = 0;
      c.t2 = p.peekInterval as number;
    }
  },

  reset(c) {
    c.mode = IDLE;
    c.held = false;
    c.x = c.hx;
    c.y = c.hy;
    c.vx = 0;
    c.vy = 0;
    c.lift = 0;
    c.t = 0;
    c.behind = true;
  },
};
