import type { SpeciesDef } from '../../core/content/schema.ts';

/** Arkkukala: a yellow box-shaped fish with black spots; tap it and it bobs up and turns round. */
export const boxfish: SpeciesDef = {
  id: 'boxfish',
  name: 'species.boxfish.name',
  hint: 'species.boxfish.hint',
  art: {
    body: 'creatures/boxfish/body',
    tail: 'creatures/boxfish/tail',
    tailX: -19,
    pose: 'side',
    length: 44,
    scale: [0.9, 1.15],
  },
  habitat: {
    zones: ['farReef', 'lagoon', 'reef', 'coralValley', 'eastBeach'],
    depth: [2, 14],
    groups: 16,
    perGroup: [1, 2],
    placement: 'water',
    spread: 80,
  },
  movement: { id: 'wander', params: { speed: 28, roamRadius: 140, bob: 6, edgeMargin: 60, turnRate: 2.4, wiggleRate: 9 } },
  play: { id: 'tapTrick', params: { reach: 360, duration: 1, spin: 1, hop: 40, cooldown: 0.5 } },
};
