/**
 * Types of the world description in `src/data/world.ts` (DESIGN §7). Units are world units
 * (90 per metre); y grows downward from the water surface at y = 0. Colours are '#RRGGBB'.
 */
import type { ProfilePoint } from '../seabed.ts';

export interface ColorAtDepth {
  /** Depth in metres. */
  depth: number;
  color: string;
}

export interface ZoneDef {
  id: string;
  /** Rectangle the zone covers. */
  x0: number;
  x1: number;
  /** Depth range in metres. */
  top: number;
  bottom: number;
  /** Fade distance beyond the rectangle, in units. */
  feather: number;
  /** Weight where zones overlap. */
  priority: number;
  /** Water colour by depth. */
  water: ColorAtDepth[];
  /** Multiply tint for objects by depth (white = untouched). */
  tint: ColorAtDepth[];
  /** Light-ray strength near the surface, 0..1. */
  rays: number;
  /** Whether the shark may visit (stage 4). */
  shark: boolean;
}

/** Seabed colours from this x onward (blended toward the next stop). */
export interface GroundStop {
  x: number;
  /** The light top edge, the sand body and the deep fill below it. */
  edge: string;
  body: string;
  deep: string;
}

export type HideShape =
  | { type: 'rect'; x: number; y: number; w: number; h: number }
  | { type: 'ellipse'; x: number; y: number; rx: number; ry: number }
  | { type: 'poly'; points: readonly (readonly [number, number])[] };

export interface HideZoneDef {
  id: string;
  /** What kind of cover it is (dock posts, coral nook, kelp, wreck, rocks). */
  kind: string;
  shape: HideShape;
}

/** A rock resting on the seabed. */
export interface RockDef {
  x: number;
  w: number;
  h: number;
  art: string;
  color: string;
  highlight: string;
  /** Sink the base this far into the seabed. */
  sink?: number;
  flip?: boolean;
  /** Blocks swimmers (adds a bump to the seabed height line). */
  collide: boolean;
  /**
   * Not drawn: the solid shape of something drawn as a prop (a reef formation). `art` names that
   * picture; the colours are what a creature hiding on it blends into.
   */
  unseen?: boolean;
  /**
   * Its solid top as a line of [dx from x, height above its base] points (dx ascending) instead of
   * a rounded mound as wide as `w` and as high as `h`: the shape of the rock in the picture.
   */
  outline?: readonly (readonly [number, number])[];
}

/**
 * A shoal of very small fish that live over a reef (not creatures of the fish book): they hover
 * round a point (over a table coral) and, when a sister comes close, dart to a hiding place (a
 * thicket of staghorn) and come out again when she has gone.
 */
export interface ShoalDef {
  art: string;
  /** Where it hovers, and how far it spreads from there. */
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Where it hides. */
  hideX: number;
  hideY: number;
  count: number;
  scale: number;
}

export interface KelpDef {
  x: number;
  /** Height in units. */
  height: number;
  art: string;
  color: string;
  midrib: string;
  /** 'mid' is behind the swimmers, 'front' in front of them. */
  layer: 'mid' | 'front';
  /** Thickness multiplier. */
  width?: number;
}

/** Many kelp strands between x0 and x1, placed deterministically from `seed`. */
export interface KelpFieldDef {
  x0: number;
  x1: number;
  spacing: number;
  jitter: number;
  height: readonly [number, number];
  arts: readonly string[];
  colors: readonly string[];
  midrib: string;
  layer: 'mid' | 'front';
  seed: number;
  width?: readonly [number, number];
}

export interface CoralDef {
  x: number;
  art: string;
  color: string;
  tip: string;
  scale: number;
  /** Units above the ground (which includes rocks); negative sinks it. */
  lift?: number;
  flip?: boolean;
  /** Blend this much (0..1) toward the water colour, so it reads as further back (a reef's back row). */
  haze?: number;
  /**
   * Grows from behind things: drawn behind the rocks, the reef formations that cover corals
   * (PropDef.cover) and the sand, so with its foot sunk a little (negative `lift`) it grows out
   * of them instead of sitting on top.
   */
  behind?: boolean;
}

