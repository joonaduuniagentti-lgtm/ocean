/** Applies the adaptive quality tier (DESIGN §12) chosen by the frame-time governor. */
import { QualityGovernor } from '../core/qualityGovernor.ts';
import { QUALITY_TIERS, type QualityTier } from '../config/quality.ts';
import { QUALITY_GOVERNOR } from '../config/tuning.ts';

export class Quality {
  private readonly governor = new QualityGovernor(QUALITY_GOVERNOR);
  private readonly listeners: ((t: QualityTier, index: number) => void)[] = [];

  constructor(lockedTier: number | null) {
    if (lockedTier !== null) this.governor.lock(lockedTier);
  }

  get index(): number {
    return this.governor.tier;
  }

  get tier(): QualityTier {
    return QUALITY_TIERS[this.governor.tier] as QualityTier;
  }

  get averageMs(): number {
    return this.governor.average;
  }

  onChange(l: (t: QualityTier, index: number) => void): void {
    this.listeners.push(l);
    l(this.tier, this.index);
  }

  /** Feeds the interval since the previous frame, in milliseconds. */
  frame(intervalMs: number): void {
    const t = this.governor.update(intervalMs);
    if (t >= 0) for (const l of this.listeners) l(this.tier, t);
  }
}
