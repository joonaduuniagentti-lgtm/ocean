/**
 * `school`: members keep together with separation, alignment and cohesion, roam around the
 * group's home, stay between the surface and the seabed, and give the swimmers a little room.
 * While the shark is around (`ctx.alarm`) the group darts into its nearest cover.
 */
import { clamp } from '../../core/math.ts';
import type { BehaviourDef, CreatureState, GroupState, SwimmerInfo } from './types.ts';

export const school: BehaviourDef = {
  id: 'school',
  doc: 'schooling fish: keep together, roam around home, give the swimmers room, dart into cover when the shark comes',
  mobile: true,
  reach: (p) => (p.roamRadius ?? 0) + 200,
  params: {
    speed: { min: 10, max: 400, default: 80, doc: 'cruising speed, units per second' },
    maxSpeed: { min: 10, max: 600, default: 170, doc: 'speed when startled or catching up' },
    neighbourRadius: { min: 20, max: 300, default: 80, doc: 'how far a member looks for schoolmates' },
    separation: { min: 5, max: 200, default: 30, doc: 'distance members keep from each other' },
    separationWeight: { min: 0, max: 10, default: 1.8, doc: 'strength of keeping apart' },
    alignmentWeight: { min: 0, max: 10, default: 0.9, doc: 'strength of swimming the same way' },
    cohesionWeight: { min: 0, max: 10, default: 0.7, doc: 'strength of staying together' },
    homeWeight: { min: 0, max: 10, default: 0.6, doc: 'pull toward the roaming target' },
    roamRadius: { min: 0, max: 2000, default: 280, doc: 'how far the group roams around its home' },
    roamInterval: { min: 0.5, max: 60, default: 6, doc: 'seconds between new roaming targets' },
    avoidRadius: { min: 0, max: 400, default: 130, doc: 'room given to the swimmers' },
    avoidWeight: { min: 0, max: 20, default: 2.5, doc: 'strength of giving way to the swimmers' },
    edgeMargin: { min: 0, max: 300, default: 70, doc: 'distance kept from the surface and the seabed' },
    turnRate: { min: 0.5, max: 20, default: 3.5, doc: 'how quickly the velocity follows the desired one, per second' },
    wiggleRate: { min: 0, max: 40, default: 9, doc: 'tail beats in radians per second at cruising speed' },
  },

  init(c: CreatureState, p, ctx) {
    const g = ctx.groups[c.group] as GroupState;
    const a = ctx.random() * Math.PI * 2;
    c.vx = Math.cos(a) * (p.speed ?? 80);
    c.vy = Math.sin(a) * (p.speed ?? 80) * 0.3;
    c.heading = Math.atan2(c.vy, c.vx);
    c.facing = c.vx >= 0 ? 1 : -1;
    c.phase = ctx.random() * Math.PI * 2;
    if (g.retarget <= 0) {
      g.tx = g.homeX;
      g.ty = g.homeY;
    }
  },

  update(c: CreatureState, p, dt, ctx) {
    const g = ctx.groups[c.group] as GroupState;
    const speed = p.speed as number;
    const sepDist = p.separation as number;

    // The first member to update each frame moves the group's roaming target when due.
    if (g.retarget <= 0) {
      const a = ctx.random() * Math.PI * 2;
      const r = Math.sqrt(ctx.random()) * (p.roamRadius as number);
      g.tx = g.homeX + Math.cos(a) * r;
      g.ty = clamp(g.homeY + Math.sin(a) * r * 0.4, g.minY, g.maxY);
      g.retarget = (p.roamInterval as number) * (0.6 + ctx.random() * 0.8);
    }

    let sepX = 0;
    let sepY = 0;
    let aliX = 0;
    let aliY = 0;
    let cohX = 0;
    let cohY = 0;
    let count = 0;
    const n = ctx.hash.query(c.x, c.y, p.neighbourRadius as number, ctx.neighbours);
    const r2 = (p.neighbourRadius as number) ** 2;
    for (let i = 0; i < n; i++) {
      const o = ctx.creatures[ctx.neighbours[i] as number];
      if (!o || o === c || o.group !== c.group) continue;
      const dx = o.x - c.x;
      const dy = o.y - c.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      count++;
      aliX += o.vx;
      aliY += o.vy;
      cohX += dx;
      cohY += dy;
      if (d2 < sepDist * sepDist && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = (sepDist - d) / sepDist;
        sepX -= (dx / d) * push;
        sepY -= (dy / d) * push;
      }
    }

    let fx = 0;
    let fy = 0;
    if (count > 0) {
      fx += sepX * (p.separationWeight as number);
      fy += sepY * (p.separationWeight as number);
      const al = Math.hypot(aliX, aliY) || 1;
      fx += (aliX / al) * (p.alignmentWeight as number);
      fy += (aliY / al) * (p.alignmentWeight as number);
      const cl = Math.hypot(cohX, cohY) || 1;
      fx += (cohX / cl) * (p.cohesionWeight as number) * Math.min(1, cl / (p.neighbourRadius as number));
      fy += (cohY / cl) * (p.cohesionWeight as number) * Math.min(1, cl / (p.neighbourRadius as number));
    }
    // Roaming target, or the group's cover while the shark is around.
    const alarm = ctx.alarm;
    const hx = (alarm > 0 ? g.coverX : g.tx) - c.x;
    const hy = (alarm > 0 ? g.coverY : g.ty) - c.y;
    const hl = Math.hypot(hx, hy) || 1;
    const homePull = (p.homeWeight as number) * Math.min(1, hl / 120) * (1 + alarm * 3);
    fx += (hx / hl) * homePull;
    fy += (hy / hl) * homePull;

    // Give the swimmers room.
    let hurry = 0;
    const avoidR = p.avoidRadius as number;
    for (let i = 0; i < ctx.swimmers.length; i++) {
      const s = ctx.swimmers[i] as SwimmerInfo;
      const dx = c.x - s.x;
      const dy = c.y - s.y;
      const d = Math.hypot(dx, dy);
      if (d < avoidR && d > 1e-6) {
        const k = (1 - d / avoidR) * (p.avoidWeight as number);
        fx += (dx / d) * k;
        fy += (dy / d) * k;
        hurry = Math.max(hurry, 1 - d / avoidR);
      }
    }

    // Stay between the surface and the seabed.
    const margin = p.edgeMargin as number;
    const ground = ctx.floorAt(c.x, c.y);
    if (c.y > ground - margin) fy -= ((c.y - (ground - margin)) / margin) * 3;
    const roof = ctx.ceilingAt(c.x, c.y);
    if (c.y < roof + margin) fy += ((roof + margin - c.y) / margin) * 3;
    if (c.y > g.maxY) fy -= 1;
    if (c.y < g.minY) fy += 1;

    const fl = Math.hypot(fx, fy);
    const want = (speed + ((p.maxSpeed as number) - speed) * Math.max(hurry, alarm)) * c.pace;
    const wantX = fl > 1e-6 ? (fx / fl) * want : c.vx;
    const wantY = fl > 1e-6 ? (fy / fl) * want * 0.6 : c.vy;
    const k = 1 - Math.exp(-(p.turnRate as number) * dt);
    c.vx += (wantX - c.vx) * k;
    c.vy += (wantY - c.vy) * k;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (c.y > ground - 14) {
      c.y = ground - 14;
      if (c.vy > 0) c.vy = 0;
    }
    if (c.y < ctx.surfaceY + 16) {
      c.y = ctx.surfaceY + 16;
      if (c.vy < 0) c.vy = 0;
    }
    c.heading = Math.atan2(c.vy, c.vx);
    if (Math.abs(c.vx) > 8) c.facing = c.vx > 0 ? 1 : -1;
    const sp = Math.hypot(c.vx, c.vy);
    c.phase += dt * (p.wiggleRate as number) * (0.4 + sp / Math.max(1, speed));
  },
};
