/**
 * Hand signals under water: what nearby creatures do when the lead signs to them (DESIGN §8, Hand signals).
 *
 * - come ("tule tänne"): they swim over and gather in a fan in front of her face for a while;
 * - away ("mene pois"): they dart away from her, then carry on as before;
 * - play ("leikitäänkö?"): a happy somersault, then they swirl around her with hearts.
 *
 * The creature system picks who answers (mobile creatures that are free) and calls `step` for
 * them instead of their behaviour and play. Pure maths on the creature state, unit tested.
 */
import { clamp01 } from '../core/math.ts';
import { keepInWater, swimToward, type CreatureContext, type CreatureState, type SwimmerInfo } from './behaviours/types.ts';

export const SIG_NONE = 0;
export const SIG_COME = 1;
export const SIG_AWAY = 2;
export const SIG_PLAY = 3;
export type SignalKind = typeof SIG_COME | typeof SIG_AWAY | typeof SIG_PLAY;

export const SIGNAL_NAMES = ['', 'come', 'away', 'play'] as const;
export type SignalName = 'come' | 'away' | 'play';

export function signalOf(name: SignalName): SignalKind {
  return name === 'come' ? SIG_COME : name === 'away' ? SIG_AWAY : SIG_PLAY;
}

export interface SignalTuning {
  max: number;
  stagger: number;
  turnRate: number;
  comeTime: number;
  comeSpeed: number;
  comeKeep: number;
  comeFan: number;
  awayTime: number;
  awaySpeed: number;
  playTime: number;
  playSpeed: number;
  playKeep: number;
  playOrbit: number;
  heartEvery: number;
  flip: number;
  leave: number;
}

/** How long an answer lasts. */
export function signalTime(kind: number, p: SignalTuning): number {
  return kind === SIG_COME ? p.comeTime : kind === SIG_AWAY ? p.awayTime : kind === SIG_PLAY ? p.playTime : 0;
}

/**
 * The turn to face the viewer and back while signing, `t` seconds into a signal of `total`
 * seconds: how wide the side view and the front view are drawn (0..1 each, never both).
 */
export function signTurn(t: number, total: number, turn: number, out: { side: number; front: number }): void {
  if (t <= 0 || t >= total) {
    out.side = 1;
    out.front = 0;
    return;
  }
  if (t < turn) {
    out.side = 1 - t / turn;
    out.front = 0;
  } else if (t < 2 * turn) {
    out.side = 0;
    out.front = (t - turn) / turn;
  } else if (t < total - 2 * turn) {
    out.side = 0;
    out.front = 1;
  } else if (t < total - turn) {
    out.side = 0;
    out.front = (total - turn - t) / turn;
  } else {
    out.side = (t - (total - turn)) / turn;
    out.front = 0;
  }
}

/** The creatures answering a signal right now. */
export class SignalReactions {
  /** SIG_* per creature (SIG_NONE: not answering). */
  readonly kind: Uint8Array;
  /** Seconds into the answer (negative: about to start). */
  readonly t: Float32Array;
  /** Fan or orbit angle, or the direction to dart off in. */
  readonly slot: Float32Array;
  readonly dirX: Float32Array;
  readonly dirY: Float32Array;
  readonly heart: Float32Array;
  /** How many are answering. */
  count = 0;
  // Scratch for picking the nearest (no allocation per signal).
  private readonly pick: Int32Array;
  private readonly pickD: Float64Array;

  constructor(n: number, maxPick = 64) {
    this.kind = new Uint8Array(n);
    this.t = new Float32Array(n);
    this.slot = new Float32Array(n);
    this.dirX = new Float32Array(n);
    this.dirY = new Float32Array(n);
    this.heart = new Float32Array(n);
    this.pick = new Int32Array(maxPick);
    this.pickD = new Float64Array(maxPick);
  }

  active(i: number): boolean {
    return this.kind[i] !== SIG_NONE;
  }

