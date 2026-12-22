/**
 * Everything drawn in the caves (world.cave): the walls of rock (CaveRock), dripstone, crystals
 * and glowing plants standing on them, beams of daylight, ceilings of glow worms,
 * the paintings, the key and the round door, and the treasure behind it. Built the first time the
 * sisters come here (while the screen is dark), hidden while they are in the sea.
 */
import Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { CAVE_CELL, type CaveShape } from '../core/cave.ts';
import type { CaveDoor } from '../core/caveDoor.ts';
import { crystalNote } from '../core/chime.ts';
import { hex, mixRgb } from '../core/color.ts';
import { flattenPath } from '../core/linePath.ts';
import { clamp, clamp01, damp, smoothstep } from '../core/math.ts';
import { hash01 } from '../core/rng.ts';
import type { Heightfield } from '../core/seabed.ts';
import type { CaveDecorDef, CaveDef } from '../core/world/types.ts';
import { CAVE_FX, CHIME } from '../config/tuning.ts';
import { PAINTINGS } from '../data/cavePaintings.ts';
import { ATLAS, DETAIL, artScale, makeDetail, makeImage, setArtScale } from './art.ts';
import { CaveLooks, paintCave, type CaveMaps } from './caveColors.ts';
import type { Field } from './caveMesh.ts';
import { CaveRock } from './CaveRock.ts';
import { ChimeSet, type ChimeEvents, type TouchPoints } from './ChimeSet.ts';
import type { Effects } from './Effects.ts';
import { FindLayer } from './FindLayer.ts';
import type { LightList } from './LightPass.ts';
import { PaintingLayer } from './PaintingLayer.ts';
import { SeedLayer } from './SeedLayer.ts';
import { ShadowWall } from './ShadowWall.ts';
import type { SeedGarden } from '../core/seedGarden.ts';
import type { BurrowLayer } from './BurrowLayer.ts';
import type { View } from './View.ts';

interface Thing {
  img: Phaser.GameObjects.Image;
  detail: Phaser.GameObjects.Image | null;
  x: number;
  y: number;
  r: number;
}

interface Glow {
  x: number;
  y: number;
  color: number;
  radius: number;
  power: number;
  phase: number;
  ring: number;
  /** A plant that wakes up when a sister passes: how awake it is, and for how much longer. */
  wake: { w: number; left: number; detail: Phaser.GameObjects.Image; dim: number; bright: number } | null;
}

interface Heap {
  x: number;
  y: number;
  r: number;
  cool: number;
}

const TWINKLE = 4;
/** The columns' art is this high. */
const COLUMN_HEIGHT = 900;
/** Half the width a thing stands on, as a share of its picture's width (0.42 for anything else). */
const FEET: Readonly<Record<string, number>> = { crystal: 0.2, bulb: 0.14, fern: 0.05, shroom: 0.3, column: 0.5, 'key-stand': 0.42, vase: 0.2 };

