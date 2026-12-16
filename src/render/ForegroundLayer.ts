/** Render layer 5: dark soft plants in front of everything, moving faster than the play layer. */
import type Phaser from 'phaser';
import { hex, mulRgb } from '../core/color.ts';
import type { Atmosphere } from '../core/atmosphere.ts';
import type { Heightfield } from '../core/seabed.ts';
import type { ForegroundDef } from '../core/world/types.ts';
import { LAYERS } from '../config/tuning.ts';
import { addImage } from './art.ts';
import { parallaxPos, type View } from './View.ts';

interface Fg {
  img: Phaser.GameObjects.Image;
  px: number;
  f: number;
  half: number;
  phase: number;
}

export class ForegroundLayer {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly items: Fg[] = [];

  /** `ambient(y)`: the light pass's darkening at a depth (this layer is drawn after the light map). */
  constructor(scene: Phaser.Scene, defs: readonly ForegroundDef[], ground: Heightfield, atm: Atmosphere, ambient: (y: number) => number = () => 0xffffff) {
    for (const d of defs) {
      const baseY = ground.groundY(d.x) + 140;
      const fy = LAYERS.foregroundParallaxY;
      const px = parallaxPos(d.x, d.parallax, d.x, 1280);
      const py = parallaxPos(baseY, fy, baseY - 300, 720);
      const img = addImage(scene, d.art, px, py, d.height / 420).setScrollFactor(d.parallax, fy).setAlpha(0.92);
      img.setTint(mulRgb(mulRgb(hex(d.color), atm.tint(d.x, baseY - 200)), ambient(Math.max(0, baseY - 200))));
      this.objects.push(img);
      this.items.push({ img, px, f: d.parallax, half: img.displayWidth / 2 + 60, phase: d.x * 0.013 });
    }
  }

  update(view: View): void {
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i] as Fg;
      const sx = it.px - view.left * it.f;
      const on = sx + it.half > 0 && sx - it.half < view.width;
      it.img.setVisible(on);
      if (on) it.img.rotation = Math.sin(view.time * 0.45 + it.phase) * 0.035;
    }
  }
}
