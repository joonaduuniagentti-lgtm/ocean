import type { SpeciesDef } from '../../core/content/schema.ts';

/** Siipisimppu: a striped fish with fan-like fins in the sea-fan garden; swim slowly and it shyly follows. */
export const lionfish: SpeciesDef = {
  id: 'lionfish',
  name: 'species.lionfish.name',
  hint: 'species.lionfish.hint',
  art: {
    body: 'creatures/lionfish/body',
    tail: 'creatures/lionfish/tail',
    tailX: -32,
    parts: [{ frame: 'creatures/lionfish/fins', x: -2, y: -12, behind: true, motion: 'fin', amp: 0.2 }],
    pose: 'side',
    length: 76,
    scale: [0.9, 1.1],
  },
  habitat: {
    zones: ['fans', 'rise', 'city'],
    depth: [10, 26],
    groups: 19,
    perGroup: [1, 2],
    placement: 'water',
    spread: 110,
  },
  movement: { id: 'wander', params: { speed: 24, roamRadius: 150, bob: 6, edgeMargin: 70, turnRate: 1.8, wiggleRate: 5 } },
  play: { id: 'shyFollow', params: { keep: 150, speed: 100, followTime: 9 } },
};
