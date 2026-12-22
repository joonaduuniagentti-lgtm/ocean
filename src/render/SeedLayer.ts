/**
 * The glowing seeds, their beds in the dark cave and the plants of light that grow out of them
 * (rules in src/core/seedGarden.ts). A plant shoots up, overshoots a little and sways; it lights
 * its surroundings, so the cave gets brighter with every plant.
 */
import type Phaser from 'phaser';
import { hex, mixRgb } from '../core/color.ts';
import { smoothstep } from '../core/math.ts';
import type { Seed, SeedGarden, Bed } from '../core/seedGarden.ts';
import type { CaveBedDef, CaveDef } from '../core/world/types.ts';
import { SEEDS } from '../config/tuning.ts';
import { makeDetail, makeImage, setArtScale, syncDetail } from './art.ts';
import type { LightList } from './LightPass.ts';
import type { View } from './View.ts';

const GOLD = 0xffd45a;

interface Plant {
  def: CaveBedDef;
  img: Phaser.GameObjects.Image;
  detail: Phaser.GameObjects.Image;
  color: number;
}

export class SeedLayer {
  /** Beds and plants, before the front rock. */
  readonly beds: Phaser.GameObjects.Image[] = [];
  /** The seeds, in front of the sisters. */
  readonly seeds: Phaser.GameObjects.Image[] = [];
  private readonly plants: Plant[] = [];
  private readonly colors: number[];
  /** The dark cave. */
  private readonly room: CaveDef['rooms'][number] | undefined;

  constructor(scene: Phaser.Scene, def: CaveDef, private readonly garden: SeedGarden, ground: number) {
    this.room = def.rooms.find((q) => q.id === def.dark);
    garden.beds.forEach((b, i) => {
      const d = def.beds[i] as CaveBedDef;
      const img = makeImage(scene, d.art, b.x, b.y + 4).setTint(hex(d.color)).setVisible(false);
      const detail = makeDetail(scene, img).setTint(hex(d.color2));
      this.plants.push({ def: d, img, detail, color: hex(d.color2) });
      const bed = makeImage(scene, 'cave/bed', b.x, b.y + 6, d.golden ? 1.35 : 1).setTint(d.golden ? mixRgb(GOLD, ground, 0.35) : ground);
      this.beds.push(img, detail, bed);
    });
    this.colors = garden.seeds.map((s, i) => (s.golden ? GOLD : hex(def.seeds[i]?.color ?? '#FFFFFF')));
    for (const c of this.colors) this.seeds.push(makeImage(scene, 'cave/seed', 0, 0).setTint(mixRgb(c, 0xffffff, 0.35)));
  }

  update(view: View): void {
    const t = view.time;
    for (let i = 0; i < this.plants.length; i++) {
      const b = this.garden.beds[i] as Bed;
      const p = this.plants[i] as Plant;
      const on = b.grown > 0;
      p.img.setVisible(on);
      p.detail.setVisible(on);
      if (!on) continue;
      // Up it shoots, a little too far, and settles.
      const u = b.grown;
      const h = u >= 1 ? 1 : 1 - (1 - u) ** 2.4 * Math.cos(u * 9);
      const w = smoothstep(0, 0.8, u);
      setArtScale(p.img, p.def.scale * (0.25 + 0.75 * w), p.def.scale * Math.max(0.02, h));
      p.img.setRotation(Math.sin(t * 0.9 + i * 1.7) * 0.035 + (1 - u) * Math.sin(u * 14) * 0.12);
      syncDetail(p.img, p.detail);
      p.detail.setTint(mixRgb(p.color, 0xffffff, 0.12 + 0.12 * Math.sin(t * 1.6 + i * 2)));
    }
    for (let i = 0; i < this.seeds.length; i++) {
      const s = this.garden.seeds[i] as Seed;
      const img = this.seeds[i] as Phaser.GameObjects.Image;
      const on = s.phase === 'waiting' || s.phase === 'carried' || s.phase === 'flying';
      img.setVisible(on);
      if (!on) continue;
      const bob = s.phase === 'waiting' ? Math.sin(t * 1.8 + i * 1.3) * 7 : 0;
      img.setPosition(s.x, s.y + bob).setRotation(Math.sin(t * 1.4 + i) * 0.22);
      setArtScale(img, s.golden ? 1.25 : 0.95);
    }
  }

  addLights(view: View, lights: LightList): void {
    const l = view.left - 700;
    const r = view.left + view.width + 700;
    // Seeds in a row lie close together: they share their light, or it would hide the sisters.
    const share = 1 / Math.sqrt(Math.max(1, this.garden.carried));
    for (let i = 0; i < this.seeds.length; i++) {
      const s = this.garden.seeds[i] as Seed;
      if (s.phase === 'away' || s.phase === 'planted' || s.x < l || s.x > r) continue;
      const k = s.phase === 'carried' ? share : 1;
      lights.add(s.x, s.y, s.golden ? 180 : 135, this.colors[i] as number, SEEDS.seedPower * k, (SEEDS.seedHalo + 0.08 * Math.sin(view.time * 3 + i)) * k);
    }
    const room = this.room;
    if (!room || room.x + room.rx < l || room.x - room.rx > r) return;
    for (let i = 0; i < this.plants.length; i++) {
      const b = this.garden.beds[i] as Bed;
      const p = this.plants[i] as Plant;
      if (b.grown <= 0) {
        // An empty bed glimmers in the colour of what will grow there.
        lights.add(b.x, b.y - 26, p.def.golden ? 150 : 110, p.color, SEEDS.bedGlow, SEEDS.bedGlow * (0.75 + 0.25 * Math.sin(view.time * 1.6 + i * 1.3)));
        continue;
      }
      const g = smoothstep(0, 1, b.grown);
      const k = p.def.golden ? 1.5 : 1;
      lights.add(b.x, b.y - 190 * p.def.scale, SEEDS.lightRadius * k * (0.3 + 0.7 * g), mixRgb(p.color, 0xffffff, 0.35), SEEDS.lightPower * g, 0.16 * g);
    }
    // All of them together light up the whole room.
    const all = this.garden.light;
    if (all > 0) lights.add(room.x, room.y, room.rx * 1.35, 0xe8f4ff, SEEDS.roomPower * all * all, 0, room.ry / room.rx + 0.35);
  }
}
