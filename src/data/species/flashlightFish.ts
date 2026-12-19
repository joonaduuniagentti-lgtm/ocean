import type { SpeciesDef } from '../../core/content/schema.ts';

/** Valosilmäkala: only out at night, little fish with glowing cheeks on the reefs; they gather in a headlamp's beam. */
export const flashlightFish: SpeciesDef = {
  id: 'flashlightFish',
  name: 'species.flashlightFish.name',
  hint: 'species.flashlightFish.hint',
  art: {
    body: 'creatures/flashlight-fish/body',
    tail: 'creatures/flashlight-fish/tail',
    tailX: -13,
    length: 36,
    scale: [0.9, 1.15],
  },
  habitat: {
    zones: ['reef', 'farReef', 'arches', 'city'],
    depth: [3, 15],
    groups: 17,
    perGroup: [8, 12],
    placement: 'water',
    spread: 160,
  },
  time: 'night',
  movement: { id: 'school', params: { speed: 60, roamRadius: 260, avoidRadius: 90 } },
  play: { id: 'lightAttract', params: { gatherAt: 0.55, spread: 75, playCount: 5 } },
  glow: { color: '#B8FFF0', radius: 26, intensity: 0.3, halo: 0.45, x: 9, y: 2.6 },
};
