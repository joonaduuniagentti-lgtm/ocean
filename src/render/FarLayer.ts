/**
 * Render layer 2: pale, soft silhouettes far away (rocks, fish schools, kelp) that scroll more
 * slowly than the play layer. Their colour is the water colour where they stand, nudged toward
 * the silhouette colour, so they read as distance rather than objects.
 */
import type Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { scaleRgb } from '../core/color.ts';
import { restingY, type Heightfield } from '../core/seabed.ts';
import type { FarDef } from '../core/world/types.ts';
import { UNITS_PER_METRE } from '../core/world/expand.ts';
import { LAYERS } from '../config/tuning.ts';
import { hex } from '../core/color.ts';
import { addImage } from './art.ts';
import type { LightList } from './LightPass.ts';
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
  baked: boolean;
  /** Swimming to and fro: route half-length, speed, current offset and direction. */
  swim: { range: number; speed: number } | null;
  offset: number;
  dir: number;
  glow: { x: number; y: number; color: number; radius: number; intensity: number; halo: number } | null;
  scale: number;
  width: number;
}

export class FarLayer {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly items: FarItem[] = [];

  constructor(
    scene: Phaser.Scene,
    defs: readonly FarDef[],
    private readonly ground: Heightfield,
    private readonly atm: Atmosphere,
    private readonly lift: (color: number, y: number) => number = (c) => c,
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
        baked: d.baked ?? false,
        swim: d.swim ?? null,
        offset: 0,
        dir: d.flip ? -1 : 1,
        glow: d.glow ? { ...d.glow, color: hex(d.glow.color) } : null,
        scale: d.scale,
        width: img.displayWidth,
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
      if (it.swim) {
        // Drifts slowly to and fro, turning round at the ends of its route.
        it.offset += it.dir * it.swim.speed * view.dt;
        if (Math.abs(it.offset) > it.swim.range) {
          it.offset = Math.sign(it.offset) * it.swim.range;
          it.dir = -it.dir;
        }
        it.img.x = it.px + it.offset;
        it.img.setFlipX(it.dir < 0);
        it.img.y += Math.sin(view.time * 0.7 + it.phase) * 0.15;
      }
      if (it.onGround) {
        // Stand on the seabed below where the silhouette appears now, a little deeper (it is far
        // away; the near seabed hides its foot), and never above the water line.
        // The deepest ground under its width, so on a slope neither side hangs in open water.
        it.img.y = Math.max(restingY(this.ground, view.left + sx, it.width) + 60, 50 + it.above);
      }
      // Coloured like the water where it appears now, a shade darker or paler.
      const midY = it.img.y - it.above * 0.5;
      const wy = Math.max(0, midY);
      if (it.baked) it.img.setTint(0xffffff);
      else it.img.setTint(this.lift(scaleRgb(this.atm.waterColor(view.left + sx, wy), it.shade), wy));
    }
  }

  /** Lights on far creatures (an angler's lure), at their apparent place in the world. */
  addLights(view: View, lights: LightList): void {
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i] as FarItem;
      const g = it.glow;
      if (!g || !it.img.visible) continue;
      const flip = it.img.flipX ? -1 : 1;
      const gx = it.img.x + flip * g.x * it.scale;
      const gy = it.img.y + g.y * it.scale;
      // Apparent world position of a point on a layer with scroll factor f.
      const wx = gx + view.left * (1 - it.f);
      const wy = gy + view.top * (1 - LAYERS.farParallaxY);
      const pulse = 0.85 + 0.15 * Math.sin(view.time * 2.1 + it.phase);
      lights.add(wx, wy, g.radius, g.color, g.intensity * pulse, g.halo * pulse);
    }
  }
}
