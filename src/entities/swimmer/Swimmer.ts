/**
 * One sister: movement state plus the animation that drives her two rigs (front view on the
 * dock, side view everywhere else). Movement itself (steering, following, collisions) is done by
 * the swim phase with the pure modules in src/core.
 */
import type Phaser from 'phaser';
import { clamp, clamp01, damp, dampAngle, DEG, lerp, smoothstep, wrapAngle } from '../../core/math.ts';
import { mixRgb, mulRgb } from '../../core/color.ts';
import type { BodyCircle } from '../../core/seabed.ts';
import { createLamp, type LampState } from '../../core/light.ts';
import { DOCK, EMOTE, GIGGLE, JUMP, LEAD, MERMAID, RIDE, SURFACE, SWIM_ANIM, LIGHT, SHARK_FX, SIGNALS } from '../../config/tuning.ts';
import { SIG_AWAY, SIG_COME, SIG_NONE, SIG_PLAY } from '../signals.ts';
import type { CharacterId, CharacterLook } from '../../data/characters.ts';
import { FrontRig, createFrontPose, type FrontPose } from './FrontRig.ts';
import { SideRig, createPose, type Expression, type SidePose } from './SideRig.ts';
import { NECK_X, NECK_Y } from './hairStyles.ts';

export type SwimmerMode = 'stand' | 'sit' | 'turn' | 'run' | 'air' | 'swim' | 'ride';

/** Collision circles in body-local units (scale 1). */
export const BODY_CIRCLES: readonly BodyCircle[] = [
  { ox: 52, oy: -22, r: 27 },
  { ox: 8, oy: 0, r: 22 },
  { ox: -40, oy: 6, r: 17 },
  { ox: -112, oy: 6, r: 9 },
];

const TAU = Math.PI * 2;

/** Headlamp lens in head space (from the neck) and the beam's tilt from the head's axis. */
const LAMP_X = 63;
const LAMP_Y = -30;
const LAMP_TILT = -0.06;

/** Feet as collision circles (positions follow the pose; the last two entries of `circles`). */
const FOOT_RADIUS = 8;

export interface SwimmerEvents {
  bubble(x: number, y: number, size: number): void;
  drip(x: number, y: number): void;
}

export class Swimmer {
  readonly side: SideRig;
  readonly front: FrontRig;
  readonly scale: number;
  mode: SwimmerMode = 'stand';
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  /** Body rotation (radians) of the side rig. */
  angle = 0;
  facing = 1;
  /** Animated horizontal flip, -1..1 (turning). */
  private flip = 1;
  private time = Math.random() * 10;
  private kick = 0;
  private stroke = 0;
  private treadW = 1;
  private surfaceW = 0;
  private dashW = 0;
  dashT = 0;
  private emote: Expression = 'happy';
  private emoteT = 0;
  /** The tail's kick cycle (slower and wider than the legs'). */
  private tailKick = 0;
  /** Seconds of giggling left (a cleaner tickles her), and the shake added to the angle last frame. */
  private giggleT = 0;
  private shake = 0;
  /** Shark mood: 0 none, 1 hiding (worried, faded), 2 scared (startled). */
  private mood = 0;
  private alpha = 1;
  /** Vanishing into the shark's bubbles, 0..1 (see setGulp). */
  private gulp = 0;
  /** Cannonball tuck, 0..1: on in the air, then she uncurls in the water. */
  private tuckW = 0;
  /** Body and feet collision circles, body units (the feet move with the pose). */
  readonly circles: BodyCircle[] = [...BODY_CIRCLES.map((c) => ({ ...c })), { ox: -112, oy: 6, r: FOOT_RADIUS }, { ox: -112, oy: 6, r: FOOT_RADIUS }];
  /** Riding: 0..1 blend from where she was into the hold. */
  private rideW = 0;
  private rideFromX = 0;
  private rideFromY = 0;
  /** Cheering on the dock (the fish book is complete). */
  cheer = 0;
  private blinkIn = 2;
  private blink = 0;
  private bubbleIn = 1;
  private prevAngle = 0;
  private prevVx = 0;
  private prevVy = 0;
  private glanceX = 0;
  private glanceY = 0;
  private readonly pose: SidePose = createPose();
  private readonly fpose: FrontPose = createFrontPose();
  /** Front-view state on the dock. */
  private wet = false;
  private waveT = 0;
  private dripIn = 0;
  private turnT = 0;
  private turnDir = 1;
  /** The headlamp (switched by the swim phase from depth and dark areas). */
  readonly lamp: LampState = createLamp();
  /** Run-up and jump progress, set by the jump phase. */
  runPhase = 0;
  airT = 0;
  private readonly tmp = { x: 0, y: 0 };
  /** The hand signal she is showing (SIG_*), seconds into it, and its length. */
  private sign = SIG_NONE;
  private signT = 0;
  private signTotal = 0;

