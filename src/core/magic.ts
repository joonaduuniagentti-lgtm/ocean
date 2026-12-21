/**
 * The mermaid magic: touching the magic shell switches it on, touching it again switches it off.
 * It must be left (all sisters away from it) before it works again, so one long touch, or the
 * little sister arriving a moment later, never switches it straight back.
 */
import { clamp01 } from './math.ts';

export interface MagicState {
  on: boolean;
  /** How far the change has come, 0 (legs) .. 1 (tails). */
  w: number;
  /** The shell answers the next touch. */
  armed: boolean;
}

export interface MagicTuning {
  /** Seconds the change takes. */
  changeTime: number;
}

export function createMagic(): MagicState {
  return { on: false, w: 0, armed: true };
}

/**
 * One frame. `touching`: someone touches the shell; `away`: everyone is clear of it. Returns 1
 * when the magic starts, -1 when it ends, 0 otherwise.
 */
export function stepMagic(s: MagicState, touching: boolean, away: boolean, tuning: MagicTuning, dt: number): -1 | 0 | 1 {
  let ev: -1 | 0 | 1 = 0;
  if (touching && s.armed) {
    s.armed = false;
    s.on = !s.on;
    ev = s.on ? 1 : -1;
  } else if (away) s.armed = true;
  s.w = clamp01(s.w + ((s.on ? 1 : -1) * dt) / tuning.changeTime);
  return ev;
}

/** Back on the dock: legs again at once. */
export function resetMagic(s: MagicState): void {
  s.on = false;
  s.w = 0;
  s.armed = true;
}
