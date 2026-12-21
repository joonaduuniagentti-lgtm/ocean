/**
 * The caves' rock (world.cave): three walls of rock one behind the other, each cut out of the same
 * distance grid the collision uses, a little further in the further back they are, like layers of
 * paper: the haze of the water lies on the ones behind, and the front one is the rock the sisters
 * touch. Its edge has a dark rim, a lit upper side where a floor faces the light, and layers of
 * stone running along it. Drawn once in chunks as meshes that take their colours from the painted
 * map (caveColors.ts); only the chunks in view are shown.
 */
import type Phaser from 'phaser';
import { CAVE_CELL, caveNoise, type CaveShape } from '../core/cave.ts';
import { clamp01 } from '../core/math.ts';
import { hash01 } from '../core/rng.ts';
import type { CaveDef } from '../core/world/types.ts';
import { CAVE_TEXEL, CAVE_TILES, type CaveMaps, type CaveTile } from './caveColors.ts';
import { createMeshOut, edgeLines, fillRock, type EdgeLine, type Field } from './caveMesh.ts';
import type { View } from './View.ts';

export const CAVE_COLORS_KEY = 'cave-colors';
const CHUNK_C = 72;
const CHUNK_R = 48;

interface Chunk {
  mesh: Phaser.GameObjects.Mesh2D;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Collects vertices coloured by their place in a tile of the map. */
class Builder {
  readonly verts: number[] = [];
  readonly tri: number[] = [];

  constructor(private readonly uv: (x: number, y: number, tile: number, out: [number, number]) => void) {}

  private readonly t: [number, number] = [0, 0];

  v(x: number, y: number, tile: number): number {
    this.uv(x, y, tile, this.t);
    this.verts.push(x, y, this.t[0], this.t[1]);
    return this.verts.length / 4 - 1;
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.tri.push(a, b, c, 0, a, c, d, 0);
  }
}

/** Smooths a grid along one direction (`step` 1: along the rows, `cols`: down the columns). */
function blur(from: Float32Array, to: Float32Array, step: number, cols: number, rows: number): void {
  const along = step === 1 ? cols : rows;
  for (let i = 0; i < from.length; i++) {
    const at = step === 1 ? i % cols : (i - (i % cols)) / cols;
    const a = from[at > 0 ? i - step : i] as number;
    const b = from[at > 1 ? i - 2 * step : at > 0 ? i - step : i] as number;
    const c = from[at < along - 1 ? i + step : i] as number;
    const d = from[at < along - 2 ? i + 2 * step : at < along - 1 ? i + step : i] as number;
    to[i] = ((from[i] as number) * 3 + (a + c) * 2 + b + d) / 9;
  }
}

const tileNo = (t: CaveTile): number => CAVE_TILES.indexOf(t);

export class CaveRock {
  /** Back to front; the scene puts scenery between them. */
  readonly water: Phaser.GameObjects.Mesh2D;
  readonly far: Phaser.GameObjects.Mesh2D[] = [];
  readonly mid: Phaser.GameObjects.Mesh2D[] = [];
  readonly front: Phaser.GameObjects.Mesh2D[] = [];
  private readonly chunks: Chunk[] = [];
  /** The distance grids of the walls further back (things stand on them too). */
  readonly midField: Field;
  readonly farField: Field;