  constructor(
    scene: Phaser.Scene,
    readonly id: CharacterId,
    readonly look: CharacterLook,
    private readonly events: SwimmerEvents,
  ) {
    this.scale = look.scale;
    this.side = new SideRig(scene, look);
    this.front = new FrontRig(scene, look);
    this.side.root.setScale(this.scale);
    this.front.root.setScale(this.scale);
    this.waveT = id === 'big' ? 1.5 : 99;
  }

  /**
   * Depth tint for both rigs (they take only part of it, to stay more readable than the
   * scenery), times `dim`, the darkening of deep or dark water.
   */
  setDepthTint(tint: number, dim = 0xffffff): void {
    const t = mulRgb(mixRgb(0xffffff, tint, LIGHT.swimmerTintAmount), dim);
    this.side.setDepthTint(t);
    this.front.setDepthTint(t);
  }

  // ---------------------------------------------------------------- dock (front view)

  standAt(x: number, deckY: number, wet = false): void {
    this.stopSign();
    this.mode = 'stand';
    this.wet = wet;
    this.x = x;
    this.y = deckY;
    this.vx = 0;
    this.vy = 0;
    this.front.root.setVisible(true).setPosition(x, deckY).setScale(this.scale);
    this.side.root.setVisible(false);
    this.fpose.sit = 0;
  }

  sitAt(x: number, deckY: number, wet: boolean): void {
    this.standAt(x, deckY, wet);
    this.mode = 'sit';
    this.fpose.sit = 1;
    this.dripIn = 0.2;
  }

  /** Front-view idle animation: breathing, blinking, waving, sitting with swinging legs. */
  updateDock(dt: number): void {
    this.time += dt;
    this.tickBlink(dt);
    const p = this.fpose;
    const t = this.time;
    const sitting = this.mode === 'sit';
    p.sit = damp(p.sit, sitting ? 1 : 0, 6, dt);
    p.bob = Math.sin(t * 2.2) * (sitting ? 1.5 : 1);
    p.head = Math.sin(t * 0.9) * 0.05;
    if (sitting) {
      p.leftLeg = Math.sin(t * 3.1) * 0.28;
      p.rightLeg = Math.sin(t * 3.1 + 2.2) * 0.28;
      p.leftShoulder = lerp(p.leftShoulder, 2.15, 1 - Math.exp(-8 * dt));
      p.leftElbow = -0.1;
      p.rightShoulder = lerp(p.rightShoulder, 0.99, 1 - Math.exp(-8 * dt));
      p.rightElbow = 0.1;
      p.head = Math.sin(t * 5) * 0.06;
      this.front.setFace('laughing', 0);
      if (this.wet) {
        this.dripIn -= dt;
        if (this.dripIn <= 0) {
          this.dripIn = DOCK.dripInterval * (0.6 + Math.random() * 0.8);
          const sx = this.x + (Math.random() - 0.5) * 60 * this.scale;
          this.events.drip(sx, this.y - Math.random() * 60 * this.scale);
        }
      }
    } else if (this.cheer > 0) {
      // Both arms up, waving, hopping: the fish book is complete.
      this.cheer = Math.max(0, this.cheer - dt);
      p.leftLeg = 0;
      p.rightLeg = 0;
      p.bob = -Math.abs(Math.sin(t * 7)) * 12;
      p.leftShoulder = lerp(p.leftShoulder, -2.3 + Math.sin(t * 11) * 0.25, 1 - Math.exp(-12 * dt));
      p.leftElbow = -0.2;
      p.rightShoulder = lerp(p.rightShoulder, -0.85 + Math.sin(t * 11 + 1.5) * 0.25, 1 - Math.exp(-12 * dt));
      p.rightElbow = 0.2;
      this.front.setFace('laughing', 0);
    } else {
      p.leftLeg = 0;
      p.rightLeg = 0;
      this.waveT -= dt;
      const waving = this.waveT < 0 && this.waveT > -1.8;
      if (this.waveT < -1.8) this.waveT = DOCK.waveInterval;
      p.leftShoulder = 1.8 + Math.sin(t * 1.3) * 0.03;
      p.leftElbow = 0.12;
      if (waving) {
        // Upper arm out to the side, forearm up: the hand waves beside the head, not over it.
        p.rightShoulder = lerp(p.rightShoulder, -0.45, 1 - Math.exp(-10 * dt));
        p.rightElbow = -0.95 + Math.sin(t * 12) * 0.35;
      } else {
        p.rightShoulder = lerp(p.rightShoulder, 1.34, 1 - Math.exp(-8 * dt));
        p.rightElbow = lerp(p.rightElbow, -0.12, 1 - Math.exp(-8 * dt));
      }
      this.front.setFace('happy', this.blink);
    }
    this.front.applyPose(p);
    this.front.root.setPosition(this.x, this.y);
  }

