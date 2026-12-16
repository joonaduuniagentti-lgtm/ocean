import { describe, expect, it } from 'vitest';
import { QualityGovernor } from '../src/core/qualityGovernor.ts';
import { QUALITY_GOVERNOR } from '../src/config/tuning.ts';
import { QUALITY_TIERS } from '../src/config/quality.ts';

function feed(g: QualityGovernor, ms: number, seconds: number): number[] {
  const changes: number[] = [];
  for (let t = 0; t < seconds * 1000; t += ms) {
    const c = g.update(ms);
    if (c >= 0) changes.push(c);
  }
  return changes;
}

describe('quality governor', () => {
  it('steps down when frames are sustained slow and back up with headroom', () => {
    const g = new QualityGovernor(QUALITY_GOVERNOR);
    expect(feed(g, 16.7, 20)).toEqual([]);
    expect(feed(g, 28, 12)).toEqual([1, 2]);
    expect(g.tier).toBe(QUALITY_TIERS.length - 1);
    expect(feed(g, 12, 30)).toEqual([1, 0]);
  });

  it('ignores single hitches', () => {
    const g = new QualityGovernor(QUALITY_GOVERNOR);
    feed(g, 16.7, 2);
    g.update(400);
    expect(feed(g, 16.7, 5)).toEqual([]);
  });

  it('a locked tier never changes', () => {
    const g = new QualityGovernor(QUALITY_GOVERNOR);
    g.lock(0);
    expect(feed(g, 40, 10)).toEqual([]);
  });

  it('tiers step the resolution down 1.0 -> 0.85 -> 0.7', () => {
    expect(QUALITY_TIERS.map((t) => t.resolutionScale)).toEqual([1, 0.85, 0.7]);
  });
});
