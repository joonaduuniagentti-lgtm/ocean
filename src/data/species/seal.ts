import type { SpeciesDef } from '../../core/content/schema.ts';

/** Hylje: a spotted seal gliding in the cold sea; tap it when close and both sisters ride along. */
export const seal: SpeciesDef = {
  id: 'seal',
  name: 'species.seal.name',
  hint: 'species.seal.hint',
  art: {
    body: 'creatures/seal/body',
    parts: [
      { frame: 'creatures/seal/tail', x: -94, y: 2, motion: 'tail', amp: 0.3, behind: true },
      { frame: 'creatures/seal/flipper', x: 30, y: 14, motion: 'fin', amp: 0.35 },
    ],
    pose: 'side',
    length: 200,
    scale: [0.95, 1.1],
  },
  habitat: {
    zones: ['polar'],
    depth: [3, 12],
    groups: 3,
    perGroup: [1, 1],
    placement: 'water',
    spread: 0,
  },
  movement: { id: 'patrol', params: { speed: 110, range: 900, swing: 120, turnRate: 0.7, edgeMargin: 120, wiggleRate: 3 } },
  play: { id: 'ride', params: { reach: 200, time: 14, pace: 2.2, holdX: 20, holdY: -34, hold2X: -50, hold2Y: -28 } },
};
