/**
 * `sitter`: lives on the seabed (crabs, starfish, clams). Rests on the ground at its spot and
 * follows the slope; optionally crawls a little to and fro. Art for sitters has its pivot at
 * the base, so the creature stands on the ground.
 */
import { clamp } from '../../core/math.ts';
import type { BehaviourDef } from './types.ts';

export const sitter: BehaviourDef = {
  id: 'sitter',
  doc: 'rests on the seabed at its spot, following the slope; can crawl a little to and fro',
  mobile: false,
  reach: (p) => (p.crawlRange ?? 0) + 120,
  params: {
    crawlSpeed: { min: 0, max: 200, default: 0, doc: 'crawling speed in units per second (0 = stays put)' },
    crawlRange: { min: 0, max: 600, default: 0, doc: 'how far it crawls from its spot' },
    pause: { min: 0, max: 60, default: 3, doc: 'seconds of rest between crawls' },
    sink: { min: -40, max: 40, default: 2, doc: 'how deep it sits in the sand, in units' },
    breathe: { min: 0, max: 0.3, default: 0.03, doc: 'gentle squash at rest (0 = none)' },
  },

  init(c, p, ctx) {
    c.a = ctx.random() * (p.pause as number);
    c.px = c.hx;
    c.phase = ctx.random() * Math.PI * 2;
    c.y = ctx.ground.groundY(c.x) + (p.sink as number);
  },

  update(c, p, dt, ctx) {
    const speed = (p.crawlSpeed as number) * c.pace;
    if (speed > 0) {
      c.a -= dt;
      if (c.a <= 0 && Math.abs(c.px - c.x) < 2) {
        const range = p.crawlRange as number;
        c.px = c.hx + (ctx.random() * 2 - 1) * range;
        c.a = (p.pause as number) * (0.6 + ctx.random() * 0.8);
      }
      const dx = c.px - c.x;
      const step = clamp(dx, -speed * dt, speed * dt);
      c.x += step;
      c.vx = dt > 0 ? step / dt : 0;
      if (Math.abs(dx) > 1) c.phase += dt * 14;
    } else {
      c.vx = 0;
    }
    c.vy = 0;
    const g = ctx.ground;
    c.y = g.groundY(c.x) + (p.sink as number);
    c.heading = Math.atan2(g.groundY(c.x + 12) - g.groundY(c.x - 12), 24);
    c.squash = Math.sin(ctx.time * 1.6 + c.seed * 6) * (p.breathe as number);
    c.phase += dt;
  },
};
