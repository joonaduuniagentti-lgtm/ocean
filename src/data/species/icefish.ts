import type { SpeciesDef } from '../../core/content/schema.ts';

/** Jääkala: a see-through pale fish with big eyes in the cold sea; swim slowly and it shyly follows. */
export const icefish: SpeciesDef = {
  id: 'icefish',
  name: 'species.icefish.name',
  hint: 'species.icefish.hint',
  art: {
    body: 'creatures/icefish/body',
    tail: 'creatures/icefish/tail',
    tailX: -28,
    pose: 'side',
    length: 64,
    scale: [0.9, 1.15],
  },
  habitat: {
    zones: ['polar'],
    depth: [5, 16],
    groups: 6,
    perGroup: [1, 2],
    placement: 'water',
    spread: 100,
  },
  movement: { id: 'wander', params: { speed: 26, roamRadius: 160, bob: 6, edgeMargin: 70, turnRate: 1.8, wiggleRate: 5 } },
  play: { id: 'shyFollow', params: { keep: 140, speed: 110, followTime: 10 } },
};