export class CaveLayer {
  /** Behind the headlamps' cones: water, the walls further back, paintings, beams of light. */
  readonly behind: Phaser.GameObjects.GameObject[] = [];
  /** The play layer behind the creatures. */
  readonly play: Phaser.GameObjects.GameObject[] = [];
  /** After the light map: glow worms and glowing paint. */
  readonly glowing: Phaser.GameObjects.GameObject[] = [];
  /** In front of the sisters: the key they carry, the door's wish. */
  readonly over: Phaser.GameObjects.GameObject[] = [];
  readonly maps: CaveMaps;
  readonly rock: CaveRock;
  readonly paintings: PaintingLayer;
  readonly finds: FindLayer;
  readonly chimes = new ChimeSet();
  readonly seeds: SeedLayer;
  readonly shadows: ShadowWall;
  private readonly things: Thing[] = [];
  private readonly glows: Glow[] = [];
  private readonly shafts: { img: Phaser.GameObjects.Image; alpha: number; phase: number; x: number; r: number }[] = [];
  private readonly stars: Phaser.GameObjects.Graphics[] = [];
  private readonly heaps: Heap[] = [];
  private readonly door: Phaser.GameObjects.Image;
  private readonly key: Phaser.GameObjects.Image;
  private readonly wish: Phaser.GameObjects.Container;
  /** Things left out because the rock there is too steep to stand on (for checking the layout). */
  readonly left: string[] = [];
  private wishPop = 0;
  private bubbleDue = 0;
  private goldDue = 0;
  private chestDue = 0;
  /** Seconds of coins still to sink from the roof. */
  rain = 0;
  private rainDue = 0;
  private readonly spot = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene, private readonly def: CaveDef, private readonly shape: CaveShape, ground: Heightfield, atm: Atmosphere, garden: SeedGarden, burrows: (rockAt: (x: number, y: number) => number) => BurrowLayer) {
    this.maps = paintCave(def, shape);
    const rock = new CaveRock(scene, def, shape, this.maps);
    this.rock = rock;
    const looks = new CaveLooks(def);
    const front: Field = { ...rock.midField, v: shape.grid };
    const far: Phaser.GameObjects.Image[] = [];
    const back: Phaser.GameObjects.Image[] = [];
    const near: Phaser.GameObjects.Image[] = [];
    const before: Phaser.GameObjects.Image[] = [];
    for (const d of def.decor) {
      const haze = d.haze ?? 0;
      this.place(scene, d, haze > 0.55 ? rock.farField : haze > 0 ? rock.midField : front, haze > 0.55 ? far : haze > 0 ? back : d.front ? before : near, looks);
    }
    const beams: Phaser.GameObjects.Image[] = [];
    def.shafts.forEach((s, i) => {
      const img = makeImage(scene, 'cave/shaft', s.x, s.y).setBlendMode(Phaser.BlendModes.ADD).setTint(hex(s.color));
      setArtScale(img, (s.w0 + s.w1) / 300, s.length / 600);
      img.setRotation((s.angle * Math.PI) / 180);
      beams.push(img);
      this.shafts.push({ img, alpha: s.alpha, phase: i * 1.7, x: s.x, r: s.length });
    });
    this.paintings = new PaintingLayer(scene, def.paintings, PAINTINGS);
    this.shadows = new ShadowWall(scene, def.shadow);
    // Dripstone's colour (its masks are a mid grey), for the beds and the burrows' boulders.
    const stone = (x: number, y: number): number => {
      const c = looks.color(x, y, (l) => mixRgb(hex(l.rock), hex(l.edge), 0.36));
      const k = (v: number): number => Math.min(255, Math.round((v * 255) / 160));
      return (k((c >> 16) & 255) << 16) | (k((c >> 8) & 255) << 8) | k(c & 255);
    };
    const dark = def.rooms.find((r) => r.id === def.dark);
    this.seeds = new SeedLayer(scene, def, garden, dark ? stone(dark.x, dark.y) : 0xffffff);
    const burrow = burrows(stone);
    this.behind.push(rock.water, ...far, ...rock.far, ...back, ...rock.mid, ...this.shadows.objects, ...this.paintings.walls, ...beams);

    // The round door rolls up into the rock over the passage; its ring of stones stands behind it.
    const ring = makeImage(scene, 'cave/door-ring', def.door.x, def.door.y).setTint(0xd8d2f0);
    this.door = makeImage(scene, 'cave/door', def.door.x, def.door.y);
    this.play.push(ring);
    this.things.push({ img: ring, detail: null, x: ring.x, y: ring.y, r: 340 }, { img: this.door, detail: null, x: ring.x, y: ring.y, r: 900 });
    // The treasure's chests stand on the vault's floor: their places are absolute.
    this.finds = new FindLayer(scene, def.finds.map((f) => ({ ...f, y: this.floorOf(front, f.x, f.y as number) + 6 - (f.lift ?? 0) })), ground, atm);
    this.play.push(...near, ...burrow.mouths, ...this.seeds.beds, ...this.finds.objects, ...before, this.door, ...rock.front, ...burrow.inside, ...this.fossils(scene, looks));
    for (const h of def.heaps) this.heaps.push({ ...h, cool: 0 });

    for (let k = 0; k < TWINKLE; k++) this.stars.push(scene.make.graphics({}, false));
    this.buildStars(front);
    this.glowing.push(...this.stars, ...this.paintings.glows);

    this.key = makeImage(scene, 'cave/key', def.key.x, def.key.y);
    this.wish = scene.make.container({ x: def.door.x - 210, y: def.door.y - 120 }, false);
    this.wish.add(makeImage(scene, 'npc/bubble').setScale(artScale('npc/bubble') * 0.62));
    this.wish.add(makeImage(scene, 'cave/key', 0, -62, 0.62).setRotation(-0.35));
    this.over.push(...this.seeds.seeds, this.wish, this.key);
  }

  /** Old shells and fish bones in the rock near the caves' walls, faint, never close to each other. */
  private fossils(scene: Phaser.Scene, looks: CaveLooks): Phaser.GameObjects.Image[] {
    const out: Phaser.GameObjects.Image[] = [];
    const def = this.def;
    for (let i = 0; i < 2600 && out.length < 60; i++) {
      const x = def.x0 + (def.x1 - def.x0) * hash01(i, 81);
      const y = def.y0 + (def.y1 - def.y0) * hash01(i, 82);
      const d = this.shape.rockAt(x, y);
      if (d > -92 || d < -190 || out.some((o) => Math.hypot(o.x - x, o.y - y) < 620)) continue;
      const img = makeImage(scene, `cave/fossil-${'abc'[Math.floor(hash01(i, 83) * 3)] as string}`, x, y).setRotation((hash01(i, 84) - 0.5) * 2.4);
      setArtScale(img, (0.62 + hash01(i, 85) * 0.35) * (hash01(i, 86) < 0.5 ? -1 : 1), 0.62 + hash01(i, 85) * 0.35);
      img.setTint(looks.color(x, y, (l) => mixRgb(hex(l.rock), hex(l.edge), 0.42))).setAlpha(0.5);
      out.push(img);
      this.things.push({ img, detail: null, x, y, r: 110 });
    }
    return out;
  }

  private sample(f: Field, x: number, y: number): number {
    const gx = clamp((x - f.x0) / CAVE_CELL, 0, f.cols - 1.001);
    const gy = clamp((y - f.y0) / CAVE_CELL, 0, f.rows - 1.001);
    const c = Math.floor(gx);
    const r = Math.floor(gy);
    const i = r * f.cols + c;
    const v = f.v;
    const a = (v[i] as number) + ((v[i + 1] as number) - (v[i] as number)) * (gx - c);
    const b = (v[i + f.cols] as number) + ((v[i + f.cols + 1] as number) - (v[i + f.cols] as number)) * (gx - c);
    return a + (b - a) * (gy - r);
  }

  /** The floor (dir 1) or roof (dir -1) of one of the walls, seen from a point in the water. */
  private floorOf(f: Field, x: number, y: number, dir: 1 | -1 = 1): number {
    let p = y;
    for (let i = 0; i < 400; i++) {
      if (this.sample(f, x, p) <= 0) return p;
      p += dir * 6;
    }
    return p;
  }

  /** The edge of a wall beside a known spot of it: on into the water's far side, or back out of the rock. */
  private edgeNear(f: Field, x: number, y: number, dir: 1 | -1): number {
    if (this.sample(f, x, y) > 0) return this.floorOf(f, x, y, dir);
    let p = y;
    for (let i = 0; i < 200 && this.sample(f, x, p) <= 0; i++) p -= dir * 6;
    return p;
  }

  private place(scene: Phaser.Scene, d: CaveDecorDef, f: Field, out: Phaser.GameObjects.Image[], looks: CaveLooks): void {
    const roof = d.on === 'roof';
    const dir = roof ? -1 : 1;
    // Nothing to stand on where the point itself is inside the wall.
    if (this.sample(f, d.x, d.y) <= 0) return;
    const y = this.floorOf(f, d.x, d.y, dir);
    const at = (x: number): number => this.edgeNear(f, x, y, dir);
    // Half the width it stands on.
    const frame = scene.textures.getFrame(ATLAS, d.art);
    const size = artScale(d.art) * d.scale;
    const foot = Object.entries(FEET).find(([k]) => d.art.includes(k))?.[1] ?? 0.42;
    const w = Math.max(10, frame.width * size * foot);
    // A column stands straight and reaches from the floor to the roof, however high that is.
    const column = d.art.startsWith('cave/column');
    const along = column ? 0 : Math.atan((at(d.x + w) - at(d.x - w)) / (2 * w));
    // Dripstone hangs and stands straight; other things lean a little with the slope.
    const lean = along * (d.lean ?? (/drip|mite|drape|moss/.test(d.art) ? 0.06 : 0.4));
    /** How far its foot must go in so that no part of it hangs in the water, whatever the rock does under it. */
    const seat = (line: (x: number) => number, y0: number, way: 1 | -1): number => {
      let deep = 0;
      for (let k = -4; k <= 4; k++) deep = Math.max(deep, way * (line(d.x + (k / 4) * w) - (y0 + Math.tan(lean) * (k / 4) * w)));
      return deep + 5;
    };
    const sink = seat(at, y, dir) + (d.sink ?? 0);
    // Too steep to stand on: it would be buried to the waist.
    if (!column && sink > frame.height * size * 0.42) {
      this.left.push(`${d.art} ${Math.round(d.x)}`);
      return;
    }
    const py = y + dir * sink;
    const haze = d.haze ?? 0;
    let main: number;
    let second = 0xffffff;
    const water = (): number => looks.color(d.x, y, (l) => mixRgb(hex(l.waterTop), hex(l.waterBottom), 0.6));
    if (d.color) {
      main = hex(d.color);
      second = d.color2 ? hex(d.color2) : 0xffffff;
      if (haze > 0) {
        main = mixRgb(main, water(), haze);
        second = mixRgb(second, water(), haze);
      }
    } else {
      // Dripstone takes the colour of the wall it grows from (its mask's body is a mid grey).
      const wall = haze > 0.55 ? looks.color(d.x, y, (l) => mixRgb(hex(l.far), hex(l.mid), 0.12)) : haze > 0 ? looks.color(d.x, y, (l) => mixRgb(hex(l.mid), hex(l.edge), 0.05)) : looks.color(d.x, y, (l) => mixRgb(hex(l.rock), hex(l.edge), 0.3));
      const k = (v: number): number => Math.min(255, Math.round((v * 255) / 158));
      main = (k((wall >> 16) & 255) << 16) | (k((wall >> 8) & 255) << 8) | k(wall & 255);
    }
    const top = column ? this.floorOf(f, d.x, d.y, -1) : 0;
    const own = !d.color && /^(treasure|props)\//.test(d.art);
    const img = makeImage(scene, d.art, d.x, py).setTint(own ? 0xffffff : main);
    // Hanging things whose art stands (crystals) are turned over.
    const turned = roof && !/drip|drape|moss/.test(d.art);
    setArtScale(img, d.scale * (d.flip ? -1 : 1), column ? (py - top + seat((x) => this.edgeNear(f, x, top, -1), top, -1)) / COLUMN_HEIGHT : d.scale);
    img.setRotation((turned ? Math.PI : 0) + lean);
    out.push(img);
    let detail: Phaser.GameObjects.Image | null = null;
    if (scene.textures.get(ATLAS).has(d.art + DETAIL)) {
      detail = makeDetail(scene, img).setTint(second);
      detail.setPosition(d.x, py).setRotation(img.rotation).setScale(img.scaleX, img.scaleY);
      out.push(detail);
    }
    const r = Math.max(img.displayWidth, img.displayHeight) + 20;
    this.things.push({ img, detail, x: d.x, y: py, r });
    const g = d.glow;
    if (!g) return;
    const gl: Glow = { x: d.x + Math.sin(img.rotation) * g.lift * d.scale, y: py - Math.cos(img.rotation) * g.lift * d.scale, color: hex(g.color), radius: g.radius, power: g.power, phase: hash01(Math.round(d.x), 3) * 6, ring: 0, wake: null };
    if (d.wakes && detail) gl.wake = { w: 0, left: 0, detail, dim: mixRgb(second, 0x2a4a66, 0.62), bright: mixRgb(second, 0xffffff, 0.25) };
    this.glows.push(gl);
    if (d.chime) this.chimes.add(img, gl, crystalNote(d.scale, CAVE_FX.chimeSmall, CAVE_FX.chimeBig), main, gl.x, gl.y, CHIME.body * d.scale * (d.art === 'cave/crystal-a' ? 1.6 : 1.1));
  }

  /** Glow worms under the roofs: tiny lights on threads, with a few pictures drawn in them. */
  private buildStars(front: Field): void {
    for (const s of this.def.stars) {
      const color = hex(s.color);
      const dot = (x: number, y: number, r: number, k: number): void => {
        const g = this.stars[k % TWINKLE] as Phaser.GameObjects.Graphics;
        g.fillStyle(color, 0.16);
        g.fillCircle(x, y, r * 3.4);
        g.fillStyle(color, 0.3);
        g.fillCircle(x, y, r * 1.9);
        g.fillStyle(mixRgb(color, 0xffffff, 0.6), 1);
        g.fillCircle(x, y, r);
      };
      if (s.picture) {
        // A constellation: the picture's lines as a string of bigger lights.
        for (const l of flattenPath(PAINTINGS[s.picture.art] as string, s.picture.every / s.picture.scale)) {
          for (let i = 0; i < l.xs.length; i++) dot(s.picture.x + (l.xs[i] as number) * s.picture.scale, s.picture.y + (l.ys[i] as number) * s.picture.scale, 2.6 + hash01(i, 9) * 1.4, i);
        }
        continue;
      }
      for (let i = 0; i < s.count; i++) {
        const x = s.x + (s.x1 - s.x) * hash01(i, 71);
        if (this.sample(front, x, s.y) <= 0) continue;
        const roof = this.floorOf(front, x, s.y, -1);
        const long = 14 + hash01(i, 72) ** 2 * 150;
        const k = i % TWINKLE;
        const g = this.stars[k] as Phaser.GameObjects.Graphics;
        g.lineStyle(1.4, color, 0.22);
        g.lineBetween(x, roof - 4, x, roof + long);
        dot(x, roof + long + 2, 1.8 + hash01(i, 73) * 2.2, k);
      }
    }
  }

  /** Lights of crystals, plants and the treasure near the view. */
  addLights(view: View, lights: LightList, door: CaveDoor): void {
    const l = view.left - 360;
    const r = view.left + view.width + 360;
    const t = view.top - 360;
    const b = view.top + view.height + 360;
    for (const g of this.glows) {
      if (g.x < l || g.x > r || g.y < t || g.y > b) continue;
      const w = g.wake ? 0.18 + 0.95 * g.wake.w : 1;
      const p = (0.88 + 0.12 * Math.sin(view.time * CAVE_FX.pulse + g.phase)) * (1 + g.ring * CHIME.flash) * w;
      lights.add(g.x, g.y, g.radius * (0.8 + 0.2 * w), g.color, g.power * p, g.power * CAVE_FX.halo * p);
    }
    this.finds.addLights(lights);
    this.seeds.addLights(view, lights);
    if (door.phase !== 'open') lights.add(this.key.x, this.key.y, CAVE_FX.keyGlow, 0xffe08a, 0.55, 0.5 + 0.12 * Math.sin(view.time * 3));
    // The mouth to the sea shines.
    lights.add(this.def.exit.x - 200, this.def.exit.y, 620, 0xd8fffa, 0.35, 0.75);
    // Golden light falls through the opening door.
    if (door.open > 0) lights.add(this.def.door.x + 60, this.def.door.y, 520 * door.open, 0xffd98a, 0.4 * door.open, 0.5 * door.open);
  }

  /** The sisters' bodies wake plants, ring crystals and kick up coins. */
  touch(dt: number, time: number, body: TouchPoints, fast: boolean, events: ChimeEvents & { coins(x: number, y: number): void; woke(x: number, y: number, color: number): void }): void {
    this.chimes.touch(dt, time, body, events);
    for (const g of this.glows) {
      const k = g.wake;
      if (!k) continue;
      for (let i = 0; i < body.count; i++) {
        if (Math.hypot((body.xs[i] as number) - g.x, (body.ys[i] as number) - g.y) < CAVE_FX.wakeRadius) {
          if (k.left <= 0) events.woke(g.x, g.y, g.color);
          k.left = CAVE_FX.wakeTime;
          break;
        }
      }
      k.left = Math.max(0, k.left - dt);
      const before = k.w;
      k.w = damp(k.w, k.left > 0 ? 1 : 0, k.left > 0 ? 7 : 0.9, dt);
      if (Math.abs(k.w - before) > 1e-4 || before === 0) k.detail.setTint(mixRgb(k.dim, k.bright, k.w));
    }
    for (const h of this.heaps) {
      h.cool = Math.max(0, h.cool - dt);
      if (h.cool > 0 || !fast) continue;
      for (let i = 0; i < body.count; i++) {
        const dx = ((body.xs[i] as number) - h.x) / h.r;
        const dy = ((body.ys[i] as number) - h.y) / (h.r * 0.5);
        if (dx * dx + dy * dy < 1) {
          h.cool = CAVE_FX.coinEvery;
          events.coins(body.xs[i] as number, Math.min(h.y - 10, (body.ys[i] as number) + 20));
          break;
        }
      }
    }
  }

  /** The gold twinkles, the open chests twinkle more, and coins sink from the roof when all of them are open. */
  private shimmer(view: View, effects: Effects): void {
    const l = view.left;
    const r = view.left + view.width;
    if (!this.heaps.some((h) => h.x + h.r > l && h.x - h.r < r && h.y > view.top - 200 && h.y - h.r < view.top + view.height)) return;
    this.goldDue += view.dt * CAVE_FX.goldGlints;
    while (this.goldDue >= 1) {
      this.goldDue -= 1;
      const h = this.heaps[Math.floor(Math.random() * this.heaps.length)] as Heap;
      const u = Math.random() * 2 - 1;
      effects.glint(h.x + u * h.r, h.y - Math.random() * h.r * 0.62 * (1 - u * u), Math.random() < 0.6 ? 0xfff6c8 : 0xffffff);
    }
    this.chestDue += view.dt * CAVE_FX.chestGlints;
    while (this.chestDue >= 1) {
      this.chestDue -= 1;
      if (this.finds.openSpot(Math.random(), this.spot)) effects.sparkle(this.spot.x + (Math.random() - 0.5) * 70, this.spot.y - Math.random() * 26, 1);
    }
    if (this.rain <= 0) return;
    this.rain -= view.dt;
    this.rainDue += view.dt * CAVE_FX.rainRate;
    while (this.rainDue >= 1) {
      this.rainDue -= 1;
      const x = l + Math.random() * view.width;
      const top = Math.max(view.top - 20, this.shape.ceilingAt(x, this.def.door.y) + 10);
      if (this.shape.distance(x, top + 10) > 0) effects.coinDrop(x, top);
    }
  }

  update(view: View, effects: Effects, door: CaveDoor, wantsKey: boolean, leadY: number): void {
    this.rock.update(view);
    this.seeds.update(view);
    this.shadows.update(view, leadY);
    const l = view.left;
    const r = view.left + view.width;
    const t = view.top;
    const b = view.top + view.height;
    for (const o of this.things) {
      const on = o.x + o.r > l && o.x - o.r < r && o.y + o.r > t && o.y - o.r < b;
      o.img.setVisible(on);
      o.detail?.setVisible(on);
    }
    for (const s of this.shafts) {
      const on = s.x + s.r > l && s.x - s.r < r;
      s.img.setVisible(on);
      if (on) s.img.setAlpha(s.alpha * (0.8 + 0.2 * Math.sin(view.time * 0.5 + s.phase) + 0.08 * Math.sin(view.time * 1.3 + s.phase * 2)));
    }
    for (let k = 0; k < this.stars.length; k++) (this.stars[k] as Phaser.GameObjects.Graphics).setAlpha(0.6 + 0.4 * Math.sin(view.time * CAVE_FX.twinkle + k * 1.7));
    // Bubbles and glints at the mouth to the sea.
    if (this.def.exit.x + 700 > l) {
      this.bubbleDue += view.dt * 1.6;
      if (this.bubbleDue >= 1) {
        this.bubbleDue -= 1;
        effects.bubble(this.def.exit.x + 120 + Math.random() * 260, this.def.exit.y + 60 + Math.random() * 120, 1);
      }
    }
    this.shimmer(view, effects);
    // The key: turning slowly on its stand, floating over its carrier, turning in the lock.
    const turning = door.phase === 'turning';
    const bob = door.phase === 'waiting' ? Math.sin(view.time * 2) * 9 : door.phase === 'carried' ? Math.sin(view.time * 3) * 4 : 0;
    this.key.setVisible(door.phase !== 'open').setPosition(door.x, door.y + bob);
    this.key.setRotation(turning ? door.turn * Math.PI * 0.5 : Math.sin(view.time * 1.6) * 0.14);
    setArtScale(this.key, door.phase === 'waiting' ? 0.95 : turning ? 0.8 : 0.72);
    // The door rolls up into the rock over the passage.
    const u = smoothstep(0, 1, door.open);
    this.door.setPosition(this.def.door.x, this.def.door.y - u * CAVE_FX.doorRise).setRotation(-u * 1.9);
    if (door.open >= 1) this.door.setVisible(false);
    // What the closed door wishes for, when someone without the key comes by.
    this.wishPop = clamp01(this.wishPop + (wantsKey ? 1 : -1) * view.dt * 5);
    this.wish.setVisible(this.wishPop > 0.01).setScale(smoothstep(0, 1, this.wishPop)).setPosition(this.def.door.x - 235, this.def.door.y - 60 + Math.sin(view.time * 2) * 4);
  }
}

