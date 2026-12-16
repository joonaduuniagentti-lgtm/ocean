/** Where each species' groups live, worked out from its habitat and the world zones. */
import type { SpeciesDef } from './content/schema.ts';
import { mulberry32, range } from './rng.ts';
import type { WorldDef } from './world/types.ts';
import { UNITS_PER_METRE } from './world/expand.ts';

export interface GroupPlan {
  speciesId: string;
  x: number;
  y: number;
  /** Roaming area. */
  r: number;
  count: number;
  minY: number;
  maxY: number;
}

export function seedFromString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Spreads the species' groups evenly over the x ranges of its zones, at a depth inside both the
 * habitat range and the open water above the seabed. Groups that find no room are dropped.
 */
export function planGroups(species: SpeciesDef, world: WorldDef, groundY: (x: number) => number): GroupPlan[] {
  const rng = mulberry32(seedFromString(species.id));
  const zones = world.zones.filter((z) => species.habitat.zones.includes(z.id));
  const total = zones.reduce((s, z) => s + (z.x1 - z.x0), 0);
  if (total <= 0) return [];
  const margin = species.art.length * 1.5;
  const out: GroupPlan[] = [];
  const n = species.habitat.groups;
  for (let g = 0; g < n; g++) {
    let along = ((g + 0.2 + rng() * 0.6) / n) * total;
    let zone = zones[0];
    for (const z of zones) {
      const len = z.x1 - z.x0;
      if (along <= len) {
        zone = z;
        break;
      }
      along -= len;
    }
    if (!zone) continue;
    const x = zone.x0 + along;
    const ground = groundY(x);
    const minY = Math.max(species.habitat.depth[0] * UNITS_PER_METRE, zone.top * UNITS_PER_METRE, margin);
    const maxY = Math.min(species.habitat.depth[1] * UNITS_PER_METRE, zone.bottom * UNITS_PER_METRE, ground - margin);
    if (maxY - minY < species.art.length) continue;
    const [lo, hi] = species.habitat.perGroup;
    out.push({
      speciesId: species.id,
      x,
      y: range(rng, minY + (maxY - minY) * 0.25, minY + (maxY - minY) * 0.75),
      r: Math.max(species.habitat.spread, 60),
      count: Math.round(range(rng, lo, hi)),
      minY,
      maxY,
    });
  }
  return out;
}
