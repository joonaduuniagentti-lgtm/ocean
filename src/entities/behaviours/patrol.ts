/**
 * `patrol`: swims a route to and fro across its home (turtles, dolphins), turning smoothly at
 * the ends, gently rising and sinking. Near the surface it can leap out of the water, either
 * now and then on its own (`leapInterval`) or when a play asks for it (`c.leap`).
 */
import { clamp, wrapAngle } from '../../core/math.ts';
import type { BehaviourDef } from './types.ts';

/** Downward pull while out of the water, units per second squared. */
const AIR_GRAVITY = 1500;

export const patrol: BehaviourDef = {
  id: 'patrol',
  doc: 'swims a route to and fro across its home, turning smoothly; can leap out of the water near the surface',
  mobile: true,
  reach: (p) => (p.range ?? 0) + 250,
  params: {
    speed: { min: 5, max: 600, default: 70, doc: 'cruising speed, units per second' },
    range: { min: 50, max: 3000, default: 600, doc: 'half the length of the route, along x from home' },
    swing: { min: 0, max: 400, default: 60, doc: 'how much it rises and sinks along the route, in units' },
    turnRate: { min: 0.1, max: 10, default: 0.9, doc: 'how fast it turns, radians per second' },
    leapInterval: { min: 0, max: 120, default: 0, doc: 'seconds between leaps on its own (0 = only when a play asks)' },
    leapSpeed: { min: 100, max: 1500, default: 700, doc: 'upward speed of a leap, units per second' },
    edgeMargin: { min: 0, max: 400, default: 90, doc: 'distance kept from the surface and the seabed' },
    wiggleRate: { min: 0, max: 40, default: 3, doc: 'tail or flipper beats in radians per second' },
  },

  init(c, p, ctx) {
    c.a = ctx.random() < 0.5 ? -1 : 1;
    c.b = ctx.random() * (p.leapInterval as number);
    c.heading = c.a > 0 ? 0 : Math.PI;
    c.facing = c.a > 0 ? 1 : -1;
    c.vx = Math.cos(c.heading) * (p.speed as number);
    c.phase = ctx.random() * Math.PI * 2;
  },

  update(c, p, dt, ctx) {
    const speed = (p.speed as number) * c.pace;
    const surface = ctx.surfaceY;
    // Out of the water: a ballistic arc back down, keeping the heading along the arc.
    if (c.air) {
      c.vy += AIR_GRAVITY * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.heading = Math.atan2(c.vy, c.vx);
      if (c.y >= surface + 20 && c.vy > 0) {
        ctx.fx.splash(c.x);
        c.air = false;
        c.vy *= 0.35;
      }
      c.phase += dt * (p.wiggleRate as number) * 0.3;
      return;
    }
    const range = p.range as number;
    const tx = c.hx + c.a * range;
    if ((c.a > 0 && c.x > tx) || (c.a < 0 && c.x < tx)) c.a = -c.a;
    const margin = p.edgeMargin as number;
    let ty = c.hy + Math.sin(ctx.time * 0.25 + c.seed * 6) * (p.swing as number);

    // Leaping: run up toward the surface, then burst out.
    const interval = p.leapInterval as number;
    if (interval > 0) {
      c.b -= dt;
      if (c.b <= 0) {
        c.leap = true;
        c.b = interval * (0.7 + ctx.random() * 0.6);
      }
    }
    if (c.leap) {
      ty = surface + 40;
      if (c.y < surface + 140 && Math.abs(Math.cos(c.heading)) > 0.6) {
        c.leap = false;
        c.air = true;
        c.vy = -(p.leapSpeed as number);
        // A long, low arc rather than a straight jump up.
        c.vx = (Math.cos(c.heading) >= 0 ? 1 : -1) * Math.max(speed * 1.25, (p.leapSpeed as number) * 0.7);
        ctx.fx.splash(c.x);
        c.y = Math.min(c.y, surface + 30);
        c.heading = Math.atan2(c.vy, c.vx);
        return;
      }
    }
    ty = clamp(ty, surface + (c.leap ? 30 : margin), ctx.ground.groundY(c.x + c.a * 200) - margin);
    const lookX = c.x + c.a * 400;
    const want = Math.atan2(ty - c.y, lookX - c.x);
    const turn = clamp(wrapAngle(want - c.heading), -(p.turnRate as number) * dt * c.pace, (p.turnRate as number) * dt * c.pace);
    c.heading = wrapAngle(c.heading + turn);
    // Ease the speed toward the cruising speed (a leap or a ride changes it).
    const sp = Math.hypot(c.vx, c.vy);
    const ns = sp + (speed - sp) * (1 - Math.exp(-1.5 * dt));
    c.vx = Math.cos(c.heading) * ns;
    c.vy = Math.sin(c.heading) * ns;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    const floor = ctx.ground.groundY(c.x) - margin * 0.6;
    if (c.y > floor) c.y = floor;
    if (Math.abs(c.vx) > 5) c.facing = c.vx > 0 ? 1 : -1;
    c.phase += dt * (p.wiggleRate as number) * (0.6 + ns / Math.max(1, p.speed as number) * 0.4);
  },
};
