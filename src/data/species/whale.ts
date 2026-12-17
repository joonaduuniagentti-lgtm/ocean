import type { SpeciesDef } from '../../core/content/schema.ts';

/** Valas: a huge friendly whale gliding through the middle depths above the trench; tap it when close and both sisters ride on its back. */
export const whale: SpeciesDef = {
  id: 'whale',
  name: 'species.whale.name',
  hint: 'species.whale.hint',
  art: {
    body: 'creatures/whale/body',
    parts: [
      { frame: 'creatures/whale/tail', x: -238, y: 0, motion: 'tail' },
      { frame: 'creatures/whale/fin', x: 96, y: 44, angle: 0.15, motion: 'fin', amp: 0.25 },
    ],
    pose: 'side',
    length: 520,
    scale: [1.55, 1.7],
  },
  habitat: {
    zones: ['trench', 'rise'],
    depth: [12, 21],
    groups: 4,
    perGroup: [1, 1],
    placement: 'water',
    spread: 0,
  },
  // Far too big to come and swirl round the sisters.
  signals: false,
  movement: { id: 'patrol', params: { speed: 50, range: 2200, swing: 90, turnRate: 0.2, edgeMargin: 260, wiggleRate: 1.2 } },
  play: { id: 'ride', params: { reach: 320, time: 20, pace: 2.2, holdX: 40, holdY: -118, hold2X: -70, hold2Y: -100 } },
};
