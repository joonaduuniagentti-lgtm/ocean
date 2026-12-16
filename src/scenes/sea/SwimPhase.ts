/**
 * Free swimming (DESIGN §5): the lead swims toward the finger, the follower follows the lead's
 * trail, taps on the follower (or the swap button) exchange the roles.
 */
import { followerSpeedScale, Trail, createFollowMemory, updateFollowTarget } from '../../core/trail.ts';
import { glide, integrate, steerToward } from '../../core/steering.ts';
import { hideZoneAt } from '../../core/world/hide.ts';
import { FOLLOW, FOLLOWER, LEAD, SWAP } from '../../config/tuning.ts';
import type { Swimmer } from '../../entities/swimmer/Swimmer.ts';
import type { SeaScene } from './SeaScene.ts';

export class SwimPhase {
  readonly trail = new Trail(240, 5);
  private readonly mem = createFollowMemory();
  private lastSwap = -10;
  private readonly world = { x: 0, y: 0 };
  private readonly hand = { x: 0, y: 0 };
  private readonly fish = { x: 0, y: 0 };
  private readonly onTap = (sx: number, sy: number): void => this.tap(sx, sy);
  /** Where the steering finger points in the world (valid while steering). */
  targetX = 0;
  targetY = 0;

  constructor(private readonly sea: SeaScene) {}

  enter(): void {
    const { lead, follower } = this.sea;
    this.trail.seedLine(follower.x, follower.y, lead.x, lead.y, this.sea.clock, 0.8);
    this.mem.stillFor = 0;
    this.mem.beside = 0;
    this.sea.swimInput.reset();
  }

  update(dt: number): void {
    const sea = this.sea;
    const input = sea.swimInput;
    input.update();
    input.drainTaps(this.onTap);
    const lead = sea.lead;
    const fol = sea.follower;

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
    integrate(lead, dt);
    sea.keepInWater(lead, dt);
    this.trail.push(lead.x, lead.y, sea.clock);

    // Follower: along the trail, faster when far behind or when the lead hides.
    const hidden = hideZoneAt(sea.world.hideZones, lead.x, lead.y) >= 0;
    updateFollowTarget(this.trail, lead, lead.facing, this.mem, FOLLOW, sea.clock, dt);
    const dist = Math.hypot(this.mem.tx - fol.x, this.mem.ty - fol.y);
    if (fol.dashT <= 0.15) steerToward(fol, this.mem.tx, this.mem.ty, FOLLOWER, dt, followerSpeedScale(dist, hidden, FOLLOW));
    integrate(fol, dt);
    sea.keepInWater(fol, dt);

    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? lead : fol;
      if (sea.spawner.nearest(s.x, s.y, 360, this.fish)) s.lookAt(this.fish.x, this.fish.y);
      else s.lookAt(NaN, NaN);
      s.updateSwim(dt, 0);
    }
    sea.cam.follow(lead.x, lead.y, lead.vx, lead.vy, dt);
    lead.localToWorld(100, 8, this.hand);
    sea.worldView.marker.update(input.steering, this.targetX, this.targetY, this.hand.x, this.hand.y, dt, sea.clock);
  }

  private tap(sx: number, sy: number): void {
    const sea = this.sea;
    sea.screenToWorld(sx, sy, this.world);
    const f = sea.follower;
    // Generous hit area around the follower's body.
    const hit = SWAP.hitRadius * Math.max(1, f.scale);
    f.localToWorld(-10, 0, this.hand);
    if (Math.hypot(this.world.x - this.hand.x, this.world.y - this.hand.y) <= hit) this.swap();
  }

  swap(): void {
    const sea = this.sea;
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
    this.trail.seedLine(oldLead.x, oldLead.y, newLead.x, newLead.y, sea.clock, 0.5);
    this.mem.stillFor = 0;
    this.mem.beside = 0;
  }

  exit(): void {
    this.sea.worldView.marker.update(false, 0, 0, 0, 0, 1, 0);
  }
}
