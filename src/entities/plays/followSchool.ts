/**
 * `followSchool`: swim calmly through a school and its members join a line behind the sisters
 * for a little while, then peel off one by one and swim on home; a fish that has just followed
 * does not join again straight away, so the line never grows into a crowd. Rushing through
 * scatters them instead, and a dash or the shark makes the line break up at once.
 */
import { clamp } from '../../core/math.ts';
import { swimToward, type CreatureContext, type CreatureState, type FollowChain, type SwimmerInfo } from '../behaviours/types.ts';
import type { PlayDef } from './types.ts';

const IDLE = 0;
const FOLLOW = 1;
const SCATTER = 2;
const HOME = 3;

function chainIndex(chain: FollowChain, id: number): number {
  for (let i = 0; i < chain.count; i++) if (chain.ids[i] === id) return i;
  return -1;
}

function leave(chain: FollowChain, id: number): void {
  const k = chainIndex(chain, id);
  if (k < 0) return;
  for (let i = k; i < chain.count - 1; i++) chain.ids[i] = chain.ids[i + 1] as number;
  chain.count--;
  // An empty line can be counted again next time.
  if (chain.count === 0) chain.counted = false;
}

/** The sister at the back of the pair (the line hangs behind her). */
function lastSwimmer(ctx: CreatureContext): SwimmerInfo | undefined {
  for (let i = 0; i < ctx.swimmers.length; i++) {
    const s = ctx.swimmers[i] as SwimmerInfo;
    if (!s.lead) return s;
  }
  return ctx.swimmers[0];
}

function goHome(c: CreatureState, ctx: CreatureContext, cooldown: number): void {
  leave(ctx.chain, c.index);
  c.mode = HOME;
  c.held = true;
  // Not joining again for a while (counted down while it swims home and idles).
  c.t2 = cooldown * (0.8 + c.seed * 0.4);
}

