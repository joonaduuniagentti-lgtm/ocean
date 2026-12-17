/**
 * Free swimming (DESIGN §5): the lead swims toward the finger, the follower follows the lead's
 * trail, taps on the follower (or the swap button) exchange the roles, taps on creatures start
 * their plays. Rides take over both sisters; the shark runs alongside.
 */
import { followerSpeedScale, keepApart, Trail, createFollowMemory, updateFollowTarget } from '../../core/trail.ts';
import { glide, integrate, steerToward } from '../../core/steering.ts';
import { hideZoneAt } from '../../core/world/hide.ts';
import { damp } from '../../core/math.ts';
import { APART, FOLLOW, FOLLOWER, FRAMING, LEAD, LIGHT_FX, RIDE, SWAP, VENT } from '../../config/tuning.ts';
import { applyLift, ventLift } from '../../core/vent.ts';
import type { Swimmer } from '../../entities/swimmer/Swimmer.ts';
import type { RideState } from '../../entities/behaviours/types.ts';
import type { SeaScene } from './SeaScene.ts';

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
    this.sea.swimInput.reset();
  }

  update(dt: number): void {
    const sea = this.sea;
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
    b.top = damp(b.top, top, 2, dt);

    if (ride.active && !this.riding) {
      this.riding = true;
      this.source = ride;
      this.holdT = 0;
      lead.startRide();
      fol.startRide();
    } else if (!ride.active && this.riding) {
      this.riding = false;
      this.source = null;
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
    if (fol.dashT <= 0.15) steerToward(fol, this.mem.tx, this.mem.ty, FOLLOWER, dt, followerSpeedScale(dist, hidden, FOLLOW));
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
    }
    sea.cam.follow(lead.x, lead.y, lead.vx, lead.vy, dt);
    lead.localToWorld(100, 8, this.hand);
    sea.worldView.marker.update(input.steering, this.targetX, this.targetY, this.hand.x, this.hand.y, dt, sea.clock);
  }

  /** A hot spring's warm column carries a sister up like a lift (and she loves it). */
  private warmLift(s: Swimmer, dt: number): void {
    const sea = this.sea;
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
    shark.update(dt, sea.view, sea.lead, sea.follower, sea.creatures, sea.ctx.save.settings.calmMode || sea.currents.active || sea.night > 0.5);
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
  }

  swap(): void {
    const sea = this.sea;
    if (this.riding) return;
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
  }

  exit(): void {
    this.riding = false;
    this.source = null;
    this.sea.cam.bounds.top = FRAMING.swimTop;
    this.sea.worldView.marker.update(false, 0, 0, 0, 0, 1, 0);
  }
}