export interface AnemoneDef {
  /** Tentacles; the base uses the same key with `-base`. */
  art: string;
  x: number;
  scale: number;
  color: string;
  tip: string;
  base: string;
}

/** A free-standing sprite (wreck, sand light patches, trench features). */
export interface PropDef {
  art: string;
  x: number;
  /** Either an absolute y, or 'seabed' to rest on the ground (plus `lift`). */
  y: number | 'seabed';
  lift?: number;
  /** With 'seabed': rest on the sand itself, under any rock there (light patches, things lying in the sand). */
  onSand?: boolean;
  scale: number;
  color?: string;
  color2?: string;
  alpha?: number;
  angle?: number;
  flip?: boolean;
  /**
   * Blend this much (0..1) toward the water colour around it, so a big formation the sisters swim
   * in front of (an arch, a cave) reads as background, unlike the outlined solid rocks.
   */
  haze?: number;
  /** With 'under': drawn over corals growing behind things (CoralDef.behind), hiding their feet (an arch or cave with coral along its top). */
  cover?: boolean;
  /**
   * Something peeking out of a window (with 'under', between a building's inside and its walls;
   * `y` is the window sill, the art's pivot): it rises into view now and then and ducks behind
   * the wall, at once when a sister rushes close; one who waits still near it makes it peek out.
   */
  peek?: boolean;
  /**
   * 'under' is drawn behind the seabed itself (big rock formations whose feet the sand covers),
   * 'back' behind the seabed decorations, 'play' with them, 'front' in front of the swimmers.
   */
  layer: 'under' | 'back' | 'play' | 'front';
}

/** Pale silhouettes far away, with slow parallax (render layer 2). */
export interface FarDef {
  art: string;
  x: number;
  /** Depth in metres, or 'seabed' to stand on the ground below it. */
  depth: number | 'seabed';
  scale: number;
  /**
   * Brightness relative to the water around where it appears (below 1 is darker, above 1 is
   * paler), so silhouettes always read as distance in every zone.
   */
  shade: number;
  parallax: number;
  flip?: boolean;
  /** Keep the art's own colours (only the light pass darkens it) instead of the water colour. */
  baked?: boolean;
  /** Swims slowly to and fro around its x: half the route in units and the speed (units/s). */
  swim?: { range: number; speed: number };
  /** A light on it (an angler's lure), at (x, y) in art units from its pivot. */
  glow?: { x: number; y: number; color: string; radius: number; intensity: number; halo: number };
}

/**
 * How objects darken with depth (DESIGN §7): the light pass multiplies the play layer by the
 * ambient light, white down to `from` metres and the `night` colour from `full` metres on.
 */
export interface DarknessDef {
  from: number;
  full: number;
  night: string;
  /** Darker still in the very deep (the polar abyss): from `from` to `full` metres toward `color`. */
  abyss?: { from: number; full: number; color: string };
}

/** A place darker than the water around it (the wreck's hold); headlamps switch on inside. */
export interface DarkAreaDef {
  id: string;
  /** An ellipse in world units. */
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Rotation in degrees (a tilted hull). */
  angle?: number;
  /** Multiply colour at its middle (darker toward black). */
  color: string;
  /** Only the picture is dark (a cave mouth the sisters swim past in front of): no headlamps, no dimmed sisters. */
  behind?: boolean;
}

/** A fixed light in the world (glowing plants in the trench). */
export interface GlowDef {
  x: number;
  /** An absolute y, or 'seabed' to sit on the ground (plus `lift`). */
  y: number | 'seabed';
  lift?: number;
  color: string;
  /** Radius of the light in units. */
  radius: number;
  /** How much it lights its surroundings, 0..1. */
  intensity: number;
  /** Opacity of its visible halo, 0..1. */
  halo: number;
  /** Gentle pulsing rate in cycles per second (0 = steady). */
  pulse?: number;
  /** Optional art at the spot (a white mask in the glow colour), pivot at its base. */
  art?: string;
  scale?: number;
  /** Height of the light above the spot, in art units. */
  lightY?: number;
  /** Only lit at night (scaled by how dark the night is): lit windows. */
  night?: boolean;
}

