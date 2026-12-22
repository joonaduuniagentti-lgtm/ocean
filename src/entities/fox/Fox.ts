/**
 * The little fox who keeps the big sister company (VISUAL_GUIDE "Fox"): an orange fox in a black
 * swimsuit. It sits beside her on the dock, runs and jumps in after her as a cannonball, and
 * paddles along beside her everywhere she swims. It is no target for the shark and plays with
 * nothing; it is company.
 *
 * Drawn from separate parts (art/fox) animated in code. Body-local units: x toward the head,
 * y down; the art faces right and is mirrored when it swims left.
 */
import type Phaser from 'phaser';
import { mixRgb, mulRgb } from '../../core/color.ts';
import { clamp, clamp01, damp, dampAngle, lerp, smoothstep } from '../../core/math.ts';
import { FOX } from '../../config/tuning.ts';
import { addImage, makeImage, setArtScale } from '../../render/art.ts';

export type FoxMode = 'dock' | 'run' | 'air' | 'swim';

/** Where the parts join the body (art units). */
const HEAD = { x: 27, y: -9, scale: 1.12 };
const TAIL = { x: -33, y: -4 };
/** The magic's fish tail (over the rump) and back fin. */
const MER_TAIL = { x: -28, y: 1, scale: 1.05 };
const MER_FIN = { x: -2, y: -17, scale: 0.85 };
const LEGS = {
  farFront: { x: 24, y: 10 },
  farBack: { x: -22, y: 10 },
  nearFront: { x: 20, y: 12 },
  nearBack: { x: -24, y: 12 },
};
/** Far-side legs are a shade darker. */
const FAR_SHADE = 0x9aa4b4;
const TAU = Math.PI * 2;

interface Part {
  img: Phaser.GameObjects.Image;
  shade: number;
}

/** What the fox follows: the big sister's position, speed and facing. */
export interface FoxLeader {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
}

export class Fox {
  readonly root: Phaser.GameObjects.Container;
  mode: FoxMode = 'dock';
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  facing = 1;
  private angle = 0;
  private flip = 1;
  private time = Math.random() * 10;
  private dirX = 1;
  private dirY = 0;
  private paddle = 0;
  /** Cannonball tuck 0..1 (in the air, then uncurling in the water). */
  private tuck = 0;
  private spin = 0;
  private readonly parts: Part[] = [];
  private readonly head: Phaser.GameObjects.Image;
  private readonly tail: Phaser.GameObjects.Image;
  private readonly farFront: Phaser.GameObjects.Image;
  private readonly farBack: Phaser.GameObjects.Image;
  private readonly nearFront: Phaser.GameObjects.Image;
  private readonly nearBack: Phaser.GameObjects.Image;
  /** The fish tail and the little back fin while the mermaid magic lasts. */
  private readonly merTail: Phaser.GameObjects.Image;
  private readonly merFin: Phaser.GameObjects.Image;
  private merW = 0;
  /** What it wears: found in the burrows. */
  private readonly worn: { img: Phaser.GameObjects.Image; frame: string; x: number; y: number }[] = [];
  private tint = -1;
  /** A little paddling bob on the spot, and a seed so it does not move in step with her. */
  private readonly wobble = Math.random() * TAU;

