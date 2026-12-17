/**
 * Render layer 3: slanted light rays from the surface in the lit zones. A small pool of soft
 * ray sprites is laid out in slots along the surface and gently pulses; strength follows the
 * zone, and the rays fade with depth through their texture.
 */
import Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { hash01 } from '../core/rng.ts';
import { LAYERS, NIGHT } from '../config/tuning.ts';
import { addImage, setArtScale } from './art.ts';
import type { View } from './View.ts';

const POOL = 12;

export class RaysLayer {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private count = POOL;

  constructor(
    scene: Phaser.Scene,
    private readonly atm: Atmosphere,
  ) {
    for (let i = 0; i < POOL; i++) {
      const img = addImage(scene, 'fx/ray').setScrollFactor(LAYERS.raysParallax, 1);
      img.setBlendMode(Phaser.BlendModes.ADD);
      this.objects.push(img);
    }
  }

  /** Number of rays drawn (quality tiers lower it). */
  setCount(n: number): void {
    this.count = Math.max(0, Math.min(POOL, n));
  }

  update(view: View): void {
    const f = LAYERS.raysParallax;
    const spacing = LAYERS.raySpacing * (POOL / Math.max(1, this.count));
    const reach = LAYERS.rayLength;
    const showAny = view.top < reach;
    // Slots in parallax space covering the view.
    const pLeft = view.left * f - 300;
    const first = Math.floor(pLeft / spacing);
    for (let i = 0; i < POOL; i++) {
      const img = this.objects[i] as Phaser.GameObjects.Image;
      if (!showAny || i >= this.count) {
        img.setVisible(false);
        continue;
      }
      const slot = first + i;
      const px = slot * spacing + hash01(slot, 7) * spacing * 0.6;
      const worldX = px + view.left * (1 - f);
      const strength = this.atm.rays(worldX, 200);
      if (strength < 0.02) {
        img.setVisible(false);
        continue;
      }
      const w = 0.6 + hash01(slot, 11) * 0.9;
      const len = (0.8 + hash01(slot, 13) * 0.5) * (reach / 600);
      const pulse = 0.75 + 0.25 * Math.sin(view.time * LAYERS.rayPulseRate * Math.PI * 2 + slot * 1.7);
      img.setVisible(true);
      img.setPosition(px, 0);
      setArtScale(img, w, len);
      // At night only faint moonbeams.
      img.setAlpha((0.1 + hash01(slot, 17) * 0.12) * strength * pulse * (1 - (1 - NIGHT.rays) * view.night));
    }
  }
}
