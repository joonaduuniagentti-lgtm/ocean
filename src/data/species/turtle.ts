import type { SpeciesDef } from '../../core/content/schema.ts';

/** Kilpikonna: tap it when close and both sisters ride along its route. */
export const turtle: SpeciesDef = {
  id: 'turtle',
  name: 'species.turtle.name',
  hint: 'species.turtle.hint',
  art: {
    body: 'creatures/turtle/body',
    parts: [
      { frame: 'creatures/turtle/flipper-far', x: 44, y: 18, angle: 0.55, motion: 'fin', amp: 0.35, offset: 1.6, behind: true },
      { frame: 'creatures/turtle/hind', x: -63, y: 16, motion: 'fin', amp: 0.22, offset: 0.8, behind: true },
      { frame: 'creatures/turtle/flipper', x: 27, y: 27, angle: 0.5, motion: 'fin', amp: 0.4 },
    ],
    pose: 'side',
    length: 290,
    scale: [1, 1],
  },
  habitat: {
    zones: ['seagrass', 'reef', 'kelp', 'coralValley', 'clamField'],
    depth: [4, 17],
    groups: 10,
    perGroup: [1, 1],
    placement: 'water',
    spread: 0,
  },
  movement: { id: 'patrol', params: { speed: 60, range: 900, swing: 80, turnRate: 0.5, edgeMargin: 150, wiggleRate: 2.5 } },
  play: { id: 'ride', params: { reach: 170, time: 16, pace: 2.4, holdX: 56, holdY: -52, hold2X: -18, hold2Y: 30 } },
};
