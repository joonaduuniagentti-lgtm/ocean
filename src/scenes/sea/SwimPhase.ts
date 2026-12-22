/**
 * Free swimming (DESIGN §5): the lead swims toward the finger, the follower follows the lead's
 * trail, taps on the follower (or the swap button) exchange the roles, taps on creatures start
 * their plays. Rides take over both sisters; the shark runs alongside. The hand-signal buttons
 * make the lead sign (DESIGN §8, Hand signals) with her arms as she swims; her sister and nearby
 * creatures answer.
 */
import { followerSpeedScale, keepApart, Trail, createFollowMemory, updateFollowTarget } from '../../core/trail.ts';
import { glide, integrate, steerToward } from '../../core/steering.ts';
import { hideZoneAt } from '../../core/world/hide.ts';
import { damp } from '../../core/math.ts';
import { APART, FOLLOW, FOLLOWER, FRAMING, LEAD, LIGHT_FX, RIDE, SIGNALS, SWAP, VENT } from '../../config/tuning.ts';
import { SIG_AWAY, SIG_COME, SIG_NONE, SIG_PLAY, type SignalKind } from '../../entities/signals.ts';
import { applyLift, ventLift } from '../../core/vent.ts';
import type { Swimmer } from '../../entities/swimmer/Swimmer.ts';
import type { RideState } from '../../entities/behaviours/types.ts';
import type { SeaScene } from './SeaScene.ts';

/** How fast a sister told to go away comes to a stop (per second). */
const SIGN_STOP = 4;

/** Cosine of half the beam's opening (about 15°, the beam art's cone). */
const BEAM_COS = Math.cos((15 * Math.PI) / 180);

export class SwimPhase {
  readonly trail = new Trail(240, 5);
  private readonly mem = createFollowMemory();
  private lastSwap = -10;
  private readonly world = { x: 0, y: 0 };
  private readonly hand = { x: 0, y: 0 };
  private readonly fish = { x: 0, y: 0 };
  private readonly head = { x: 0, y: 0 };
  private readonly hip = { x: 0, y: 0 };
  private readonly lampPose = { x: 0, y: 0, dx: 1, dy: 0, k: 1 };
  private readonly onTap = (sx: number, sy: number): void => this.tap(sx, sy);
  private riding = false;
  /** What the sisters are riding: a creature's ride or a sea current's. */
  private source: RideState | null = null;
  private holdT = 0;
  /** The sister's answer to a signal, waiting `answerIn` seconds. */
  private answer = SIG_NONE;
  private answerIn = 0;
  /** Told to go away, the sister waits this long before following again. */
  private stay = 0;
  private lastSign = -10;
  /** Signals given this dive (tests). */
  signals = 0;
  /** Where the steering finger points in the world (valid while steering). */
  targetX = 0;
  targetY = 0;

  constructor(private readonly sea: SeaScene) {}

  enter(): void {
    const { lead, follower } = this.sea;
    this.trail.seedLine(follower.x, follower.y, lead.x, lead.y, this.sea.clock, 0.8);
    this.mem.stillFor = 0;
    this.mem.beside = 0;
    this.riding = false;
    this.holdT = 0;
    this.answer = SIG_NONE;
    this.stay = 0;
    this.sea.swimInput.reset();
  }

