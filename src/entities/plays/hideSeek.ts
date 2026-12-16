/**
 * `hideSeek`: hide and seek. The creature sits camouflaged (see the `hider` behaviour) with only
 * its blinking eyes giving it away. Tap it and it is found: it flashes back to its own colour,
 * hops happily, then jets off to a new hiding spot nearby and fades into the ground again.
 */
import { clamp, damp, smoothstep } from '../../core/math.ts';
import { swimToward } from '../behaviours/types.ts';
import type { PlayDef } from './types.ts';

const IDLE = 0;
const FOUND = 1;
const JET = 2;
const SETTLE = 3;

const SETTLE_TIME = 1.2;

export const hideSeek: PlayDef = {
  id: 'hideSeek',
  doc: 'hide and seek: tap the camouflaged creature to find it; it shows its colours and swims to a new hiding spot',
  trigger: 'tap the blinking eyes',
  meetOnPlay: true,
  params: {
    reach: { min: 0, max: 3000, default: 0, doc: 'a sister must be this close (0 = anywhere on screen)' },
    revealTime: { min: 0.3, max: 10, default: 2.2, doc: 'seconds it stays revealed before swimming off' },
    jetSpeed: { min: 50, max: 1000, default: 300, doc: 'speed when swimming to the new spot' },
    spotRange: { min: 50, max: 2000, default: 380, doc: 'how far from home the new spot may be' },
    minMove: { min: 0, max: 1000, default: 140, doc: 'the new spot is at least this far from the old one' },
    hop: { min: 0, max: 200, default: 34, doc: 'height of the happy hop when found' },
    flash: { min: 0, max: 1, default: 1, doc: 'how strongly it flashes when found (its `show` parts, a colour ring)' },
  },

  update(c, p, dt, ctx) {
    if (c.mode === IDLE) return;
    c.t += dt;
    if (c.mode === FOUND) {
      const u = clamp(c.t / (p.revealTime as number), 0, 1);
      c.camo = damp(c.camo, 0, 9, dt);
      c.blink = 0;
      c.act = (p.flash as number) * (1 - smoothstep(0.5, 1, u));
      c.lift = -(p.hop as number) * Math.abs(Math.sin(Math.min(1, c.t / 0.9) * Math.PI * 2)) * (1 - Math.min(1, c.t / 0.9));
      c.squash = Math.sin(c.t * 16) * 0.08 * Math.max(0, 1 - c.t);
      if (u >= 1) {
        // Pick a new spot nearby, not too close to the old one.
        const range = p.spotRange as number;
        const min = p.minMove as number;
        let x = c.hx + (ctx.random() * 2 - 1) * range;
        if (Math.abs(x - c.x) < min) x = c.x + (x >= c.x ? 1 : -1) * min;
        c.px = x;
        c.mode = JET;
        c.t = 0;
        c.lift = 0;
        c.squash = 0;
        ctx.fx.bubbles(c.x, c.y - 20, 5);
      }
      return;
    }
    if (c.mode === JET) {
      const floor = ctx.ground.groundY(c.px);
      // Arc up and over, landing at the new spot.
      const remaining = Math.abs(c.px - c.x);
      const ty = floor - 40 - Math.min(120, remaining * 0.4);
      const d = swimToward(c, c.px, ty, p.jetSpeed as number, 3, dt);
      const g = ctx.ground.groundY(c.x) - 30;
      if (c.y > g) c.y = g;
      c.spin = clamp(c.vx / (p.jetSpeed as number), -1, 1) * 0.5;
      c.squash = -0.18 * Math.min(1, Math.hypot(c.vx, c.vy) / (p.jetSpeed as number));
      c.phase += dt * 10;
      if (d < 50 || c.t > 6) {
        c.mode = SETTLE;
        c.t = 0;
        c.coverColor = ctx.coverColor(c.x, floor);
      }
      return;
    }
    // SETTLE: sink onto the ground and let the behaviour fade it into the ground again.
    c.spin = damp(c.spin, 0, 6, dt);
    c.squash = damp(c.squash, 0, 6, dt);
    c.act = 0;
    if (c.held) {
      const floor = ctx.ground.groundY(c.x);
      c.vx *= Math.exp(-4 * dt);
      c.x += c.vx * dt;
      c.y = damp(c.y, floor, 5, dt);
      if (c.y > floor - 6) {
        c.held = false;
        // Tell the hider to stay here rather than creep back.
        c.px = c.x;
        c.vx = 0;
        c.vy = 0;
      }
    }
    if (c.t >= SETTLE_TIME && !c.held) c.mode = IDLE;
  },

  tap(c, p, ctx) {
    if (c.mode === FOUND || c.mode === JET) return true;
    const reach = p.reach as number;
    if (reach > 0) {
      let close = false;
      for (let i = 0; i < ctx.swimmers.length; i++) {
        const s = ctx.swimmers[i];
        if (s && Math.hypot(s.x - c.x, s.y - c.y) <= reach) close = true;
      }
      if (!close) return false;
    }
    c.mode = FOUND;
    c.held = true;
    c.t = 0;
    c.vx = 0;
    c.vy = 0;
    ctx.played(c);
    ctx.fx.ring(c.x, c.y - ctx.bodyLength(c) * 0.4, c.coverColor);
    ctx.fx.sparkle(c.x, c.y - ctx.bodyLength(c) * 0.5, 6);
    return true;
  },

  reset(c) {
    c.mode = IDLE;
    c.held = false;
    c.act = 0;
    c.lift = 0;
    c.spin = 0;
    c.squash = 0;
    c.px = c.x;
  },
};