  // ---------------------------------------------------------------- run-up and jump (side view, scripted)

  /** Starts turning from the front view to running sideways (facing `dir`). */
  startTurn(dir: number): void {
    this.mode = 'turn';
    this.turnT = 0;
    this.turnDir = dir;
    this.facing = dir;
    this.flip = dir;
    this.fpose.sit = 0;
  }

  /** Returns true when the turn has finished. */
  updateTurn(dt: number, turnTime: number): boolean {
    this.turnT += dt;
    const u = clamp01(this.turnT / turnTime);
    if (u < 0.5) {
      this.front.root.setVisible(true).setScale(this.scale * (1 - u * 2), this.scale);
      this.side.root.setVisible(false);
    } else {
      this.front.root.setVisible(false).setScale(this.scale);
      this.side.root.setVisible(true);
      this.angle = -this.turnDir * Math.PI / 2;
      this.poseRun(0, 0);
      this.side.applyPose(this.pose);
      this.side.setExpression('happy', 0, 0, 0);
      this.side.resetHair();
      this.side.root.setScale(this.scale * this.turnDir * (u - 0.5) * 2, this.scale);
      this.placeSide();
    }
    this.front.applyPose(this.fpose);
    return u >= 1;
  }

  /** Running on the dock: x/y are set by the caller; `speed01` drives the stride. */
  updateRun(dt: number, speed01: number): void {
    this.mode = 'run';
    this.time += dt;
    this.runPhase += dt * TAU * lerp(1.2, 2.6, speed01);
    this.angle = -this.facing * Math.PI / 2;
    this.poseRun(this.runPhase, speed01);
    this.side.root.setScale(this.scale * this.facing, this.scale);
    this.side.applyPose(this.pose);
    this.stepHair(dt);
    this.placeSide(Math.abs(Math.sin(this.runPhase)) * -5 * speed01);
  }

  private poseRun(phase: number, s: number): void {
    const p = this.pose;
    const sw = Math.sin(phase) * 0.55 * s;
    p.head = Math.PI / 2 - 0.15;
    p.frontThigh = Math.PI - sw;
    p.backThigh = Math.PI + sw;
    p.frontKnee = 0.15 + 0.9 * s * Math.max(0, Math.sin(phase + 1.2));
    p.backKnee = 0.15 + 0.9 * s * Math.max(0, Math.sin(phase + 1.2 + Math.PI));
    p.frontShoulder = Math.PI + sw * 0.9;
    p.backShoulder = Math.PI - sw * 0.9;
    p.frontElbow = -0.8;
    p.backElbow = -0.8;
  }

  /**
   * In the air, a cannonball: `u` goes 0..1 from take-off to entering the water (position set by
   * the caller). She springs up, hugs her knees into a ball at once and tips back a little.
   */
  updateAir(dt: number, u: number): void {
    this.mode = 'air';
    this.time += dt;
    const k = smoothstep(0, 0.28, u);
    this.tuckW = k;
    // Upright, leaning back a little in the middle of the jump.
    this.angle = this.facing * (-Math.PI / 2 - 0.32 * Math.sin(Math.PI * u) * k);
    this.poseRun(0.6, 0.6);
    this.blendTuck(k);
    this.side.applyPose(this.pose);
    this.side.setExpression('delighted', 0, 0, 0);
    this.stepHair(dt);
    this.placeSide();
  }

  /** Mixes the cannonball tuck (knees hugged to the chest) into the current pose. */
  private blendTuck(w: number): void {
    if (w <= 0) return;
    const p = this.pose;
    // Thighs up to the chest, heels tucked under, both arms wrapped round the shins.
    p.head = lerp(p.head, Math.PI / 2 - 0.08, w);
    p.frontThigh = lerp(p.frontThigh, 1.05, w);
    p.backThigh = lerp(p.backThigh, 1.15, w);
    p.frontKnee = lerp(p.frontKnee, 2.75, w);
    p.backKnee = lerp(p.backKnee, 2.7, w);
    p.frontShoulder = lerp(p.frontShoulder, 1.9, w);
    p.frontElbow = lerp(p.frontElbow, 1.0, w);
    p.backShoulder = lerp(p.backShoulder, 1.8, w);
    p.backElbow = lerp(p.backElbow, 1.05, w);
  }

  /** Enters the water: switches to swimming with the given velocity (still tucked; she uncurls). */
  enterWater(vx: number, vy: number): void {
    this.mode = 'swim';
    this.vx = vx;
    this.vy = vy;
    this.treadW = 0;
    this.front.root.setVisible(false);
    this.side.root.setVisible(true);
  }

