/**
 * The side-view swimmer rig (VISUAL_GUIDE "Characters", DESIGN §6): separate parts animated in
 * code. Body-local coordinates: x toward the head, y toward the belly; scale 1 is `big`.
 * Limbs and hair are bent strips, so arms, legs and hair curve smoothly like the reference art.
 */
import Phaser from 'phaser';
import { hex } from '../../core/color.ts';
import { HairChain } from '../../core/hair.ts';
import { DETAIL, Paint, makeDetail, makeImage, setArtScale, type Tintable } from '../../render/art.ts';
import { PaintedStrip, StripMesh } from '../../render/StripMesh.ts';
import type { CharacterLook } from '../../data/characters.ts';
import { LONG_HAIR, NECK_X, NECK_Y, PIGTAIL, type HairStyle } from './hairStyles.ts';

export interface SidePose {
  /** Head rotation around the neck, radians (positive turns the face toward the belly). */
  head: number;
  frontThigh: number;
  frontKnee: number;
  backThigh: number;
  backKnee: number;
  frontShoulder: number;
  frontElbow: number;
  backShoulder: number;
  backElbow: number;
  /** The mermaid tail: its angle at the hips, how much more it bends by the fluke, and its wave (amplitude in radians, phase). */
  tailBase: number;
  tailBend: number;
  tailWave: number;
  tailPhase: number;
}

export function createPose(): SidePose {
  return {
    head: 0, frontThigh: 0, frontKnee: 0, backThigh: 0, backKnee: 0, frontShoulder: 0, frontElbow: 0, backShoulder: 0, backElbow: 0,
    tailBase: Math.PI, tailBend: 0, tailWave: 0, tailPhase: 0,
  };
}

export type Expression = 'happy' | 'delighted' | 'startled';

const LIMB_POINTS = 7;
const LEG = { len1: 41, len2: 41, cap: 8.5, frame: 'rig/side/limb-leg' };
const ARM = { len1: 36, len2: 36, cap: 7, frame: 'rig/side/limb-arm' };
const HIP_BACK = [-40, 4] as const;
const HIP_FRONT = [-40, 10] as const;
/** The mermaid tail: where it starts (inside the hips), its length and points, and its art's width. */
const TAIL = { x: -27, y: 1, length: 104, points: 12, width: 0.78, fluke: 0.84, frill: 0.78 } as const;
const SHOULDER_BACK = [16, 6] as const;
const SHOULDER_FRONT = [24, 0] as const;

interface Part {
  obj: Tintable;
  paint: Paint;
  detail: Tintable | null;
}

/** Writes a smooth limb (two segments, round ends) into xs/ys and returns the end joint. */
function limbPoints(
  rx: number,
  ry: number,
  a1: number,
  a2: number,
  len1: number,
  len2: number,
  cap: number,
  xs: Float64Array,
  ys: Float64Array,
  end: { x: number; y: number; angle: number },
): void {
  const kx = rx + Math.cos(a1) * len1;
  const ky = ry + Math.sin(a1) * len1;
  const ex = kx + Math.cos(a1 + a2) * len2;
  const ey = ky + Math.sin(a1 + a2) * len2;
  // Quadratic curve through the knee at its middle.
  const cx = 2 * kx - (rx + ex) / 2;
  const cy = 2 * ky - (ry + ey) / 2;
  const inner = LIMB_POINTS - 2;
  for (let i = 0; i < inner; i++) {
    const t = i / (inner - 1);
    const u = 1 - t;
    xs[i + 1] = u * u * rx + 2 * u * t * cx + t * t * ex;
    ys[i + 1] = u * u * ry + 2 * u * t * cy + t * t * ey;
  }
  let dx = cx - rx;
  let dy = cy - ry;
  let d = Math.sqrt(dx * dx + dy * dy) || 1;
  xs[0] = rx - (dx / d) * cap;
  ys[0] = ry - (dy / d) * cap;
  dx = ex - cx;
  dy = ey - cy;
  d = Math.sqrt(dx * dx + dy * dy) || 1;
  xs[LIMB_POINTS - 1] = ex + (dx / d) * cap;
  ys[LIMB_POINTS - 1] = ey + (dy / d) * cap;
  end.x = ex;
  end.y = ey;
  end.angle = Math.atan2(dy, dx);
}

