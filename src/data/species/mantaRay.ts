import type { SpeciesDef } from '../../core/content/schema.ts';

/** Manta: a giant ray gliding in the open water above the trench; tap it when close and both sisters ride on its back. */
export const mantaRay: SpeciesDef = {
  id: 'mantaRay',
  name: 'species.mantaRay.name',
  hint: 'species.mantaRay.hint',
  art: {
    body: 'creatures/manta/body',
    parts: [
      { frame: 'creatures/manta/wing-back', x: -6, y: -22, behind: true, motion: 'fin', amp: 0.32, offset: 0.6 },
      { frame: 'creatures/manta/wing', x: 6, y: -18, motion: 'fin', amp: 0.38 },
    ],
    pose: 'side',
    length: 270,
    scale: [1.05, 1.2],
  },
  habitat: {
    zones: ['openWater', 'trench', 'rise', 'clamField'],
    depth: [5, 16],
    groups: 5,
    perGroup: [1, 1],
    placement: 'water',
    spread: 0,
  },
  movement: { id: 'patrol', params: { speed: 70, range: 1800, swing: 120, turnRate: 0.35, edgeMargin: 200, wiggleRate: 1.6 } },
  play: { id: 'ride', params: { reach: 240, time: 16, pace: 2.4, holdX: 30, holdY: -46, hold2X: -50, hold2Y: -40 } },
};
