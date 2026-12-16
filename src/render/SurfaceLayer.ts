/** The bright rippled band at the water surface, drifting slowly, with glinting sparkles. */
import type Phaser from 'phaser';
import { hash01 } from '../core/rng.ts';
import { SURFACE } from '../config/tuning.ts';
import { addImage, setArtScale } from './art.ts';
import type { View } from './View.ts';

const TILE = 160;
const TILES = 16;
const SPARKLES = 22;

export class SurfaceLayer {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly tiles: Phaser.GameObjects.Image[] = [];
  private readonly sparkles: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene) {
    for (let i = 0; i < TILES; i++) {
      const img = addImage(scene, 'fx/surface').setOrigin(0, 0).setTint(0xe9feff).setAlpha(0.88);
      this.tiles.push(img);
      this.objects.push(img);
    }
    for (let i = 0; i < SPARKLES; i++) {
      const img = addImage(scene, 'fx/sparkle').setOrigin(0, 0.5);
      this.sparkles.push(img);
      this.objects.push(img);
    }
  }

  update(view: View): void {
    const visible = view.top < 40 && view.top + view.height > -20;
    if (!visible) {
      for (let i = 0; i < this.objects.length; i++) (this.objects[i] as Phaser.GameObjects.Image).setVisible(false);
      return;
    }
    const drift = (view.time * SURFACE.shimmerSpeed) % TILE;
    const start = Math.floor((view.left - TILE) / TILE) * TILE + drift;
    const bob = Math.sin(view.time * 1.7) * 1.5;
    for (let i = 0; i < this.tiles.length; i++) {
      const t = this.tiles[i] as Phaser.GameObjects.Image;
      const x = start + i * TILE;
      const on = x < view.left + view.width + TILE;
      t.setVisible(on);
      if (on) t.setPosition(x, -3 + bob);
    }
    // Sparkles: each lives in a slot for a few seconds, then moves to a new random place.
    const span = view.width + 200;
    for (let i = 0; i < this.sparkles.length; i++) {
      const s = this.sparkles[i] as Phaser.GameObjects.Image;
      const life = 2.6 + hash01(i, 5) * 1.6;
      const tt = view.time + hash01(i, 9) * life;
      const cycle = Math.floor(tt / life);
      const u = (tt % life) / life;
      const x = view.left - 100 + hash01(cycle * 31 + i, 3) * span;
      s.setVisible(true);
      s.setPosition(x, 3 + hash01(cycle * 17 + i, 4) * 8 + bob);
      setArtScale(s, 0.5 + hash01(cycle + i * 7, 6) * 1.0, 1);
      s.setAlpha(Math.sin(u * Math.PI) * 0.9);
    }
  }
}
