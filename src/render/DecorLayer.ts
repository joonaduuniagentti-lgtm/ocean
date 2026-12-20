/**
 * Seabed decorations in the play layer: rocks, corals, anemones, kelp and props such as the
 * wreck. Kelp strands are bent strips that sway and lean away from passing swimmers; anemones
 * sway and bend too. Everything off-screen is hidden and not animated.
 */
import type Phaser from 'phaser';
import type { Atmosphere } from '../core/atmosphere.ts';
import { hex, mixRgb, mulRgb } from '../core/color.ts';
import { clamp, damp, DEG } from '../core/math.ts';
import { ROCK_SPREAD, restingY, type Heightfield } from '../core/seabed.ts';
import type { CoralDef, KelpDef, PropDef, WorldDef } from '../core/world/types.ts';
import { allKelp } from '../core/world/expand.ts';
import { hash01 } from '../core/rng.ts';
import { LAYERS, PEEK } from '../config/tuning.ts';
import { createPeek, stepPeek, type PeekState } from '../core/peek.ts';
import { ATLAS, DETAIL, Paint, addImage, artScale, makeDetail, syncDetail } from './art.ts';
import { PaintedStrip, StripMesh } from './StripMesh.ts';
import type { View } from './View.ts';

interface Item {
  obj: Phaser.GameObjects.Components.Visible;
  x0: number;
  x1: number;
}

interface Peeker {
  img: Img;
  detail: Img | null;
  x: number;
  /** The window sill (fully up), and how far below it it hides. */
  y: number;
  hide: number;
  st: PeekState;
  phase: number;
  flip: number;
}

type Img = Phaser.GameObjects.Image;

interface Kelp {
  strip: PaintedStrip;
  def: KelpDef;
  baseY: number;
  points: number;
  xs: Float64Array;
  ys: Float64Array;
  phase: number;
  freq: number;
  amp: number;
  push: number;
  visible: boolean;
}

interface Anemone {
  tentacles: Phaser.GameObjects.Image;
  tips: Phaser.GameObjects.Image;
  base: Phaser.GameObjects.Image;
  x: number;
  y: number;
  baseScaleX: number;
  phase: number;
  push: number;
}

/** Positions of the swimmers, for plants that move aside. */
export interface PusherList {
  count: number;
  xs: Float64Array;
  ys: Float64Array;
}

export class DecorLayer {
  /**
   * Behind the seabed itself: rocks and big rock formations. The sand is drawn over their feet,
   * so on a slope the uphill side sinks into the ground and nothing seems to float.
   */
  readonly under: Phaser.GameObjects.GameObject[] = [];
  /** Behind the swimmers. */
  readonly back: Phaser.GameObjects.GameObject[] = [];
  /** In front of the swimmers. */
  readonly front: Phaser.GameObjects.GameObject[] = [];
  private readonly items: Item[] = [];
  /** Creatures peeking out of windows (PropDef `peek`). */
  private readonly peekers: Peeker[] = [];
  /** Where the sisters were last frame (for their speed). */
  private readonly lastX = new Float64Array(4);
  private readonly lastY = new Float64Array(4);
  private readonly kelp: Kelp[] = [];
  private readonly anemones: Anemone[] = [];

