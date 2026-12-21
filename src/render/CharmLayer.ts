/**
 * Magic shells (world.charms): a glowing shell that changes the sisters into mermaids when they
 * touch it (the rules are the pure src/core/magic.ts). Drawn in the play layer behind the
 * swimmers; it breathes with light, and a few glints rise from it so it calls them over.
 */
import type Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { hex } from '../core/color.ts';
import type { Heightfield } from '../core/seabed.ts';
import type { CharmDef } from '../core/world/types.ts';
import { CHARM_FX } from '../config/tuning.ts';
import { addImage, setArtScale } from './art.ts';
import type { Effects } from './Effects.ts';
import type { LightList } from './LightPass.ts';
import type { TouchPoints } from './TunnelLayer.ts';
import type { View } from './View.ts';

interface Charm {
  def: CharmDef;
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  hy: number;
  glow: number;
  due: number;
}

export class CharmLayer {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly charms: Charm[] = [];

  constructor(scene: Phaser.Scene, defs: readonly CharmDef[], ground: Heightfield, atm: Atmosphere) {
    for (const d of defs) {
      const y = d.y === 'seabed' ? ground.groundY(d.x) - (d.lift ?? 0) : d.y;
      const img = addImage(scene, d.art, d.x, y, d.scale).setTint(atm.tint(d.x, y - 40));
      this.objects.push(img);
      this.charms.push({ def: d, img, x: d.x, y, hy: y - d.heartY * d.scale, glow: hex(d.glow), due: 0 });
    }
  }

  /** A body touches a charm, or everyone is clear of all of them (`away` times the radius). */
  touch(b: TouchPoints, away: number): { touching: boolean; away: boolean } {
    const out = this.out;
    out.touching = false;
    out.away = true;
    for (const c of this.charms) {
      const r = c.def.radius;
      for (let i = 0; i < b.count; i++) {
        const d = Math.hypot((b.xs[i] as number) - c.x, (b.ys[i] as number) - c.hy) - (b.rs[i] as number);
        if (d < r) out.touching = true;
        if (d < r * away) out.away = false;
      }
    }
    return out;
  }

  private readonly out = { touching: false, away: true };

  update(view: View, effects: Effects): void {
    for (const c of this.charms) {
      const near = Math.abs(c.x - (view.left + view.width / 2)) < view.width / 2 + 200;
      if (!near) continue;
      const breath = 1 + 0.025 * Math.sin(view.time * CHARM_FX.breath);
      setArtScale(c.img, c.def.scale * breath, c.def.scale / breath);
      c.due += view.dt * CHARM_FX.glints;
      if (c.due >= 1) {
        c.due -= 1;
        effects.sparkle(c.x + (Math.random() - 0.5) * 120 * c.def.scale, c.hy - Math.random() * 60, 1);
      }
    }
  }

  addLights(view: View, lights: LightList): void {
    for (const c of this.charms) {
      if (Math.abs(c.x - (view.left + view.width / 2)) > view.width / 2 + 400) continue;
      const k = 0.8 + 0.2 * Math.sin(view.time * CHARM_FX.breath);
      lights.add(c.x, c.hy, CHARM_FX.glowRadius * c.def.scale, c.glow, CHARM_FX.glowPower * k, CHARM_FX.glowHalo * k);
    }
  }
}
