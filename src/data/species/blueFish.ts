import type { SpeciesDef } from '../../core/content/schema.ts';

/** Sinikalaparvi: blue fish with yellow tails; swim calmly through and a few follow along for a while. */
export const blueFish: SpeciesDef = {
  id: 'blueFish',
  name: 'species.blueFish.name',
  hint: 'species.blueFish.hint',
  art: {
    body: 'creatures/blue-fish/body',
    tail: 'creatures/blue-fish/tail',
    tailX: -15,
    length: 44,
    scale: [0.9, 1.1],
  },
  habitat: {
    zones: ['seagrass', 'kelp', 'plain'],
    depth: [3, 22],
    groups: 8,
    perGroup: [8, 12],
    placement: 'water',
    spread: 160,
  },
  movement: { id: 'school', params: { speed: 75, roamRadius: 300, avoidRadius: 140 } },
  play: { id: 'followSchool', params: { calmSpeed: 230, scatterSpeed: 300, spacing: 42, playCount: 4, maxFollowers: 6, followTime: 6, rejoinAfter: 25 } },
};