  /** Places a swimmer straight into the water (skipping the jump, or a start position). */
  placeInWater(x: number, y: number, facing: number): void {
    this.stopSign();
    this.mode = 'swim';
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.flip = facing;
    this.angle = facing * SWIM_ANIM.treadAngleDeg * DEG;
    this.prevAngle = this.angle;
    this.treadW = 1;
    this.tuckW = 0;
    this.front.root.setVisible(false);
    this.side.root.setVisible(true).setScale(this.scale * facing, this.scale);
    this.side.resetHair();
  }

  // ---------------------------------------------------------------- swimming (side view)

  dash(dirX: number, dirY: number, speed: number, time: number): void {
    const d = Math.hypot(dirX, dirY) || 1;
    this.vx = (dirX / d) * speed;
    this.vy = (dirY / d) * speed;
    this.dashT = time;
  }

  /** How far she is a mermaid, 0..1 (the magic shell). */
  setMermaid(w: number): void {
    this.side.setMermaid(w);
  }

  /** Giggles: a delighted face and a quick little shake (a cleaner tickles her). */
  giggle(): void {
    this.setEmote('delighted');
    this.giggleT = GIGGLE.time;
  }

  setEmote(e: Expression): void {
    this.emote = e;
    this.emoteT = e === 'delighted' ? EMOTE.delightedTime : e === 'startled' ? EMOTE.startledTime : 0;
    if (e === 'startled') this.vx -= this.facing * EMOTE.startledRecoil;
  }

  /**
   * Shows a hand signal (SIG_COME, SIG_AWAY, SIG_PLAY) for `total` seconds: her arms sign while
   * she keeps swimming as she was (the rest of the body does not change).
   */
  startSign(kind: number, total = SIGNALS.time): void {
    if (this.mode !== 'swim') return;
    this.sign = kind;
    this.signT = 0;
    this.signTotal = total;
    if (kind === SIG_PLAY) this.setEmote('delighted');
  }

  /** Stops signing at once (the shark, a ride, back to the dock). */
  stopSign(): void {
    this.sign = SIG_NONE;
  }

  /** The signal she is showing (SIG_NONE when not signing). */
  get signing(): number {
    return this.sign;
  }

  /** 0..1 how far into the signal (0 when not signing). */
  get signProgress(): number {
    return this.sign === SIG_NONE ? 0 : clamp01(this.signT / this.signTotal);
  }

  /** 0..1: the gesture bubble over her head pops up as she starts and away as she ends. */
  get signPop(): number {
    if (this.sign === SIG_NONE) return 0;
    return smoothstep(0, 0.16, this.signT) * smoothstep(0, 0.2, this.signTotal - this.signT);
  }

  get currentEmote(): Expression {
    return this.emote;
  }

  /** Eyes glance toward a world point (or straight ahead with NaN). */
  lookAt(wx: number, wy: number): void {
    if (!Number.isFinite(wx)) {
      this.glanceX = damp(this.glanceX, 0, 4, 1 / 60);
      this.glanceY = damp(this.glanceY, 0, 4, 1 / 60);
      return;
    }
    // World direction into body-local (mirrored by facing), then into head-local.
    const dx = wx - this.x;
    const dy = wy - this.y;
    const c = Math.cos(-this.angle);
    const s = Math.sin(-this.angle);
    const lx = (dx * c - dy * s) * this.facing;
    const ly = dx * s + dy * c;
    const hc = Math.cos(-this.side.headAngle);
    const hs = Math.sin(-this.side.headAngle);
    const gx = lx * hc - ly * hs;
    const gy = lx * hs + ly * hc;
    const d = Math.hypot(gx, gy) || 1;
    this.glanceX = clamp((gx / d) * 1.8, -1.2, 1.8);
    this.glanceY = clamp((gy / d) * 1.8, -1.8, 1.8);
  }