  /**
   * Starts answering: from `n` candidates (creature indices and distances to the lead), the
   * `p.max` nearest answer, the nearest first. Returns how many answer.
   */
  start(kind: SignalKind, ids: ArrayLike<number>, dists: ArrayLike<number>, n: number, creatures: readonly CreatureState[], lead: SwimmerInfo, p: SignalTuning, random: () => number): number {
    // Keep the nearest `max` in order (insertion into a short sorted list).
    const max = Math.min(p.max, this.pick.length);
    let m = 0;
    for (let k = 0; k < n; k++) {
      const d = dists[k] as number;
      if (m === max && d >= (this.pickD[m - 1] as number)) continue;
      let j = m < max ? m++ : m - 1;
      while (j > 0 && (this.pickD[j - 1] as number) > d) {
        this.pick[j] = this.pick[j - 1] as number;
        this.pickD[j] = this.pickD[j - 1] as number;
        j--;
      }
      this.pick[j] = ids[k] as number;
      this.pickD[j] = d;
    }
    for (let j = 0; j < m; j++) {
      const i = this.pick[j] as number;
      const c = creatures[i] as CreatureState;
      if (this.kind[i] === SIG_NONE) this.count++;
      this.kind[i] = kind;
      this.t[i] = -p.stagger * (m > 1 ? j / (m - 1) : 0);
      this.heart[i] = p.heartEvery * (0.3 + 0.7 * random());
      c.spin = 0;
      if (kind === SIG_COME) {
        // Spread over the fan, alternating sides so the nearest take the middle.
        const u = m > 1 ? j / (m - 1) : 0.5;
        const side = j % 2 === 0 ? 1 : -1;
        this.slot[i] = side * u * p.comeFan;
      } else if (kind === SIG_PLAY) {
        // Evenly round the circle.
        this.slot[i] = (j / Math.max(1, m)) * Math.PI * 2 + random() * 0.4;
      } else {
        // Straight away from her (from her front if right on top of her).
        let dx = c.x - lead.x;
        let dy = (c.y - lead.y) * 0.6;
        const d = Math.hypot(dx, dy);
        if (d < 1) {
          dx = lead.facing;
          dy = 0;
        } else {
          dx /= d;
          dy /= d;
        }
        this.dirX[i] = dx;
        this.dirY[i] = dy;
      }
    }
    return m;
  }

  /** Stops one creature's answer (a tap, a reset). */
  stop(c: CreatureState): void {
    if (this.kind[c.index] === SIG_NONE) return;
    this.kind[c.index] = SIG_NONE;
    this.count--;
    c.spin = 0;
  }

  /**
   * Steps one answering creature (instead of its behaviour and play). `len` is its body length.
   * Returns false when the answer has ended (it then goes back to what it was doing).
   */
  step(c: CreatureState, lead: SwimmerInfo, len: number, p: SignalTuning, dt: number, ctx: CreatureContext): boolean {
    const i = c.index;
    const kind = this.kind[i] as number;
    const t = (this.t[i] as number) + dt;
    this.t[i] = t;
    const far = Math.hypot(lead.x - c.x, lead.y - c.y) > p.leave;
    if (t > signalTime(kind, p) || lead.riding || ctx.alarm > 0.5 || (far && kind !== SIG_AWAY)) {
      this.stop(c);
      return false;
    }
    if (t < 0) {
      // Waiting a moment: just keep drifting.
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.phase += dt * 6;
      return true;
    }
    const slot = this.slot[i] as number;
    if (kind === SIG_COME) {
      // In front of her face, spread over the fan; bobbing gently once there.
      const r = p.comeKeep + len * 0.6 + (Math.abs(slot) > 0.6 ? 30 : 0);
      const tx = lead.hx + lead.facing * Math.cos(slot) * r;
      const ty = lead.hy + Math.sin(slot) * r * 0.8 + Math.sin(ctx.time * 2 + c.seed * 6) * 8;
      const d = swimToward(c, tx, ty, p.comeSpeed * c.pace, p.turnRate, dt);
      c.phase += dt * (d > 40 ? 14 : 5);
      // Once there, they look at her.
      if (d < 50) c.facing = lead.x > c.x ? 1 : -1;
    } else if (kind === SIG_AWAY) {
      // A quick dart off, easing out.
      const k = 1 - clamp01(t / p.awayTime);
      const sp = p.awaySpeed * (0.35 + 0.65 * k);
      swimToward(c, c.x + (this.dirX[i] as number) * 200, c.y + (this.dirY[i] as number) * 200, sp, p.turnRate * 1.5, dt);
      c.phase += dt * (8 + 10 * k);
    } else {
      // Swirling round her, the circle breathing in and out; a somersault first.
      const a = slot + t * p.playOrbit;
      const r = p.playKeep + len * 0.5 + 30 * Math.sin(t * 1.7 + c.seed * 6);
      const tx = lead.x + Math.cos(a) * r;
      const ty = lead.y + Math.sin(a) * r * 0.65;
      swimToward(c, tx, ty, p.playSpeed * c.pace, p.turnRate, dt);
      c.phase += dt * 12;
      const f = t / p.flip;
      c.spin = f < 1 ? -c.facing * Math.PI * 2 * (f * f * (3 - 2 * f)) : 0;
      let h = (this.heart[i] as number) - dt;
      if (h <= 0) {
        h = p.heartEvery * (0.75 + 0.5 * ctx.random());
        ctx.fx.hearts(c.x, c.y - len * 0.4, 1);
      }
      this.heart[i] = h;
    }
    keepInWater(c, ctx, 40, 30);
    return true;
  }

  clear(creatures: readonly CreatureState[]): void {
    for (let i = 0; i < this.kind.length; i++) if (this.kind[i] !== SIG_NONE) this.stop(creatures[i] as CreatureState);
    this.count = 0;
  }
}
