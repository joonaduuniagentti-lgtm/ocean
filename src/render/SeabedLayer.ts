/**
 * The seabed: one static mesh following the height line from the shore to the trench, coloured
 * through a small palette texture built from the world's ground colours (x across, depth below
 * the ground line down). It batches with the sprites, so it costs no extra draw call.
 */
import type Phaser from 'phaser';
import { hex, mixRgb } from '../core/color.ts';
import type { Heightfield } from '../core/seabed.ts';
import type { GroundStop, WorldDef } from '../core/world/types.ts';

const PALETTE_KEY = 'seabed-palette';
const COLUMNS = 256;
const ROWS = 16;
const STEP = 40;
/** Rows of the mesh below the ground line: top edge, sand body, deep fill. */
const BANDS = [0, 14, 240, 6000];
/** Palette rows for those band edges. */
const BAND_ROWS = [0.5, 2.5, 7.5, 15.5];

function groundAt(stops: readonly GroundStop[], x: number, out: { edge: number; body: number; deep: number }): void {
  let a = stops[0] as GroundStop;
  let b = a;
  for (const s of stops) {
    if (s.x <= x) a = s;
    if (s.x >= x) {
      b = s;
      break;
    }
  }
  const t = b.x > a.x ? (x - a.x) / (b.x - a.x) : 0;
  out.edge = mixRgb(hex(a.edge), hex(b.edge), t);
  out.body = mixRgb(hex(a.body), hex(b.body), t);
  out.deep = mixRgb(hex(a.deep), hex(b.deep), t);
}

export class SeabedLayer {
  readonly mesh: Phaser.GameObjects.Mesh2D;

  constructor(scene: Phaser.Scene, world: WorldDef, ground: Heightfield) {
    if (!scene.textures.exists(PALETTE_KEY)) {
      const tex = scene.textures.createCanvas(PALETTE_KEY, COLUMNS, ROWS);
      if (!tex) throw new Error('Could not create the seabed palette');
      const ctx = tex.getContext();
      const img = ctx.createImageData(COLUMNS, ROWS);
      const g = { edge: 0, body: 0, deep: 0 };
      for (let c = 0; c < COLUMNS; c++) {
        groundAt(world.ground, (c / (COLUMNS - 1)) * world.width, g);
        for (let r = 0; r < ROWS; r++) {
          let col: number;
          if (r <= 1) col = g.edge;
          else if (r <= 2) col = mixRgb(g.edge, g.body, 0.5);
          else if (r <= 7) col = mixRgb(g.body, g.deep, (r - 3) / 4);
          else col = mixRgb(g.deep, 0x000000, ((r - 8) / 7) * 0.25);
          const o = (r * COLUMNS + c) * 4;
          img.data[o] = (col >> 16) & 255;
          img.data[o + 1] = (col >> 8) & 255;
          img.data[o + 2] = col & 255;
          img.data[o + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      tex.refresh();
    }
    const frame = scene.textures.getFrame(PALETTE_KEY);
    const cols = Math.ceil(world.width / STEP) + 1;
    const verts: number[] = [];
    for (let i = 0; i < cols; i++) {
      const x = Math.min(world.width, i * STEP);
      const top = ground.groundY(x);
      const u = frame.u0 + (frame.u1 - frame.u0) * ((x / world.width) * (COLUMNS - 1) + 0.5) / COLUMNS;
      for (let r = 0; r < BANDS.length; r++) {
        const v = frame.v0 + (frame.v1 - frame.v0) * ((BAND_ROWS[r] as number) / ROWS);
        verts.push(x, top + (BANDS[r] as number), u, v);
      }
    }
    const idx: number[] = [];
    const rows = BANDS.length;
    for (let i = 0; i < cols - 1; i++) {
      for (let r = 0; r < rows - 1; r++) {
        const a = i * rows + r;
        const b = (i + 1) * rows + r;
        idx.push(a, b, a + 1, 0, a + 1, b, b + 1, 0);
      }
    }
    this.mesh = scene.add.mesh2d(0, 0, PALETTE_KEY, verts, idx);
    this.mesh.buildOrderedIndices(0, true);
  }
}
