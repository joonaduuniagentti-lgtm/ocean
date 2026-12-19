import type { SpeciesDef } from '../../core/content/schema.ts';

/** Kuumeduusa: only out at night, softly glowing near the surface; touch it and it sings its note. */
export const moonJelly: SpeciesDef = {
  id: 'moonJelly',
  name: 'species.moonJelly.name',
  hint: 'species.moonJelly.hint',
  art: {
    body: 'creatures/moon-jelly/body',
    parts: [{ frame: 'creatures/moon-jelly/tentacles', x: 0, y: 14, motion: 'fin', amp: 0.12, behind: true }],
    pose: 'upright',
    palette: ['#CFE6FF', '#E8DAFF', '#C9FFF4'],
    length: 76,
    scale: [0.8, 1.15],
  },
  habitat: {
    zones: ['shallows', 'seagrass', 'reef', 'farReef', 'lagoon', 'polar', 'clamField', 'eastBeach'],
    depth: [1.2, 7],
    groups: 18,
    perGroup: [2, 4],
    placement: 'water',
    spread: 240,
  },
  time: 'night',
  movement: { id: 'drifter', params: { pulseRate: 0.4, pulsePush: 50, sinkSpeed: 10, roamRadius: 220, drift: 10 } },
  play: { id: 'bounceGlow', params: { radius: 36, bounce: 0, nudge: 90, note: 0, scale: 6, cooldown: 0.8 } },
  glow: { radius: 80, intensity: 0.32, halo: 0.12, body: true },
};