/**
 * A bell hanging in the water (in a tower's belfry, under an arch): a sister swimming into it
 * makes it swing and ring, and the fish round it come to play.
 */
export interface BellDef {
  /** The point it hangs from. */
  x: number;
  y: number;
  scale: number;
  /** A sister this close to the bell's middle rings it (units). */
  radius: number;
}

/**
 * A cleaning station: a spot on top of a reef where cleaners live (species with
 * `placement: 'plant'`, `plant: 'station'`). A sister who stops beside it gets cleaned.
 */
export interface StationDef {
  x: number;
}

/**
 * A hot spring on the seabed: a chimney puffing warm, bubbly water that rises in a column and
 * carries the sisters up like a lift.
 */
export interface VentDef {
  x: number;
  /** How high the warm column reaches above the chimney, in units. */
  height: number;
  /** Width of the column, in units. */
  width: number;
  /** Size of the chimney art. */
  scale: number;
  /** Height of the spring's mouth above the foot, in units at scale 1 (default: the chimney's). */
  mouth?: number;
  /** Colour of the rising column and its glow (default: the warm hot-spring colour). */
  color?: string;
}

/**
 * A sea current: a stream along a path that carries the sisters like a water slide once the lead
 * swims into it, all the way to its end (a tap lets go). Turtles ride it too.
 */
export interface CurrentDef {
  id: string;
  /** Control points [x, y] the stream flows through, in order. */
  points: readonly (readonly [number, number])[];
  /** Half the width of the stream, in units. */
  radius: number;
  /** Speed it carries the sisters at, units per second. */
  speed: number;
  /** Number of turtles riding it. */
  turtles: number;
}

/**
 * A winding tunnel carved through the ground (DESIGN §7, the tunnel): from a mouth in one slope
 * to a mouth in another. `points` are [x, y, radius] along its middle line, x increasing; the
 * passage is `radius` units high on either side of the line. Both ends must lie out in open water
 * in front of the mouths. Drawn with its own cave rock, walls, stalactites, glowing crystals and
 * glow worms.
 */
export interface TunnelDef {
  id: string;
  points: readonly (readonly [number, number, number])[];
  /** Cave rock next to the passage and further into it; the wet edge along the walls. */
  rock: string;
  rockFar: string;
  edge: string;
  /** The water inside the passage. */
  water: string;
  /** Crystal colours from the first mouth to the last (each crystal takes the nearest along the way). */
  crystals: readonly string[];
  /** Glow worms' colour (tiny lights hanging from the ceiling). */
  worms: string;
  /** Its crystals sing: each rings a note as a sister swims past (bigger ones lower), and flashes. */
  chime?: boolean;
}

/** Something to find (a treasure chest in the wreck): it opens when a sister swims close. */
export interface FindDef {
  id: string;
  x: number;
  /** An absolute y, or 'seabed'. */
  y: number | 'seabed';
  lift?: number;
  /** The closed chest. It opens in one of two ways: a lid that turns, or a second picture of it open. */
  art: string;
  /** Its lid (pivot at the hinge) with the lid's angle when open (radians), and what shows when open (pivot at its middle). */
  lid?: { art: string; x: number; y: number; open: number; treasure: string; treasureY: number };
  /** The same chest open, brimming over. */
  openArt?: string;
  /** Rays of light burst out behind it while it is open. */
  rays?: boolean;
  /** Seconds with nobody near before it closes again (default FIND.closeAfter). */
  closeAfter?: number;
  scale: number;
  /** A sister this close opens it (units). */
  radius: number;
  /** Glow of the treasure while open. */
  glow: string;
}

/** A magic thing: touching it turns the sisters into mermaids, and touching it again turns them back. */
export interface CharmDef {
  id: string;
  x: number;
  /** An absolute y, or 'seabed' (with rocks: a pedestal). */
  y: number | 'seabed';
  lift?: number;
  /** Art with its pivot at the foot. */
  art: string;
  scale: number;
  /** Middle of what is touched and shines, above the foot (units at scale 1), and how close a body must come. */
  heartY: number;
  radius: number;
  glow: string;
}

