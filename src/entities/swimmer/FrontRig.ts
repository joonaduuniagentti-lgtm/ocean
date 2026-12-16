/**
 * The front-view rig used on the dock: standing, waving, sitting on the edge, laughing.
 * Standing coordinates: feet at y = 0, scale 1 is `big` (about 218 units tall).
 */
import Phaser from 'phaser';
import { hex } from '../../core/color.ts';
import { Paint, makeDetail, makeImage, type Tintable } from '../../render/art.ts';
import { StripMesh } from '../../render/StripMesh.ts';
import type { CharacterLook } from '../../data/characters.ts';

const NECK_Y = -150;
const ARM_FRAME = 'rig/front/arm';
const ARM_POINTS = 7;
const ARM = { len1: 26, len2: 26, cap: 6 };

export interface FrontPose {
  /** Head tilt in radians. */
  head: number;
  /** Arm angles (0 = pointing right, PI/2 = straight down). */
  leftShoulder: number;
  leftElbow: number;
  rightShoulder: number;
  rightElbow: number;
  /** Leg swing in radians (sitting). */
  leftLeg: number;
  rightLeg: number;
  /** 0 = standing, 1 = sitting on the edge. */
  sit: number;
  /** Small vertical bounce of the body. */
  bob: number;
}

export function createFrontPose(): FrontPose {
  return { head: 0, leftShoulder: 1.8, leftElbow: 0.1, rightShoulder: 1.34, rightElbow: -0.1, leftLeg: 0, rightLeg: 0, sit: 0, bob: 0 };
}

export type FrontFace = 'happy' | 'laughing';

interface Part {
  obj: Tintable;
  paint: Paint;
  detail: Tintable | null;
}

export class FrontRig {
  readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Container;
  private readonly head: Phaser.GameObjects.Container;
  private readonly parts: Part[] = [];
  private readonly hairBack: Phaser.GameObjects.Image | null = null;
  private readonly pigtails: Phaser.GameObjects.Image[] = [];
  private readonly legs: Phaser.GameObjects.Image[] = [];
  private readonly feet: Phaser.GameObjects.Image[] = [];
  private readonly arms: StripMesh[] = [];
  private readonly hands: Phaser.GameObjects.Image[] = [];
  private readonly eyes: Phaser.GameObjects.Image[] = [];
  private readonly happyEyes: Phaser.GameObjects.Image[] = [];
  private readonly smile: Phaser.GameObjects.Image;
  private readonly laugh: Phaser.GameObjects.Image;
  private readonly xs = new Float64Array(ARM_POINTS);
  private readonly ys = new Float64Array(ARM_POINTS);
  private readonly eyeScale: number;
  private depthTint = -1;

  constructor(scene: Phaser.Scene, look: CharacterLook) {
    const skin = hex(look.skin);
    const hairMain = hex(look.hair.base);
    const hairHi = hex(look.hair.highlight);
    this.root = scene.add.container(0, 0);
    this.body = scene.add.container(0, 0);
    this.root.add(this.body);
    const add = <T extends Phaser.GameObjects.GameObject & Tintable>(obj: T, paint: Paint, parent: Phaser.GameObjects.Container): T => {
      parent.add(obj);
      let detail: Phaser.GameObjects.Image | null = null;
      if (paint.mode === 'two' && obj instanceof Phaser.GameObjects.Image) {
        detail = makeDetail(scene, obj);
        parent.add(detail);
      }
      this.parts.push({ obj, paint, detail });
      return obj;
    };

    // Behind the body, but moving with the head.
    if (look.hairStyle === 'long') {
      this.hairBack = add(makeImage(scene, 'rig/front/hair-back-long', 0, NECK_Y), Paint.mask(hairMain), this.body);
    } else {
      for (const side of [-1, 1]) {
        const p = add(makeImage(scene, 'rig/front/pigtail'), Paint.mask(hairMain), this.body);
        this.pigtails.push(p);
        if (side > 0) p.setFlipX(true);
      }
    }
    for (const side of [-1, 1]) {
      this.legs.push(add(makeImage(scene, 'rig/front/leg', side * 11.5, -82), Paint.mask(skin), this.body));
    }
    for (const side of [-1, 1]) {
      this.feet.push(add(makeImage(scene, 'rig/front/foot', side * 15, -4), Paint.mask(skin), this.body));
    }
    for (let i = 0; i < 2; i++) {
      const arm = new StripMesh(scene, ARM_FRAME, ARM_POINTS, 1, false);
      const total = ARM.len1 + ARM.len2 + ARM.cap * 2;
      const stops = new Float32Array(ARM_POINTS);
      for (let k = 0; k < ARM_POINTS; k++) {
        stops[k] = k === 0 ? 0 : k === ARM_POINTS - 1 ? 1 : (ARM.cap + ((ARM.len1 + ARM.len2) * (k - 1)) / (ARM_POINTS - 3)) / total;
      }
      arm.setTextureStops(stops, scene, ARM_FRAME);
      add(arm.mesh, Paint.mask(skin), this.body);
      this.arms.push(arm);
      this.hands.push(add(makeImage(scene, 'rig/front/hand'), Paint.mask(skin), this.body));
    }
    add(makeImage(scene, 'rig/front/neck'), Paint.mask(skin), this.body);
    add(
      makeImage(scene, look.suitStyle === 'dots' ? 'rig/front/suit-dots' : 'rig/front/suit-frill'),
      Paint.two(hex(look.suit.base), hex(look.suit.accent)),
      this.body,
    );

    this.head = scene.add.container(0, NECK_Y);
    this.body.add(this.head);
    add(makeImage(scene, 'rig/front/head'), Paint.mask(skin), this.head);
    add(makeImage(scene, 'rig/front/cheeks'), Paint.baked(), this.head);
    for (const side of [-1, 1]) {
      this.eyes.push(add(makeImage(scene, 'rig/front/eye', side * 12, -30), Paint.baked(), this.head));
      this.happyEyes.push(add(makeImage(scene, 'rig/front/eye-happy', side * 12, -31), Paint.baked(), this.head));
    }
    this.eyeScale = (this.eyes[0] as Phaser.GameObjects.Image).scaleY;
    this.smile = add(makeImage(scene, 'rig/front/mouth-smile', 0, -15), Paint.baked(), this.head);
    this.laugh = add(makeImage(scene, 'rig/front/mouth-laugh', 0, -15), Paint.baked(), this.head);
    add(makeImage(scene, 'rig/front/hair-top'), Paint.two(hairMain, hairHi), this.head);
    if (look.hairStyle === 'long') add(makeImage(scene, 'rig/front/hair-side-long'), Paint.mask(hairMain), this.head);
    else add(makeImage(scene, 'rig/front/ties'), Paint.mask(hex(look.ties)), this.head);
    add(makeImage(scene, 'rig/front/lamp'), Paint.baked(), this.head);

    this.setFace('happy', 0);
    this.applyPose(createFrontPose());
    this.setDepthTint(0xffffff);
  }