  constructor(scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0);
    const part = (frame: string, x: number, y: number, shade = 0xffffff, scale = 1): Phaser.GameObjects.Image => {
      const img = addImage(scene, frame, x, y, scale);
      this.root.add(img);
      this.parts.push({ img, shade });
      return img;
    };
    this.farFront = part('fox/leg', LEGS.farFront.x, LEGS.farFront.y, FAR_SHADE);
    this.farBack = part('fox/leg', LEGS.farBack.x, LEGS.farBack.y, FAR_SHADE);
    this.tail = part('fox/tail', TAIL.x, TAIL.y);
    this.merTail = part('fox/mer-tail', MER_TAIL.x, MER_TAIL.y);
    this.merFin = part('fox/mer-fin', MER_FIN.x, MER_FIN.y);
    part('fox/body', 0, 0);
    this.head = part('fox/head', HEAD.x, HEAD.y, 0xffffff, HEAD.scale);
    this.nearFront = part('fox/leg', LEGS.nearFront.x, LEGS.nearFront.y);
    this.nearBack = part('fox/leg', LEGS.nearBack.x, LEGS.nearBack.y);
    this.setMermaid(0);
    this.setTint(0xffffff);
  }

  /** The mermaid magic, 0..1: its hind legs and tail turn into a fish tail and a fin grows on its back. */
  setMermaid(w: number): void {
    this.merW = w;
    const fish = w > 0.5;
    for (const o of [this.farBack, this.nearBack, this.tail]) o.setVisible(!fish);
    for (const o of [this.merTail, this.merFin]) o.setVisible(w > 0.02);
    if (w <= 0.02) return;
    setArtScale(this.merTail, MER_TAIL.scale * (0.3 + 0.7 * w));
    setArtScale(this.merFin, MER_FIN.scale * w);
  }

  /** Puts on something it has found: a hat on its helmet, a collar on the helmet's rim; (x, y) from its head's joint. */
  wear(frame: string, x: number, y: number, scale: number): void {
    if (this.worn.some((w) => w.frame === frame)) return;
    const img = makeImage(this.root.scene, frame, 0, 0, scale);
    this.root.addAt(img, this.root.getIndex(this.head) + 1);
    this.parts.push({ img, shade: 0xffffff });
    this.worn.push({ img, frame, x, y });
    this.tint = -1;
  }

  /** Depth tint and darkening, like the sisters. */
  setTint(tint: number, dim = 0xffffff): void {
    const t = mulRgb(mixRgb(0xffffff, tint, FOX.tintAmount), dim);
    if (t === this.tint) return;
    this.tint = t;
    for (const p of this.parts) p.img.setTint(mulRgb(t, p.shade));
  }

  setVisible(v: boolean): void {
    this.root.setVisible(v);
  }

  // ---------------------------------------------------------------- dock

  /** Sits on the deck at x (its rump on `deckY`), facing right. */
  sitAt(x: number, deckY: number): void {
    this.mode = 'dock';
    this.x = x;
    this.y = deckY - FOX.sitHeight * FOX.scale;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.flip = 1;
    this.tuck = 0;
    this.spin = 0;
    this.root.setVisible(true);
  }

  updateDock(dt: number): void {
    this.time += dt;
    const t = this.time;
    // Sitting up: front up, front legs straight down, back legs folded forward, tail swishing.
    this.angle = -FOX.sitAngle;
    this.head.rotation = FOX.sitAngle * 0.9 + Math.sin(t * 1.3) * 0.06 + (Math.sin(t * 0.37) > 0.92 ? 0.25 : 0);
    this.tail.rotation = 0.6 + Math.sin(t * 2.4) * 0.22;
    this.nearFront.rotation = FOX.sitAngle;
    this.farFront.rotation = FOX.sitAngle - 0.08;
    this.nearBack.rotation = -1.15;
    this.farBack.rotation = -1.05;
    this.place(Math.sin(t * 2.2) * 0.8);
  }

  // ---------------------------------------------------------------- run-up and jump

  /** Trotting along the deck; the caller moves x. */
  updateRun(dt: number, speed01: number): void {
    this.mode = 'run';
    this.time += dt;
    this.paddle += dt * TAU * lerp(2, 4.2, speed01);
    const ph = this.paddle;
    this.angle = dampAngle(this.angle, 0, 12, dt);
    this.facing = 1;
    this.flip = 1;
    const sw = 0.7 * speed01;
    this.nearFront.rotation = Math.sin(ph) * sw;
    this.farFront.rotation = Math.sin(ph + 0.6) * sw;
    this.nearBack.rotation = Math.sin(ph + Math.PI) * sw;
    this.farBack.rotation = Math.sin(ph + Math.PI + 0.6) * sw;
    this.head.rotation = Math.sin(ph * 2) * 0.05;
    this.tail.rotation = -0.25 + Math.sin(ph) * 0.15;
    this.place(-Math.abs(Math.sin(ph)) * 6 * speed01);
  }

  /** In the air as a cannonball, `u` 0..1 from take-off to the water (the caller moves x, y). */
  updateAir(dt: number, u: number): void {
    this.mode = 'air';
    this.time += dt;
    this.tuck = smoothstep(0, 0.25, u);
    // A happy forward roll in the air.
    this.spin = FOX.airSpin * smoothstep(0.05, 0.95, u);
    this.angle = 0;
    this.poseTuck(this.tuck);
    this.head.rotation = -0.2 * this.tuck;
    this.place(0);
  }

  enterWater(vx: number, vy: number): void {
    this.mode = 'swim';
    this.vx = vx;
    this.vy = vy;
    this.spin = 0;
  }

  /** Straight into the water beside the big sister (a skipped jump, a start position). */
  placeInWater(x: number, y: number, facing: number): void {
    this.mode = 'swim';
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.dirX = facing;
    this.dirY = 0;
    this.flip = facing;
    this.tuck = 0;
    this.spin = 0;
    this.angle = 0;
    this.root.setVisible(true);
  }

  // ---------------------------------------------------------------- swimming

  /**
   * Paddles to its place beside the big sister: a little behind her middle and below, bobbing
   * gently. `minY` is the highest it may be (its head out at the surface); `floorY(x)` the seabed;
   * `spot`: something it would rather look at (a burrow).
   */
  updateSwim(dt: number, her: FoxLeader, minY: number, floorY: (x: number) => number, spot: { x: number; y: number } | null = null): void {
    this.time += dt;
    const t = this.time;
    // Its spot is set in her own frame: back along the way she swims and out to her belly side,
    // so it stays clear of her whether she glides along or dives head first.
    const hs = Math.hypot(her.vx, her.vy);
    const k = smoothstep(40, 160, hs);
    const wantX = lerp(her.facing, hs > 1 ? her.vx / hs : her.facing, k);
    const wantY = lerp(0, hs > 1 ? her.vy / hs : 0, k);
    const turn = Math.min(1, dt * FOX.spotTurn);
    this.dirX += (wantX - this.dirX) * turn;
    this.dirY += (wantY - this.dirY) * turn;
    const dl = Math.hypot(this.dirX, this.dirY) || 1;
    const ux = this.dirX / dl;
    const uy = this.dirY / dl;
    const side = ux >= 0 ? 1 : -1;
    // Hanging upright in the water her legs point down, so it keeps further back and less low.
    const back = lerp(FOX.idleBehind, FOX.behind, k);
    const low = lerp(FOX.idleBelow, FOX.below, k);
    let tx = her.x - ux * back - uy * side * low + Math.sin(t * 0.7 + this.wobble) * 18;
    let ty = her.y - uy * back + ux * side * low + Math.sin(t * 1.1 + this.wobble) * 12;
    // Near the seabed there is no room below her: it moves further back instead.
    const floorTop = floorY(tx) - FOX.floorGap * FOX.scale;
    if (ty > floorTop) {
      tx -= ux * Math.min(ty - floorTop, low);
      ty = floorTop;
    }
    if (spot) {
      // Something has caught its nose: it goes there and wiggles about.
      tx = spot.x + Math.sin(t * 5) * 6;
      ty = spot.y + Math.sin(t * 3.1) * 5;
    }
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d > FOX.teleport) {
      // Left far behind (a fast ride): it catches up at once, out of sight of the player anyway.
      this.x = tx - her.facing * 80;
      this.y = ty;
      this.vx = her.vx;
      this.vy = her.vy;
    } else {
      // Faster the further it is from its spot; matches her speed when close.
      const want = Math.min(FOX.maxSpeed + Math.max(0, d - FOX.catchUp) * 2, d * FOX.gain);
      const wx = d > 1 ? (dx / d) * want + her.vx * FOX.matchSpeed : her.vx * FOX.matchSpeed;
      const wy = d > 1 ? (dy / d) * want + her.vy * FOX.matchSpeed : her.vy * FOX.matchSpeed;
      this.vx = damp(this.vx, wx, FOX.responsiveness, dt);
      this.vy = damp(this.vy, wy, FOX.responsiveness, dt);
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // In the water: only its head out at the surface, never into the seabed.
    this.y = Math.max(this.y, minY);
    this.y = Math.min(this.y, floorY(this.x) - FOX.floorGap * FOX.scale);
    this.animateSwim(dt, her.facing);
  }

  /** The player steers it (its burrows): moved by the caller, it only paddles. */
  updateSteered(dt: number): void {
    this.time += dt;
    this.animateSwim(dt, this.facing);
  }

  /** Carried along by a sea current with the sisters, to the point (x, y) moving at (vx, vy). */
  updateCarried(dt: number, x: number, y: number, vx: number, vy: number): void {
    this.time += dt;
    if (Math.hypot(x - this.x, y - this.y) > FOX.teleport) {
      this.x = x;
      this.y = y;
    } else {
      this.x = damp(this.x, x, 5, dt);
      this.y = damp(this.y, y, 5, dt);
    }
    this.vx = vx;
    this.vy = vy;
    this.animateSwim(dt, vx >= 0 ? 1 : -1);
  }

  private animateSwim(dt: number, herFacing: number): void {
    const t = this.time;
    const speed = Math.hypot(this.vx, this.vy);
    const s01 = clamp01(speed / FOX.maxSpeed);
    if (Math.abs(this.vx) > 25 && Math.sign(this.vx) !== this.facing) this.facing = Math.sign(this.vx);
    if (speed < 25) this.facing = herFacing;
    this.flip += clamp(this.facing - this.flip, -dt * 7, dt * 7);
    // Tilts toward where it swims (head up a little, like a dog paddling).
    const elev = clamp(Math.atan2(-this.vy, Math.max(Math.abs(this.vx), 1)), -1.1, 1.1) * smoothstep(20, 120, speed);
    this.angle = dampAngle(this.angle, -this.flip * (elev + 0.14), 6, dt);
    this.tuck = Math.max(0, this.tuck - dt / FOX.uncurlTime);

    // Doggy paddle: quick alternating strokes, faster with speed.
    this.paddle += dt * TAU * lerp(1.4, 3.6, s01);
    const ph = this.paddle;
    const a = lerp(0.45, 0.8, s01);
    this.nearFront.rotation = -0.55 + Math.sin(ph) * a;
    this.farFront.rotation = -0.55 + Math.sin(ph + Math.PI) * a;
    this.nearBack.rotation = 0.55 + Math.sin(ph + Math.PI * 0.5) * a * 0.8;
    this.farBack.rotation = 0.55 + Math.sin(ph + Math.PI * 1.5) * a * 0.8;
    this.head.rotation = -0.12 + Math.sin(ph) * 0.05;
    this.tail.rotation = Math.sin(t * 2.2 + this.wobble) * 0.22 - 0.1 * s01;
    if (this.merW > 0) {
      this.merTail.rotation = Math.sin(ph * 0.55) * lerp(0.16, 0.34, s01);
      this.merFin.rotation = Math.sin(ph * 0.55 + 1) * 0.08;
    }
    if (this.tuck > 0) this.poseTuck(smoothstep(0, 1, this.tuck));
    this.place(Math.sin(t * 2.6 + this.wobble) * 2.5);
  }

  /** Legs hugged in, tail wrapped round (the cannonball). */
  private poseTuck(w: number): void {
    if (w <= 0) return;
    this.nearFront.rotation = lerp(this.nearFront.rotation, -1.5, w);
    this.farFront.rotation = lerp(this.farFront.rotation, -1.35, w);
    this.nearBack.rotation = lerp(this.nearBack.rotation, -1.9, w);
    this.farBack.rotation = lerp(this.farBack.rotation, -1.75, w);
    this.tail.rotation = lerp(this.tail.rotation, -1.4, w);
  }

  private place(bob: number): void {
    // Hat and collar go with the head.
    const hr = this.head.rotation;
    const c = Math.cos(hr) * HEAD.scale;
    const s = Math.sin(hr) * HEAD.scale;
    for (const w of this.worn) w.img.setPosition(HEAD.x + w.x * c - w.y * s, HEAD.y + w.x * s + w.y * c).setRotation(hr);
    const k = FOX.scale * (1 - 0.12 * this.tuck);
    this.root
      .setPosition(this.x, this.y + bob)
      .setRotation(this.angle + this.spin * this.facing)
      .setScale(k * this.flip, k);
  }
}
