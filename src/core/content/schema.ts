/**
 * Species data format (DESIGN §8 "Content architecture"). One entry per species in
 * `src/data/species/`. Engine code never checks a species id; everything it needs is here.
 */

/** Where in the water column members are placed. */
export type Placement = 'water' | 'seabed' | 'plant' | 'surface';

export const PLACEMENTS: readonly Placement[] = ['water', 'seabed', 'plant', 'surface'];

export interface SpeciesDef {
  /** camelCase, unique. Also the fish book key. */
  id: string;
  /** Key of the display name in strings.fi.ts. */
  name: string;
  /** Key of the fish book hint (where to find it) in strings.fi.ts. */
  hint: string;
  art: {
    /** Atlas key of the body (an SVG under art/ without the extension). */
    body: string;
    /** Optional atlas key of a tail that wiggles separately. */
    tail?: string;
    /** Where the tail joins the body, in body units along its length (negative = behind). */
    tailX?: number;
    /** Body length in world units at scale 1 (sizes the hit area and spacing). */
    length: number;
    /** Random size variation per member, as [min, max] scale. */
    scale: readonly [number, number];
  };
  habitat: {
    /** Zone ids from world.ts. */
    zones: readonly string[];
    /** Depth range in metres. */
    depth: readonly [number, number];
    /** Number of separate groups in the world. */
    groups: number;
    /** Members per group, [min, max]. */
    perGroup: readonly [number, number];
    placement: Placement;
    /** How far members start from the group centre, in units. */
    spread: number;
  };
  /** Movement behaviour id from the behaviour registry, with its parameters. */
  movement: { id: string; params: Readonly<Record<string, number>> };
  /** Play id from the play registry, with its parameters. Optional until the species gets one. */
  play?: { id: string; params: Readonly<Record<string, number>> };
  /** Glow for dark water (stage 5). */
  glow?: { color: string; radius: number };
}

/** Numeric parameter declared by a behaviour or play module. */
export interface ParamSpec {
  min: number;
  max: number;
  default: number;
  /** What the parameter does (shown by the validator). */
  doc: string;
}

export type ParamSpecs = Readonly<Record<string, ParamSpec>>;

/** Fills missing parameters with their defaults (no validation; run the validator for that). */
export function resolveParams(specs: ParamSpecs, given: Readonly<Record<string, number>>, out: Record<string, number>): Record<string, number> {
  for (const [key, spec] of Object.entries(specs)) out[key] = given[key] ?? spec.default;
  return out;
}
