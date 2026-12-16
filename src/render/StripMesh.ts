/**
 * A textured strip that follows a polyline: an atlas frame drawn horizontally (start at the
 * left, end at the right) is bent along the points. Used for limbs, hair and kelp. It is a
 * Mesh2D, so it batches with ordinary images; updating points allocates nothing.
 */
import type Phaser from 'phaser';
import { ATLAS, artScale } from './art.ts';

export class StripMesh {
  readonly mesh: Phaser.GameObjects.Mesh2D;
  readonly n: number;
  /** Half the strip thickness in world units. */
  halfWidth: number;
  /** Optional per-point thickness multipliers. */
  readonly widths: Float32Array;
  private readonly verts: number[];

  constructor(scene: Phaser.Scene, frameName: string, points: number, widthScale = 1, addToScene = true) {
    const frame = scene.textures.getFrame(ATLAS, frameName);
    if (!frame) throw new Error(`Missing atlas frame ${frameName}`);
    this.n = points;
    this.halfWidth = (frame.height * artScale(frameName) * widthScale) / 2;
    this.widths = new Float32Array(points).fill(1);
    const verts: number[] = [];
    const page = frame.sourceIndex;
    for (let i = 0; i < points; i++) {
      const u = frame.u0 + ((frame.u1 - frame.u0) * i) / (points - 1);
      // Two vertices per point: the frame's bottom edge (v1) and its top edge (v0).
      verts.push(0, 0, u, frame.v1, 0, 0, u, frame.v0);
    }
    const idx: number[] = [];
    for (let i = 0; i < points - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, page, a + 1, a + 2, a + 3, page);
    }
    this.verts = verts;
    this.mesh = addToScene
      ? scene.add.mesh2d(0, 0, ATLAS, verts, idx)
      : (scene.make.mesh2d({ x: 0, y: 0, key: ATLAS, vertices: verts, indices: idx }, false) as Phaser.GameObjects.Mesh2D);
    this.mesh.buildOrderedIndices(0, true);
  }

  /**
   * Places the texture along the strip by fractions (0 at the start, 1 at the end) instead of
   * evenly per point, so parts like round limb ends keep their shape.
   */
  setTextureStops(fractions: ArrayLike<number>, scene: Phaser.Scene, frameName: string): void {
    const frame = scene.textures.getFrame(ATLAS, frameName);
    for (let i = 0; i < this.n; i++) {
      const u = frame.u0 + (frame.u1 - frame.u0) * (fractions[i] as number);
      this.verts[i * 8 + 2] = u;
      this.verts[i * 8 + 6] = u;
    }
  }

  /** Lays the strip along the first `n` points of xs/ys (local coordinates). */
  setPoints(xs: ArrayLike<number>, ys: ArrayLike<number>): void {
    const v = this.verts;
    const n = this.n;
    for (let i = 0; i < n; i++) {
      const a = i > 0 ? i - 1 : 0;
      const b = i < n - 1 ? i + 1 : n - 1;
      let tx = (xs[b] as number) - (xs[a] as number);
      let ty = (ys[b] as number) - (ys[a] as number);
      const len = Math.sqrt(tx * tx + ty * ty) || 1;
      tx /= len;
      ty /= len;
      const hw = this.halfWidth * (this.widths[i] as number);
      // Normal pointing to the right of the direction of travel (y down).
      const nx = -ty * hw;
      const ny = tx * hw;
      const x = xs[i] as number;
      const y = ys[i] as number;
      const o = i * 8;
      v[o] = x + nx;
      v[o + 1] = y + ny;
      v[o + 4] = x - nx;
      v[o + 5] = y - ny;
    }
  }
}

/** A strip plus, for two-colour art, its `.hi` detail strip following the same points. */
export class PaintedStrip {
  constructor(
    readonly base: StripMesh,
    readonly detail: StripMesh | null,
  ) {}

  setPoints(xs: ArrayLike<number>, ys: ArrayLike<number>): void {
    this.base.setPoints(xs, ys);
    this.detail?.setPoints(xs, ys);
  }

  setWidths(fn: (i: number) => number): void {
    for (let i = 0; i < this.base.n; i++) {
      const w = fn(i);
      this.base.widths[i] = w;
      if (this.detail) this.detail.widths[i] = w;
    }
  }

  setVisible(v: boolean): void {
    this.base.mesh.setVisible(v);
    this.detail?.mesh.setVisible(v);
  }

  get visible(): boolean {
    return this.base.mesh.visible;
  }
}
