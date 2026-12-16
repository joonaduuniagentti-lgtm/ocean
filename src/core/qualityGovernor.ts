/**
 * Adaptive quality (DESIGN §12): watches the frame interval and steps the quality tier down when
 * frames are sustained slow, and back up when there is sustained headroom.
 */

export interface GovernorParams {
  /** Number of tiers; tier 0 is the best. */
  tiers: number;
  /** Smoothing of the frame-time average, per second. */
  averageRate: number;
  /** Average frame time (ms) above which the game is struggling. */
  slowMs: number;
  /** Average frame time (ms) below which there is headroom. */
  fastMs: number;
  /** Seconds of sustained slowness before stepping down. */
  downAfter: number;
  /** Seconds of sustained headroom before stepping up. */
  upAfter: number;
  /** Seconds to wait after a change before judging again. */
  cooldown: number;
  /** Frame intervals longer than this are ignored (tab switches, hitches). */
  ignoreAboveMs: number;
}

export class QualityGovernor {
  tier = 0;
  average = 16.7;
  private slowFor = 0;
  private fastFor = 0;
  private cooldown = 0;
  private locked = false;

  constructor(private readonly p: GovernorParams) {}

  /** Fixes the tier (a settings override); `null` returns to automatic. */
  lock(tier: number | null): void {
    this.locked = tier !== null;
    if (tier !== null) this.tier = Math.max(0, Math.min(this.p.tiers - 1, tier));
    this.slowFor = 0;
    this.fastFor = 0;
  }

  /** Feeds one frame. Returns the new tier when it changed, otherwise -1. */
  update(frameMs: number): number {
    if (this.locked || !(frameMs > 0) || frameMs > this.p.ignoreAboveMs) return -1;
    const dt = frameMs / 1000;
    const k = 1 - Math.exp(-this.p.averageRate * dt);
    this.average += (frameMs - this.average) * k;
    if (this.cooldown > 0) {
      this.cooldown -= dt;
      return -1;
    }
    this.slowFor = this.average > this.p.slowMs ? this.slowFor + dt : 0;
    this.fastFor = this.average < this.p.fastMs ? this.fastFor + dt : 0;
    if (this.slowFor >= this.p.downAfter && this.tier < this.p.tiers - 1) return this.change(this.tier + 1);
    if (this.fastFor >= this.p.upAfter && this.tier > 0) return this.change(this.tier - 1);
    return -1;
  }

  private change(tier: number): number {
    this.tier = tier;
    this.slowFor = 0;
    this.fastFor = 0;
    this.cooldown = this.p.cooldown;
    return tier;
  }
}
