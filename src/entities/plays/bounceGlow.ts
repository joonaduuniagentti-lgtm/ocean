/**
 * `bounceGlow`: swim onto it and it works as a trampoline. The sister bounces off, the creature
 * squashes and springs back, glows brighter for a moment and plays its own note (an event the
 * audio system turns into sound). A tap makes it glow and sing too.
 */
import { clamp01 } from '../../core/math.ts';
import type { CreatureContext, CreatureState, SwimmerInfo } from '../behaviours/types.ts';
import type { Params, PlayDef } from './types.ts';

const IDLE = 0;
const GLOW = 1;

/** Major pentatonic steps: any two notes sound good together. */
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

/** The member's own note: the base note plus a step chosen by its seed. */
export function memberNote(c: CreatureState, p: Params): number {
  const steps = Math.max(1, Math.min(PENTATONIC.length, Math.round(p.scale as number)));
  return (p.note as number) + (PENTATONIC[Math.floor(c.seed * steps) % steps] as number);
}

function closestOnBody(s: SwimmerInfo, x: number, y: number, out: { x: number; y: number }): void {
  const dx = s.tx - s.hx;
  const dy = s.ty - s.hy;
  const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? clamp01(((x - s.hx) * dx + (y - s.hy) * dy) / l2) : 0;
  out.x = s.hx + dx * t;
  out.y = s.hy + dy * t;
}

const pt = { x: 0, y: 0 };

function sing(c: CreatureState, p: Params, ctx: CreatureContext): void {
  c.mode = GLOW;
  c.t = p.glowTime as number;
  c.t2 = 0;
  c.act = 1;
  ctx.fx.note(c.x, c.y, memberNote(c, p));
  ctx.fx.ring(c.x, c.y, c.color);
}

export const bounceGlow: PlayDef = {
  id: 'bounceGlow',
  doc: 'a trampoline: a sister swimming onto it bounces off; it squashes, glows brighter and plays its own note',
  trigger: 'swim onto it',
  params: {
    radius: { min: 10, max: 300, default: 34, doc: 'body radius in units at scale 1 (where a sister touches it)' },
    bounce: { min: 100, max: 1500, default: 560, doc: 'speed the sister bounces off with, units per second' },
    lift: { min: 0, max: 1, default: 0.35, doc: 'extra upward share of the bounce (a trampoline throws up)' },
    cooldown: { min: 0, max: 5, default: 0.45, doc: 'seconds before it can bounce the same sister again' },
    glowTime: { min: 0.2, max: 5, default: 1.3, doc: 'seconds it glows brighter after a bounce or a tap' },
    squash: { min: 0, max: 1, default: 0.5, doc: 'how much it squashes when bounced on' },
    note: { min: 0, max: 24, default: 0, doc: 'base note in semitones above the audio base note' },
    scale: { min: 1, max: 11, default: 5, doc: 'members get notes from this many steps of a pentatonic scale' },
    countEvery: { min: 0, max: 60, default: 2.5, doc: 'bounces closer together than this count as one play' },
  },

  init(c) {
    c.t2 = 99;
    c.py = 0;
  },

  update(c, p, dt, ctx) {
    c.t2 += dt;
    if (c.mode === GLOW) {
      c.t -= dt;
      const u = clamp01(c.t / (p.glowTime as number));
      c.act = u * u;
      // Springy squash and a small dip after a bounce, settling as the glow fades.
      const since = (p.glowTime as number) - c.t;
      const spring = Math.exp(-5 * since) * Math.cos(since * 16);
      // Added on top of the behaviour's own squash (the last frame's share is taken off first).
      const add = (p.squash as number) * spring;
      c.squash += add - c.py;
      c.py = add;
      c.lift = 10 * spring * (p.squash as number);
      if (c.t <= 0) {
        c.mode = IDLE;
        c.act = 0;
        c.lift = 0;
        c.squash -= c.py;
        c.py = 0;
      }
    }
    if (c.t2 < (p.cooldown as number)) return;
    const r = (p.radius as number) * c.scale * c.size;
    for (let i = 0; i < ctx.swimmers.length; i++) {
      const s = ctx.swimmers[i] as SwimmerInfo;
      if (s.riding) continue;
      if (Math.abs(s.x - c.x) > 400 || Math.abs(s.y - c.y) > 400) continue;
      closestOnBody(s, c.x, c.y, pt);
      let nx = pt.x - c.x;
      let ny = pt.y - c.y;
      const d = Math.hypot(nx, ny);
      if (d > r + s.r || d < 1e-6) continue;
      nx /= d;
      ny /= d;
      // Only when she swims onto it (not when it drifts into a sister floating still).
      if (s.vx * nx + s.vy * ny > -20) continue;
      const b = p.bounce as number;
      const up = p.lift as number;
      let vx = nx * b;
      let vy = ny * b - up * b;
      const vl = Math.hypot(vx, vy) || 1;
      vx = (vx / vl) * b;
      vy = (vy / vl) * b;
      ctx.bounce(i, vx, vy);
      c.t2 = 0;
      const counts = c.mode === IDLE || (p.glowTime as number) - c.t > (p.countEvery as number);
      sing(c, p, ctx);
      ctx.fx.bubbles(c.x + nx * r, c.y + ny * r, 4);
      if (counts) ctx.played(c);
      return;
    }
  },

  tap(c, p, ctx) {
    sing(c, p, ctx);
    ctx.fx.sparkle(c.x, c.y, 5);
    return true;
  },

  reset(c) {
    c.mode = IDLE;
    c.act = 0;
    c.lift = 0;
    c.squash -= c.py;
    c.py = 0;
    c.t2 = 99;
  },
};
