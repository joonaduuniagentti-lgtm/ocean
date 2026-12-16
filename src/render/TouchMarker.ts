/** The ring under the steering finger and a dotted line to the lead swimmer's hand. */
import type Phaser from 'phaser';
import { damp } from '../core/math.ts';
import { addImage } from './art.ts';

const DOTS = 14;

export class TouchMarker {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly ring: Phaser.GameObjects.Image;
  private readonly dots: Phaser.GameObjects.Image[] = [];
  private alpha = 0;

  constructor(scene: Phaser.Scene) {
    this.ring = addImage(scene, 'fx/ring');
    this.objects.push(this.ring);
    for (let i = 0; i < DOTS; i++) {
      const d = addImage(scene, 'fx/dot');
      this.dots.push(d);
      this.objects.push(d);
    }
  }

  update(active: boolean, tx: number, ty: number, fromX: number, fromY: number, dt: number, time: number): void {
    this.alpha = damp(this.alpha, active ? 0.9 : 0, active ? 14 : 6, dt);
    const on = this.alpha > 0.02;
    for (const o of this.objects) o.setVisible(on);
    if (!on) return;
    if (active) this.ring.setPosition(tx, ty);
    this.ring.setAlpha(this.alpha);
    const dx = this.ring.x - fromX;
    const dy = this.ring.y - fromY;
    const d = Math.hypot(dx, dy);
    // Dots fill the gap between the hand and the ring's edge, drifting toward the ring.
    const gap = Math.max(0, d - 46);
    const step = Math.max(12, gap / DOTS);
    const flow = (time * 30) % step;
    for (let i = 0; i < DOTS; i++) {
      const dot = this.dots[i] as Phaser.GameObjects.Image;
      const along = 10 + i * step + flow;
      const show = along < gap;
      dot.setVisible(show);
      if (!show) continue;
      const f = along / d;
      dot.setPosition(fromX + dx * f, fromY + dy * f);
      dot.setAlpha(this.alpha * 0.85);
    }
  }
}