  /** Animation after the swim phase moved this swimmer. */
  updateSwim(dt: number, surfaceY: number): void {
    this.time += dt;
    this.tickBlink(dt);
    const speed = Math.hypot(this.vx, this.vy);
    const s01 = clamp01(speed / LEAD.maxSpeed);
    if (this.dashT > 0) this.dashT -= dt;
    this.dashW = damp(this.dashW, this.dashT > 0 ? 1 : 0, 12, dt);

    // Facing follows the horizontal direction; a change plays the flip.
    if (Math.abs(this.vx) > 30 && Math.sign(this.vx) !== this.facing) this.facing = Math.sign(this.vx);
    this.flip = approachLinear(this.flip, this.facing, dt * (2 / SWIM_ANIM.turnTime));

    // Treading water fades in smoothly as she slows down (no on/off switch, so no odd poses
    // halfway), and the pose blend is eased so it does not linger between the two.
    const treading = this.dashT > 0 ? 0 : 1 - smoothstep(SWIM_ANIM.treadSpeed * 0.7, SWIM_ANIM.treadSpeed * 2, speed);
    this.treadW = damp(this.treadW, treading, SWIM_ANIM.treadBlendRate, dt);
    const tw = smoothstep(0, 1, this.treadW);
    this.surfaceW = 1 - smoothstep(surfaceY + SURFACE.minY, surfaceY + SURFACE.minY + SURFACE.poseBand, this.y);

    // Body angle: tilt toward the swim direction (plus a slight head-up), or upright when
    // treading. The turning flip (-1..1) is used instead of the facing so a turn straightens
    // the body smoothly rather than snapping the tilt to the other side.
    const maxTilt = SWIM_ANIM.maxTiltDeg * DEG;
    const elev = clamp(Math.atan2(-this.vy, Math.max(Math.abs(this.vx), 1)), -maxTilt, maxTilt) * smoothstep(10, 70, speed);
    const f = this.flip;
    const swimAngle = -f * (elev + 8 * DEG);
    const treadAngle = f * SWIM_ANIM.treadAngleDeg * DEG;
    let target = swimAngle + (treadAngle - swimAngle) * tw;
    target = lerpAngle(target, -f * 14 * DEG, this.surfaceW * (1 - tw) * 0.7);
    if (this.emoteT > 0 && this.emote === 'delighted') target += Math.sin(this.time * 14) * 0.14 * clamp01(this.emoteT);
    this.angle = dampAngle(this.angle, target, SWIM_ANIM.tiltRate, dt);
    // A giggle: a quick shake on top of the angle (taken off again next frame, so it never drifts).
    this.giggleT = Math.max(0, this.giggleT - dt);
    const shake = this.giggleT > 0 ? Math.sin(this.time * GIGGLE.rate) * GIGGLE.amp * clamp01(this.giggleT / 0.3) : 0;
    this.angle += shake - this.shake;
    this.shake = shake;

    // Kick and stroke cycles follow the speed.
    this.kick += dt * TAU * lerp(SWIM_ANIM.kickRateIdle, SWIM_ANIM.kickRateFast, s01) * (1 + this.dashW);
    this.stroke += dt * TAU * lerp(SWIM_ANIM.strokeRateIdle, SWIM_ANIM.strokeRateFast, s01);
    this.tailKick += dt * TAU * lerp(MERMAID.beatIdle, MERMAID.beatFast, s01) * (1 + this.dashW * 0.6);
    this.poseSwim(s01, tw);
    if (this.sign !== SIG_NONE) this.poseSign(dt);
    if (this.tuckW > 0) {
      // Uncurling after the cannonball, upright until she opens out.
      this.tuckW = Math.max(0, this.tuckW - dt / JUMP.uncurlTime);
      const w = smoothstep(0, 1, this.tuckW);
      this.blendTuck(w);
      this.angle = lerpAngle(this.angle, this.facing * -Math.PI / 2, w * 0.6);
    }
    this.side.applyPose(this.pose);
    this.updateFeet();

    this.updateFace(dt);
    this.stepHair(dt);
    const bob = Math.sin(this.time * TAU * SWIM_ANIM.bobRate / 2) * SWIM_ANIM.bobAmplitude * Math.max(this.treadW, 0.3);
    this.side.root.setScale(this.scale * this.flip, this.scale);
    this.placeSide(bob);

    // Bubbles from the mouth, more when swimming fast.
    this.bubbleIn -= dt;
    if (this.bubbleIn <= 0) {
      const fast = clamp01((speed - 40) / (SWIM_ANIM.bubbleSpeed - 40));
      this.bubbleIn = lerp(SWIM_ANIM.bubbleIntervalSlow, SWIM_ANIM.bubbleIntervalFast, fast) * (0.7 + Math.random() * 0.6);
      this.mouthWorld(this.tmp);
      if (this.tmp.y > surfaceY + 6) this.events.bubble(this.tmp.x, this.tmp.y, this.scale * (0.6 + Math.random() * 0.7));
    }
  }