/** Colours of one part of the caves; parts blend into each other along the passages. */
export interface CaveLook {
  /** Water far behind, at the top and the bottom of the room. */
  waterTop: string;
  waterBottom: string;
  /** Rock walls further back, far to near, hazed by the water. */
  far: string;
  mid: string;
  /** The rock itself: its lit edge, its body near the water and deep inside. */
  edge: string;
  rock: string;
  deep: string;
  /** Light there: multiplied over everything (white = bright). Dark enough and the headlamps come on. */
  light: string;
}

export interface CaveRoomDef {
  id: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  floor?: number;
  roof?: number;
  look: CaveLook;
}

/** A beam of daylight through a crack in the roof. */
export interface CaveShaftDef {
  x: number;
  y: number;
  /** Width where it comes in and at its end, its length, and its lean in degrees. */
  w0: number;
  w1: number;
  length: number;
  angle: number;
  color: string;
  alpha: number;
}

/** Something standing on a floor or hanging from a roof: found from (x, y) in the water down or up to the rock. */
export interface CaveDecorDef {
  art: string;
  x: number;
  y: number;
  on: 'floor' | 'roof';
  scale: number;
  flip?: boolean;
  /** Mask colours (art in its own colours leaves them out). */
  color?: string;
  color2?: string;
  /** Drawn further back, hazed into the water by this much (0..1). */
  haze?: number;
  /** Leans with the rock's slope by this share (default 0.5). */
  lean?: number;
  /** Sunk this much deeper into the rock. */
  sink?: number;
  /** In front of the chests that open. */
  front?: boolean;
  /** Shines: colour, radius, strength. */
  glow?: { color: string; radius: number; power: number; lift: number };
  /** A crystal that rings when a sister touches it. */
  chime?: boolean;
  /** Lights up for a while when a sister passes close by. */
  wakes?: boolean;
}

/** A fish drawn on the wall with paint that keeps the light it catches. */
export interface CavePaintingDef {
  art: string;
  x: number;
  y: number;
  scale: number;
  angle?: number;
  flip?: boolean;
  color: string;
}

/** A way into or out of the caves: tap it (or, if `swim`, swim into it) and the screen goes dark for a moment. */
export interface CaveGateDef {
  x: number;
  y: number;
  /** Tapping within this ellipse goes through. */
  rx: number;
  ry: number;
  /** Where the sisters come out on the other side, and which way they face. */
  toX: number;
  toY: number;
  facing: 1 | -1;
  /** Swimming this far in goes through as well: x to the left of this. */
  swimX?: number;
}

/** A small tunnel only the fox fits in: tap its mouth and the player steers the fox to its far end. */
export interface CaveBurrowDef {
  id: string;
  /** Its mouth stands on the floor under this point in a room. */
  hole: { x: number; y: number };
  /** The tunnel, somewhere else in the caves' rock: from the mouth to the find at its end. */
  points: readonly (readonly [number, number, number])[];
  /** A side pocket or two, with a few pearls each. */
  pockets?: readonly { points: readonly (readonly [number, number, number])[] }[];
  /** What waits at the end: the golden seed, or something the fox wears from then on. */
  gift: { art: string; scale: number; color?: string; wear?: { art: string; x: number; y: number; scale: number } };
}

/** A hollow that takes a glowing seed and what grows out of it. */
export interface CaveBedDef {
  x: number;
  y: number;
  art: string;
  scale: number;
  color: string;
  color2: string;
  /** Only the golden seed grows here. */
  golden?: boolean;
}

