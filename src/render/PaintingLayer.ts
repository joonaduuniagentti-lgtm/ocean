/**
 * The painted cave's fish (world.cave.paintings): line drawings in a paint that keeps the light.
 * Each point of a line soaks up light while a headlamp's beam is on it and glows on afterwards,
 * fading slowly (src/core/phosphor.ts), so where the light has been stays drawn in light. Two
 * strips along every line: the faint paint itself on the wall, and the glow, added over the
 * darkness. The glow's brightness is picked per point from a small texture.
 */
import Phaser from 'phaser';
import { hex, mixRgb } from '../core/color.ts';
import { inBeam } from '../core/light.ts';
import { flattenPath } from '../core/linePath.ts';
import { clamp01, smoothstep } from '../core/math.ts';
import { stepPhosphor } from '../core/phosphor.ts';
import type { CavePaintingDef } from '../core/world/types.ts';
import { PHOSPHOR } from '../config/tuning.ts';
import type { BeamList } from './LightPass.ts';
import type { View } from './View.ts';

const KEY = 'phosphor';
const LEVELS = 64;
/** Texels across a line. */
const ACROSS = 16;

interface Painting {
  x: number;
  y: number;
  r: number;
  px: Float32Array;
  py: Float32Array;
  glow: Float32Array;
  verts: number[];
  paint: Phaser.GameObjects.Mesh2D;
  light: Phaser.GameObjects.Mesh2D;
  /** Its strongest glow now (0: nothing to draw). */
  peak: number;
}

export class PaintingLayer {
  /** The paint on the wall (before the light map). */
  readonly walls: Phaser.GameObjects.Mesh2D[] = [];
  /** The glow (after the light map). */
  readonly glows: Phaser.GameObjects.Mesh2D[] = [];
  private readonly list: Painting[] = [];
  private readonly u0: number;
  private readonly du: number;

