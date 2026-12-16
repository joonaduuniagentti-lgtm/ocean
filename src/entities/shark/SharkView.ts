/**
 * Draws the shark from its state (src/core/shark.ts): body, swishing tail, a grumpy brow that
 * shows its mood, and an eye that looks at the sister it is after. Comic, never menacing. Also
 * its shadow, which passes in the far layer during the warning.
 */
import type Phaser from 'phaser';
import { dampAngle } from '../../core/math.ts';
import type { SharkPhase, SharkState } from '../../core/shark.ts';
import { SHARK_FX, SHARK_SCALE } from '../../config/tuning.ts';
import { addImage, artScale } from '../../render/art.ts';

/** Part joints in body units (art facing right). */
const TAIL = { x: -190, y: 0 };
const BROW = { x: 152, y: -22 };
const PUPIL = { x: 154, y: -9.5 };
/** Hinge of the open mouth (the back corner of the mouth line in the body art). */
const MOUTH = { x: 146, y: 17 };

export class SharkView {
  readonly objects: Phaser.GameObjects.Image[];
  readonly shadowObjects: Phaser.GameObjects.Image[];
  private readonly body: Phaser.GameObjects.Image;
  private readonly tail: Phaser.GameObjects.Image;
  private readonly brow: Phaser.GameObjects.Image;
  private readonly pupil: Phaser.GameObjects.Image;
  private readonly mouth: Phaser.GameObjects.Image;
  /** How far the mouth is open, 0..1 (eased). */
  private open = 0;
  private readonly shadowBody: Phaser.GameObjects.Image;
  private readonly shadowTail: Phaser.GameObjects.Image;
  private phase = 0;
  private rot = 0;
  private browRot = 0;
  private browLift = 0;

  constructor(scene: Phaser.Scene) {
    this.tail = addImage(scene, 'shark/tail');
    this.body = addImage(scene, 'shark/body');
    this.brow = addImage(scene, 'shark/brow');
    this.pupil = addImage(scene, 'shark/pupil');
    this.mouth = addImage(scene, 'shark/mouth');
    this.objects = [this.tail, this.body, this.mouth, this.brow, this.pupil];
    this.shadowTail = addImage(scene, 'shark/tail').setScrollFactor(0);
    this.shadowBody = addImage(scene, 'shark/body').setScrollFactor(0);
    this.shadowObjects = [this.shadowTail, this.shadowBody];
    this.hide();
    this.setShadow(false, 0, 0, 1, 0, 0);
  }

  hide(): void {
    for (const o of this.objects) o.setVisible(false);
    this.open = 0;
  }

  /** Draws the shark at its state; `lookX/Y` is where its eye looks. */
  update(s: SharkState, dt: number, tint: number, lookX: number, lookY: number, time: number): void {
    this.body.setVisible(true);
    this.tail.setVisible(true);
    this.brow.setVisible(true);
    this.pupil.setVisible(true);
    this.phase += dt * (2 + s.speed * SHARK_FX.tailRate);
    this.rot = dampAngle(this.rot, s.heading, 12, dt);
    const left = Math.cos(this.rot) < 0;
    const sy = left ? -1 : 1;
    // A sniffing shark bobs its nose; a noticing one jerks a little.
    let wob = 0;
    if (s.phase === 'search') wob = Math.sin(time * 9) * 0.05;
    else if (s.phase === 'notice') wob = Math.sin(Math.min(1, s.t * 3) * Math.PI) * -0.12;
    const rot = this.rot + wob * sy;
    const k = SHARK_SCALE;
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const place = (img: Phaser.GameObjects.Image, lx: number, ly: number, a: number, frame: string, sxk = 1, syk = 1): void => {
      const x = lx * k;
      const y = ly * k * sy;
      const u = artScale(frame) * k;
      img.setPosition(s.x + x * cos - y * sin, s.y + x * sin + y * cos).setRotation(rot + a * sy).setScale(u * sxk, u * sy * syk).setTint(tint);
    };
    place(this.body, 0, 0, 0, 'shark/body');
    const swish = Math.sin(this.phase) * (0.12 + Math.min(0.25, s.speed * 0.0006));
    place(this.tail, TAIL.x, TAIL.y, swish, 'shark/tail');
    const mood = browFor(s.phase);
    this.browRot += (mood.rot - this.browRot) * Math.min(1, dt * 10);
    this.browLift += (mood.lift - this.browLift) * Math.min(1, dt * 10);
    place(this.brow, BROW.x, BROW.y + this.browLift, this.browRot, 'shark/brow');
    // The eye looks toward the target (in body space, mirrored when facing left).
    const dx = lookX - s.x;
    const dy = lookY - s.y;
    const lx = (dx * Math.cos(-rot) - dy * Math.sin(-rot)) * 1;
    const ly = (dx * Math.sin(-rot) + dy * Math.cos(-rot)) * sy;
    const d = Math.hypot(lx, ly) || 1;
    const look = Number.isFinite(lookX) ? 3.2 : 0;
    place(this.pupil, PUPIL.x + (lx / d) * look, PUPIL.y + (ly / d) * look, 0, 'shark/pupil');
    // The mouth opens wide in a lunge and snaps shut on a catch.
    const wantOpen = s.phase === 'lunge' ? 1 : s.phase === 'chase' ? 0.25 : 0;
    this.open += (wantOpen - this.open) * Math.min(1, dt * (wantOpen > this.open ? 7 : 16));
    this.mouth.setVisible(this.open > 0.04);
    if (this.open > 0.04) place(this.mouth, MOUTH.x, MOUTH.y, 0.12 * this.open, 'shark/mouth', 1, 0.2 + 0.8 * this.open);
  }

  /** The shadow in the far layer (screen space). */
  setShadow(on: boolean, sx: number, sy: number, dir: number, alpha: number, tint: number): void {
    this.shadowBody.setVisible(on);
    this.shadowTail.setVisible(on);
    if (!on) return;
    const k = SHARK_SCALE * SHARK_FX.shadowScale;
    const ub = artScale('shark/body') * k;
    const ut = artScale('shark/tail') * k;
    const sw = Math.sin(this.phase) * 0.15;
    this.phase += 0.08;
    this.shadowBody.setPosition(sx, sy).setScale(ub * dir, ub).setRotation(0).setAlpha(alpha).setTint(tint);
    this.shadowTail
      .setPosition(sx + TAIL.x * k * dir, sy)
      .setScale(ut * dir, ut)
      .setRotation(sw * dir)
      .setAlpha(alpha)
      .setTint(tint);
  }
}

function browFor(phase: SharkPhase): { rot: number; lift: number } {
  switch (phase) {
    case 'notice':
      return { rot: -0.45, lift: -5 };
    case 'chase':
    case 'lunge':
    case 'caught':
      return { rot: 0.18, lift: 1 };
    case 'search':
      return { rot: 0.08, lift: -1 };
    case 'leave':
      return { rot: -0.15, lift: -2 };
    default:
      return { rot: 0, lift: 0 };
  }
}
