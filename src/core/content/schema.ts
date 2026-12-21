/**
 * Species data format (DESIGN §8 "Content architecture"). One entry per species in
 * `src/data/species/`. Engine code never checks a species id; everything it needs is here.
 * See docs/ADDING_CONTENT.md for a walkthrough and the catalogue of behaviours and plays.
 */

/** Where in the water column members are placed. */
export type Placement = 'water' | 'seabed' | 'plant' | 'surface' | 'tunnel' | 'cave';

export const PLACEMENTS: readonly Placement[] = ['water', 'seabed', 'plant', 'surface', 'tunnel', 'cave'];

/** Kinds of world decoration a `plant` species lives on (`vent`: round a hot spring's chimney). */
export type PlantKind = 'anemone' | 'kelp' | 'coral' | 'vent' | 'station';

export const PLANT_KINDS: readonly PlantKind[] = ['anemone', 'kelp', 'coral', 'vent', 'station'];

/**
 * How the body is turned and mirrored as the creature moves:
 * - `swim`: nose follows the travel direction (fish, dolphins); mirrored vertically when heading
 *   left so it never swims upside down;
 * - `side`: mirrored left/right by facing, tilted a little up or down (turtles, pufferfish);
 * - `upright`: mirrored left/right by facing, stays upright with a small sway (seahorse, octopus);
 * - `flat`: never mirrored, follows the seabed slope (crabs, starfish, clams seen from the front).
 */
export type ArtPose = 'swim' | 'side' | 'upright' | 'flat';

export const ART_POSES: readonly ArtPose[] = ['swim', 'side', 'upright', 'flat'];

/**
 * How an extra art part moves (see docs/ADDING_CONTENT.md):
 * - `tail`: swings with the swim cycle;
 * - `fin`: flaps gently with the swim cycle;
 * - `wave`: waves a little at rest and strongly while the creature plays (claws, an arm);
 * - `open`: turns by `amp` radians as the play opens it (a shell lid);
 * - `show`: only visible while the creature plays, popping in (a pearl, spikes);
 * - `eyes`: drawn on top, never camouflaged, blinks;
 * - `none`: static.
 */
export type PartMotion = 'tail' | 'fin' | 'wave' | 'open' | 'show' | 'eyes' | 'none';

export const PART_MOTIONS: readonly PartMotion[] = ['tail', 'fin', 'wave', 'open', 'show', 'eyes', 'none'];

export interface ArtPart {
  /** Atlas key of the part; its pivot is the joint. */
  frame: string;
  /** Joint position in body units (art facing right, scale 1). */
  x: number;
  y: number;
  /** Drawn behind the body. */
  behind?: boolean;
  motion: PartMotion;
  /** Swing or opening angle in radians (default depends on the motion). */
  amp?: number;
  /** Phase offset in radians, so paired parts move out of step. */
  offset?: number;
  /** Rest angle in radians. */
  angle?: number;
  /** Mirror the part image left/right (the other claw of a pair); its motion mirrors too. */
  mirror?: boolean;
  /** 'show': only once the play is this far along (0..1), so a slight opening keeps it hidden. */
  showAt?: number;
}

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
    /** Optional atlas key of a tail that wiggles separately (shorthand for a `tail` part). */
    tail?: string;
    /** Where the tail joins the body, in body units along its length (negative = behind). */
    tailX?: number;
    /** Extra moving parts (claws, fins, a shell lid, eyes). */
    parts?: readonly ArtPart[];
    /** How the body turns as it moves (default `swim`). */
    pose?: ArtPose;
    /**
     * The body and parts are white masks filled with this colour ('#RRGGBB'). Needed for
     * camouflage (the colour blends toward the ground). Omit for art drawn in its own colours.
     */
    color?: string;
    /**
     * Mask colours members pick from, one each in turn (jellyfish in three colours). Like
     * `color`, the art is a white mask. A `glow` without its own colour takes the member's.
     */
    palette?: readonly string[];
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
    /** With `placement: 'plant'`: which decorations it lives on. */
    plant?: PlantKind;
    /** How far members start from the group centre, in units. */
    spread: number;
    /** Groups living in the caves' rooms as well (or only there: `placement: 'cave'`), one room after another. */
    caves?: { rooms: readonly string[]; groups: number };
  };
  /** `night`: only out at night (night mode); by day its groups stay away. Default: always out. */
  time?: 'night';
  /** Movement behaviour id from the behaviour registry, with its parameters. */
  movement: { id: string; params: Readonly<Record<string, number>> };
  /** Play id from the play registry, with its parameters. Optional: a species may only swim. */
  play?: { id: string; params: Readonly<Record<string, number>> };
  /**
   * Glow in dark water: a light that brightens its surroundings and a visible halo. `color`
   * defaults to the member's mask colour; (x, y) is where it shines from, in body units.
   */
  glow?: GlowSpec;
  /**
   * Sisters within `radius` units of a member are safe from the shark, and the shark keeps
   * clear of the member (DESIGN §9 "near dolphins").
   */
  guard?: { radius: number };
  /**
   * `false`: does not swim over to answer the sisters' hand signals (DESIGN §8, Hand signals), e.g. for
   * something so big it would fill the screen. Mobile species in open water answer by default.
   */
  signals?: false;
}

export interface GlowSpec {
  color?: string;
  /** Radius of the light in units. */
  radius: number;
  /** How much it lights its surroundings, 0..1 (default 0.55). */
  intensity?: number;
  /** Opacity of the visible halo, 0..1 (default 0.35). */
  halo?: number;
  /**
   * The whole body glows, so it shows its own colours in the dark (a jellyfish). Otherwise only
   * the glowing spot shines and the body stays a silhouette until a lamp lights it.
   */
  body?: boolean;
  x?: number;
  y?: number;
}

/** Numeric parameter declared by a behaviour or play module. */
export interface ParamSpec {
  min: number;
  max: number;
  default: number;
  /** What the parameter does (shown by the validator and in the docs). */
  doc: string;
}

export type ParamSpecs = Readonly<Record<string, ParamSpec>>;

/** Fills missing parameters with their defaults (no validation; run the validator for that). */
export function resolveParams(specs: ParamSpecs, given: Readonly<Record<string, number>>, out: Record<string, number>): Record<string, number> {
  for (const [key, spec] of Object.entries(specs)) out[key] = given[key] ?? spec.default;
  return out;
}

/** The parts to draw for a species, with the `tail` shorthand expanded. */
export function speciesParts(art: SpeciesDef['art']): ArtPart[] {
  const parts: ArtPart[] = [];
  if (art.tail) parts.push({ frame: art.tail, x: art.tailX ?? 0, y: 0, behind: true, motion: 'tail' });
  if (art.parts) parts.push(...art.parts);
  return parts;
}