function limbStops(len: number, cap: number): Float32Array {
  const total = len + cap * 2;
  const out = new Float32Array(LIMB_POINTS);
  out[0] = 0;
  out[LIMB_POINTS - 1] = 1;
  for (let i = 1; i < LIMB_POINTS - 1; i++) out[i] = (cap + (len * (i - 1)) / (LIMB_POINTS - 3)) / total;
  return out;
}

export class SideRig {
  readonly root: Phaser.GameObjects.Container;
  readonly hair: HairChain;
  readonly hairStyle: HairStyle;
  private readonly head: Phaser.GameObjects.Container;
  private readonly parts: Part[] = [];
  private readonly backLeg: StripMesh;
  private readonly frontLeg: StripMesh;
  private readonly backArm: StripMesh;
  private readonly frontArm: StripMesh;
  private readonly hairStrip: PaintedStrip;
  private readonly backFoot: Phaser.GameObjects.Image;
  private readonly frontFoot: Phaser.GameObjects.Image;
  private readonly backHand: Phaser.GameObjects.Image;
  private readonly frontHand: Phaser.GameObjects.Image;
  private readonly tailStrip: PaintedStrip;
  /** The fluke and the frill round the hips, each with its shine. */
  private readonly tailParts: Phaser.GameObjects.Image[] = [];
  private readonly tx = new Float64Array(TAIL.points);
  private readonly ty = new Float64Array(TAIL.points);
  /** How far she is a mermaid, 0 (legs) .. 1 (tail). */
  private mermaid = 0;
  private readonly eye: Phaser.GameObjects.Image;
  private readonly eyeHappy: Phaser.GameObjects.Image;
  private readonly brow: Phaser.GameObjects.Image;
  private readonly mouthSmile: Phaser.GameObjects.Image;
  private readonly mouthO: Phaser.GameObjects.Image;
  private readonly mouthOpen: Phaser.GameObjects.Image;
  private readonly xs = new Float64Array(LIMB_POINTS);
  private readonly ys = new Float64Array(LIMB_POINTS);
  private readonly hx: Float64Array;
  private readonly hy: Float64Array;
  private readonly end = { x: 0, y: 0, angle: 0 };
  private readonly eyeBaseScale: number;
  private depthTint = -1;
  /** Head rotation currently applied. */
  headAngle = 0;
  /** Where the feet and the front hand ended up in the last pose (body units, scale 1). */
  readonly backFootAt = { x: 0, y: 0 };
  readonly frontFootAt = { x: 0, y: 0 };
  readonly frontHandAt = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene, look: CharacterLook) {
    const skin = hex(look.skin);
    const shade = hex(look.skinShade);
    const hairMain = hex(look.hair.base);
    const hairHi = hex(look.hair.highlight);
    const suit = hex(look.suit.base);
    const accent = hex(look.suit.accent);
    this.root = scene.add.container(0, 0);
    const add = <T extends Phaser.GameObjects.GameObject & Tintable>(obj: T, paint: Paint, parent: Phaser.GameObjects.Container = this.root): T => {
      parent.add(obj);
      let detail: Phaser.GameObjects.Image | null = null;
      if (paint.mode === 'two' && obj instanceof Phaser.GameObjects.Image) {
        detail = makeDetail(scene, obj);
        parent.add(detail);
      }
      this.parts.push({ obj, paint, detail });
      return obj;
    };
    const strip = (frame: string, points: number, width: number, paint: Paint): StripMesh => {
      const s = new StripMesh(scene, frame, points, width, false);
      add(s.mesh, paint);
      return s;
    };
    const paintedStrip = (frame: string, points: number, width: number, paint: Paint): PaintedStrip => {
      const base = new StripMesh(scene, frame, points, width, false);
      const detail = paint.mode === 'two' ? new StripMesh(scene, frame + DETAIL, points, width, false) : null;
      this.root.add(base.mesh);
      if (detail) this.root.add(detail.mesh);
      this.parts.push({ obj: base.mesh, paint, detail: detail?.mesh ?? null });
      return new PaintedStrip(base, detail);
    };

    this.backLeg = strip(LEG.frame, LIMB_POINTS, 16 / 17, Paint.mask(shade));
    this.backLeg.setTextureStops(limbStops(LEG.len1 + LEG.len2, LEG.cap), scene, LEG.frame);
    this.backFoot = add(makeImage(scene, 'rig/side/foot', 0, 0, 0.92), Paint.mask(shade));
    this.backArm = strip(ARM.frame, LIMB_POINTS, 13 / 14, Paint.mask(shade));
    this.backArm.setTextureStops(limbStops(ARM.len1 + ARM.len2, ARM.cap), scene, ARM.frame);
    this.backHand = add(makeImage(scene, 'rig/side/hand', 0, 0, 0.94), Paint.mask(shade));
    this.frontLeg = strip(LEG.frame, LIMB_POINTS, 1, Paint.mask(skin));
    this.frontLeg.setTextureStops(limbStops(LEG.len1 + LEG.len2, LEG.cap), scene, LEG.frame);
    this.frontFoot = add(makeImage(scene, 'rig/side/foot'), Paint.mask(skin));

    add(makeImage(scene, look.suitStyle === 'dots' ? 'rig/side/torso-dots' : 'rig/side/torso-frill'), Paint.two(suit, accent));
    add(makeImage(scene, 'rig/side/chest'), Paint.mask(skin));
    add(makeImage(scene, 'rig/side/strap'), Paint.mask(accent));

    // The mermaid tail grows over the hips when the magic is on.
    const tailPaint = (): Paint => Paint.two(hex(look.tail.base), hex(look.tail.accent));
    this.tailStrip = paintedStrip('rig/side/mer-tail', TAIL.points, TAIL.width, tailPaint());
    for (const frame of ['rig/side/mer-fluke', 'rig/side/mer-frill']) {
      const img = add(makeImage(scene, frame), tailPaint());
      this.tailParts.push(img, (this.parts[this.parts.length - 1] as Part).detail as Phaser.GameObjects.Image);
    }
    this.setMermaid(0);

    this.hairStyle = look.hairStyle === 'long' ? LONG_HAIR : PIGTAIL;
    this.hair = new HairChain(this.hairStyle.params);
    this.hx = new Float64Array(this.hair.n);
    this.hy = new Float64Array(this.hair.n);
    this.hairStrip = paintedStrip(this.hairStyle.frame, this.hair.n, this.hairStyle.widthScale, Paint.two(hairMain, hairHi));

    this.head = scene.add.container(NECK_X, NECK_Y);
    this.root.add(this.head);
    add(makeImage(scene, 'rig/side/head'), Paint.mask(skin), this.head);
    add(makeImage(scene, 'rig/side/cheek', 30, 0), Paint.baked(), this.head);
    this.eye = add(makeImage(scene, 'rig/side/eye', 37, -12), Paint.baked(), this.head);
    this.eyeBaseScale = this.eye.scaleY;
    this.eyeHappy = add(makeImage(scene, 'rig/side/eye-happy', 37, -13), Paint.baked(), this.head);
    this.brow = add(makeImage(scene, 'rig/side/brow', 37, -24), Paint.mask(hex(look.hair.shade)), this.head);
    this.mouthSmile = add(makeImage(scene, 'rig/side/mouth-smile', 41.5, 3), Paint.baked(), this.head);
    this.mouthO = add(makeImage(scene, 'rig/side/mouth-o', 42, 3.5), Paint.baked(), this.head);
    this.mouthOpen = add(makeImage(scene, 'rig/side/mouth-open', 41.5, 3.5), Paint.baked(), this.head);
    add(makeImage(scene, 'rig/side/hair-cap'), Paint.two(hairMain, hairHi), this.head);
    if (look.hairStyle === 'pigtails') add(makeImage(scene, 'rig/side/tie', -8, 6), Paint.mask(hex(look.ties)), this.head);
    add(makeImage(scene, 'rig/side/band'), Paint.baked(), this.head);
    add(makeImage(scene, 'rig/side/lamp'), Paint.baked(), this.head);

    this.frontArm = strip(ARM.frame, LIMB_POINTS, 1, Paint.mask(skin));
    this.frontArm.setTextureStops(limbStops(ARM.len1 + ARM.len2, ARM.cap), scene, ARM.frame);
    this.frontHand = add(makeImage(scene, 'rig/side/hand'), Paint.mask(skin));

    this.setExpression('happy', 0, 0, 0);
    this.resetHair();
    this.setDepthTint(0xffffff);
  }

  setDepthTint(d: number): void {
    if (d === this.depthTint) return;
    this.depthTint = d;
    for (const p of this.parts) p.paint.apply(p.obj, d, p.detail);
  }

  applyPose(p: SidePose): void {
    this.headAngle = p.head;
    this.head.rotation = p.head;
    const xs = this.xs;
    const ys = this.ys;
    const e = this.end;
    limbPoints(HIP_BACK[0], HIP_BACK[1], p.backThigh, p.backKnee, LEG.len1, LEG.len2, LEG.cap, xs, ys, e);
    this.backLeg.setPoints(xs, ys);
    this.backFoot.setPosition(e.x, e.y).setRotation(e.angle - 0.18);
    this.backFootPos(e.x, e.y);
    limbPoints(HIP_FRONT[0], HIP_FRONT[1], p.frontThigh, p.frontKnee, LEG.len1, LEG.len2, LEG.cap, xs, ys, e);
    this.frontLeg.setPoints(xs, ys);
    this.frontFoot.setPosition(e.x, e.y).setRotation(e.angle - 0.22);
    this.frontFootPos(e.x, e.y);
    this.poseTail(p);
    limbPoints(SHOULDER_BACK[0], SHOULDER_BACK[1], p.backShoulder, p.backElbow, ARM.len1 * 0.86, ARM.len2 * 0.86, ARM.cap, xs, ys, e);
    this.backArm.setPoints(xs, ys);
    this.backHand.setPosition(e.x, e.y);
    limbPoints(SHOULDER_FRONT[0], SHOULDER_FRONT[1], p.frontShoulder, p.frontElbow, ARM.len1, ARM.len2, ARM.cap, xs, ys, e);
    this.frontArm.setPoints(xs, ys);
    this.frontHand.setPosition(e.x + Math.cos(e.angle) * 2.5, e.y + Math.sin(e.angle) * 2.5);
    this.frontHandAt.x = e.x + Math.cos(e.angle) * 4;
    this.frontHandAt.y = e.y + Math.sin(e.angle) * 4;
  }

  /** How far she is a mermaid: the legs go and the tail grows out of her hips. */
  setMermaid(w: number): void {
    this.mermaid = w;
    const tail = w > 0.02;
    const legs = w < 0.5;
    this.tailStrip.setVisible(tail);
    for (const p of this.tailParts) p.setVisible(tail);
    for (const o of [this.backLeg.mesh, this.frontLeg.mesh, this.backFoot, this.frontFoot]) o.setVisible(legs);
  }

  /** Lays the tail from the hips along its bend and wave; the feet's places go to its tip and fluke. */
  private poseTail(p: SidePose): void {
    const w = this.mermaid;
    if (w <= 0.02) return;
    const grow = 0.25 + 0.75 * w;
    const n = TAIL.points;
    const step = (TAIL.length * grow) / (n - 1);
    let x: number = TAIL.x;
    let y: number = TAIL.y;
    let a = p.tailBase;
    this.tx[0] = x;
    this.ty[0] = y;
    for (let i = 1; i < n; i++) {
      const t = i / (n - 1);
      // The wave runs down the tail, growing toward the fluke.
      a = p.tailBase + p.tailBend * t * t + p.tailWave * (0.25 + 0.75 * t) * Math.sin(p.tailPhase - t * 2.1);
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      this.tx[i] = x;
      this.ty[i] = y;
    }
    this.tailStrip.setWidths(() => 0.6 + 0.4 * w);
    this.tailStrip.setPoints(this.tx, this.ty);
    // The fluke lags a little behind the tail's end.
    const lag = p.tailWave * 0.9 * Math.cos(p.tailPhase - 2.6);
    const fa = a - lag;
    for (let i = 0; i < 2; i++) {
      const f = this.tailParts[i] as Phaser.GameObjects.Image;
      setArtScale(f, TAIL.fluke * grow);
      f.setPosition(x, y).setRotation(fa);
    }
    for (let i = 2; i < 4; i++) {
      const f = this.tailParts[i] as Phaser.GameObjects.Image;
      setArtScale(f, TAIL.frill * (0.6 + 0.4 * w));
      f.setPosition(TAIL.x, TAIL.y).setRotation(p.tailBase + Math.PI);
    }
    if (w > 0.5) {
      this.backFootPos(x, y);
      this.frontFootPos(x + Math.cos(fa) * 40 * TAIL.fluke, y + Math.sin(fa) * 40 * TAIL.fluke);
    }
  }

  private backFootPos(x: number, y: number): void {
    this.backFootAt.x = x;
    this.backFootAt.y = y;
  }

  private frontFootPos(x: number, y: number): void {
    this.frontFootAt.x = x;
    this.frontFootAt.y = y;
  }

  /** Face: expression, eyelid closure 0..1 and a small glance offset (head-local units). */
  setExpression(e: Expression, blink: number, glanceX: number, glanceY: number): void {
    const happyEyes = e === 'delighted';
    this.eye.setVisible(!happyEyes);
    this.eyeHappy.setVisible(happyEyes);
    const wide = e === 'startled' ? 1.22 : 1;
    this.eye.setScale(this.eyeBaseScale * wide, this.eyeBaseScale * wide * Math.max(0.12, 1 - blink));
    this.eye.setPosition(37 + glanceX, -12 + glanceY);
    this.mouthSmile.setVisible(e === 'happy');
    this.mouthO.setVisible(e === 'startled');
    this.mouthOpen.setVisible(e === 'delighted');
    if (e === 'startled') this.brow.setPosition(37, -27).setRotation(-0.28);
    else if (e === 'delighted') this.brow.setPosition(37, -26).setRotation(-0.12);
    else this.brow.setPosition(37, -24).setRotation(0);
  }

  private anchor(out: { x: number; y: number }): void {
    const c = Math.cos(this.headAngle);
    const s = Math.sin(this.headAngle);
    const ax = this.hairStyle.anchorX;
    const ay = this.hairStyle.anchorY;
    out.x = NECK_X + ax * c - ay * s;
    out.y = NECK_Y + ax * s + ay * c;
  }

  resetHair(): void {
    this.anchor(this.end);
    this.hair.reset(this.end.x, this.end.y);
    this.drawHair();
  }

  /** Steps the trailing hair. Velocities and accelerations are in body-local terms. */
  stepHair(dt: number, angVel: number, accX: number, accY: number, phase: number, waveScale: number): void {
    this.anchor(this.end);
    this.hair.step(dt, this.end.x, this.end.y, angVel, accX, accY, phase, waveScale);
    this.drawHair();
  }

  private drawHair(): void {
    for (let i = 0; i < this.hair.n; i++) {
      this.hx[i] = this.hair.px[i] as number;
      this.hy[i] = this.hair.py[i] as number;
    }
    this.hairStrip.setPoints(this.hx, this.hy);
  }

  /** Head centre and mouth in body-local coordinates (for bubbles and collisions). */
  mouthLocal(out: { x: number; y: number }): void {
    const c = Math.cos(this.headAngle);
    const s = Math.sin(this.headAngle);
    out.x = NECK_X + 44 * c - 4 * s;
    out.y = NECK_Y + 44 * s + 4 * c;
  }
}
