/**
 * `wander`: a lone swimmer that drifts between random spots near its own home (a pufferfish
 * over the reef, a clownfish by its anemone, a seahorse by its kelp), bobbing gently, and keeps
 * a little distance from the swimmers if it is shy.
 */
import { clamp } from '../../core/math.ts';
import { keepInWater, type BehaviourDef, type SwimmerInfo } from './types.ts';

export const wander: BehaviourDef = {
  id: 'wander',
  doc: 'a lone swimmer drifting between spots near its home, bobbing; optionally shy',
  mobile: true,
  reach: (p) => (p.roamRadius ?? 0) + 150,
  params: {
    speed: { min: 5, max: 400, default: 45, doc: 'cruising speed, units per second' },
    roamRadius: { min: 0, max: 1500, default: 160, doc: 'how far it drifts from its home' },
    roamInterval: { min: 0.5, max: 60, default: 4, doc: 'seconds between new spots' },
    turnRate: { min: 0.5, max: 20, default: 2, doc: 'how quickly the velocity follows the desired one, per second' },
    bob: { min: 0, max: 60, default: 6, doc: 'vertical bobbing amplitude in units' },
    bobRate: { min: 0, max: 10, default: 1.4, doc: 'bobbing speed, radians per second' },
    shyRadius: { min: 0, max: 400, default: 0, doc: 'keeps this far from the swimmers (0 = not shy)' },
    edgeMargin: { min: 0, max: 300, default: 50, doc: 'distance kept from the surface and the seabed' },
    wiggleRate: { min: 0, max: 40, default: 7, doc: 'tail beats in radians per second' },
  },

  init(c, p, ctx) {
    c.a = ctx.random() * (p.roamInterval as number);
    c.b = ctx.random() * Math.PI * 2;
    c.px = c.hx;
    c.py = c.hy;
    c.phase = ctx.random() * Math.PI * 2;
    c.facing = ctx.random() < 0.5 ? -1 : 1;
  },

  update(c, p, dt, ctx) {
    c.a -= dt;
    if (c.a <= 0) {
      const ang = ctx.random() * Math.PI * 2;
      const r = Math.sqrt(ctx.random()) * (p.roamRadius as number);
      c.px = c.hx + Math.cos(ang) * r;
      c.py = c.hy + Math.sin(ang) * r * 0.5;
      c.a = (p.roamInterval as number) * (0.6 + ctx.random() * 0.8);
    }
    let tx = c.px;
    let ty = c.py + Math.sin(ctx.time * (p.bobRate as number) + c.b) * (p.bob as number);
    const shy = p.shyRadius as number;
    if (shy > 0) {
      for (let i = 0; i < ctx.swimmers.length; i++) {
        const s = ctx.swimmers[i] as SwimmerInfo;
        const dx = c.x - s.x;
        const dy = c.y - s.y;
        const d = Math.hypot(dx, dy);
        if (d < shy && d > 1e-6) {
          tx += (dx / d) * (shy - d);
          ty += (dy / d) * (shy - d) * 0.6;
        }
      }
    }
    const margin = p.edgeMargin as number;
    ty = clamp(ty, ctx.ceilingAt(tx, ty) + margin, ctx.floorAt(tx, ty) - margin);
    const speed = (p.speed as number) * c.pace;
    const dx = tx - c.x;
    const dy = ty - c.y;
    const d = Math.hypot(dx, dy);
    const want = Math.min(speed, d * 1.2);
    const wx = d > 1e-6 ? (dx / d) * want : 0;
    const wy = d > 1e-6 ? (dy / d) * want : 0;
    const k = 1 - Math.exp(-(p.turnRate as number) * dt);
    c.vx += (wx - c.vx) * k;
    c.vy += (wy - c.vy) * k;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    keepInWater(c, ctx, 12, 14);
    if (Math.abs(c.vx) > 8) c.facing = c.vx > 0 ? 1 : -1;
    c.heading = Math.atan2(c.vy, c.vx);
    const sp = Math.hypot(c.vx, c.vy);
    c.phase += dt * (p.wiggleRate as number) * (0.5 + sp / Math.max(1, speed));
  },
};
