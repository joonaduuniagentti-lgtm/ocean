/**
 * `clean`: a cleaning station on a reef. Stop still beside it and its cleaners (shrimps, a
 * cleaner fish) come over and nibble the sister here and there, as they clean big fish that
 * visit them; it tickles and she giggles. Swimming off sends them home again.
 */
import { damp } from '../../core/math.ts';
import { swimToward, type CreatureContext, type CreatureState, type SwimmerInfo } from '../behaviours/types.ts';
import type { PlayDef } from './types.ts';

const IDLE = 0;
/** On the way to her (the first spot). */
const GO = 1;
/** Nibbling at a spot on her. */
const CLEAN = 2;
/** Over to the next spot. */
const MOVE = 3;
const HOME = 4;

/** Where on her it nibbles: `px` along her body (head 0 .. hips 1), `py` which side (-1 or 1). */
function pickSpot(c: CreatureState, ctx: CreatureContext): void {
  c.px = 0.1 + ctx.random() * 0.9;
  c.py = ctx.random() < 0.5 ? -1 : 1;
}

/** The spot on the sister's body, written to `out`. */
function spotOn(s: SwimmerInfo, c: CreatureState, out: { x: number; y: number }): void {
  const ax = s.tx - s.hx;
  const ay = s.ty - s.hy;
  const len = Math.hypot(ax, ay) || 1;
  // Along her middle line, then out to her outline on one side.
  const nx = -ay / len;
  const ny = ax / len;
  // Just outside her outline: drawn behind her, so it shows nibbling at her edge.
  const r = s.r * 1.7;
  out.x = s.hx + ax * c.px + nx * r * c.py;
  out.y = s.hy + ay * c.px + ny * r * c.py;
}

const spot = { x: 0, y: 0 };

function goHome(c: CreatureState): void {
  c.mode = HOME;
  c.target = -1;
}

export const clean: PlayDef = {
  id: 'clean',
  doc: 'a cleaner: a sister who stops still by its home gets nibbled clean all over and giggles',
  trigger: 'stop still next to its station',
  params: {
    radius: { min: 50, max: 800, default: 260, doc: 'how close to its home the sister must stop' },
    waitTime: { min: 0, max: 10, default: 0.8, doc: 'seconds she must be still' },
    speed: { min: 20, max: 600, default: 170, doc: 'how fast it swims to her and back' },
    hopTime: { min: 0.2, max: 5, default: 0.8, doc: 'seconds at a spot before the next' },
    cleanTime: { min: 1, max: 30, default: 6, doc: 'seconds of cleaning before it goes home' },
    fastSpeed: { min: 40, max: 900, default: 150, doc: 'she swims off faster than this: it goes home' },
    cooldown: { min: 0, max: 30, default: 3, doc: 'seconds at home before it comes again' },
  },

  update(c, p, dt, ctx) {
    const speed = p.speed as number;
    if (c.mode === IDLE) {
      c.act = damp(c.act, 0, 4, dt);
      if (c.t2 > 0) {
        c.t2 -= dt;
        return;
      }
      const r = p.radius as number;
      for (let i = 0; i < ctx.swimmers.length; i++) {
        const s = ctx.swimmers[i] as SwimmerInfo;
        if (s.riding || s.still < (p.waitTime as number) || ctx.alarm > 0) continue;
        if (Math.hypot(s.x - c.hx, s.y - c.hy) > r) continue;
        c.mode = GO;
        c.held = true;
        c.target = i;
        c.t = 0;
        pickSpot(c, ctx);
        return;
      }
      return;
    }
    if (c.mode === HOME) {
      c.act = damp(c.act, 0, 4, dt);
      c.phase += dt * 10;
      const d = swimToward(c, c.hx, c.hy, speed * 1.2, 4, dt);
      if (d < 8) {
        c.x = c.hx;
        c.y = c.hy;
        c.vx = 0;
        c.vy = 0;
        // Its behaviour carries on from home.
        c.px = c.hx;
        c.py = c.hy;
        c.held = false;
        c.mode = IDLE;
        c.t2 = p.cooldown as number;
      }
      return;
    }
    const s = ctx.swimmers[c.target] as SwimmerInfo | undefined;
    if (!s || s.riding || s.speed > (p.fastSpeed as number) || ctx.alarm > 0 || Math.hypot(s.x - c.hx, s.y - c.hy) > (p.radius as number) * 2.5) {
      goHome(c);
      return;
    }
    c.t += dt;
    spotOn(s, c, spot);
    if (c.mode === GO || c.mode === MOVE) {
      c.phase += dt * 10;
      c.act = damp(c.act, 0.5, 4, dt);
      const d = swimToward(c, spot.x, spot.y, c.mode === GO ? speed : speed * 0.6, 5, dt);
      if (d < 12) {
        if (c.mode === GO) ctx.played(c);
        c.mode = CLEAN;
        c.t2 = 0;
        // A nibble tickles: she giggles.
        ctx.fx.tickle(c.target);
      }
      return;
    }
    // CLEAN: stays on the spot, pecking at it.
    c.t2 += dt;
    c.act = damp(c.act, 1, 6, dt);
    const peck = Math.max(0, Math.sin(c.t2 * 15)) * 4;
    c.x = damp(c.x, spot.x - c.py * peck * 0.3, 14, dt);
    c.y = damp(c.y, spot.y + peck * 0.2, 14, dt);
    c.vx = 0;
    c.vy = 0;
    // Facing her middle.
    c.facing = (s.hx + s.tx) * 0.5 > c.x ? 1 : -1;
    c.phase += dt * 4;
    if (c.t >= (p.cleanTime as number)) {
      goHome(c);
      return;
    }
    if (c.t2 >= (p.hopTime as number)) {
      pickSpot(c, ctx);
      c.mode = MOVE;
    }
  },

  reset(c) {
    c.mode = IDLE;
    c.held = false;
    c.target = -1;
    c.act = 0;
    c.t = 0;
    c.t2 = 0;
    c.x = c.hx;
    c.y = c.hy;
    c.vx = 0;
    c.vy = 0;
    c.px = c.hx;
    c.py = c.hy;
  },
};

/** For tests: where a cleaner nibbles on a sister (`px` along her, `py` her side). */
export function cleanSpot(s: SwimmerInfo, along: number, side: number): { x: number; y: number } {
  const c = { px: along, py: side } as CreatureState;
  const out = { x: 0, y: 0 };
  spotOn(s, c, out);
  return out;
}

