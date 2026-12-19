import type { SpeciesDef } from '../../core/content/schema.ts';

/** Napaturska: big schools of small silvery fish in the cold sea; swim calmly and they follow in a line. */
export const polarCod: SpeciesDef = {
  id: 'polarCod',
  name: 'species.polarCod.name',
  hint: 'species.polarCod.hint',
  art: {
    body: 'creatures/polar-cod/body',
    tail: 'creatures/polar-cod/tail',
    tailX: -18,
    length: 42,
    scale: [0.9, 1.1],
  },
  habitat: {
    zones: ['polar', 'polarDeep'],
    depth: [6, 30],
    groups: 8,
    perGroup: [8, 12],
    placement: 'water',
    spread: 170,
  },
  movement: { id: 'school', params: { speed: 60, roamRadius: 260, avoidRadius: 110 } },
  play: {
    id: 'followSchool',
    params: { calmSpeed: 230, scatterSpeed: 300, flockRadius: 120, playCount: 5, maxFollowers: 14, followTime: 12, rejoinAfter: 20 },
  },
};
