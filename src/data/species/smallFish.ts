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
    zones: ['shallows', 'seagrass', 'reef', 'arches', 'kelp', 'plain', 'openWater', 'tropic', 'coralValley', 'city'],
    depth: [1, 22],
    groups: 34,
    perGroup: [8, 13],
    placement: 'water',
    spread: 170,
  },
  movement: {
    id: 'school',
    params: { speed: 80, roamRadius: 320, avoidRadius: 140 },
  },
  play: {
    id: 'followSchool',
    params: { calmSpeed: 230, scatterSpeed: 300, flockRadius: 120, playCount: 5, maxFollowers: 18, followTime: 12, rejoinAfter: 20 },
  },
};
