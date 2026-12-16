/**
 * `hider`: sits camouflaged on the seabed (an octopus), blending into the sand or rock under
 * it, breathing slowly and blinking. Now and then it creeps to another spot nearby. A play such
 * as `hideSeek` reveals it and moves it; this behaviour only keeps it hidden in between.
 */
import { clamp, damp } from '../../core/math.ts';
import type { BehaviourDef } from './types.ts';

export const hider: BehaviourDef = {
  id: 'hider',
  doc: 'sits camouflaged on the seabed, breathing and blinking; creeps to another spot now and then',
  mobile: false,
  reach: (p) => (p.spotRange ?? 0) + 150,
  params: {
    camo: { min: 0, max: 1, default: 0.9, doc: 'how strongly it blends into the ground (1 = fully)' },
    spotRange: { min: 0, max: 1200, default: 260, doc: 'how far from home its hiding spots are' },
    creepInterval: { min: 0, max: 300, default: 25, doc: 'seconds between creeping to a new spot on its own (0 = never)' },
    creepSpeed: { min: 5, max: 200, default: 30, doc: 'creeping speed, units per second' },
    sink: { min: -40, max: 40, default: 4, doc: 'how deep it sits in the sand, in units' },
    blinkInterval: { min: 0.5, max: 20, default: 2.6, doc: 'seconds between blinks' },
  },

  init(c, p, ctx) {
    c.a = (p.creepInterval as number) * (0.5 + ctx.random());
    c.b = ctx.random() * (p.blinkInterval as number);
    c.px = c.x;
    c.y = ctx.ground.groundY(c.x) + (p.sink as number);
    c.camo = p.camo as number;
    c.coverColor = ctx.coverColor(c.x, c.y);
    c.facing = ctx.random() < 0.5 ? -1 : 1;
  },

  update(c, p, dt, ctx) {
    const interval = p.creepInterval as number;
    if (interval > 0) {
      c.a -= dt;
      if (c.a <= 0) {
        c.px = c.hx + (ctx.random() * 2 - 1) * (p.spotRange as number);
        c.a = interval * (0.7 + ctx.random() * 0.6);
      }
    }
    const dx = c.px - c.x;
    const speed = (p.creepSpeed as number) * c.pace;
    const step = clamp(dx, -speed * dt, speed * dt);
    c.x += step;
    c.vx = dt > 0 ? step / dt : 0;
    c.vy = 0;
    if (Math.abs(dx) > 1) {
      c.facing = dx > 0 ? 1 : -1;
      c.coverColor = ctx.coverColor(c.x, c.y);
    }
    c.y = ctx.ground.groundY(c.x) + (p.sink as number);
    c.heading = 0;
    c.camo = damp(c.camo, p.camo as number, 1.5, dt);
    c.squash = 0.12 + Math.sin(ctx.time * 1.2 + c.seed * 6) * 0.04;
    c.phase += dt * (Math.abs(dx) > 1 ? 6 : 1);
    // Blink now and then: the eyes are what gives it away.
    c.b -= dt;
    if (c.b <= 0) c.b = (p.blinkInterval as number) * (0.7 + ctx.random() * 0.6);
    c.blink = c.b < 0.14 ? 1 : 0;
  },
};