  setDepthTint(d: number): void {
    if (d === this.depthTint) return;
    this.depthTint = d;
    for (const p of this.parts) p.paint.apply(p.obj, d, p.detail);
  }

  setFace(face: FrontFace, blink: number): void {
    const laughing = face === 'laughing';
    for (const e of this.eyes) {
      e.setVisible(!laughing);
      e.setScale(this.eyeScale, this.eyeScale * Math.max(0.12, 1 - blink));
    }
    for (const e of this.happyEyes) e.setVisible(laughing);
    this.smile.setVisible(!laughing);
    this.laugh.setVisible(laughing);
  }

  applyPose(p: FrontPose): void {
    // Sitting lowers the body so the seat rests on the feet line (the deck top) and the legs
    // hang down in front of the deck edge.
    const sitDrop = 80 * p.sit;
    this.body.y = sitDrop + p.bob;
    this.head.rotation = p.head;
    const hc = Math.cos(p.head);
    const hs = Math.sin(p.head);
    if (this.hairBack) this.hairBack.setPosition(0, NECK_Y).setRotation(p.head);
    this.pigtails.forEach((pt, i) => {
      const side = i === 0 ? -1 : 1;
      const lx = side * 34.6;
      const ly = -13.6;
      pt.setPosition(lx * hc - ly * hs, NECK_Y + lx * hs + ly * hc);
      pt.setRotation(p.head - side * 0.24 + Math.sin(p.bob * 0.5) * 0.04);
    });
    const legs = [p.leftLeg, p.rightLeg];
    this.legs.forEach((leg, i) => {
      const side = i === 0 ? -1 : 1;
      leg.setPosition(side * (11.5 + 2 * p.sit), -82 + 6 * p.sit).setRotation(legs[i] as number);
      const a = Math.PI / 2 + (legs[i] as number);
      const len = 78 - 2 * p.sit;
      (this.feet[i] as Phaser.GameObjects.Image)
        .setPosition(leg.x + Math.cos(a) * len + side * 3, leg.y + Math.sin(a) * len)
        .setRotation(legs[i] as number);
    });
    this.arm(0, -22, p.leftShoulder, p.leftElbow);
    this.arm(1, 22, p.rightShoulder, p.rightElbow);
  }

  private arm(i: number, sx: number, a1: number, a2: number): void {
    const sy = -140;
    const kx = sx + Math.cos(a1) * ARM.len1;
    const ky = sy + Math.sin(a1) * ARM.len1;
    const ex = kx + Math.cos(a1 + a2) * ARM.len2;
    const ey = ky + Math.sin(a1 + a2) * ARM.len2;
    const cx = 2 * kx - (sx + ex) / 2;
    const cy = 2 * ky - (sy + ey) / 2;
    const xs = this.xs;
    const ys = this.ys;
    for (let k = 0; k < ARM_POINTS - 2; k++) {
      const t = k / (ARM_POINTS - 3);
      const u = 1 - t;
      xs[k + 1] = u * u * sx + 2 * u * t * cx + t * t * ex;
      ys[k + 1] = u * u * sy + 2 * u * t * cy + t * t * ey;
    }
    let dx = cx - sx;
    let dy = cy - sy;
    let d = Math.hypot(dx, dy) || 1;
    xs[0] = sx - (dx / d) * ARM.cap;
    ys[0] = sy - (dy / d) * ARM.cap;
    dx = ex - cx;
    dy = ey - cy;
    d = Math.hypot(dx, dy) || 1;
    xs[ARM_POINTS - 1] = ex + (dx / d) * ARM.cap;
    ys[ARM_POINTS - 1] = ey + (dy / d) * ARM.cap;
    (this.arms[i] as StripMesh).setPoints(xs, ys);
    (this.hands[i] as Phaser.GameObjects.Image).setPosition(ex + (dx / d) * 2, ey + (dy / d) * 2);
  }
}