export const followSchool: PlayDef = {
  id: 'followSchool',
  doc: 'members join a line behind the sisters when they swim calmly through the school; rushing scatters them',
  trigger: 'swim calmly through the school',
  params: {
    joinRadius: { min: 20, max: 400, default: 110, doc: 'how close a sister must pass for a member to join' },
    calmSpeed: { min: 0, max: 600, default: 230, doc: 'members join when the sister is at most this fast' },
    scatterSpeed: { min: 0, max: 900, default: 300, doc: 'members scatter when the sister passes faster than this' },
    dashSpeed: { min: 0, max: 1200, default: 430, doc: 'the line breaks up when the lead goes faster than this (a dash)' },
    maxFollowers: { min: 1, max: 64, default: 10, doc: 'longest line' },
    followTime: { min: 1, max: 120, default: 7, doc: 'seconds a member follows before it swims on (varies a little per fish)' },
    rejoinAfter: { min: 0, max: 300, default: 20, doc: 'seconds before a member that has followed may join again' },
    spacing: { min: 10, max: 200, default: 40, doc: 'distance between fish in the line' },
    followSpeed: { min: 50, max: 1000, default: 440, doc: 'top speed while following' },
    playCount: { min: 1, max: 64, default: 5, doc: 'line length that counts as played' },
    loseDistance: { min: 100, max: 4000, default: 900, doc: 'a member gives up when it falls this far behind' },
    scatterTime: { min: 0.1, max: 5, default: 0.9, doc: 'seconds a scattered member darts away before regrouping' },
  },

  init(c) {
    c.t2 = 0;
  },

  update(c, p, dt, ctx) {
    const chain = ctx.chain;
    const cooldown = p.rejoinAfter as number;
    if (c.t2 > 0) c.t2 -= dt;
    if (c.mode === IDLE) {
      if (ctx.alarm > 0 || c.t2 > 0) return;
      const r = p.joinRadius as number;
      for (let i = 0; i < ctx.swimmers.length; i++) {
        const s = ctx.swimmers[i] as SwimmerInfo;
        const dx = c.x - s.x;
        const dy = c.y - s.y;
        const d = Math.hypot(dx, dy);
        if (d > r) continue;
        if (s.speed >= (p.scatterSpeed as number)) {
          c.mode = SCATTER;
          c.held = true;
          c.t = (p.scatterTime as number) * (0.7 + c.seed * 0.6);
          const k = 260 / Math.max(1, d);
          c.vx = dx * k + s.vx * 0.3;
          c.vy = dy * k;
          return;
        }
        if (s.speed <= (p.calmSpeed as number) && !s.riding && chain.count < (p.maxFollowers as number)) {
          c.mode = FOLLOW;
          c.held = true;
          c.t = (p.followTime as number) * (0.75 + c.seed * 0.5);
          chain.ids[chain.count++] = c.index;
          if (!chain.counted && chain.count >= (p.playCount as number)) {
            chain.counted = true;
            ctx.played(c);
          }
          return;
        }
      }
      return;
    }

    if (c.mode === SCATTER) {
      const k = Math.exp(-2.5 * dt);
      c.vx *= k;
      c.vy *= k;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.heading = Math.atan2(c.vy, c.vx);
      if (Math.abs(c.vx) > 5) c.facing = c.vx > 0 ? 1 : -1;
      c.phase += dt * 20;
      c.t -= dt;
      if (c.t <= 0) {
        c.mode = IDLE;
        c.held = false;
      }
      return;
    }

    if (c.mode === FOLLOW) {
      let leadFast = false;
      for (let i = 0; i < ctx.swimmers.length; i++) {
        const s = ctx.swimmers[i] as SwimmerInfo;
        if (s.lead && s.speed > (p.dashSpeed as number)) leadFast = true;
      }
      const k = chainIndex(chain, c.index);
      c.t -= dt;
      if (k >= 0 && c.t <= 0 && !leadFast && ctx.alarm <= 0.3) {
        // Its while is up: it peels off sideways and swims on its way.
        goHome(c, ctx, cooldown);
        c.vx = (c.seed < 0.5 ? -1 : 1) * 60;
        c.vy = (c.seed - 0.5) * 140;
        return;
      }
      if (k < 0 || leadFast || ctx.alarm > 0.3) {
        goHome(c, ctx, cooldown);
        if (leadFast || ctx.alarm > 0.3) {
          // Dart away first.
          c.vx = -c.vx * 0.5 + (c.seed - 0.5) * 300;
          c.vy = (c.seed - 0.3) * 260;
        }
        return;
      }
      let lx: number;
      let ly: number;
      if (k === 0) {
        const s = lastSwimmer(ctx) as SwimmerInfo;
        // Behind her feet.
        const dx = s.tx - s.hx;
        const dy = s.ty - s.hy;
        const d = Math.hypot(dx, dy) || 1;
        lx = s.tx + (dx / d) * 40;
        ly = s.ty + (dy / d) * 40;
      } else {
        const o = ctx.creatures[chain.ids[k - 1] as number] as CreatureState;
        lx = o.x;
        ly = o.y;
      }
      const dx = c.x - lx;
      const dy = c.y - ly;
      const d = Math.hypot(dx, dy);
      if (d > (p.loseDistance as number)) {
        goHome(c, ctx, cooldown);
        return;
      }
      const sp = p.spacing as number;
      const sway = Math.sin(ctx.time * 2.2 + k * 0.7) * sp * 0.25;
      const nx = d > 1e-6 ? dx / d : -1;
      const ny = d > 1e-6 ? dy / d : 0;
      const tx = lx + nx * sp - ny * sway;
      const ty = ly + ny * sp + nx * sway;
      const speed = clamp((d - sp) * 4, 0, p.followSpeed as number) + 40;
      swimToward(c, tx, ty, speed, 6, dt);
      c.y = Math.max(c.y, ctx.surfaceY + 14);
      const floor = ctx.ground.groundY(c.x) - 14;
      if (c.y > floor) c.y = floor;
      c.phase += dt * (8 + Math.hypot(c.vx, c.vy) * 0.04);
      return;
    }

    // HOME: swim back to the school; off-screen members simply reappear there.
    const g = ctx.groups[c.group];
    if (!g) return;
    const v = ctx.view;
    const off = c.x < v.left - 500 || c.x > v.left + v.width + 500 || c.y < v.top - 500 || c.y > v.top + v.height + 500;
    if (off) {
      c.x = g.homeX + (c.seed - 0.5) * 120;
      c.y = g.homeY + (c.seed - 0.5) * 60;
      c.vx = 0;
      c.vy = 0;
    }
    const d = swimToward(c, g.homeX, g.homeY, 170, 3, dt);
    c.phase += dt * 10;
    if (d < g.homeR * 0.8 || off) {
      c.mode = IDLE;
      c.held = false;
    }
  },

  reset(c, _p, ctx) {
    leave(ctx.chain, c.index);
    c.t2 = 0;
    if (c.mode !== IDLE) {
      const g = ctx.groups[c.group];
      if (g) {
        c.x = g.homeX + (c.seed - 0.5) * 120;
        c.y = g.homeY + (c.seed - 0.5) * 60;
      }
      c.vx = 0;
      c.vy = 0;
    }
    c.mode = IDLE;
    c.held = false;
  },
};
