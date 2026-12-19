/**
 * Bells hanging in the water (world data `bells`): the bell and its clapper, swinging. A sister
 * swimming into a bell pushes it; each ring sends rings of sound through the water. The swing is
 * the pure `src/core/bell.ts`.
 */
import type Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { createBell, pushBell, stepBell, type BellState } from '../core/bell.ts';
import type { BellDef } from '../core/world/types.ts';
import { BELL } from '../config/tuning.ts';
import { addImage } from './art.ts';
import type { View } from './View.ts';

interface Bell {
  def: BellDef;
  state: BellState;
  body: Phaser.GameObjects.Image;
  clapper: Phaser.GameObjects.Image;
}

export interface BellEvents {
  /** A sister pushed the bell (index of the sister). */
  pushed(x: number, y: number, sister: number): void;
  /** It rang (strength 0..1; small bells ring higher). */
  rang(x: number, y: number, strength: number, small: boolean): void;
}

export class BellLayer {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly bells: Bell[] = [];

  constructor(scene: Phaser.Scene, defs: readonly BellDef[], atm: Atmosphere) {
    for (const d of defs) {
      const tint = atm.tint(d.x, d.y + BELL.middle * d.scale);
      const clapper = addImage(scene, 'city/bell-clapper', d.x, d.y + BELL.clapperY * d.scale, d.scale).setTint(tint);
      const body = addImage(scene, 'city/bell', d.x, d.y, d.scale).setTint(tint);
      this.objects.push(clapper, body);
      this.bells.push({ def: d, state: createBell(), body, clapper });
    }
  }

  /** Swings the bells; sisters (xs, ys, their speeds vxs and speeds) push those they swim into. */
  update(dt: number, view: View, xs: Float64Array, ys: Float64Array, vxs: Float64Array, speeds: Float64Array, count: number, events: BellEvents): void {
    for (const b of this.bells) {
      const d = b.def;
      const st = b.state;
      const my = d.y + BELL.middle * d.scale;
      for (let i = 0; i < count; i++) {
        const dx = (xs[i] as number) - d.x;
        const dy = (ys[i] as number) - my;
        if (dx * dx + dy * dy < d.radius * d.radius && pushBell(st, vxs[i] as number, speeds[i] as number, BELL)) events.pushed(d.x, my, i);
      }
      if (stepBell(st, BELL, dt)) events.rang(d.x, my, st.strength, d.scale < 0.8);
      const on = d.x > view.left - 300 && d.x < view.left + view.width + 300;
      b.body.setVisible(on);
      b.clapper.setVisible(on);
      if (!on) continue;
      b.body.setRotation(st.angle);
      // The clapper hangs from a point inside the bell, which swings with it.
      const cy = BELL.clapperY * d.scale;
      b.clapper.setPosition(d.x - Math.sin(st.angle) * cy, d.y + Math.cos(st.angle) * cy).setRotation(st.clapper);
    }
  }

  /** How far bell `i` swings now (radians; tests). */
  angle(i: number): number {
    return this.bells[i]?.state.angle ?? 0;
  }

  /** Bells back at rest (a new dive). */
  reset(): void {
    for (const b of this.bells) Object.assign(b.state, createBell());
  }
}
