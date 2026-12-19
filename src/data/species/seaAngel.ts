import type { SpeciesDef } from '../../core/content/schema.ts';

/** Merienkeli: a tiny see-through swimmer flapping two wings, its orange heart glowing; swim slowly and it follows. */
export const seaAngel: SpeciesDef = {
  id: 'seaAngel',
  name: 'species.seaAngel.name',
  hint: 'species.seaAngel.hint',
  art: {
    body: 'creatures/sea-angel/body',
    parts: [
      { frame: 'creatures/sea-angel/wing', x: 4, y: -9, motion: 'fin', amp: 0.7 },
      { frame: 'creatures/sea-angel/wing', x: -4, y: -9, motion: 'fin', amp: 0.7, mirror: true },
    ],
    pose: 'upright',
    length: 38,
    scale: [0.9, 1.2],
  },
  habitat: {
    zones: ['polar', 'polarDeep'],
    depth: [8, 45],
    groups: 10,
    perGroup: [2, 4],
    placement: 'water',
    spread: 180,
  },
  movement: { id: 'drifter', params: { pulseRate: 1.2, pulsePush: 40, sinkSpeed: 10, roamRadius: 200, drift: 10 } },
  play: { id: 'shyFollow', params: { radius: 260, keep: 110, speed: 90, followTime: 8 } },
  glow: { color: '#FFB27A', radius: 60, intensity: 0.3, halo: 0.28, body: true },
};
