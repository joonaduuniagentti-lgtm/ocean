/**
 * Things to find in the world (world data `finds`): a chest that opens with a sparkle when a
 * sister swims close, its treasure glowing in the dark. Drawn in the play layer behind the
 * swimmers; the opening logic is the pure `src/core/find.ts`.
 */
import type Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { hex } from '../core/color.ts';
import { createFind, stepFind, type FindState } from '../core/find.ts';
import { clamp01 } from '../core/math.ts';
import type { Heightfield } from '../core/seabed.ts';
import type { FindDef } from '../core/world/types.ts';
import { FIND } from '../config/tuning.ts';
import { addImage, setArtScale } from './art.ts';
import type { LightList } from './LightPass.ts';

interface Find {
  def: FindDef;
  state: FindState;
  body: Phaser.GameObjects.Image;
  lid: Phaser.GameObjects.Image;
  treasure: Phaser.GameObjects.Image;
  x: number;
  y: number;
  glow: number;
}

export interface FindEvents {
  found(x: number, y: number): void;
}

export class FindLayer {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly finds: Find[] = [];

  constructor(scene: Phaser.Scene, defs: readonly FindDef[], ground: Heightfield, atm: Atmosphere) {
    for (const d of defs) {
      const y = d.y === 'seabed' ? ground.groundY(d.x) - (d.lift ?? 0) : d.y;
      const tint = atm.tint(d.x, y - 30);
      const treasure = addImage(scene, d.treasure, d.x, y + d.treasureY * d.scale, d.scale).setVisible(false).setTint(tint);
      const body = addImage(scene, d.art, d.x, y, d.scale).setTint(tint);
      const lid = addImage(scene, d.lid, d.x + d.lidX * d.scale, y + d.lidY * d.scale, d.scale).setTint(tint);
      this.objects.push(treasure, body, lid);
      this.finds.push({ def: d, state: createFind(), body, lid, treasure, x: d.x, y, glow: hex(d.glow) });
    }
  }

  /** Opens finds near the sisters (xs/ys, count) and closes them again after a while. */
  update(dt: number, xs: Float64Array, ys: Float64Array, count: number, events: FindEvents): void {
    for (const f of this.finds) {
      const r = f.def.radius;
      let near = false;
      for (let i = 0; i < count; i++) {
        const dx = (xs[i] as number) - f.x;
        const dy = (ys[i] as number) - (f.y - 20);
        if (dx * dx + dy * dy < r * r) near = true;
      }
      if (stepFind(f.state, near, FIND, dt)) events.found(f.x, f.y - 30 * f.def.scale);
      const u = f.state.open;
      const e = 1 - (1 - u) * (1 - u);
      f.lid.setRotation(f.def.lidOpen * e);
      const pop = clamp01((u - 0.35) / 0.65);
      f.treasure.setVisible(pop > 0.01);
      setArtScale(f.treasure, f.def.scale * (0.6 + 0.4 * backOut(pop)));
    }
  }

  /** The treasure glows while the chest is open. */
  addLights(lights: LightList): void {
    for (const f of this.finds) {
      const u = f.state.open;
      if (u <= 0.02) continue;
      lights.add(f.x, f.y + f.def.treasureY * f.def.scale, FIND.glowRadius * f.def.scale, f.glow, FIND.glowPower * u, FIND.glowHalo * u);
    }
  }

  /** Reset (back to the dock): everything closed. */
  reset(): void {
    for (const f of this.finds) {
      f.state.open = 0;
      f.state.opening = false;
      f.state.away = 99;
    }
  }
}

function backOut(t: number): number {
  const u = clamp01(t);
  const s = 1.7;
  return 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2;
}
