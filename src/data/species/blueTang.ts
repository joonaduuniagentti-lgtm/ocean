import type { SpeciesDef } from '../../core/content/schema.ts';

/** Sinivälskäri: bright blue fish with a dark mark and a yellow tail, in small groups on the reefs; swim calmly through and they come along. */
export const blueTang: SpeciesDef = {
  id: 'blueTang',
  name: 'species.blueTang.name',
  hint: 'species.blueTang.hint',
  art: {
    body: 'creatures/blue-tang/body',
    tail: 'creatures/blue-tang/tail',
    tailX: -24,
    pose: 'side',
    length: 60,
    scale: [0.9, 1.15],
  },
  habitat: {
    zones: ['reef', 'arches', 'farReef', 'coralValley', 'city'],
    depth: [5, 17],
    groups: 29,
    perGroup: [3, 6],
    placement: 'water',
    spread: 110,
  },
  movement: { id: 'school', params: { speed: 65, roamRadius: 220, avoidRadius: 110 } },
  play: { id: 'followSchool', params: { calmSpeed: 230, scatterSpeed: 300, flockRadius: 110, playCount: 4, maxFollowers: 8, followTime: 11, rejoinAfter: 20 } },
};
