/** Turns compact world data (kelp fields) into concrete placements, deterministically. */
import { mulberry32, range } from '../rng.ts';
import type { KelpDef, KelpFieldDef, WorldDef } from './types.ts';

export function expandKelpField(f: KelpFieldDef): KelpDef[] {
  const rng = mulberry32(f.seed);
  const out: KelpDef[] = [];
  for (let x = f.x0; x <= f.x1; x += f.spacing) {
    const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length) % list.length] as T;
    const kelp: KelpDef = {
      x: Math.round(x + range(rng, -f.jitter, f.jitter)),
      height: Math.round(range(rng, f.height[0], f.height[1])),
      art: pick(f.arts),
      color: pick(f.colors),
      midrib: f.midrib,
      layer: f.layer,
    };
    if (f.width) kelp.width = range(rng, f.width[0], f.width[1]);
    out.push(kelp);
  }
  return out;
}

/** All kelp in the world: the single strands plus every field, sorted by x. */
export function allKelp(world: WorldDef): KelpDef[] {
  const list = [...world.kelp];
  for (const f of world.kelpFields) list.push(...expandKelpField(f));
  return list.sort((a, b) => a.x - b.x);
}

/** World units per metre (DESIGN §3). */
export const UNITS_PER_METRE = 90;

export function depthToY(metres: number): number {
  return metres * UNITS_PER_METRE;
}

export function yToDepth(y: number): number {
  return y / UNITS_PER_METRE;
}
