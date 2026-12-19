import type { SpeciesDef } from '../../core/content/schema.ts';

/** Rasvakala: a round, bumpy little fish pottering about the cold shallows; tap it and it rolls over. */
export const lumpfish: SpeciesDef = {
  id: 'lumpfish',
  name: 'species.lumpfish.name',
  hint: 'species.lumpfish.hint',
  art: {
    body: 'creatures/lumpfish/body',
    tail: 'creatures/lumpfish/tail',
    tailX: -25,
    pose: 'side',
    length: 62,
    scale: [0.9, 1.15],
  },
  habitat: {
    zones: ['polar'],
    depth: [3, 14],
    groups: 5,
    perGroup: [1, 1],
    placement: 'water',
    spread: 0,
  },
  movement: { id: 'wander', params: { speed: 22, roamRadius: 130, bob: 4, edgeMargin: 40, turnRate: 1.5, wiggleRate: 6 } },
  play: { id: 'tapTrick', params: { duration: 1.2, wave: 0, spin: 1, hop: 30, cooldown: 0.6 } },
};