  /**
   * Signing: only the arms change, set in her own facing frame (forward is where she faces, up is
   * up on screen) so a sign reads the same whether she swims along, dives or treads water.
   * "Come here" beckons with the front hand, "go away" flicks it out, "shall we play?" holds both
   * hands out in front, palms up.
   */
  private poseSign(dt: number): void {
    if (this.mood > 0) {
      this.stopSign();
      return;
    }
    this.signT += dt;
    if (this.signT >= this.signTotal) {
      this.stopSign();
      return;
    }
    const u = this.signT;
    const w = smoothstep(0, 0.18, u) * smoothstep(0, 0.25, this.signTotal - u);
    // Her body's rotation in her own facing frame: a screen angle there minus this is body-local.
    const body = this.angle * (this.flip < 0 ? -1 : 1);
    const p = this.pose;
    const arm = (front: boolean, shoulder: number, elbow: number): void => {
      if (front) {
        p.frontShoulder = lerpAngle(p.frontShoulder, shoulder - body, w);
        p.frontElbow = lerp(p.frontElbow, elbow, w);
      } else {
        p.backShoulder = lerpAngle(p.backShoulder, shoulder - body, w);
        p.backElbow = lerp(p.backElbow, elbow, w);
      }
    };
    if (this.sign === SIG_COME) {
      // Arm reaching ahead below her chin, the hand curling up toward her again and again.
      const curl = 0.5 + 0.5 * Math.sin(u * 11 - Math.PI / 2);
      arm(true, 0.3 - 0.1 * curl, -0.15 - 1.7 * curl);
    } else if (this.sign === SIG_AWAY) {
      // The hand flicks out quickly from her chest, and back slowly: "shoo".
      const ph = (u / 0.45) % 1;
      const out = ph < 0.22 ? smoothstep(0, 0.22, ph) : 1 - smoothstep(0.22, 1, ph);
      arm(true, 0.6 - 0.4 * out, -2 * (1 - out) - 0.05);
    } else if (this.sign === SIG_PLAY) {
      // Both hands held out in front of her, palms up, bouncing a little: "shall we play?"
      // (seen from the side, open arms show as two hands offered side by side).
      const bounce = 0.14 * Math.sin(u * 8);
      arm(true, 0.75 - bounce, -1.35 - bounce);
      arm(false, 1.4 - bounce * 0.7, -1.45 - bounce);
    }
  }

  private poseSwim(s01: number, tw: number): void {
    const p = this.pose;
    const kickA = lerp(SWIM_ANIM.kickAmplitudeIdleDeg, SWIM_ANIM.kickAmplitudeFastDeg, s01) * DEG;
    const k = this.kick;
    const st = this.stroke;
    const strokeA = SWIM_ANIM.strokeAmplitudeDeg * DEG;
    const dw = this.dashW;
    // Swimming: legs trail behind and kick alternately; one arm reaches forward, one trails.
    const swFT = Math.PI - 0.15 + kickA * Math.sin(k);
    const swBT = Math.PI + 0.19 + kickA * Math.sin(k + Math.PI);
    const swFK = 0.06 + kickA * 1.1 * Math.max(0, Math.sin(k - 1.1));
    const swBK = 0.06 + kickA * 1.1 * Math.max(0, Math.sin(k + Math.PI - 1.1));
    const swFS = 0.3 + strokeA * Math.sin(st);
    const swFE = -0.34 - 0.15 * Math.sin(st + 0.8);
    const swBS = Math.PI - 0.42 + strokeA * 0.8 * Math.sin(st + Math.PI);
    const swBE = 0.3;
    // Treading: legs below doing a slow bicycle kick, hands sculling in front.
    // Legs hang below (body-local ~PI - 0.9 is straight down at the tread angle) in a slow scissor.
    const trFT = Math.PI - 0.78 + 0.22 * Math.sin(k);
    const trBT = Math.PI - 0.7 + 0.22 * Math.sin(k + Math.PI);
    const trFK = 0.3 + 0.3 * (0.5 + 0.5 * Math.sin(k - 1));
    const trBK = 0.3 + 0.3 * (0.5 + 0.5 * Math.sin(k + Math.PI - 1));
    const trFS = 0.95 + 0.28 * Math.sin(st * 2.2);
    const trFE = -0.7 + 0.2 * Math.sin(st * 2.2 + 1);
    const trBS = 0.75 + 0.28 * Math.sin(st * 2.2 + Math.PI);
    const trBE = -0.55;
    // Dash: streamlined, both arms forward, fast flutter.
    const dFT = Math.PI - 0.05 + 0.12 * Math.sin(k * 1.6);
    const dBT = Math.PI + 0.06 + 0.12 * Math.sin(k * 1.6 + Math.PI);
    // The mermaid tail: one long dolphin beat; hanging down with the fluke swept back when she treads water.
    p.tailBase = Math.PI + lerp(0.02, -0.42, tw);
    p.tailBend = lerp(0, -0.55, tw);
    p.tailWave = lerp(lerp(MERMAID.waveSlow, MERMAID.waveFast, s01), MERMAID.waveIdle, tw);
    p.tailPhase = this.tailKick;
    p.frontThigh = lerp(lerp(swFT, trFT, tw), dFT, dw);
    p.backThigh = lerp(lerp(swBT, trBT, tw), dBT, dw);
    p.frontKnee = lerp(lerp(swFK, trFK, tw), 0.05, dw);
    p.backKnee = lerp(lerp(swBK, trBK, tw), 0.05, dw);
    p.frontShoulder = lerp(lerp(swFS, trFS, tw), -0.1, dw);
    p.frontElbow = lerp(lerp(swFE, trFE, tw), 0.02, dw);
    p.backShoulder = lerp(lerp(swBS, trBS, tw), 0.12, dw);
    p.backElbow = lerp(lerp(swBE, trBE, tw), 0, dw);
    p.head = lerp(lerp(0.06 + Math.sin(st) * 0.03, 0.42, tw), 0, dw) - this.surfaceW * 0.12;
  }

