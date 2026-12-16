import type { SpeciesDef } from '../../core/content/schema.ts';

/** Valas: a big friendly whale in the open sea; tap it when close and both sisters ride on its back. */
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
    scale: [0.9, 0.9],
  },
  habitat: {
    zones: ['openWater'],
    depth: [3, 9.5],
    groups: 2,
    perGroup: [1, 1],
    placement: 'surface',
    spread: 0,
  },
  movement: { id: 'patrol', params: { speed: 45, range: 1600, swing: 60, turnRate: 0.25, edgeMargin: 160, wiggleRate: 1.4 } },
  play: { id: 'ride', params: { reach: 200, time: 20, pace: 2.2, holdX: 40, holdY: -118, hold2X: -70, hold2Y: -100 } },
};
