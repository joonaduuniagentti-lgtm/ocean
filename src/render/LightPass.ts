/**
 * Render layer 6 hook: darkness and lights (headlamp beams, glowing creatures). Stage 5 fills
 * this in with a single reduced-resolution render target that runs only in twilight and dark
 * water (DESIGN §10, §12). Until then it draws nothing; the scene already calls it in the right
 * place in the layer order and gives it what it will need.
 */
import type Phaser from 'phaser';
import type { View } from './View.ts';

export interface LightSource {
  x: number;
  y: number;
  /** Beam direction in radians, or NaN for a round glow. */
  angle: number;
  radius: number;
  color: number;
}

export interface LightPass {
  /** The display objects this pass adds (empty until stage 5). */
  readonly objects: Phaser.GameObjects.GameObject[];
  /** How dark the view is, 0 (daylight) .. 1 (trench), from the atmosphere. */
  update(view: View, darkness: number, lights: readonly LightSource[]): void;
}

export class NoLightPass implements LightPass {
  readonly objects: Phaser.GameObjects.GameObject[] = [];
  update(): void {}
}
