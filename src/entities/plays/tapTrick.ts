/**
 * `tapTrick`: tap the creature and it does a short trick built from a few ingredients: waving
 * (its `wave` parts swing hard), a spin, a hop, a quick scuttle sideways away from the sisters
 * and digging into the sand for a moment. A crab waves its claws, scuttles and digs in; a
 * starfish waves an arm and spins.
 */
import { clamp01, smoothstep } from '../../core/math.ts';
import { nearestSwimmer } from '../behaviours/types.ts';
import type { PlayDef } from './types.ts';

const IDLE = 0;
const TRICK = 1;
const BURIED = 2;
const RISE = 3;

const RISE_TIME = 0.5;
const near = { d: 0 };

function easeInOut(u: number): number {
  return u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
}

export const tapTrick: PlayDef = {
  id: 'tapTrick',
  doc: 'a short trick when tapped: wave, spin, hop, scuttle sideways and dig into the sand',
  trigger: 'tap it',
  params: {
    reach: { min: 0, max: 3000, default: 0, doc: 'a sister must be this close (0 = anywhere on screen)' },
    duration: { min: 0.2, max: 6, default: 1.2, doc: 'seconds of the trick' },
    wave: { min: 0, max: 1, default: 1, doc: 'how hard its `wave` parts swing' },
    spin: { min: -4, max: 4, default: 0, doc: 'full turns (negative turns the other way)' },
    hop: { min: 0, max: 200, default: 0, doc: 'hop height in units' },
    scuttle: { min: 0, max: 600, default: 0, doc: 'distance it scuttles sideways, away from the sisters' },
    dig: { min: 0, max: 100, default: 0, doc: 'how deep it digs into the sand at the end (0 = no digging)' },
    hideTime: { min: 0, max: 10, default: 1.5, doc: 'seconds it stays dug in' },
    cooldown: { min: 0, max: 10, default: 0.4, doc: 'seconds before it can do the trick again' },
  },

  update(c, p, dt, ctx) {
    if (c.mode === IDLE) {
      if (c.t2 > 0) c.t2 -= dt;
      return;
    }
    c.t += dt;
    const dur = p.duration as number;
    const dig = p.dig as number;
    if (c.mode === TRICK) {
      const u = clamp01(c.t / dur);
      const wave = p.wave as number;
      c.act = wave * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.5;
      c.spin = (p.spin as number) * Math.PI * 2 * easeInOut(u) * c.px;
      c.lift = -(p.hop as number) * Math.sin(Math.PI * u);
      const sc = p.scuttle as number;
      if (sc > 0) {
        const x = c.py + c.t2 * sc * smoothstep(0, 0.7, u);
        const g = ctx.ground;
        const off = c.y - g.groundY(c.x);
        c.vx = (x - c.x) / Math.max(dt, 1e-3);
        c.x = x;
        c.y = g.groundY(x) + off;
        c.heading = Math.atan2(g.groundY(x + 12) - g.groundY(x - 12), 24);
        c.phase += dt * 30;
      }
      if (dig > 0 && u > 0.62) {
        if (c.target === 0) {
          c.target = 1;
          ctx.fx.sandPuff(c.x, c.y);
        }
        c.lift = dig * smoothstep(0.62, 1, u);
        c.behind = c.lift > dig * 0.3;
      }
      if (u >= 1) {
        c.t = 0;
        if (dig > 0) {
          c.mode = BURIED;
        } else {
          finish(c, p.cooldown as number);
        }
      }
      return;
    }
    if (c.mode === BURIED) {
      c.lift = dig;
      c.act = 0;
      if (c.t >= (p.hideTime as number)) {
        c.mode = RISE;
        c.t = 0;
        ctx.fx.sandPuff(c.x, c.y);
      }
      return;
    }
    // RISE
    const u = clamp01(c.t / RISE_TIME);
    c.lift = dig * (1 - smoothstep(0, 1, u)) - Math.sin(Math.PI * u) * 10;
    c.behind = u < 0.4;
    if (u >= 1) finish(c, p.cooldown as number);
  },

  tap(c, p, ctx) {
    if (c.mode !== IDLE) return true;
    if (c.t2 > 0) return false;
    const reach = p.reach as number;
    const who = nearestSwimmer(ctx, c.x, c.y, near);
    if (reach > 0 && near.d > reach) return false;
    const s = ctx.swimmers[who];
    c.mode = TRICK;
    c.held = true;
    c.t = 0;
    // 0 until the sand puff of digging in has been made.
    c.target = 0;
    // Start x, direction away from the nearest sister, spin direction.
    c.py = c.x;
    c.t2 = s && s.x > c.x ? -1 : 1;
    c.px = ctx.random() < 0.5 ? -1 : 1;
    ctx.played(c);
    return true;
  },

  reset(c) {
    finish(c, 0);
  },
};

function finish(c: Parameters<PlayDef['reset']>[0], cooldown: number): void {
  c.mode = IDLE;
  c.held = false;
  c.act = 0;
  c.spin = 0;
  c.lift = 0;
  c.behind = false;
  c.hx = c.x;
  c.t = 0;
  c.t2 = cooldown;
  c.target = -1;
}
