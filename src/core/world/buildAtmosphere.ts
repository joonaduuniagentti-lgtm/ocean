/** Converts the world's zone data (metres, '#hex') into the Atmosphere's runtime form. */
import { Atmosphere, type ZoneLook } from '../atmosphere.ts';
import { hex, type RampStop } from '../color.ts';
import { UNITS_PER_METRE } from './expand.ts';
import type { ColorAtDepth, WorldDef } from './types.ts';

function ramp(stops: readonly ColorAtDepth[]): RampStop[] {
  return stops.map((s) => ({ at: s.depth * UNITS_PER_METRE, color: hex(s.color) }));
}

export function buildAtmosphere(world: WorldDef): Atmosphere {
  const zones: ZoneLook[] = world.zones.map((z) => ({
    rect: { x0: z.x0, x1: z.x1, y0: z.top * UNITS_PER_METRE, y1: z.bottom * UNITS_PER_METRE },
    feather: z.feather,
    priority: z.priority,
    water: ramp(z.water),
    tint: ramp(z.tint),
    rays: z.rays,
  }));
  return new Atmosphere(zones);
}