  update(dt: number): void {
    const sea = this.sea;
    // The player is steering the fox through a burrow; the sisters wait outside.
    if (sea.caves.fox.active >= 0) {
      sea.caves.fox.update(dt);
      return;
    }
    const input = sea.swimInput;
    input.update();
    input.drainTaps(this.onTap);
    const lead = sea.lead;
    const fol = sea.follower;
    // A sea current catches the lead when she swims into it (not while riding a creature).
    sea.currents.update(dt, lead, sea.creatures.ride.active);
    const ride = sea.creatures.ride.active ? sea.creatures.ride : this.source && this.riding ? this.source : sea.currents.ride;
    sea.updateLamps(dt);
    // The camera may look up into the sky while riding (a dolphin's leap).
    const b = sea.cam.bounds;
    const top = this.riding ? FRAMING.rideTop : lead.y < FRAMING.surfaceBand ? FRAMING.surfaceTop : FRAMING.swimTop;
    if (!sea.cam.area) b.top = damp(b.top, top, 2, dt);

    if (ride.active && !this.riding) {
      this.riding = true;
      this.source = ride;
      this.holdT = 0;
      lead.startRide();
      fol.startRide();
      sea.signBubbles.hide();
      sea.ctx.overlay.setSignals(false);
      this.answer = SIG_NONE;
      this.stay = 0;
    } else if (!ride.active && this.riding) {
      this.riding = false;
      this.source = null;
      sea.ctx.overlay.setSignals(true);
      lead.endRide(ride.vx, ride.vy);
      fol.endRide(ride.vx, ride.vy);
      sea.keepInWater(lead, dt);
      sea.keepInWater(fol, dt);
      this.trail.seedLine(fol.x, fol.y, lead.x, lead.y, sea.clock, 0.5);
      this.mem.stillFor = 0;
      this.mem.beside = 0;
    }

    if (this.riding) {
      // Holding a finger down lets go.
      if (input.steering) {
        this.holdT += dt;
        if (this.holdT > RIDE.letGoHold) ride.letGo = true;
      } else this.holdT = 0;
      lead.updateRide(dt, ride.ax, ride.ay, ride.angle, ride.facing, ride.vx, ride.vy);
      fol.updateRide(dt, ride.bx, ride.by, ride.angle, ride.facing, ride.vx, ride.vy);
      if (lead.currentEmote !== 'delighted' && lead.currentMood === 0) lead.setEmote('delighted');
      if (fol.currentEmote !== 'delighted' && fol.currentMood === 0) fol.setEmote('delighted');
      this.trail.push(lead.x, lead.y, sea.clock);
      this.reportSwimmers(dt);
      this.updateShark(dt);
      sea.cam.follow(lead.x, lead.y, lead.vx, lead.vy, dt);
      sea.worldView.marker.update(false, 0, 0, 0, 0, dt, sea.clock);
      return;
    }

    // Lead: toward the finger, or gliding to a stop.
    if (input.steering) {
      sea.screenToWorld(input.screenX, input.screenY, this.world);
      this.targetX = this.world.x;
      this.targetY = this.world.y;
    }
    if (lead.dashT > 0.15) {
      // Mid-dash: keep the burst.
    } else if (input.steering) {
      steerToward(lead, this.targetX, this.targetY, LEAD, dt);
    } else {
      glide(lead, LEAD, dt);
    }
    this.warmLift(lead, dt);
    integrate(lead, dt);
    sea.keepInWater(lead, dt);
    this.trail.push(lead.x, lead.y, sea.clock);

    // Follower: along the trail, faster when far behind or when the lead hides, never through
    // the lead's body (sharp U-turns).
    const hidden = hideZoneAt(sea.world.hideZones, lead.x, lead.y) >= 0;
    updateFollowTarget(this.trail, lead, lead.facing, this.mem, FOLLOW, sea.clock, dt);
    const dist = Math.hypot(this.mem.tx - fol.x, this.mem.ty - fol.y);
    this.updateAnswer(dt);
    if (this.stay > 0) {
      // Told to go away: she waits where she is for a moment.
      glide(fol, FOLLOWER, dt);
      const k = Math.exp(-SIGN_STOP * dt);
      fol.vx *= k;
      fol.vy *= k;
    } else if (fol.dashT <= 0.15) steerToward(fol, this.mem.tx, this.mem.ty, FOLLOWER, dt, followerSpeedScale(dist, hidden, FOLLOW));
    this.warmLift(fol, dt);
    integrate(fol, dt);
    keepApart(lead, fol, (lead.scale + fol.scale) / 2, APART, dt);
    sea.keepInWater(fol, dt);

    this.reportSwimmers(dt);
    this.updateShark(dt);
    if (this.sea.phaseName !== 'swim') return;

    const shark = sea.shark;
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? lead : fol;
      // Hiding or scared sisters keep an eye on the shark; otherwise the nearest creature.
      if (shark.present && s.currentMood > 0) s.lookAt(shark.state.x, shark.state.y);
      else if (sea.creatures.nearest(s.x, s.y, 380, this.fish)) s.lookAt(this.fish.x, this.fish.y);
      else s.lookAt(NaN, NaN);
      s.updateSwim(dt, 0);
      sea.signBubbles.update(i, s);
    }
    sea.cam.follow(lead.x, lead.y, lead.vx, lead.vy, dt);
    lead.localToWorld(100, 8, this.hand);
    sea.worldView.marker.update(input.steering, this.targetX, this.targetY, this.hand.x, this.hand.y, dt, sea.clock);
  }

  /**
   * A hand-signal button: the lead signs with her arms as she swims; her sister answers a moment
   * later, and the creatures near her answer too (see CreatureSystem.signal).
   */
  signal(kind: SignalKind): void {
    const sea = this.sea;
    const lead = sea.lead;
    if (this.riding || sea.caves.fox.active >= 0 || lead.mode !== 'swim' || lead.signing !== SIG_NONE || lead.currentMood > 0) return;
    if (sea.clock - this.lastSign < SIGNALS.cooldown) return;
    this.lastSign = sea.clock;
    this.signals++;
    lead.startSign(kind);
    sea.ctx.audio.cue(kind === SIG_COME ? 'signCome' : kind === SIG_AWAY ? 'signAway' : 'signPlay');
    sea.creatures.signal(kind, lead.x, lead.y);
    // "Shall we play?" to the waiting octopus starts its hide-and-seek.
    if (kind === SIG_PLAY && sea.helpers.invite(lead.x, lead.y, SIGNALS.octopusReach)) sea.hints.onCreatureTapped();
    this.answer = kind;
    this.answerIn = SIGNALS.follower.delay;
  }

  /** The sister answers the lead's signal. */
  private updateAnswer(dt: number): void {
    this.stay = Math.max(0, this.stay - dt);
    if (this.answer === SIG_NONE) return;
    this.answerIn -= dt;
    if (this.answerIn > 0) return;
    const kind = this.answer;
    this.answer = SIG_NONE;
    const sea = this.sea;
    const lead = sea.lead;
    const fol = sea.follower;
    const f = SIGNALS.follower;
    if (kind === SIG_COME) {
      // Over to her side, a little behind and below.
      this.stay = 0;
      const tx = lead.x - lead.facing * 70 * lead.scale;
      const ty = lead.y + 60 * lead.scale;
      if (Math.hypot(tx - fol.x, ty - fol.y) > 90) fol.dash(tx - fol.x, ty - fol.y, f.comeSpeed, f.comeTime);
      fol.setEmote('delighted');
    } else if (kind === SIG_AWAY) {
      // Backs off with a giggle and waits a moment.
      let dx = fol.x - lead.x;
      let dy = fol.y - lead.y;
      if (Math.hypot(dx, dy) < 1) {
        dx = -lead.facing;
        dy = 0;
      }
      fol.dash(dx, dy * 0.5, f.awaySpeed, f.awayTime);
      this.stay = f.awayStay;
      fol.setEmote('happy');
    } else {
      // The same open arms back, and hearts between them.
      this.stay = 0;
      fol.startSign(SIG_PLAY);
      sea.effects.hearts((lead.x + fol.x) / 2, Math.min(lead.y, fol.y) - 170 * lead.scale, 5);
    }
  }

  /** A hot spring's warm column carries a sister up like a lift (and she loves it). */
  private warmLift(s: Swimmer, dt: number): void {
    const sea = this.sea;
    if (sea.caves.inside) return;
    const k = ventLift(sea.world.vents, (x) => sea.ground.groundY(x), s.x, s.y);
    if (k <= 0) return;
    s.vy = applyLift(s.vy, k, VENT.lift, VENT.rise, dt);
    if (k > 0.5 && s.currentEmote !== 'delighted' && s.currentMood === 0) s.setEmote('delighted');
  }

  /** Tells the creatures where the sisters are (body as a capsule from head to hips). */
  private reportSwimmers(dt: number): void {
    const sea = this.sea;
    for (let i = 0; i < 2; i++) {
      const s: Swimmer = i === 0 ? sea.lead : sea.follower;
      s.headWorld(this.head);
      s.localToWorld(-40, 6, this.hip);
      sea.creatures.setSwimmer(i, s, this.head.x, this.head.y, this.hip.x, this.hip.y, i === 0, this.riding, dt);
      const lp = this.lampPose;
      s.lampPose(lp);
      const range = LIGHT_FX.beamLength * (0.55 + 0.45 * s.scale) * (0.2 + 0.8 * lp.k);
      sea.creatures.setLamp(i, s.lamp.level, lp.x, lp.y, lp.dx, lp.dy, range, BEAM_COS);
    }
  }

  /** A play pushed a sister away (0 = lead, 1 = follower): a short burst she cannot steer. */
  bounce(i: number, vx: number, vy: number): void {
    if (this.riding) return;
    const s = i === 0 ? this.sea.lead : this.sea.follower;
    s.dash(vx, vy, Math.hypot(vx, vy), LIGHT_FX.bounceTime);
  }

  private updateShark(dt: number): void {
    const sea = this.sea;
    const shark = sea.shark;
    // Riding a current the sisters are swept away from any shark, and at night the shark sleeps.
    shark.update(dt, sea.view, sea.lead, sea.follower, sea.creatures, sea.ctx.save.settings.calmMode || sea.currents.active || sea.nightHere > 0.5 || sea.caves.inside);
    sea.lead.setMood(shark.moodFor(sea.lead));
    sea.follower.setMood(shark.moodFor(sea.follower));
    if (shark.caught >= 0) sea.startCatch(shark.caught);
  }

  private tap(sx: number, sy: number): void {
    const sea = this.sea;
    sea.screenToWorld(sx, sy, this.world);
    // While riding, a tap lets go.
    if (this.riding) {
      (this.source ?? sea.creatures.ride).letGo = true;
      return;
    }
    // An open burrow's mouth: the fox goes in.
    if (sea.caves.inside && sea.caves.fox.tap(this.world.x, this.world.y)) return;
    // The hide-and-seek octopus first (it hides among everything else).
    if (sea.helpers.tap(this.world.x, this.world.y)) {
      sea.hints.onCreatureTapped();
      return;
    }
    const f = sea.follower;
    // Generous hit area around the follower's body.
    const hit = SWAP.hitRadius * Math.max(1, f.scale);
    f.localToWorld(-10, 0, this.hand);
    const followerRatio = Math.hypot(this.world.x - this.hand.x, this.world.y - this.hand.y) / hit;
    const creatureRatio = sea.creatures.hitTest(this.world.x, this.world.y);
    // A creature wins when the tap is closer to its middle than to the follower's, unless the tap
    // is right on her body (she is drawn in front of the creatures).
    if (creatureRatio <= 1 && creatureRatio <= followerRatio && followerRatio > SWAP.onBody) {
      sea.creatures.tapLastHit();
      sea.ctx.audio.cue('tap');
      sea.hints.onCreatureTapped();
    }
    else if (followerRatio <= 1) this.swap();
    else sea.caves.tap(this.world.x, this.world.y);
  }

  swap(): void {
    const sea = this.sea;
    if (this.riding || sea.caves.fox.active >= 0) return;
    if (sea.clock - this.lastSwap < SWAP.cooldown) return;
    this.lastSwap = sea.clock;
    const oldLead: Swimmer = sea.lead;
    const newLead: Swimmer = sea.follower;
    sea.setLead(newLead.id);
    // The new leader dashes past the old one, who eases off and falls in behind.
    const tx = oldLead.x + oldLead.facing * 90 - newLead.x;
    const ty = oldLead.y - newLead.y;
    newLead.dash(tx, ty, SWAP.dashSpeed, SWAP.dashTime);
    oldLead.vx *= SWAP.oldLeadSlow;
    oldLead.vy *= SWAP.oldLeadSlow;
    newLead.mouthWorld(this.hand);
    sea.effects.bubbleBurst(this.hand.x, this.hand.y, 8);
    sea.ctx.audio.cue('swap');
    this.trail.seedLine(oldLead.x, oldLead.y, newLead.x, newLead.y, sea.clock, 0.5);
    this.mem.stillFor = 0;
    this.mem.beside = 0;
    // A pending answer to a signal belonged to the old pair.
    this.answer = SIG_NONE;
    this.stay = 0;
  }

  exit(): void {
    this.answer = SIG_NONE;
    this.stay = 0;
    for (const s of this.sea.both) s.stopSign();
    this.sea.signBubbles.hide();
    this.sea.ctx.overlay.setSignals(true);
    this.riding = false;
    this.source = null;
    if (!this.sea.cam.area) this.sea.cam.bounds.top = FRAMING.swimTop;
    this.sea.worldView.marker.update(false, 0, 0, 0, 0, 1, 0);
  }
}
