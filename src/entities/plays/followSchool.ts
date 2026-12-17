/**
 * `followSchool`: swim calmly through a school and its members join a little school of their own
 * around the leading sister, swirling slowly around a spot just behind her, for a while; then they
 * peel off and swim on home. A fish that has just followed does not join again straight away, so
 * the school never grows into a crowd. Rushing through scatters them instead, and a dash or the
 * shark breaks the school up at once.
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

/** The leading sister: the followers gather round her, where they are easy to see. */
function leadSwimmer(ctx: CreatureContext): SwimmerInfo | undefined {
  for (let i = 0; i < ctx.swimmers.length; i++) {
    const s = ctx.swimmers[i] as SwimmerInfo;
    if (s.lead) return s;
  }
  return ctx.swimmers[0];
}

/** Golden angle: slots spread evenly over a disc whatever the number of fish. */
const GOLDEN = 2.399963;

function goHome(c: CreatureState, ctx: CreatureContext, cooldown: number): void {
  leave(ctx.chain, c.index);
  c.mode = HOME;
  c.held = true;
  // Not joining again for a while (counted down while it swims home and idles).
  c.t2 = cooldown * (0.8 + c.seed * 0.4);
}

export const followSchool: PlayDef = {
  id: 'followSchool',
  doc: 'members join a little school swirling round the leading sister when the sisters swim calmly through; rushing scatters them',
  trigger: 'swim calmly through the school',
  params: {
    joinRadius: { min: 20, max: 400, default: 110, doc: 'how close a sister must pass for a member to join' },
    calmSpeed: { min: 0, max: 600, default: 230, doc: 'members join when the sister is at most this fast' },
    scatterSpeed: { min: 0, max: 900, default: 300, doc: 'members scatter when the sister passes faster than this' },
    dashSpeed: { min: 0, max: 1200, default: 430, doc: 'the line breaks up when the lead goes faster than this (a dash)' },
    maxFollowers: { min: 1, max: 64, default: 16, doc: 'most fish following at once (all species together)' },
    followTime: { min: 1, max: 120, default: 7, doc: 'seconds a member follows before it swims on (varies a little per fish)' },
    rejoinAfter: { min: 0, max: 300, default: 20, doc: 'seconds before a member that has followed may join again' },
    flockRadius: { min: 30, max: 400, default: 120, doc: 'radius of the following school with eight fish in it (grows with more)' },
    trail: { min: 0, max: 400, default: 70, doc: 'how far behind her middle the school swirls' },
    swirl: { min: 0, max: 3, default: 0.35, doc: 'how fast the school turns round its middle (radians per second)' },
    followSpeed: { min: 50, max: 1000, default: 440, doc: 'top speed while following' },
    playCount: { min: 1, max: 64, default: 5, doc: 'number of followers that counts as played' },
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
      const s = leadSwimmer(ctx) as SwimmerInfo;
      const mx = (s.hx + s.tx) * 0.5;
      const my = (s.hy + s.ty) * 0.5;
      const dlx = c.x - mx;
      const dly = c.y - my;
      if (dlx * dlx + dly * dly > (p.loseDistance as number) ** 2) {
        goHome(c, ctx, cooldown);
        return;
      }
      // Her frame: along her swim (or the way she faces when still) and across it.
      const sp = s.speed;
      const ux = sp > 30 ? s.vx / sp : s.facing;
      const uy = sp > 30 ? s.vy / sp : 0;
      // A slot on a disc round a spot just behind her; the disc grows with the school.
      const n = Math.max(chain.count, 4);
      const radius = (p.flockRadius as number) * clamp(Math.sqrt(n / 8), 0.6, 2);
      const a = k * GOLDEN + ctx.time * (p.swirl as number);
      const rr = radius * Math.sqrt((k + 0.5) / n);
      const ox = Math.cos(a) * rr;
      const oy = Math.sin(a) * rr * 0.62;
      const trail = p.trail as number;
      const tx = mx - ux * trail + ox * ux - oy * uy;
      const ty = my - uy * trail + ox * uy + oy * ux;
      // Keep up with her and close in on the slot.
      const max = p.followSpeed as number;
      let wx = s.vx + (tx - c.x) * 2.4;
      let wy = s.vy + (ty - c.y) * 2.4;
      const w = Math.hypot(wx, wy);
      if (w > max) {
        wx *= max / w;
        wy *= max / w;
      }
      const kv = 1 - Math.exp(-5 * dt);
      c.vx += (wx - c.vx) * kv;
      c.vy += (wy - c.vy) * kv;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (Math.abs(c.vx) > 6) c.facing = c.vx > 0 ? 1 : -1;
      if (c.vx * c.vx + c.vy * c.vy > 4) c.heading = Math.atan2(c.vy, c.vx);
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
