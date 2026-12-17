import type { SpeciesDef } from '../../core/content/schema.ts';

/** Tonnikalaparvi: big silver-blue fish racing near the surface of the open sea; swim calmly through and they sweep along round you. */
export const tuna: SpeciesDef = {
  id: 'tuna',
  name: 'species.tuna.name',
  hint: 'species.tuna.hint',
  art: {
    body: 'creatures/tuna/body',
    tail: 'creatures/tuna/tail',
    tailX: -48,
    length: 110,
    scale: [0.85, 1.05],
  },
  habitat: {
    zones: ['openWater', 'farReef'],
    depth: [2, 9],
    groups: 5,
    perGroup: [7, 10],
    placement: 'water',
    spread: 220,
  },
  movement: { id: 'school', params: { speed: 120, roamRadius: 420, avoidRadius: 160 } },
  play: { id: 'followSchool', params: { calmSpeed: 240, scatterSpeed: 320, flockRadius: 170, trail: 110, playCount: 4, maxFollowers: 12, followTime: 10, rejoinAfter: 20, followSpeed: 520 } },
};
