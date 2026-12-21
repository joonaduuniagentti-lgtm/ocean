import type { SpeciesDef } from '../../core/content/schema.ts';

/** Luolakala: small pale fish with a row of glowing dots, living in schools inside the tunnel; swim calmly through them and they come along. */
export const caveFish: SpeciesDef = {
  id: 'caveFish',
  name: 'species.caveFish.name',
  hint: 'species.caveFish.hint',
  art: {
    body: 'creatures/cave-fish/body',
    tail: 'creatures/cave-fish/tail',
    tailX: -15,
    length: 44,
    scale: [0.85, 1.1],
  },
  habitat: {
    zones: ['cave'],
    depth: [38, 70],
    groups: 9,
    perGroup: [7, 11],
    placement: 'tunnel',
    spread: 130,
    caves: { rooms: ['hall', 'garden', 'paint', 'hall', 'vault', 'gate'], groups: 7 },
  },
  movement: { id: 'school', params: { speed: 55, roamRadius: 160, avoidRadius: 80 } },
  play: { id: 'followSchool', params: { calmSpeed: 230, scatterSpeed: 300, flockRadius: 100, playCount: 4, maxFollowers: 12, followTime: 14, rejoinAfter: 20 } },
  glow: { color: '#9FF4FF', radius: 26, intensity: 0.2, halo: 0.35, x: -3, y: 0.4 },
};
