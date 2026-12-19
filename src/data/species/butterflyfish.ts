import type { SpeciesDef } from '../../core/content/schema.ts';

/** Perhoskala: small groups among the coral; swim slowly past and they shyly follow, tap one for a flip. */
export const butterflyfish: SpeciesDef = {
  id: 'butterflyfish',
  name: 'species.butterflyfish.name',
  hint: 'species.butterflyfish.hint',
  art: {
    body: 'creatures/butterflyfish/body',
    tail: 'creatures/butterflyfish/tail',
    tailX: -18,
    pose: 'side',
    length: 48,
    scale: [0.9, 1.1],
  },
  habitat: {
    zones: ['reef', 'arches', 'coralValley'],
    depth: [8, 18],
    groups: 19,
    perGroup: [2, 4],
    placement: 'water',
    spread: 90,
  },
  movement: { id: 'wander', params: { speed: 36, roamRadius: 140, bob: 6, edgeMargin: 60, turnRate: 2.5, wiggleRate: 8 } },
  play: { id: 'shyFollow', params: { keep: 120, speed: 120, followTime: 10 } },
};