/** The caves (see src/core/cave.ts and docs/ADDING_CONTENT.md "The caves"). */
export interface CaveDef {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  rough: number;
  rooms: readonly CaveRoomDef[];
  passages: readonly { points: readonly (readonly [number, number, number])[]; look?: CaveLook }[];
  solids: readonly { points: readonly (readonly [number, number, number])[] }[];
  /** Looks of places that are no rooms (the fox's burrows). */
  areas: readonly { x: number; y: number; rx: number; ry: number; look: CaveLook }[];
  burrows: readonly CaveBurrowDef[];
  /** Glowing seeds to pick up, and the dark room they grow in. */
  seeds: readonly { x: number; y: number; color: string }[];
  beds: readonly CaveBedDef[];
  /** The room the plants light up (a room's id). */
  dark: string;
  /** A wall in bright light: whoever swims before it casts a shadow, `grow` times as big. */
  shadow: { x: number; y: number; rx: number; ry: number; color: string; wall: string; grow: number };
  shafts: readonly CaveShaftDef[];
  decor: readonly CaveDecorDef[];
  paintings: readonly CavePaintingDef[];
  /** Ceilings full of glow worms: along the roof between x and x1, seen from y. */
  stars: readonly {
    x: number;
    x1: number;
    y: number;
    count: number;
    color: string;
    /** Instead of a scatter: a painting (cavePaintings.ts) drawn in glow worms, one every `every` units. */
    picture?: { art: string; x: number; y: number; scale: number; every: number };
  }[];
  finds: readonly FindDef[];
  /** Heaps of coins that puff up when touched. */
  heaps: readonly { x: number; y: number; r: number }[];
  key: { x: number; y: number };
  door: { x: number; y: number; hw: number; hh: number };
  /** From the sea into the caves, and back. */
  entrance: CaveGateDef;
  exit: CaveGateDef;
}

/** Dark soft plants in front of everything, with fast parallax (render layer 5). */
export interface ForegroundDef {
  art: string;
  x: number;
  height: number;
  color: string;
  parallax: number;
}

export interface DockDef {
  /** Deck span and the y of its top surface (above water, negative). */
  x0: number;
  x1: number;
  deckY: number;
  posts: readonly number[];
  ladderX: number;
  /** Where the sisters stand, and the edge they jump from. */
  stand: { big: number; little: number };
  jumpX: number;
  towel: { x: number; w: number };
  shore: { x: number; art: string };
}

export interface SkyDef {
  /** Top to horizon. */
  colors: readonly string[];
  sun: { x: number; y: number; parallax: number };
  clouds: readonly { x: number; y: number; scale: number; parallax: number }[];
  islands: readonly { x: number; art: string; scale: number; parallax: number }[];
}

export interface WorldDef {
  width: number;
  /** Deepest point of the world (y). */
  bottom: number;
  /** Highest y the camera may show (sky). */
  skyTop: number;
  /** Seabed height line: [x, y] points, x ascending. */
  seabed: readonly ProfilePoint[];
  zones: readonly ZoneDef[];
  ground: readonly GroundStop[];
  hideZones: readonly HideZoneDef[];
  rocks: readonly RockDef[];
  kelp: readonly KelpDef[];
  kelpFields: readonly KelpFieldDef[];
  corals: readonly CoralDef[];
  anemones: readonly AnemoneDef[];
  props: readonly PropDef[];
  far: readonly FarDef[];
  /** Darkening with depth for the light pass. */
  darkness: DarknessDef;
  darkAreas: readonly DarkAreaDef[];
  glows: readonly GlowDef[];
  /** Hot springs (see VentDef). */
  vents: readonly VentDef[];
  /** Sea currents (see CurrentDef). */
  currents: readonly CurrentDef[];
  /** Bells that ring when a sister swims into them (see BellDef). */
  bells: readonly BellDef[];
  /** Cleaning stations on reefs (see StationDef). */
  stations: readonly StationDef[];
  /** Tunnels through the ground (see TunnelDef). */
  tunnels: readonly TunnelDef[];
  finds: readonly FindDef[];
  /** Magic shells (see CharmDef). */
  charms: readonly CharmDef[];
  /** The caves behind the coral valley's cave mouth, in their own part of the plane. */
  cave: CaveDef;
  foreground: readonly ForegroundDef[];
  /** Shoals of small fish over the reefs. */
  shoals: readonly ShoalDef[];
  dock: DockDef;
  sky: SkyDef;
  /** Swimmers are kept inside these x limits. */
  swimBounds: { left: number; right: number };
  /** Area the shark patrols (stage 4); it never goes below its bottom. */
  sharkPatrol: { x0: number; x1: number; top: number; bottom: number };
  /** Where a dive starts after the jump. */
  entry: { x: number; depth: number };
}
