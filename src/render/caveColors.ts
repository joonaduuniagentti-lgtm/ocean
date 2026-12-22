/**
 * The caves' colours, painted once into a small map of the whole cave system: one tile per kind of
 * surface (water behind, rock walls further back, the rock itself, its lit edge ...), 50 units per
 * texel, blending from room to room. The cave's meshes look their colours up by position, so big
 * soft changes of colour and shade cost nothing. A second map holds the light of each place.
 * Pure: arrays of bytes out.
 */
import type { CaveShape } from '../core/cave.ts';
import { inRoom } from '../core/cave.ts';
import { hex, mixRgb } from '../core/color.ts';
import { clamp01, smoothstep } from '../core/math.ts';
import type { CaveDef, CaveLook } from '../core/world/types.ts';

export const CAVE_TEXEL = 50;
/** The tiles, top to bottom in the map. */
export const CAVE_TILES = ['water', 'far', 'farEdge', 'mid', 'midEdge', 'rock', 'dim', 'edge', 'mark', 'shade', 'line'] as const;
export type CaveTile = (typeof CAVE_TILES)[number];

/** Looks melt into each other over this distance from a room's wall. */
const FEATHER = 1100;
const NIGHT_LINE = 0x0a0c22;

type Rgb = [number, number, number];

/** Mixes the rooms' looks at a point: how much of each room there is. */
export class CaveLooks {
  readonly w: Float64Array;

  private readonly parts: readonly { x: number; y: number; rx: number; ry: number; look: CaveLook }[];

  constructor(def: CaveDef) {
    this.parts = [...def.rooms, ...def.areas];
    this.w = new Float64Array(this.parts.length);
  }

  /** Weights at a point (they add up to 1), in an internal buffer. */
  at(x: number, y: number): Float64Array {
    let sum = 0;
    for (let i = 0; i < this.parts.length; i++) {
      const r = this.parts[i] as (typeof this.parts)[number];
      const k = inRoom(r, x, y, FEATHER);
      const v = k * k * k + 1e-9 / (1 + Math.hypot(x - r.x, y - r.y));
      this.w[i] = v;
      sum += v;
    }
    for (let i = 0; i < this.w.length; i++) this.w[i] = (this.w[i] as number) / sum;
    return this.w;
  }

  /** A colour of the looks at a point. */
  color(x: number, y: number, pick: (l: CaveLook, room: { y: number; ry: number }) => number): number {
    const w = this.at(x, y);
    const c: Rgb = [0, 0, 0];
    for (let i = 0; i < w.length; i++) {
      const k = w[i] as number;
      if (k < 1e-4) continue;
      const r = this.parts[i] as (typeof this.parts)[number];
      const v = pick(r.look, r);
      c[0] += ((v >> 16) & 255) * k;
      c[1] += ((v >> 8) & 255) * k;
      c[2] += (v & 255) * k;
    }
    return (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2]);
  }
}

export interface CaveMaps {
  cols: number;
  rows: number;
  /** All tiles under each other, RGBA. */
  tiles: Uint8ClampedArray;
  /** The light of each place, RGBA (cols x rows). */
  light: Uint8ClampedArray;
}

/** How bright the open sea shines in through the mouth at a point (0..1). */
function daylight(def: CaveDef, x: number, y: number): number {
  const d = Math.hypot((x - def.exit.x) / 1.5, y - def.exit.y);
  return 1 - smoothstep(60, 760, d);
}

export function paintCave(def: CaveDef, shape: CaveShape): CaveMaps {
  const cols = Math.ceil((def.x1 - def.x0) / CAVE_TEXEL);
  const rows = Math.ceil((def.y1 - def.y0) / CAVE_TEXEL);
  const n = CAVE_TILES.length;
  const tiles = new Uint8ClampedArray(cols * rows * n * 4);
  const light = new Uint8ClampedArray(cols * rows * 4);
  const looks = new CaveLooks(def);
  const put = (a: Uint8ClampedArray, i: number, c: number): void => {
    a[i] = (c >> 16) & 255;
    a[i + 1] = (c >> 8) & 255;
    a[i + 2] = c & 255;
    a[i + 3] = 255;
  };
  for (let r = 0; r < rows; r++) {
    const y = def.y0 + (r + 0.5) * CAVE_TEXEL;
    for (let c = 0; c < cols; c++) {
      const x = def.x0 + (c + 0.5) * CAVE_TEXEL;
      const i = r * cols + c;
      const day = daylight(def, x, y);
      const sd = shape.rockAt(x, y);
      const water = mixRgb(
        looks.color(x, y, (l, room) => mixRgb(hex(l.waterTop), hex(l.waterBottom), smoothstep(0, 1, clamp01((y - (room.y - room.ry * 0.8)) / (room.ry * 1.7))))),
        0xeafffb, day,
      );
      const far = mixRgb(looks.color(x, y, (l) => hex(l.far)), 0xbdf4f2, day * 0.85);
      const mid = mixRgb(looks.color(x, y, (l) => hex(l.mid)), 0x7fd0de, day * 0.6);
      const edge = mixRgb(looks.color(x, y, (l) => hex(l.edge)), 0xf4fff6, day * 0.6);
      const rock = looks.color(x, y, (l) => hex(l.rock));
      const deep = looks.color(x, y, (l) => hex(l.deep));
      const depth = smoothstep(10, 330, -sd);
      const body = mixRgb(mixRgb(rock, 0x6fb6c4, day * 0.35), deep, depth);
      const row: Record<CaveTile, number> = {
        water,
        far: mixRgb(far, water, 0.18),
        farEdge: mixRgb(far, 0xffffff, 0.2),
        mid,
        midEdge: mixRgb(mid, edge, 0.42),
        rock: body,
        dim: mixRgb(rock, edge, 0.34),
        edge,
        mark: mixRgb(body, edge, 0.15 * (1 - depth * 0.6)),
        shade: mixRgb(body, deep, 0.45),
        line: mixRgb(deep, NIGHT_LINE, 0.45),
      };
      for (let k = 0; k < n; k++) put(tiles, (k * rows * cols + i) * 4, row[CAVE_TILES[k] as CaveTile]);
      put(light, i * 4, mixRgb(looks.color(x, y, (l) => hex(l.light)), 0xffffff, day));
    }
  }
  return { cols, rows, tiles, light };
}

/** The light at a point, read from the painted map (0xRRGGBB). */
export function caveLightAt(def: CaveDef, m: CaveMaps, x: number, y: number): number {
  const gx = Math.max(0, Math.min(m.cols - 1.001, (x - def.x0) / CAVE_TEXEL - 0.5));
  const gy = Math.max(0, Math.min(m.rows - 1.001, (y - def.y0) / CAVE_TEXEL - 0.5));
  const c = Math.floor(gx);
  const r = Math.floor(gy);
  const i = (r * m.cols + c) * 4;
  const j = i + m.cols * 4;
  const px = (k: number): number => ((m.light[k] as number) << 16) | ((m.light[k + 1] as number) << 8) | (m.light[k + 2] as number);
  return mixRgb(mixRgb(px(i), px(i + 4), gx - c), mixRgb(px(j), px(j + 4), gx - c), gy - r);
}

/** 0 (bright) .. 1 (black): how dark a light colour is. */
export function darkOf(light: number): number {
  return 1 - (((light >> 16) & 255) * 0.3 + ((light >> 8) & 255) * 0.55 + (light & 255) * 0.15) / 255;
}
