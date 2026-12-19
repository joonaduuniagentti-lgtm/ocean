import type { SpeciesDef } from '../../core/content/schema.ts';

/** Seepia: a rippling cuttlefish among the sea fans; swim slowly and it shyly follows, tap it for a flip. */
export const cuttlefish: SpeciesDef = {
  id: 'cuttlefish',
  name: 'species.cuttlefish.name',
  hint: 'species.cuttlefish.hint',
  art: {
    body: 'creatures/cuttlefish/body',
    parts: [{ frame: 'creatures/cuttlefish/arms', x: 26, y: 2, motion: 'wave', amp: 0.2 }],
    pose: 'side',
    length: 70,
    scale: [0.9, 1.15],
  },
  habitat: {
    zones: ['fans', 'farReef', 'arches', 'city'],
    depth: [8, 22],
    groups: 15,
    perGroup: [1, 2],
    placement: 'water',
    spread: 90,
  },
  movement: { id: 'wander', params: { speed: 26, roamRadius: 140, bob: 6, edgeMargin: 60, turnRate: 2, wiggleRate: 5 } },
  play: { id: 'shyFollow', params: { keep: 140, speed: 110, followTime: 10 } },
};
