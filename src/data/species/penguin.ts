import type { SpeciesDef } from '../../core/content/schema.ts';

/** Pingviini: zips and leaps through the cold sea near the surface; tap one and it spins round. */
export const penguin: SpeciesDef = {
  id: 'penguin',
  name: 'species.penguin.name',
  hint: 'species.penguin.hint',
  art: {
    body: 'creatures/penguin/body',
    parts: [
      { frame: 'creatures/penguin/feet', x: -30, y: 2, motion: 'tail', amp: 0.25, behind: true },
      { frame: 'creatures/penguin/flipper', x: 6, y: 2, motion: 'fin', amp: 0.6 },
    ],
    length: 70,
    scale: [0.9, 1.1],
  },
  habitat: {
    zones: ['polar'],
    depth: [0.8, 8],
    groups: 6,
    perGroup: [2, 4],
    placement: 'surface',
    spread: 160,
  },
  movement: {
    id: 'patrol',
    params: { speed: 190, range: 700, swing: 70, turnRate: 1.2, leapInterval: 7, leapSpeed: 520, edgeMargin: 50, wiggleRate: 9 },
  },
  play: { id: 'tapTrick', params: { reach: 420, duration: 0.9, spin: 1, cooldown: 0.5 } },
};