  /** `ground` includes rocks (corals, anemones and props rest on it); `sand` is the seabed alone. */
  /**
   * `ambient(y)` is the light pass's darkening at a depth: things drawn in front of the swimmers
   * come after the light map, so they take it into their own colour.
   */
  constructor(
    scene: Phaser.Scene,
    world: WorldDef,
    ground: Heightfield,
    sand: Heightfield,
    atm: Atmosphere,
    private readonly ambient: (y: number) => number = () => 0xffffff,
  ) {
    const tintAt = (x: number, y: number): number => atm.tint(x, y);
    const track = (obj: Img, half: number): void => {
      this.items.push({ obj, x0: obj.x - half, x1: obj.x + half });
    };
    /** Adds the `.hi` layer of a two-colour image right after it and tints both. */
    const twoTone = (img: Img, paint: Paint, tint: number, half: number, list: Phaser.GameObjects.GameObject[] = this.back): Img => {
      const d = makeDetail(scene, img);
      paint.apply(img, tint, d);
      list.push(img, d);
      track(img, half);
      track(d, half);
      return d;
    };
    const propsBack = world.props.filter((p) => p.layer === 'back');
    const propsPlay = world.props.filter((p) => p.layer === 'play');
    const addProp = (p: PropDef, list: Phaser.GameObjects.GameObject[] = this.back): void => {
      const y = p.y === 'seabed' ? (p.onSand ? sand : ground).groundY(p.x) - (p.lift ?? 0) : p.y;
      const img = addImage(scene, p.art, p.x, y, p.scale);
      if (p.flip) img.setFlipX(true);
      if (p.angle) img.setAngle(p.angle);
      if (p.alpha !== undefined) img.setAlpha(p.alpha);
      const midY = y - img.displayHeight / 2;
      // Hazed formations take on the water colour around them, like things further away.
      const haze = (c: string): number => (p.haze ? mixRgb(hex(c), atm.waterColor(p.x, Math.max(0, midY)), p.haze) : hex(c));
      const paint = p.color2 ? Paint.two(haze(p.color ?? '#FFFFFF'), haze(p.color2)) : p.color ? Paint.mask(haze(p.color)) : Paint.baked();
      const dark = list === this.front ? this.ambient(Math.max(0, midY)) : 0xffffff;
      const tint = mulRgb(tintAt(p.x, midY), dark);
      let detail: Img | null = null;
      if (paint.mode === 'two') {
        // The highlight layer goes right after the image, in the same list.
        detail = twoTone(img, paint, tint, img.displayWidth / 2 + 20, list);
      } else {
        paint.apply(img, tint);
        list.push(img);
        track(img, img.displayWidth / 2 + 20);
      }
      if (p.peek) this.peekers.push({ img, detail, x: p.x, y: img.y, hide: PEEK.hide * p.scale, st: createPeek(hash01(p.x, 41), PEEK), phase: hash01(p.x, 42) * 6.28, flip: p.flip ? -1 : 1 });
    };
    const addCoral = (c: CoralDef, list: Phaser.GameObjects.GameObject[]): void => {
      const y = ground.groundY(c.x) - (c.lift ?? 0) + 4;
      const img = addImage(scene, c.art, c.x, y, c.scale);
      if (c.flip) img.setFlipX(true);
      // A hazed coral (a reef's back row) takes on the water colour round it, like things further away.
      const water = c.haze ? atm.waterColor(c.x, Math.max(0, y - 50)) : 0;
      const col = (v: string): number => (c.haze ? mixRgb(hex(v), water, c.haze) : hex(v));
      twoTone(img, Paint.two(col(c.color), col(c.tip)), tintAt(c.x, y - 50), Math.max(80, img.displayWidth / 2 + 20), list);
    };
    // Behind the seabed: big formations, then corals growing from behind things, then what hides
    // their feet (formations that cover them, and the rocks below).
    world.props.filter((p) => p.layer === 'under' && !p.cover).forEach((p) => addProp(p, this.under));
    for (const c of world.corals) if (c.behind) addCoral(c, this.under);
    world.props.filter((p) => p.layer === 'under' && p.cover).forEach((p) => addProp(p, this.under));
    propsBack.forEach((p) => addProp(p));

    // Mid kelp behind the rocks and corals, so rocks overlap their bases.
    for (const k of allKelp(world)) if (k.layer === 'mid') this.addKelp(scene, k, sand, atm, this.back);

    // Solid rocks get a dark rim. All rims go first and the rocks over them, so rocks heaped
    // together are outlined as one mound, without seams between them.
    const placed = world.rocks.filter((r) => !r.unseen).map((r) => {
      // Resting on the deepest ground under it, so no side hangs in the water on a slope.
      const y = restingY(sand, r.x, r.w, ROCK_SPREAD) + (r.sink ?? 0);
      const frame = scene.textures.getFrame(ATLAS, r.art);
      const unit = artScale(r.art);
      return { r, y, sx: (r.w / (frame.width * unit * 0.95)) * unit, sy: ((r.h + 12) / (frame.height * unit * 0.92)) * unit };
    });
    for (const { r, y, sx, sy } of placed) {
      if (!r.collide) continue;
      const o = LAYERS.solidOutlineWidth;
      const rim = scene.add.image(r.x, y, ATLAS, r.art);
      rim.setScale(sx * (r.w + 2 * o) / r.w, sy * (r.h + 12 + o) / (r.h + 12));
      if (r.flip) rim.setFlipX(true);
      Paint.mask(LAYERS.solidOutline).apply(rim, tintAt(r.x, y - r.h / 2));
      rim.setAlpha(LAYERS.solidOutlineAlpha);
      this.under.push(rim);
      track(rim, r.w / 2 + 30);
    }
    for (const { r, y, sx, sy } of placed) {
      const img = scene.add.image(r.x, y, ATLAS, r.art);
      img.setScale(sx, sy);
      if (r.flip) img.setFlipX(true);
      twoTone(img, Paint.two(hex(r.color), hex(r.highlight)), tintAt(r.x, y - r.h / 2), r.w / 2 + 30, this.under);
    }
    propsPlay.forEach((p) => addProp(p));

    for (const c of world.corals) if (!c.behind) addCoral(c, this.back);

    for (const a of world.anemones) {
      const y = ground.groundY(a.x) + 2;
      const tint = tintAt(a.x, y - 30);
      const tentacles = addImage(scene, a.art, a.x, y - 4, a.scale);
      const tips = twoTone(tentacles, Paint.two(hex(a.color), hex(a.tip)), tint, 60 * a.scale);
      const base = addImage(scene, `${a.art}-base`, a.x, y, a.scale);
      Paint.mask(hex(a.base)).apply(base, tint);
      this.back.push(base);
      track(base, 40 * a.scale);
      this.anemones.push({ tentacles, tips, base, x: a.x, y, baseScaleX: tentacles.scaleX, phase: hash01(a.x, 3) * 6.28, push: 0 });
    }

    // Glowing plants (their light is added by the light pass).
    for (const g of world.glows) {
      if (!g.art) continue;
      const y = g.y === 'seabed' ? ground.groundY(g.x) - (g.lift ?? 0) + 4 : g.y;
      const img = addImage(scene, g.art, g.x, y, g.scale ?? 1);
      Paint.mask(hex(g.color)).apply(img, tintAt(g.x, y - 60));
      this.back.push(img);
      track(img, img.displayWidth / 2 + 20);
    }

    for (const k of allKelp(world)) if (k.layer === 'front') this.addKelp(scene, k, sand, atm, this.front);
    for (const p of world.props) if (p.layer === 'front') addProp(p, this.front);
  }

