import type { SpeciesDef } from '../../core/content/schema.ts';

/** Kampamaneetti: a clear little jelly shimmering in rainbow colours in the dark of the polar abyss; touch it and it glows and rings. */
export const combJelly: SpeciesDef = {
  id: 'combJelly',
  name: 'species.combJelly.name',
  hint: 'species.combJelly.hint',
  art: {
    body: 'creatures/comb-jelly/body',
    pose: 'upright',
    length: 60,
    scale: [0.8, 1.15],
  },
  habitat: {
    zones: ['polarDeep'],
    depth: [20, 92],
    groups: 14,
    perGroup: [1, 3],
    placement: 'water',
    spread: 220,
  },
  movement: { id: 'drifter', params: { pulseRate: 0.3, pulsePush: 40, sinkSpeed: 8, roamRadius: 220, drift: 8 } },
  play: { id: 'bounceGlow', params: { radius: 30, bounce: 0, nudge: 80, note: 12, scale: 5, cooldown: 0.8 } },
  glow: { color: '#B8F4FF', radius: 120, intensity: 0.45, halo: 0.32, body: true },
};