  /** Caught by the shark: 0..1, she shrinks and fades into the bubbles at its mouth. */
  setGulp(g: number): void {
    this.gulp = g;
    const k = 1 - g;
    this.side.root.setScale(this.scale * this.flip * (0.35 + 0.65 * k), this.scale * (0.35 + 0.65 * k));
    this.side.root.setAlpha(this.alpha * k);
  }

  /** Shark mood: 0 none, 1 hiding (faded, worried, peeking), 2 scared (startled). */
  setMood(m: number): void {
    // Only the face changes: a recoil here would slow the escape or turn her toward the shark.
    this.mood = m;
  }

  get currentMood(): number {
    return this.mood;
  }

  private updateFace(dt: number): void {
    if (this.emoteT > 0) {
      this.emoteT -= dt;
      if (this.emoteT <= 0) this.emote = 'happy';
    }
    // Fear wins over everything else; hiding sisters peek with a worried face.
    const face: Expression = this.mood > 0 ? 'startled' : this.emote;
    this.side.setExpression(face, this.blink, this.glanceX, this.glanceY);
    const want = this.mood === 1 ? SHARK_FX.hiddenAlpha : 1;
    this.alpha = damp(this.alpha, want, 5, dt);
    this.side.root.setAlpha(this.alpha);
  }

  /** The feet's collision circles follow the pose (treading legs hang lower than swimming ones). */
  private updateFeet(): void {
    const a = this.circles[this.circles.length - 2] as BodyCircle;
    const b = this.circles[this.circles.length - 1] as BodyCircle;
    a.ox = this.side.backFootAt.x;
    a.oy = this.side.backFootAt.y;
    b.ox = this.side.frontFootAt.x;
    b.oy = this.side.frontFootAt.y;
  }

  // ---------------------------------------------------------------- riding

  /** Starts holding on to a ridden creature. */
  startRide(): void {
    this.stopSign();
    this.mode = 'ride';
    this.rideW = 0;
    this.rideFromX = this.x;
    this.rideFromY = this.y;
    this.setEmote('delighted');
  }

  /** Lets go, keeping the creature's speed. */
  endRide(vx: number, vy: number): void {
    this.mode = 'swim';
    this.vx = vx * RIDE.releaseSpeed;
    this.vy = vy * RIDE.releaseSpeed;
    this.dashT = 0;
  }

  /**
   * Holding on: her front hand at the hold point (hx, hy), the body trailing along the ride
   * direction (`angle`, `facing` as for swimming), legs fluttering, hair streaming.
   */
  updateRide(dt: number, hx: number, hy: number, angle: number, facing: number, vx: number, vy: number): void {
    this.time += dt;
    this.tickBlink(dt);
    this.facing = facing;
    this.flip = approachLinear(this.flip, facing, dt * (2 / SWIM_ANIM.turnTime));
    this.angle = dampAngle(this.angle, angle - facing * 4 * DEG, 8, dt);
    this.treadW = damp(this.treadW, 0, 6, dt);
    this.dashW = damp(this.dashW, 0, 6, dt);
    const speed = Math.hypot(vx, vy);
    this.kick += dt * TAU * lerp(0.9, 2, clamp01(speed / 400));
    this.stroke += dt * TAU * 0.4;
    const p = this.pose;
    const k = this.kick;
    // Both arms reach forward to the hold; legs trail and flutter.
    p.frontShoulder = -0.32 + Math.sin(this.time * 3) * 0.03;
    p.frontElbow = 0.05;
    p.backShoulder = -0.22;
    p.backElbow = 0.08;
    p.frontThigh = Math.PI - 0.1 + 0.16 * Math.sin(k);
    p.backThigh = Math.PI + 0.12 + 0.16 * Math.sin(k + Math.PI);
    p.frontKnee = 0.08 + 0.2 * Math.max(0, Math.sin(k - 1));
    p.backKnee = 0.08 + 0.2 * Math.max(0, Math.sin(k + Math.PI - 1));
    p.head = -0.12;
    this.tailKick += dt * TAU * MERMAID.beatFast * 0.7;
    p.tailBase = Math.PI;
    p.tailBend = 0;
    p.tailWave = MERMAID.waveSlow;
    p.tailPhase = this.tailKick;
    this.side.applyPose(p);
    this.updateFeet();
    this.updateFace(dt);
    // Body position so that the front hand is on the hold point.
    const hand = this.side.frontHandAt;
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const lx = hand.x * this.scale * this.flip;
    const ly = hand.y * this.scale;
    const tx = hx - (lx * c - ly * s);
    const ty = hy - (lx * s + ly * c);
    this.rideW = Math.min(1, this.rideW + dt / RIDE.grabTime);
    const w = smoothstep(0, 1, this.rideW);
    this.x = this.rideFromX + (tx - this.rideFromX) * w;
    this.y = this.rideFromY + (ty - this.rideFromY) * w;
    if (w < 1) {
      this.rideFromX += (tx - this.rideFromX) * Math.min(1, dt * 2);
      this.rideFromY += (ty - this.rideFromY) * Math.min(1, dt * 2);
    }
    this.vx = vx;
    this.vy = vy;
    this.stepHair(dt);
    this.side.root.setScale(this.scale * this.flip, this.scale);
    this.placeSide(0);
  }

