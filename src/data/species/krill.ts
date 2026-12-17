import type { SpeciesDef } from '../../core/content/schema.ts';

/** Krilliparvi: a cloud of tiny pink krill in the cold sea; swim calmly through and they swirl along. */
export const krill: SpeciesDef = {
  id: 'krill',
  name: 'species.krill.name',
  hint: 'species.krill.hint',
  art: {
    body: 'creatures/krill/body',
    tail: 'creatures/krill/tail',
    tailX: -11,
    length: 30,
    scale: [1, 1.25],
  },
  habitat: {
    zones: ['polar'],
    depth: [2, 14],
    groups: 7,
    perGroup: [12, 16],
    placement: 'water',
    spread: 150,
  },
  movement: { id: 'school', params: { speed: 55, roamRadius: 240, avoidRadius: 100 } },
  play: { id: 'followSchool', params: { calmSpeed: 230, scatterSpeed: 300, flockRadius: 100, playCount: 5, maxFollowers: 18, followTime: 12, rejoinAfter: 20 } },
};
