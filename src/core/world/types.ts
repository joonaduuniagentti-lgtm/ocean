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
  scale: number;
  color?: string;
  color2?: string;
  alpha?: number;
  angle?: number;
  flip?: boolean;
  /** 'back' draws behind the seabed decorations, 'play' with them. */
  layer: 'back' | 'play';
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
  foreground: readonly ForegroundDef[];
  dock: DockDef;
  sky: SkyDef;
  /** Swimmers are kept inside these x limits. */
  swimBounds: { left: number; right: number };
  /** Area the shark patrols (stage 4); it never goes below its bottom. */
  sharkPatrol: { x0: number; x1: number; top: number; bottom: number };
  /** Where a dive starts after the jump. */
  entry: { x: number; depth: number };
}