  /** Window peekers: duck when a sister rushes close, peek out at one who waits still. */
  private updatePeekers(view: View, pushers: PusherList): void {
    const n = Math.min(pushers.count, this.lastX.length);
    for (const p of this.peekers) {
      if (!p.img.visible) continue;
      let rushing = false;
      let waiting = false;
      for (let i = 0; i < n; i++) {
        const x = pushers.xs[i] as number;
        const y = pushers.ys[i] as number;
        const speed = view.dt > 0 ? Math.hypot(x - (this.lastX[i] as number), y - (this.lastY[i] as number)) / view.dt : 0;
        const d = Math.hypot(x - p.x, y - p.y);
        if (d < PEEK.near && speed > PEEK.fast) rushing = true;
        else if (d < PEEK.curious && speed < PEEK.slow) waiting = true;
      }
      stepPeek(p.st, rushing, waiting, view.dt, PEEK, Math.random);
      const k = p.st.k;
      const e = k * k * (3 - 2 * k);
      p.img.setPosition(p.x, p.y + (1 - e) * p.hide);
      p.img.setRotation(Math.sin(view.time * PEEK.swayRate + p.phase) * PEEK.sway * e * p.flip);
      if (p.detail) syncDetail(p.img, p.detail);
    }
    for (let i = 0; i < n; i++) {
      this.lastX[i] = pushers.xs[i] as number;
      this.lastY[i] = pushers.ys[i] as number;
    }
  }

  /** How far each window peeker is up, 0..1 (tests). */
  peeks(): number[] {
    return this.peekers.map((p) => p.st.k);
  }

