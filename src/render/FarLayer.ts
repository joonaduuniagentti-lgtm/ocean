/**
 * Render layer 2: pale, soft silhouettes far away (rocks, fish schools, kelp) that scroll more
 * slowly than the play layer. Their colour is the water colour where they stand, nudged toward
 * the silhouette colour, so they read as distance rather than objects.
 */
import type Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { scaleRgb } from '../core/color.ts';
import type { Heightfield } from '../core/seabed.ts';
import type { FarDef } from '../core/world/types.ts';
import { UNITS_PER_METRE } from '../core/world/expand.ts';
import { LAYERS } from '../config/tuning.ts';
import { addImage } from './art.ts';
import { parallaxPos, type View } from './View.ts';

interface FarItem {
  img: Phaser.GameObjects.Image;
  /** Parallax-space x and its half width. */
  px: number;
  half: number;
  f: number;
  phase: number;
  sway: boolean;
  /** Stands on the seabed seen below it (y follows the ground at its apparent position). */
  onGround: boolean;
  /** Distance from the anchor to the top of the image. */
  above: number;
  shade: number;
}

export class FarLayer {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly items: FarItem[] = [];

  constructor(
    scene: Phaser.Scene,
    defs: readonly FarDef[],
    private readonly ground: Heightfield,
    private readonly atm: Atmosphere,
  ) {
    const refW = 1280;
    const refH = 720;
    for (const d of defs) {
      const onGround = d.depth === 'seabed';
      const y = onGround ? ground.groundY(d.x) + 30 : (d.depth as number) * UNITS_PER_METRE;
      // Typical camera centre when looking at this spot: the seabed in the lower part of the view.
      const camY = onGround ? y - refH * 0.3 : y;
      const fy = LAYERS.farParallaxY;
      const px = parallaxPos(d.x, d.parallax, d.x, refW);
      const py = parallaxPos(y, fy, camY, refH);
      const img = addImage(scene, d.art, px, py, d.scale).setScrollFactor(d.parallax, fy);
      if (d.flip) img.setFlipX(true);
      this.objects.push(img);
      this.items.push({
        img,
        px,
        half: img.displayWidth / 2 + 40,
        f: d.parallax,
        phase: d.x * 0.01,
        sway: d.art.includes('kelp'),
        onGround,
        above: img.displayHeight * img.originY,
        shade: d.shade,
      });
    }
  }

  update(view: View): void {
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i] as FarItem;
      // Screen-space test: where the item lands with its own scroll factor.
      const sx = it.px - view.left * it.f;
      const on = sx + it.half > 0 && sx - it.half < view.width;
      it.img.setVisible(on);
      if (!on) continue;
      if (it.sway) it.img.rotation = Math.sin(view.time * 0.5 + it.phase) * 0.03;
      if (it.onGround) {
        // Stand on the seabed below where the silhouette appears now, a little deeper (it is far
        // away; the near seabed hides its foot), and never above the water line.
        it.img.y = Math.max(this.ground.groundY(view.left + sx) + 60, 50 + it.above);
      }
      // Coloured like the water where it appears now, a shade darker or paler.
      const midY = it.img.y - it.above * 0.5;
      it.img.setTint(scaleRgb(this.atm.waterColor(view.left + sx, Math.max(0, midY)), it.shade));
    }
  }
}