  private stepHair(dt: number): void {
    if (!(dt > 0)) return;
    const angVel = (wrapAngle(this.angle - this.prevAngle) / dt) * this.facing;
    const ax = (this.vx - this.prevVx) / dt;
    const ay = (this.vy - this.prevVy) / dt;
    this.prevAngle = this.angle;
    this.prevVx = this.vx;
    this.prevVy = this.vy;
    const c = Math.cos(-this.angle);
    const s = Math.sin(-this.angle);
    const lx = (ax * c - ay * s) * this.facing;
    const ly = ax * s + ay * c;
    const speed = Math.hypot(this.vx, this.vy);
    this.side.stepHair(dt, angVel, clamp(lx, -3000, 3000), clamp(ly, -3000, 3000), this.kick, clamp01(speed / 200));
  }

  private tickBlink(dt: number): void {
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      this.blinkIn = lerp(SWIM_ANIM.blinkIntervalMin, SWIM_ANIM.blinkIntervalMax, Math.random());
      this.blink = 1;
    }
    this.blink = Math.max(0, this.blink - dt / SWIM_ANIM.blinkTime);
  }

  private placeSide(bob = 0): void {
    this.side.root.setPosition(this.x, this.y + bob).setRotation(this.angle);
  }

  /** Body-local point (scale 1) to world. */
  localToWorld(lx: number, ly: number, out: { x: number; y: number }): void {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const x = lx * this.scale * this.facing;
    const y = ly * this.scale;
    out.x = this.x + x * c - y * s;
    out.y = this.y + x * s + y * c;
  }

  mouthWorld(out: { x: number; y: number }): void {
    this.side.mouthLocal(out);
    this.localToWorld(out.x, out.y, out);
  }

  /**
   * Where the headlamp's lens is and where it points (unit vector), following the head and the
   * turning flip; `k` is 0..1, how side-on she is (0 mid-turn, when the beam points at the viewer).
   */
  lampPose(out: { x: number; y: number; dx: number; dy: number; k: number }): void {
    const h = this.side.headAngle;
    const ch = Math.cos(h);
    const sh = Math.sin(h);
    // Lens position in head space (see art/rig/side/lamp.svg), into body space.
    const lx = NECK_X + LAMP_X * ch - LAMP_Y * sh;
    const ly = NECK_Y + LAMP_X * sh + LAMP_Y * ch;
    const f = this.flip;
    const sign = f < 0 ? -1 : 1;
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const bx = lx * this.scale * f;
    const by = ly * this.scale;
    out.x = this.x + bx * c - by * s;
    out.y = this.y + bx * s + by * c;
    // Beam direction: the head's forward axis, tipped up a little.
    const dl = h + LAMP_TILT;
    const ux = Math.cos(dl) * sign;
    const uy = Math.sin(dl);
    out.dx = ux * c - uy * s;
    out.dy = ux * s + uy * c;
    out.k = Math.abs(f);
  }

  headWorld(out: { x: number; y: number }): void {
    const ha = this.side.headAngle;
    // Head centre is 22 units forward and 14 up from the neck.
    const hx = NECK_X + 22 * Math.cos(ha) + 14 * Math.sin(ha);
    const hy = NECK_Y + 22 * Math.sin(ha) - 14 * Math.cos(ha);
    this.localToWorld(hx, hy, out);
  }

  setVisible(v: boolean): void {
    this.side.root.setVisible(v && this.mode !== 'stand' && this.mode !== 'sit');
    this.front.root.setVisible(v && (this.mode === 'stand' || this.mode === 'sit'));
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + wrapAngle(b - a) * t;
}

function approachLinear(v: number, target: number, step: number): number {
  return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}
