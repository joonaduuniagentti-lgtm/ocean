/**
 * `lightAttract`: point a headlamp at the school and its members gather in the beam and follow
 * it wherever the lamp points; they drift home when the light leaves them for a while. Counts as
 * played once enough of a group swim in the beam together.
 */
import { inBeam } from '../../core/light.ts';
import { swimToward, type CreatureContext, type CreatureState, type GroupState, type SwimmerInfo } from '../behaviours/types.ts';
import type { PlayDef } from './types.ts';

const IDLE = 0;
const GATHER = 1;

function release(c: CreatureState, ctx: CreatureContext): void {
  const g = ctx.groups[c.group] as GroupState | undefined;
  if (c.mode === GATHER && g) g.busy = Math.max(0, g.busy - 1);
  c.mode = IDLE;
  c.held = false;
  c.act = 0;
  c.target = -1;
}

function litBy(c: CreatureState, s: SwimmerInfo): number {
  if (s.lamp < 0.5) return 0;
  return inBeam(c.x, c.y, s.lampX, s.lampY, s.lampDX, s.lampDY, s.lampRange, s.lampCos);
}

export const lightAttract: PlayDef = {
  id: 'lightAttract',
  doc: 'members gather in a headlamp beam and follow it; they drift home when the light leaves them',
  trigger: 'point a headlamp at it',
  params: {
    gatherAt: { min: 0.1, max: 1, default: 0.55, doc: 'where along the beam they gather (share of its reach)' },
    spread: { min: 0, max: 300, default: 70, doc: 'how widely they spread around that spot, in units' },
    speed: { min: 20, max: 800, default: 260, doc: 'swimming speed while following the light' },
    linger: { min: 0, max: 30, default: 2.5, doc: 'seconds they keep following after leaving the beam' },
    playCount: { min: 1, max: 64, default: 5, doc: 'members of a group in the beam together that count as played' },
    cooldown: { min: 0, max: 300, default: 20, doc: 'seconds before the same group counts again' },
  },

  init(c, _p, ctx) {
    const g = ctx.groups[c.group] as GroupState | undefined;
    if (g) {
      g.busy = 0;
      g.playT = -1e9;
    }
  },

  update(c, p, dt, ctx) {
    if (c.mode === IDLE) {
      for (let i = 0; i < ctx.swimmers.length; i++) {
        const s = ctx.swimmers[i] as SwimmerInfo;
        if (litBy(c, s) <= 0) continue;
        c.mode = GATHER;
        c.held = true;
        c.target = i;
        c.t = p.linger as number;
        const g = ctx.groups[c.group] as GroupState | undefined;
        if (g) g.busy++;
        return;
      }
      return;
    }
    const s = ctx.swimmers[c.target] as SwimmerInfo | undefined;
    if (!s || s.lamp < 0.05) {
      release(c, ctx);
      return;
    }
    if (litBy(c, s) > 0) c.t = p.linger as number;
    else c.t -= dt;
    if (c.t <= 0) {
      release(c, ctx);
      return;
    }
    // A spot in the beam, each member a little apart (from its seed).
    const along = s.lampRange * (p.gatherAt as number) + (c.seed - 0.5) * (p.spread as number) * 1.6;
    const side = (((c.seed * 7.31) % 1) - 0.5) * 2 * (p.spread as number);
    const sway = Math.sin(ctx.time * 1.7 + c.seed * 9) * 14;
    const tx = s.lampX + s.lampDX * along - s.lampDY * (side + sway);
    const ty = s.lampY + s.lampDY * along + s.lampDX * (side + sway);
    swimToward(c, tx, ty, p.speed as number, 3.2, dt);
    const floor = ctx.ground.groundY(c.x) - 20;
    if (c.y > floor) c.y = floor;
    if (c.y < ctx.surfaceY + 20) c.y = ctx.surfaceY + 20;
    c.phase += dt * (8 + Math.hypot(c.vx, c.vy) * 0.03);
    c.act = 0.6;
    const g = ctx.groups[c.group] as GroupState | undefined;
    if (g && g.busy >= (p.playCount as number) && ctx.time - g.playT > (p.cooldown as number)) {
      g.playT = ctx.time;
      ctx.played(c);
    }
  },

  reset(c, _p, ctx) {
    release(c, ctx);
    const g = ctx.groups[c.group] as GroupState | undefined;
    if (g) g.busy = 0;
  },
};
