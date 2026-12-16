/**
 * `drifter`: floats slowly with gentle pulses, rising and sinking around its home (jellyfish).
 * Each pulse pushes it a little upward; between pulses it sinks and drifts sideways.
 */
import { clamp } from '../../core/math.ts';
import { keepInWater, type BehaviourDef } from './types.ts';

export const drifter: BehaviourDef = {
  id: 'drifter',
  doc: 'floats with slow pulses, rising and sinking around its home (jellyfish)',
  mobile: true,
  reach: (p) => (p.roamRadius ?? 0) + 150,
  params: {
    pulseRate: { min: 0.05, max: 4, default: 0.5, doc: 'pulses per second' },
    pulsePush: { min: 0, max: 300, default: 60, doc: 'upward speed of a pulse, units per second' },
    sinkSpeed: { min: 0, max: 100, default: 14, doc: 'sinking speed between pulses' },
    roamRadius: { min: 0, max: 1500, default: 220, doc: 'how far it drifts from home' },
    drift: { min: 0, max: 100, default: 10, doc: 'sideways drift speed' },
    floorGap: { min: 20, max: 600, default: 110, doc: 'distance kept above the seabed (it rises gently when lower)' },
  },

  init(c, _p, ctx) {
    c.phase = ctx.random() * Math.PI * 2;
    c.a = ctx.random() < 0.5 ? -1 : 1;
  },

  update(c, p, dt, ctx) {
    c.phase += dt * (p.pulseRate as number) * Math.PI * 2;
    const pulse = Math.max(0, Math.sin(c.phase)) ** 2;
    const r = p.roamRadius as number;
    const back = clamp((c.hy - c.y) / Math.max(1, r), -1, 1);
    // Rise gently when sinking too close to the seabed.
    const gap = ctx.ground.groundY(c.x) - c.y;
    const lift = gap < (p.floorGap as number) ? (1 - gap / (p.floorGap as number)) * 40 : 0;
    c.vy = -pulse * (p.pulsePush as number) + (p.sinkSpeed as number) * (1 - pulse) + back * 12 - lift;
    if (Math.abs(c.x - c.hx) > r) c.a = c.x > c.hx ? -1 : 1;
    c.vx = c.a * (p.drift as number) * c.pace;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    keepInWater(c, ctx, 40, 60);
    c.heading = -Math.PI / 2;
    c.squash = pulse * 0.18 - 0.06;
  },
};
