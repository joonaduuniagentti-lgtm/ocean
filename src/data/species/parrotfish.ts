import type { SpeciesDef } from '../../core/content/schema.ts';

/** Papukaijakala: a green and pink reef fish with a beak; tap it and it spins round. */
export const parrotfish: SpeciesDef = {
  id: 'parrotfish',
  name: 'species.parrotfish.name',
  hint: 'species.parrotfish.hint',
  art: {
    body: 'creatures/parrotfish/body',
    tail: 'creatures/parrotfish/tail',
    tailX: -30,
    length: 74,
    scale: [0.9, 1.2],
  },
  habitat: {
    zones: ['reef', 'farReef', 'lagoon', 'coralValley', 'tropic'],
    depth: [3, 16],
    groups: 16,
    perGroup: [1, 3],
    placement: 'water',
    spread: 120,
  },
  movement: { id: 'wander', params: { speed: 46, roamRadius: 240, bob: 5, edgeMargin: 70, turnRate: 2, wiggleRate: 9 } },
  play: { id: 'tapTrick', params: { reach: 380, duration: 1.2, spin: 1, hop: 30, cooldown: 0.6 } },
};
