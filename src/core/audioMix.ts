/**
 * How loud each part of the generated soundtrack should be (DESIGN §11), from where the sisters
 * are and what the shark does. Pure, so it is unit-tested; the audio system only follows it.
 */
import { clamp01, smoothstep } from './math.ts';

export interface MixInput {
  /** Depth of the lead in metres (0 on the dock). */
  depth: number;
  /** Shark tension 0..1. */
  tension: number;
  /** On the dock (above the water). */
  dock: boolean;
}

export interface Mix {
  /** Waves and water: the surf on the dock, a muffled wash under water. */
  sea: number;
  /** Low-pass cutoff of the water sound in Hz (darker deeper). */
  seaCutoff: number;
  /** The bright shallow-water pad and the dark deep-water pad. */
  shallow: number;
  deep: number;
  /** The shark's pulse, and how fast it beats (Hz). */
  tension: number;
  pulseRate: number;
}

export interface MixParams {
  /** Depths (m) where the deep pad starts to take over and has fully taken over. */
  deepFrom: number;
  deepTo: number;
  /** How much the pads duck under the shark's pulse. */
  duck: number;
}

export function mixFor(i: MixInput, p: MixParams, out: Mix): Mix {
  const deep = smoothstep(p.deepFrom, p.deepTo, i.depth);
  const t = clamp01(i.tension);
  const duck = 1 - p.duck * t;
  out.sea = i.dock ? 1 : 0.55 * (1 - 0.6 * deep);
  out.seaCutoff = i.dock ? 1800 : 260 + 900 * (1 - deep) * (1 - smoothstep(0, 12, i.depth) * 0.5);
  out.shallow = (1 - deep) * duck * (i.dock ? 0.7 : 1);
  out.deep = deep * duck;
  out.tension = t;
  out.pulseRate = 1.1 + 1.5 * t;
  return out;
}

/** Equal-tempered frequency of a note `semitones` above `base` Hz. */
export function noteHz(base: number, semitones: number): number {
  return base * 2 ** (semitones / 12);
}
