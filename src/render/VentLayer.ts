/**
 * Hot springs (world.vents): the shimmering warm column above each chimney (drawn additively over
 * the darkness, so it shows in the black trench), bubbles puffed from the chimney's mouth, and a
 * warm light at the mouth for the light pass. The chimneys themselves are props (a spring
 * can also rise from something else, such as the sunken city's fountain: its own mouth height and colour).
 */
import Phaser from 'phaser';
import type { Heightfield } from '../core/seabed.ts';
import type { VentDef } from '../core/world/types.ts';
import { VENT } from '../config/tuning.ts';
import { hex } from '../core/color.ts';
import { addImage, setArtScale } from './art.ts';
import type { Effects } from './Effects.ts';
import type { LightList } from './LightPass.ts';
import type { View } from './View.ts';

/** Height of the column art (units at scale 1) and of the chimney's mouth above its foot. */
const COLUMN_ART_H = 400;
const COLUMN_ART_W = 100;
const MOUTH = 214;

interface Spring {
  def: VentDef;
  mouthY: number;
  color: number;
  column: Phaser.GameObjects.Image;
  due: number;
  phase: number;
}

export class VentLayer {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly springs: Spring[] = [];

  constructor(scene: Phaser.Scene, vents: readonly VentDef[], sand: Heightfield) {
    vents.forEach((v, i) => {
      const foot = sand.groundY(v.x) + 14;
      const mouthY = foot - (v.mouth ?? MOUTH) * v.scale;
      const color = v.color ? hex(v.color) : VENT.glowColor;
      const column = addImage(scene, 'fx/vent-column', v.x, mouthY).setBlendMode(Phaser.BlendModes.ADD).setTint(color);
      setArtScale(column, (v.width * 0.9) / COLUMN_ART_W, (v.height - (v.mouth ?? MOUTH) * v.scale) / COLUMN_ART_H);
      column.setAlpha(VENT.columnAlpha);
      this.objects.push(column);
      this.springs.push({ def: v, mouthY, color, column, due: 0, phase: i * 1.9 });
    });
  }

  update(view: View, effects: Effects): void {
    const l = view.left - 300;
    const r = view.left + view.width + 300;
    for (const s of this.springs) {
      const on = s.def.x > l && s.def.x < r && s.mouthY - s.def.height < view.top + view.height + 200;
      s.column.setVisible(on);
      if (!on) continue;
      // The warm water shimmers.
      s.column.setAlpha(VENT.columnAlpha * (0.75 + 0.25 * Math.sin(view.time * 2.3 + s.phase)));
      s.due += VENT.bubbles * view.dt;
      while (s.due >= 1) {
        s.due -= 1;
        effects.bubble(s.def.x + (Math.random() - 0.5) * 30 * s.def.scale, s.mouthY - 6, 0.7 + Math.random() * 0.8);
      }
    }
  }

  /** The warm glow at each chimney's mouth. */
  addLights(view: View, lights: LightList): void {
    const l = view.left - 400;
    const r = view.left + view.width + 400;
    for (const s of this.springs) {
      if (s.def.x < l || s.def.x > r) continue;
      const pulse = 0.85 + 0.15 * Math.sin(view.time * 1.7 + s.phase);
      lights.add(s.def.x, s.mouthY - 20, VENT.glowRadius * s.def.scale, s.color, VENT.glowPower * pulse, VENT.glowHalo * pulse);
    }
  }
}
