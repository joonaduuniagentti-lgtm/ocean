import type { SpeciesDef } from '../../core/content/schema.ts';

/** Pikkukalaparvi: small yellow fish in schools in all lit water; swim calmly through and they follow. */
export const smallFish: SpeciesDef = {
  id: 'smallFish',
  name: 'species.smallFish.name',
  hint: 'species.smallFish.hint',
  art: {
    body: 'creatures/small-fish/body',
    tail: 'creatures/small-fish/tail',
    tailX: -13,
    length: 40,
    scale: [0.85, 1.1],
  },
  habitat: {
    zones: ['shallows', 'reef', 'kelp', 'openWater'],
    depth: [1, 20],
    groups: 10,
    perGroup: [10, 16],
    placement: 'water',
    spread: 170,
  },
  movement: {
    id: 'school',
    params: { speed: 80, roamRadius: 320, avoidRadius: 140 },
  },
  play: {
    id: 'followSchool',
    params: { calmSpeed: 230, scatterSpeed: 300, spacing: 40, playCount: 5 },
  },
};