  private addKelp(scene: Phaser.Scene, def: KelpDef, ground: Heightfield, atm: Atmosphere, list: Phaser.GameObjects.GameObject[]): void {
    const points = clamp(Math.round(def.height / 45), 6, 14);
    const base = new StripMesh(scene, def.art, points, def.width ?? 1);
    const detail = new StripMesh(scene, def.art + DETAIL, points, def.width ?? 1);
    const strip = new PaintedStrip(base, detail);
    const baseY = ground.groundY(def.x) + 6;
    const midY = baseY - def.height / 2;
    const dark = list === this.front ? this.ambient(Math.max(0, midY)) : 0xffffff;
    const tint = mulRgb(atm.tint(def.x, midY), dark);
    Paint.two(hex(def.color), hex(def.midrib)).apply(base.mesh, tint, detail.mesh);
    // Taper the strip slightly toward the tip (the art already narrows; this keeps leaves in proportion).
    strip.setWidths((i) => 1 - (i / (points - 1)) * 0.15);
    list.push(base.mesh, detail.mesh);
    const seed = def.x * 13.7 + def.height;
    const k: Kelp = {
      strip,
      def,
      baseY,
      points,
      xs: new Float64Array(points),
      ys: new Float64Array(points),
      phase: hash01(Math.floor(seed), 1) * Math.PI * 2,
      freq: 2.2 + hash01(Math.floor(seed), 2) * 1.2,
      amp: 10 + hash01(Math.floor(seed), 4) * 10,
      push: 0,
      visible: true,
    };
    this.kelp.push(k);
    const x0 = def.x - def.height * 0.4 - 60;
    const x1 = def.x + def.height * 0.4 + 60;
    this.items.push({ obj: base.mesh, x0, x1 }, { obj: detail.mesh, x0, x1 });
    this.bend(k, 0);
  }

  /** Lays a kelp strand along a gently waving, swaying curve. */
  private bend(k: Kelp, time: number): void {
    const n = k.points;
    const seg = k.def.height / (n - 1);
    const sway = Math.sin(time * LAYERS.kelpSwayRate * Math.PI * 2 + k.phase) * LAYERS.kelpSwayDeg * DEG;
    const total = sway * 2 + k.push;
    let x = k.def.x;
    let y = k.baseY;
    const ph = k.phase;
    const wave0 = Math.sin(ph);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      if (i > 0) {
        const a = total * t * t;
        x += Math.sin(a) * seg;
        y -= Math.cos(a) * seg;
      }
      const wave = (k.amp * Math.sin(ph + t * k.freq * Math.PI + time * 0.6) - k.amp * wave0) * (0.25 + 0.75 * t) * t;
      k.xs[i] = x + wave;
      k.ys[i] = y;
    }
    k.strip.setPoints(k.xs, k.ys);
  }

  update(view: View, pushers: PusherList): void {
    const l = view.left - 40;
    const r = view.left + view.width + 40;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i] as Item;
      it.obj.setVisible(it.x1 > l && it.x0 < r);
    }
    this.updatePeekers(view, pushers);
    const R = LAYERS.plantPushRadius;
    for (let n = 0; n < this.kelp.length; n++) {
      const k = this.kelp[n] as Kelp;
      if (!k.strip.visible) continue;
      let want = 0;
      for (let i = 0; i < pushers.count; i++) {
        const px = pushers.xs[i] as number;
        const py = pushers.ys[i] as number;
        if (py < k.baseY - k.def.height - 40 || py > k.baseY + 20) continue;
        const dx = k.def.x - px;
        if (Math.abs(dx) < R) want += Math.sign(dx || 1) * (1 - Math.abs(dx) / R) * LAYERS.plantPushDeg * DEG;
      }
      k.push = damp(k.push, clamp(want, -0.5, 0.5), LAYERS.plantPushRate, view.dt);
      this.bend(k, view.time);
    }
    for (let n = 0; n < this.anemones.length; n++) {
      const a = this.anemones[n] as Anemone;
      if (!a.tentacles.visible) continue;
      let want = 0;
      for (let i = 0; i < pushers.count; i++) {
        const dx = a.x - (pushers.xs[i] as number);
        const dy = a.y - (pushers.ys[i] as number);
        if (Math.abs(dx) < R && dy > -40 && dy < R) want += Math.sign(dx || 1) * (1 - Math.abs(dx) / R) * 0.35;
      }
      a.push = damp(a.push, clamp(want, -0.4, 0.4), LAYERS.plantPushRate, view.dt);
      const s = Math.sin(view.time * 1.3 + a.phase);
      a.tentacles.rotation = s * 0.06 + a.push;
      a.tentacles.scaleX = a.baseScaleX * (1 + Math.sin(view.time * 0.9 + a.phase) * 0.05);
      syncDetail(a.tentacles, a.tips);
    }
  }
}

export function depthTintOf(atm: Atmosphere, x: number, y: number, color: string): number {
  return mulRgb(hex(color), atm.tint(x, y));
}
