import type { SpeciesDef } from '../../core/content/schema.ts';

/** Meduusa: glows in the trench; touch it and it glows brighter and sings its own note. */
export const jellyfish: SpeciesDef = {
  id: 'jellyfish',
  name: 'species.jellyfish.name',
  hint: 'species.jellyfish.hint',
  art: {
    body: 'creatures/jellyfish/body',
    parts: [{ frame: 'creatures/jellyfish/tentacles', x: 0, y: 17, motion: 'fin', amp: 0.13, behind: true }],
    pose: 'upright',
    palette: ['#7CF3FF', '#FF9BE8', '#B8A2FF'],
    length: 72,
    scale: [0.8, 1.2],
  },
  habitat: {
    zones: ['trench', 'blueHole', 'polarDeep'],
    depth: [29, 98],
    groups: 22,
    perGroup: [1, 3],
    placement: 'water',
    spread: 280,
  },
  movement: { id: 'drifter', params: { pulseRate: 0.45, pulsePush: 55, sinkSpeed: 12, roamRadius: 240, drift: 9 } },
  play: { id: 'bounceGlow', params: { radius: 34, bounce: 0, nudge: 90, note: 0, scale: 6, cooldown: 0.8 } },
  glow: { radius: 115, intensity: 0.42, halo: 0.26, body: true },
};
