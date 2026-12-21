/**
 * Things to find in the world (world data `finds`): a chest that opens with a sparkle when a
 * sister swims close, its treasure glowing in the dark. A chest opens by its lid turning, or by
 * jumping open into a second picture of itself; rays of light may burst out behind it. Drawn in
 * the play layer behind the swimmers; the opening logic is the pure `src/core/find.ts`.
 */
import Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { hex, mixRgb } from '../core/color.ts';
import { createFind, stepFind, type FindParams, type FindState } from '../core/find.ts';
import { clamp01, smoothstep } from '../core/math.ts';
import type { Heightfield } from '../core/seabed.ts';
import type { FindDef } from '../core/world/types.ts';
import { FIND } from '../config/tuning.ts';
import { addImage, setArtScale } from './art.ts';
import type { LightList } from './LightPass.ts';

interface Find {
  def: FindDef;
  params: FindParams;
  state: FindState;
  body: Phaser.GameObjects.Image;
  lid: Phaser.GameObjects.Image | null;
  treasure: Phaser.GameObjects.Image | null;
  rays: Phaser.GameObjects.Image | null;
  x: number;
  y: number;
  glow: number;
  time: number;
}

export interface FindEvents {
  /** It starts to open: its middle, its glow and which one it is. */
  found(x: number, y: number, color: number, index: number): void;
}

/** A chest that jumps open: how far along it changes into its open picture. */
const SWAP_AT = 0.3;

export class FindLayer {
  readonly objects: Phaser.GameObjects.Image[] = [];
  private readonly finds: Find[] = [];

  constructor(scene: Phaser.Scene, defs: readonly FindDef[], ground: Heightfield, atm: Atmosphere) {
    // All the rays behind all the chests.
    const rays = defs.map((d) => (d.rays ? addImage(scene, 'fx/rays', d.x, 0, d.scale).setVisible(false).setBlendMode(Phaser.BlendModes.ADD).setTint(mixRgb(hex(d.glow), 0xfff2c0, 0.4)) : null));
    for (const r of rays) if (r) this.objects.push(r);
    defs.forEach((d, i) => {
      const y = d.y === 'seabed' ? ground.groundY(d.x) - (d.lift ?? 0) : d.y;
      const tint = atm.tint(d.x, y - 30);
      const l = d.lid;
      const treasure = l ? addImage(scene, l.treasure, d.x, y + l.treasureY * d.scale, d.scale).setVisible(false).setTint(tint) : null;
      const body = addImage(scene, d.art, d.x, y, d.scale).setTint(tint);
      const lid = l ? addImage(scene, l.art, d.x + l.x * d.scale, y + l.y * d.scale, d.scale).setTint(tint) : null;
      for (const o of [treasure, body, lid]) if (o) this.objects.push(o);
      const ray = rays[i] ?? null;
      ray?.setPosition(d.x, y - 62 * d.scale);
      this.finds.push({ def: d, params: d.closeAfter === undefined ? FIND : { ...FIND, closeAfter: d.closeAfter }, state: createFind(), body, lid, treasure, rays: ray, x: d.x, y, glow: hex(d.glow), time: i * 1.3 });
    });
  }

  /** Opens finds near the sisters (xs/ys, count) and closes them again after a while. */
  update(dt: number, xs: Float64Array, ys: Float64Array, count: number, events: FindEvents): void {
    const share = 0.45 + 0.55 * this.share();
    for (let n = 0; n < this.finds.length; n++) {
      const f = this.finds[n] as Find;
      const d = f.def;
      const r = d.radius;
      let near = false;
      for (let i = 0; i < count; i++) {
        const dx = (xs[i] as number) - f.x;
        const dy = (ys[i] as number) - (f.y - 20);
        if (dx * dx + dy * dy < r * r) near = true;
      }
      if (stepFind(f.state, near, f.params, dt)) events.found(f.x, f.y - 30 * d.scale, f.glow, n);
      const u = f.state.open;
      if (f.lid && f.treasure && d.lid) {
        const e = 1 - (1 - u) * (1 - u);
        f.lid.setRotation(d.lid.open * e);
        const pop = clamp01((u - 0.35) / 0.65);
        f.treasure.setVisible(pop > 0.01);
        setArtScale(f.treasure, d.scale * (0.6 + 0.4 * backOut(pop)));
      } else if (d.openArt) {
        // It crouches, jumps open and settles.
        const open = u >= SWAP_AT;
        const frame = open ? d.openArt : d.art;
        if (f.body.frame.name !== frame) {
          f.body.setFrame(frame);
          f.body.setOrigin(f.body.frame.pivotX, f.body.frame.pivotY);
        }
        const k = open ? 0.72 + 0.28 * backOut((u - SWAP_AT) / (1 - SWAP_AT)) : 1 - 0.2 * Math.sin((u / SWAP_AT) * Math.PI);
        setArtScale(f.body, d.scale * (2 - k), d.scale * k);
      }
      if (f.rays) {
        f.time += dt;
        const w = smoothstep(SWAP_AT, 1, u);
        f.rays.setVisible(w > 0.01);
        if (w > 0.01) {
          f.rays.setRotation(f.time * 0.35).setAlpha(w * share * (0.62 + 0.16 * Math.sin(f.time * 2.3)));
          setArtScale(f.rays, d.scale * (0.35 + 0.6 * backOut(w)));
        }
      }
    }
  }

  /** The treasure glows while the chest is open. */
  addLights(lights: LightList): void {
    const k = this.share();
    for (const f of this.finds) {
      const u = f.state.open;
      if (u <= 0.02) continue;
      lights.add(f.x, f.y - 46 * f.def.scale, FIND.glowRadius * f.def.scale, f.glow, FIND.glowPower * u * k, FIND.glowHalo * u * k);
    }
  }

  /** Many chests open side by side share the light, so together they shine without washing each other out. */
  private share(): number {
    let n = 0;
    for (const f of this.finds) n += f.state.open;
    return n <= 2 ? 1 : Math.sqrt(2 / n);
  }

  /** A point over an open chest, picked by `pick` (0..1), or false when none is open. */
  openSpot(pick: number, out: { x: number; y: number }): boolean {
    let n = 0;
    for (const f of this.finds) if (f.state.open > 0.6) n++;
    if (n === 0) return false;
    let k = Math.floor(pick * n);
    for (const f of this.finds) {
      if (f.state.open <= 0.6 || k-- > 0) continue;
      out.x = f.x;
      out.y = f.y - 64 * f.def.scale;
      return true;
    }
    return false;
  }

  /** How many are open, and how many there are. */
  get opened(): number {
    let n = 0;
    for (const f of this.finds) if (f.state.opening) n++;
    return n;
  }

  get count(): number {
    return this.finds.length;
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
