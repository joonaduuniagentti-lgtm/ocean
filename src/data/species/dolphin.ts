import type { SpeciesDef } from '../../core/content/schema.ts';

/** Delfiini: tap it when close for a fast ride with leaps over the surface; keeps the shark away. */
export const dolphin: SpeciesDef = {
  id: 'dolphin',
  name: 'species.dolphin.name',
  hint: 'species.dolphin.hint',
  art: {
    body: 'creatures/dolphin/body',
    parts: [
      { frame: 'creatures/dolphin/tail', x: -148, y: 0, motion: 'tail', amp: 0.32, behind: true },
      { frame: 'creatures/dolphin/fin', x: 60, y: 24, motion: 'fin', amp: 0.3 },
    ],
    length: 330,
    scale: [1, 1],
  },
  habitat: {
    zones: ['openWater', 'clamField'],
    depth: [0.5, 5],
    groups: 5,
    perGroup: [1, 2],
    placement: 'surface',
    spread: 120,
  },
  movement: {
    id: 'patrol',
    params: { speed: 170, range: 800, swing: 50, turnRate: 0.7, leapInterval: 9, leapSpeed: 660, edgeMargin: 60, wiggleRate: 6 },
  },
  play: { id: 'ride', params: { reach: 180, time: 14, pace: 2.3, leapInterval: 3.5, holdX: 4, holdY: -72, hold2X: 62, hold2Y: 34 } },
  guard: { radius: 520 },
};