  constructor(scene: Phaser.Scene, defs: readonly CavePaintingDef[], drawings: Readonly<Record<string, string>>) {
    const hues = [...new Set(defs.map((d) => d.color))];
    const H = (hues.length + 1) * ACROSS;
    if (!scene.textures.exists(KEY)) {
      const tex = scene.textures.createCanvas(KEY, LEVELS, H);
      if (!tex) throw new Error('Could not create the glowing paint');
      const ctx = tex.getContext();
      const img = ctx.createImageData(LEVELS, H);
      for (let h = 0; h <= hues.length; h++) {
        for (let r = 0; r < ACROSS; r++) {
          const d = Math.abs((r + 0.5) / ACROSS - 0.5) * 2;
          for (let c = 0; c < LEVELS; c++) {
            const o = ((h * ACROSS + r) * LEVELS + c) * 4;
            if (h === hues.length) {
              // The paint: a plain chalky line.
              img.data[o] = 255;
              img.data[o + 1] = 236;
              img.data[o + 2] = 214;
              img.data[o + 3] = Math.round(255 * PHOSPHOR.paintAlpha * (1 - smoothstep(0.26, 0.42, d)));
              continue;
            }
            // The glow: a bright core in a soft halo; fresh light is nearly white, old light deep green.
            const u = c / (LEVELS - 1);
            const core = 1 - smoothstep(0.2, 0.4, d);
            const halo = (1 - d) ** 2 * 0.5;
            const own = hex(hues[h] as string);
            const col = mixRgb(mixRgb(0x0a4a4e, own, clamp01(u * 1.7)), 0xffffff, clamp01((u - 0.62) * 1.7) * core);
            const a = clamp01(u * 1.25) ** 0.75 * Math.max(core, halo);
            img.data[o] = (col >> 16) & 255;
            img.data[o + 1] = (col >> 8) & 255;
            img.data[o + 2] = col & 255;
            img.data[o + 3] = Math.round(255 * a);
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      tex.refresh();
    }
    const f = scene.textures.getFrame(KEY);
    this.u0 = f.u0 + ((f.u1 - f.u0) * 0.5) / LEVELS;
    this.du = ((f.u1 - f.u0) * (LEVELS - 1)) / LEVELS;
    const vAt = (row: number, k: number): number => f.v0 + ((f.v1 - f.v0) * (row * ACROSS + 0.5 + k * (ACROSS - 1))) / H;
    for (const d of defs) {
      const lines = flattenPath(drawings[d.art] as string, PHOSPHOR.step / d.scale);
      const a = ((d.angle ?? 0) * Math.PI) / 180;
      const c = Math.cos(a) * d.scale;
      const s = Math.sin(a) * d.scale;
      const m = d.flip ? -1 : 1;
      const n = lines.reduce((k, l) => k + l.xs.length, 0);
      const px = new Float32Array(n);
      const py = new Float32Array(n);
      const wall: number[] = [];
      const verts: number[] = [];
      const idx: number[] = [];
      const row = hues.indexOf(d.color);
      let k = 0;
      let r = 0;
      for (const l of lines) {
        const len = l.xs.length;
        const first = k;
        for (let i = 0; i < len; i++, k++) {
          const lx = (l.xs[i] as number) * m;
          const ly = l.ys[i] as number;
          px[k] = d.x + lx * c - ly * s;
          py[k] = d.y + lx * s + ly * c;
          r = Math.max(r, Math.hypot(lx, ly) * d.scale);
        }
        const shut = Math.hypot((px[first] as number) - (px[k - 1] as number), (py[first] as number) - (py[k - 1] as number)) < 1;
        for (let i = 0; i < len; i++) {
          const o = first + i;
          const p = i > 0 ? o - 1 : shut ? k - 2 : o;
          const q = i < len - 1 ? o + 1 : shut ? first + 1 : o;
          const tx = (px[q] as number) - (px[p] as number);
          const ty = (py[q] as number) - (py[p] as number);
          const tl = Math.hypot(tx, ty) || 1;
          const nx = (-ty / tl) * PHOSPHOR.width;
          const ny = (tx / tl) * PHOSPHOR.width;
          const X = px[o] as number;
          const Y = py[o] as number;
          verts.push(X + nx, Y + ny, this.u0, vAt(row, 0), X - nx, Y - ny, this.u0, vAt(row, 1));
          wall.push(X + nx, Y + ny, this.u0, vAt(hues.length, 0), X - nx, Y - ny, this.u0, vAt(hues.length, 1));
          if (i < len - 1) idx.push(o * 2, o * 2 + 2, o * 2 + 1, 0, o * 2 + 1, o * 2 + 2, o * 2 + 3, 0);
        }
      }
      const mesh = (v: number[]): Phaser.GameObjects.Mesh2D => {
        const g = scene.make.mesh2d({ x: 0, y: 0, key: KEY, vertices: v, indices: [...idx] }, false) as Phaser.GameObjects.Mesh2D;
        g.buildOrderedIndices(0, true);
        return g;
      };
      const paint = mesh(wall);
      const light = mesh(verts);
      light.setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      this.walls.push(paint);
      this.glows.push(light);
      this.list.push({ x: d.x, y: d.y, r: r + PHOSPHOR.width, px, py, glow: new Float32Array(n), verts, paint, light, peak: 0 });
    }
  }

  private readonly dx = new Float32Array(4);
  private readonly dy = new Float32Array(4);

  update(view: View, beams: BeamList, cosHalf: number): void {
    for (let b = 0; b < beams.n; b++) {
      this.dx[b] = Math.cos(beams.angle[b] as number);
      this.dy[b] = Math.sin(beams.angle[b] as number);
    }
    const dt = view.dt;
    for (const p of this.list) {
      const seen = p.x + p.r > view.left && p.x - p.r < view.left + view.width && p.y + p.r > view.top && p.y - p.r < view.top + view.height;
      p.paint.setVisible(seen);
      let lit = false;
      for (let b = 0; b < beams.n; b++) if (Math.hypot((beams.x[b] as number) - p.x, (beams.y[b] as number) - p.y) < (beams.length[b] as number) + p.r) lit = true;
      if (!lit && p.peak <= 0) {
        p.light.setVisible(false);
        continue;
      }
      let peak = 0;
      const v = p.verts;
      for (let i = 0; i < p.glow.length; i++) {
        let l = 0;
        if (lit) {
          for (let b = 0; b < beams.n; b++) {
            const k = inBeam(p.px[i] as number, p.py[i] as number, beams.x[b] as number, beams.y[b] as number, this.dx[b] as number, this.dy[b] as number, beams.length[b] as number, cosHalf) * (beams.power[b] as number);
            if (k > l) l = k;
          }
        }
        const g = stepPhosphor(p.glow[i] as number, l > 0 ? Math.min(1, 0.25 + l) : 0, PHOSPHOR, dt);
        p.glow[i] = g;
        if (g > peak) peak = g;
        if (!seen) continue;
        const u = this.u0 + this.du * Math.min(1, g);
        v[i * 8 + 2] = u;
        v[i * 8 + 6] = u;
      }
      p.peak = peak > 0.015 ? peak : 0;
      if (p.peak === 0) p.glow.fill(0);
      p.light.setVisible(seen && p.peak > 0);
    }
  }

  /** How much of painting `i` glows, 0..1 (tests). */
  lit(i: number): number {
    const p = this.list[i];
    if (!p) return 0;
    let n = 0;
    for (const g of p.glow) if (g > 0.3) n++;
    return n / p.glow.length;
  }

  /** Forgets all the light (back on the dock). */
  reset(): void {
    for (const p of this.list) {
      p.glow.fill(0);
      p.peak = 0;
      p.light.setVisible(false);
    }
  }
}
