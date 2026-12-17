import type { SpeciesDef } from '../../core/content/schema.ts';

/** Kalmariparvi: little pink squid in the dim water over the trench and the rise; swim calmly through and they swirl along with you. */
export const squid: SpeciesDef = {
  id: 'squid',
  name: 'species.squid.name',
  hint: 'species.squid.hint',
  art: {
    body: 'creatures/squid/body',
    tail: 'creatures/squid/tail',
    tailX: -20,
    length: 60,
    scale: [0.85, 1.1],
  },
  habitat: {
    zones: ['trench', 'rise', 'fans'],
    depth: [11, 28],
    groups: 7,
    perGroup: [7, 11],
    placement: 'water',
    spread: 150,
  },
  movement: { id: 'school', params: { speed: 70, roamRadius: 280, avoidRadius: 110 } },
  play: { id: 'followSchool', params: { calmSpeed: 230, scatterSpeed: 300, flockRadius: 110, playCount: 4, maxFollowers: 16, followTime: 11, rejoinAfter: 20 } },
};
