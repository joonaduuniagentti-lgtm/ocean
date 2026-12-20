/**
 * Shoals of very small fish over the reefs (WorldDef.shoals, src/core/shoal.ts): drawn in front
 * of the reef and behind the creatures and the swimmers. Only the shoals in view are moved.
 */
import type Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { mulberry32 } from '../core/rng.ts';
import { createShoal, stepShoal, type ShoalState } from '../core/shoal.ts';
import type { ShoalDef } from '../core/world/types.ts';
import { SHOAL } from '../config/tuning.ts';
import { addImage, artScale } from './art.ts';
import type { PusherList } from './DecorLayer.ts';
import type { View } from './View.ts';

interface Shoal {
  def: ShoalDef;
  st: ShoalState;
  imgs: Phaser.GameObjects.Image[];
  /** Per fish size, and the image scale that shows the art at its own size. */
  sizes: Float32Array;
  unit: number;
  x0: number;
  x1: number;
  shown: boolean;
}

export class ShoalLayer {
  readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly shoals: Shoal[] = [];

  constructor(scene: Phaser.Scene, defs: readonly ShoalDef[], atm: Atmosphere) {
    defs.forEach((def, k) => {
      const rng = mulberry32(7100 + k);
      const st = createShoal(def, rng, SHOAL);
      const tint = atm.tint(def.x, def.y);
      const imgs: Phaser.GameObjects.Image[] = [];
      const sizes = new Float32Array(def.count);
      for (let i = 0; i < def.count; i++) {
        sizes[i] = def.scale * (0.85 + rng() * 0.35);
        const img = addImage(scene, def.art, st.xs[i], st.ys[i], sizes[i]);
        img.setTint(tint).setVisible(false);
        imgs.push(img);
        this.objects.push(img);
      }
      const reach = def.rx + 60;
      this.shoals.push({
        def, st, imgs, sizes, unit: artScale(def.art),
        x0: Math.min(def.x - reach, def.hideX - 60), x1: Math.max(def.x + reach, def.hideX + 60), shown: false,
      });
    });
  }

  update(view: View, swimmers: PusherList): void {
    const l = view.left - 80;
    const r = view.left + view.width + 80;
    for (let k = 0; k < this.shoals.length; k++) {
      const s = this.shoals[k] as Shoal;
      const show = s.x1 > l && s.x0 < r;
      if (!show) {
        if (s.shown) {
          for (let i = 0; i < s.imgs.length; i++) (s.imgs[i] as Phaser.GameObjects.Image).setVisible(false);
          s.shown = false;
        }
        continue;
      }
      s.shown = true;
      stepShoal(s.st, s.def, Math.min(view.dt, 0.05), view.time, swimmers.count, swimmers.xs, swimmers.ys, SHOAL);
      for (let i = 0; i < s.imgs.length; i++) {
        const img = s.imgs[i] as Phaser.GameObjects.Image;
        const hidden = s.st.hidden[i] as number;
        if (hidden > 0.98) {
          img.setVisible(false);
          continue;
        }
        const size = (s.sizes[i] as number) * s.unit * (1 - 0.3 * hidden);
        img.setVisible(true).setPosition(s.st.xs[i] as number, s.st.ys[i] as number).setAlpha(1 - hidden);
        img.setScale(size * (s.st.facing[i] as number), size);
      }
    }
  }
}
