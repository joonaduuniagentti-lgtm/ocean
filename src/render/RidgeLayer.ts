/**
 * Solid ridges (world.ridges), drawn once: column by column the rock reaches from its surface down
 * to the seabed, split by the tunnel's gap. Three filled shapes (rock above the tunnel, the
 * tunnel's dark inside, rock below it), a dark rim along every rock edge (solid things have a rim:
 * VISUAL_GUIDE) and the sand or snow on top where it stands out of the water. Drawn after the
 * creatures, so anything wandering behind the rock is hidden, and before the swimmers.
 */
import type Phaser from 'phaser';
import { hex, mixRgb, mulRgb } from '../core/color.ts';
import type { Ridge } from '../core/ridge.ts';
import type { Heightfield } from '../core/seabed.ts';
import type { Atmosphere } from '../core/atmosphere.ts';
import { LAYERS } from '../config/tuning.ts';

const STEP = 16;

export class RidgeLayer {
  readonly objects: Phaser.GameObjects.Graphics[] = [];
  private readonly ranges: { x0: number; x1: number; g: Phaser.GameObjects.Graphics }[] = [];

  constructor(scene: Phaser.Scene, ridges: readonly Ridge[], sand: Heightfield, atm: Atmosphere) {
    for (const r of ridges) {
      const g = scene.add.graphics();
      this.draw(g, r, sand, atm);
      this.objects.push(g);
      this.ranges.push({ x0: r.x0, x1: r.x1, g });
    }
  }

  private draw(g: Phaser.GameObjects.Graphics, r: Ridge, sand: Heightfield, atm: Atmosphere): void {
    const d = r.def;
    const xs: number[] = [];
    for (let x = r.x0; x < r.x1; x += STEP) xs.push(x);
    xs.push(r.x1);
    const top = xs.map((x) => r.topAt(x));
    const floor = xs.map((x) => sand.groundY(x) + 30);
    // The tunnel's gap in each column, kept inside the rock (empty where there is none).
    const gapTop = xs.map((x, i) => {
      if (!r.hasTunnel(x)) return floor[i] as number;
      return Math.min(Math.max(r.tunnelAt(x) - r.tunnelHalf(x), top[i] as number), floor[i] as number);
    });
    const gapBottom = xs.map((x, i) => {
      if (!r.hasTunnel(x)) return floor[i] as number;
      return Math.min(Math.max(r.tunnelAt(x) + r.tunnelHalf(x), top[i] as number), floor[i] as number);
    });
    // Colours, darkened with depth like the rest of the scenery.
    const tintAt = (x: number, y: number): number => atm.tint(x, Math.max(0, y));
    const rock = hex(d.color);
    const strip = (upper: number[], lower: number[], color: (i: number) => number): void => {
      // Filled column by column as quads, each with the tint of its depth.
      for (let i = 0; i < xs.length - 1; i++) {
        const a = upper[i] as number;
        const b = upper[i + 1] as number;
        const c = lower[i + 1] as number;
        const e = lower[i] as number;
        if (e - a < 0.5 && c - b < 0.5) continue;
        g.fillStyle(color(i), 1);
        g.beginPath();
        g.moveTo(xs[i] as number, a);
        g.lineTo(xs[i + 1] as number, b);
        g.lineTo(xs[i + 1] as number, c);
        g.lineTo(xs[i] as number, e);
        g.closePath();
        g.fillPath();
      }
    };
    const shade = (base: number, upper: number[], lower: number[]) => (i: number): number =>
      mulRgb(base, tintAt(xs[i] as number, ((upper[i] as number) + (lower[i] as number)) / 2));
    // Out of the water the rock is in sunlight: lighter, and not tinted by the water.
    const water = top.map((y, i) => Math.max(y, Math.min(0, gapTop[i] as number)));
    const dry = mixRgb(rock, hex(d.highlight), 0.55);
    strip(top, water, () => dry);
    strip(water, gapTop, shade(rock, water, gapTop));
    strip(gapTop, gapBottom, shade(hex(d.tunnelColor), gapTop, gapBottom));
    strip(gapBottom, floor, shade(rock, gapBottom, floor));

    // Rims: the rock's surface, and the tunnel's walls where they are rock.
    const line = (ys: number[], width: number, color: number, alpha: number, when: (i: number) => boolean): void => {
      g.lineStyle(width, color, alpha);
      let open = false;
      for (let i = 0; i < xs.length; i++) {
        if (!when(i)) {
          open = false;
          continue;
        }
        const x = xs[i] as number;
        const y = ys[i] as number;
        if (!open) {
          g.beginPath();
          g.moveTo(x, y);
          open = true;
        } else {
          g.lineTo(x, y);
          if (i === xs.length - 1 || !when(i + 1)) g.strokePath();
        }
      }
    };
    const inRock = (i: number): boolean => (gapBottom[i] as number) - (gapTop[i] as number) > 2;
    line(top, LAYERS.solidOutlineWidth * 2, LAYERS.solidOutline, LAYERS.solidOutlineAlpha, () => true);
    line(top.map((y) => y + 14), 6, hex(d.highlight), 0.55, (i) => (top[i] as number) > 20);
    line(gapTop, LAYERS.solidOutlineWidth * 2, LAYERS.solidOutline, LAYERS.solidOutlineAlpha, (i) => inRock(i) && (gapTop[i] as number) > (top[i] as number) + 1);
    line(gapBottom, LAYERS.solidOutlineWidth * 2, LAYERS.solidOutline, LAYERS.solidOutlineAlpha, inRock);
    // Sand and snow where the island stands out of the water.
    for (const cap of d.caps) {
      line(top.map((y) => y + 4), 22, hex(cap.color), 1, (i) => (xs[i] as number) >= cap.x0 && (xs[i] as number) <= cap.x1 && (top[i] as number) < 10);
    }
  }

  update(left: number, width: number): void {
    for (const r of this.ranges) r.g.setVisible(r.x1 > left - 200 && r.x0 < left + width + 200);
  }
}
