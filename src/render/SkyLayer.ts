/** Sun, clouds and pine islands on the horizon (seen from the dock and at the surface). */
import type Phaser from 'phaser';
import type { SkyDef } from '../core/world/types.ts';
import { addImage } from './art.ts';
import type { View } from './View.ts';

export class SkyLayer {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly clouds: { img: Phaser.GameObjects.Image; x: number; speed: number }[] = [];
  private readonly sun: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene, sky: SkyDef) {
    const glow = addImage(scene, 'sky/sun-glow', sky.sun.x, sky.sun.y, 1).setScrollFactor(sky.sun.parallax, 1);
    const sun = addImage(scene, 'sky/sun', sky.sun.x, sky.sun.y).setScrollFactor(sky.sun.parallax, 1);
    this.objects.push(glow, sun);
    this.sun.push(glow, sun);
    sky.clouds.forEach((c, i) => {
      const img = addImage(scene, 'sky/cloud', c.x, c.y, c.scale).setScrollFactor(c.parallax, 1).setAlpha(0.92);
      this.objects.push(img);
      this.clouds.push({ img, x: c.x, speed: 4 + (i % 3) * 2 });
    });
    for (const s of sky.islands) {
      this.objects.push(addImage(scene, s.art, s.x, 2, s.scale).setScrollFactor(s.parallax, 1));
    }
  }

  update(view: View): void {
    const visible = view.top < 0;
    for (let i = 0; i < this.objects.length; i++) (this.objects[i] as Phaser.GameObjects.Image).setVisible(visible);
    if (!visible) return;
    // At night the sun is gone and the clouds thin out (the moon and stars are in NightSky).
    for (const s of this.sun) s.setAlpha(1 - view.night);
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i] as { img: Phaser.GameObjects.Image; x: number; speed: number };
      c.img.x = c.x + ((view.time * c.speed) % 400) - 200;
      c.img.setAlpha(0.92 * (1 - 0.65 * view.night));
    }
  }
}
