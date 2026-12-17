import type { SpeciesDef } from '../../core/content/schema.ts';

/** Lyhtykalaparvi: small orange fish with glowing spots in the trench; they gather in a headlamp's beam and follow it. */
export const lanternFish: SpeciesDef = {
  id: 'lanternFish',
  name: 'species.lanternFish.name',
  hint: 'species.lanternFish.hint',
  art: {
    body: 'creatures/lantern-fish/body',
    tail: 'creatures/lantern-fish/tail',
    tailX: -13,
    length: 40,
    scale: [0.85, 1.1],
  },
  habitat: {
    zones: ['trench', 'blueHole', 'polarDeep'],
    depth: [30, 98],
    groups: 10,
    perGroup: [10, 14],
    placement: 'water',
    spread: 170,
  },
  movement: { id: 'school', params: { speed: 60, roamRadius: 260, avoidRadius: 90 } },
  play: { id: 'lightAttract', params: { gatherAt: 0.55, spread: 75, playCount: 5 } },
  glow: { color: '#FFE27A', radius: 24, intensity: 0.22, halo: 0.38, x: 4, y: 4.6 },
};