  constructor(private readonly scene: Phaser.Scene, def: CaveDef, shape: CaveShape, maps: CaveMaps) {
    const H = maps.rows * CAVE_TILES.length;
    if (!scene.textures.exists(CAVE_COLORS_KEY)) {
      const tex = scene.textures.createCanvas(CAVE_COLORS_KEY, maps.cols, H);
      if (!tex) throw new Error('Could not create the cave colours');
      const ctx = tex.getContext();
      const img = ctx.createImageData(maps.cols, H);
      img.data.set(maps.tiles);
      ctx.putImageData(img, 0, 0);
      tex.refresh();
    }
    const frame = scene.textures.getFrame(CAVE_COLORS_KEY);
    const uv = (x: number, y: number, tile: number, out: [number, number]): void => {
      // Half a texel inside the tile, so its neighbour never shows at the border.
      const c = Math.max(0.5, Math.min(maps.cols - 0.5, (x - def.x0) / CAVE_TEXEL));
      const r = Math.max(0.5, Math.min(maps.rows - 0.5, (y - def.y0) / CAVE_TEXEL));
      out[0] = frame.u0 + ((frame.u1 - frame.u0) * c) / maps.cols;
      out[1] = frame.v0 + ((frame.v1 - frame.v0) * (tile * maps.rows + r)) / H;
    };
    const make = (b: Builder): Phaser.GameObjects.Mesh2D => {
      const m = scene.make.mesh2d({ x: 0, y: 0, key: CAVE_COLORS_KEY, vertices: b.verts, indices: b.tri }, false) as Phaser.GameObjects.Mesh2D;
      m.buildOrderedIndices(0, true);
      return m;
    };
    {
      // The water behind everything: a coarse net, so its colours bend smoothly.
      const b = new Builder(uv);
      const nx = 12;
      const ny = 6;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) b.v(def.x0 + ((def.x1 - def.x0) * i) / nx, def.y0 + ((def.y1 - def.y0) * j) / ny, tileNo('water'));
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) b.quad(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i);
      this.water = make(b);
    }
    const front: Field = { cols: shape.cols, rows: shape.rows, x0: def.x0, y0: def.y0, v: shape.grid };
    const further = (off: number, wave: number, size: number, seed: number): Field => {
      const v = new Float32Array(shape.grid.length);
      for (let r = 0, i = 0; r < shape.rows; r++) {
        for (let c = 0; c < shape.cols; c++, i++) {
          const g = shape.grid[i] as number;
          v[i] = g > off + wave * 1.5 || g < 0 ? g - off : g - off - wave * caveNoise(def.x0 + c * CAVE_CELL, def.y0 + r * CAVE_CELL, size, seed) - wave * 0.35 * caveNoise(c * CAVE_CELL, r * CAVE_CELL, size * 0.36, seed + 1);
        }
      }
      // Rounded off, so the walls further back have no sharp notches where a passage opens.
      const w = new Float32Array(v.length);
      for (let pass = 0; pass < 3; pass++) {
        blur(v, w, 1, shape.cols, shape.rows);
        blur(w, v, shape.cols, shape.cols, shape.rows);
      }
      return { ...front, v };
    };
    this.midField = further(92, 44, 300, 21);
    this.farField = further(208, 84, 460, 31);
    this.wall(front, 'front', def, uv, make);
    this.wall(this.midField, 'mid', def, uv, make);
    this.wall(this.farField, 'far', def, uv, make);
  }

  private wall(f: Field, which: 'front' | 'mid' | 'far', def: CaveDef, uv: ConstructorParameters<typeof Builder>[0], make: (b: Builder) => Phaser.GameObjects.Mesh2D): void {
    const nc = Math.ceil((f.cols - 1) / CHUNK_C);
    const nr = Math.ceil((f.rows - 1) / CHUNK_R);
    // The lines along the edges are meshes of their own, drawn after all the rock: a line that runs
    // from one chunk into the next is never covered by the next one's rock.
    const builders: Builder[] = [];
    const lines: Builder[] = [];
    const fill = tileNo(which === 'front' ? 'rock' : which);
    for (let r = 0; r < nr; r++) {
      for (let c = 0; c < nc; c++) {
        const b = new Builder(uv);
        const m = createMeshOut();
        fillRock(f, c * CHUNK_C, Math.min(f.cols - 1, (c + 1) * CHUNK_C), r * CHUNK_R, Math.min(f.rows - 1, (r + 1) * CHUNK_R), m);
        for (let i = 0; i < m.xs.length; i++) b.v(m.xs[i] as number, m.ys[i] as number, fill);
        for (let i = 0; i < m.tri.length; i += 3) b.tri.push(m.tri[i] as number, m.tri[i + 1] as number, m.tri[i + 2] as number, 0);
        builders.push(b);
        lines.push(new Builder(uv));
      }
    }
    const at = (x: number, y: number): Builder => {
      const c = Math.max(0, Math.min(nc - 1, Math.floor((x - def.x0) / (CHUNK_C * CAVE_CELL))));
      const r = Math.max(0, Math.min(nr - 1, Math.floor((y - def.y0) / (CHUNK_R * CAVE_CELL))));
      return lines[r * nc + c] as Builder;
    };
    for (const l of edgeLines(f)) {
      if (which === 'front') this.frontEdge(l, at, f);
      else this.softEdge(l, at, which === 'mid' ? tileNo('midEdge') : tileNo('farEdge'), which === 'mid' ? 15 : 9);
    }
    [...builders, ...lines].forEach((b, k) => {
      const i = k % builders.length;
      if (b.tri.length === 0) return;
      const mesh = make(b);
      this[which].push(mesh);
      const c = i % nc;
      const r = (i - c) / nc;
      const x0 = def.x0 + c * CHUNK_C * CAVE_CELL;
      const y0 = def.y0 + r * CHUNK_R * CAVE_CELL;
      // (A line may reach a little way out of its chunk.)
      this.chunks.push({ mesh, x0: x0 - 60, y0: y0 - 60, x1: x0 + CHUNK_C * CAVE_CELL + 60, y1: y0 + CHUNK_R * CAVE_CELL + 60 });
    });
  }

  /** A strip along a line: from `a` to `b` units out of the rock (negative: into it) at each point. */
  private strip(l: EdgeLine, at: (x: number, y: number) => Builder, tile: number, a: (i: number) => number, b: (i: number) => number, on: (i: number) => boolean = () => true): void {
    const n = l.xs.length;
    const m = l.closed ? n : n - 1;
    const p = (i: number, d: number): [number, number] => [(l.xs[i] as number) + (l.nx[i] as number) * d, (l.ys[i] as number) + (l.ny[i] as number) * d];
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % n;
      if (!on(i) || !on(j)) continue;
      const [a0, a1, b0, b1] = [a(i), a(j), b(i), b(j)];
      if (Math.abs(a0 - b0) < 0.3 && Math.abs(a1 - b1) < 0.3) continue;
      const k = at(l.xs[i] as number, l.ys[i] as number);
      const q = [p(i, a0), p(j, a1), p(j, b1), p(i, b0)].map(([x, y]) => k.v(x, y, tile)) as [number, number, number, number];
      k.quad(q[0], q[1], q[2], q[3]);
    }
  }

  private frontEdge(l: EdgeLine, at: (x: number, y: number) => Builder, f: Field): void {
    const up = l.ny.map((v) => clamp01(-v));
    const wob = (i: number, seed: number, size: number): number => caveNoise(l.xs[i] as number, l.ys[i] as number, size, seed);
    // Layers of stone along the edge: long broken lines, thinner at their ends.
    const layer = (deep: number, seed: number, tile: CaveTile, thick: number): void => {
      const w = (i: number): number => thick * clamp01((wob(i, seed, 210) + 0.15) * 2.4);
      const d = (i: number): number => -deep + wob(i, seed + 5, 260) * deep * 0.22;
      // Only where the rock is that thick: in a narrow stump the lines from both sides would cross.
      const thickHere = (i: number): boolean => {
        const c = Math.round(((l.xs[i] as number) + (l.nx[i] as number) * d(i) - f.x0) / CAVE_CELL);
        const r = Math.round(((l.ys[i] as number) + (l.ny[i] as number) * d(i) - f.y0) / CAVE_CELL);
        return (f.v[r * f.cols + c] ?? 0) < -deep * 0.93;
      };
      // Walked both ways along the edge: how far each point is from the nearest thin place, so a line
      // runs out to a point there instead of being cut off.
      const n = l.xs.length;
      const taper = new Float32Array(n);
      for (let k = 0, run = 0; k < n * 2; k++) {
        run = thickHere(k % n) ? run + 1 : 0;
        taper[k % n] = run;
      }
      for (let k = n * 2 - 1, run = 0; k >= 0; k--) {
        run = taper[k % n] === 0 ? 0 : run + 1;
        taper[k % n] = Math.min(taper[k % n] as number, run);
      }
      const wide = (i: number): number => w(i) * clamp01((taper[i] as number) / 7);
      this.strip(l, at, tileNo(tile), (i) => d(i) + wide(i), (i) => d(i) - wide(i), (i) => (taper[i] as number) > 0);
    };
    layer(66, 41, 'mark', 7);
    layer(118, 47, 'mark', 10);
    layer(180, 53, 'shade', 12);
    layer(262, 59, 'mark', 9);
    // Under a floor's lit edge the stone is a little lighter; the rim goes all the way round.
    this.strip(l, at, tileNo('dim'), () => -2, (i) => -(9 + 9 * (up[i] as number) + 4 * wob(i, 61, 90)) - 14 * (up[i] as number));
    this.strip(l, at, tileNo('edge'), () => -2, (i) => -2 - (up[i] as number) ** 1.4 * (17 + 6 * wob(i, 67, 70)), (i) => (up[i] as number) > 0.04);
    this.strip(l, at, tileNo('line'), () => 2.5, () => -3);
  }

  private softEdge(l: EdgeLine, at: (x: number, y: number) => Builder, tile: number, wide: number): void {
    this.strip(l, at, tile, () => 1, (i) => -2 - clamp01(-(l.ny[i] as number) + 0.12) * wide * (0.8 + 0.3 * hash01(i >> 2, 7)));
  }

  update(view: View): void {
    const l = view.left - 40;
    const r = view.left + view.width + 40;
    const t = view.top - 40;
    const b = view.top + view.height + 40;
    for (const c of this.chunks) c.mesh.setVisible(c.x1 > l && c.x0 < r && c.y1 > t && c.y0 < b);
  }
}
