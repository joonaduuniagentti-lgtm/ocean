import type { SpeciesDef } from '../../core/content/schema.ts';

/** Enkelikala: tall striped fish on the reefs; swim slowly past and it follows shyly, tap it for a flip. */
export const angelfish: SpeciesDef = {
  id: 'angelfish',
  name: 'species.angelfish.name',
  hint: 'species.angelfish.hint',
  art: {
    body: 'creatures/angelfish/body',
    tail: 'creatures/angelfish/tail',
    tailX: -13,
    pose: 'side',
    length: 52,
    scale: [0.95, 1.2],
  },
  habitat: {
    zones: ['reef', 'farReef', 'fans', 'coralValley', 'city'],
    depth: [6, 20],
    groups: 25,
    perGroup: [1, 3],
    placement: 'water',
    spread: 100,
  },
  movement: { id: 'wander', params: { speed: 34, roamRadius: 160, bob: 7, edgeMargin: 60, turnRate: 2.2, wiggleRate: 7 } },
  play: { id: 'shyFollow', params: { keep: 130, speed: 120, followTime: 10 } },
};
