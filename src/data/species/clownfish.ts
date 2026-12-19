import type { SpeciesDef } from '../../core/content/schema.ts';

/** Vuokkokala: lives in an anemone and peeks out; wait quietly by it and it tags along. */
export const clownfish: SpeciesDef = {
  id: 'clownfish',
  name: 'species.clownfish.name',
  hint: 'species.clownfish.hint',
  art: {
    body: 'creatures/clownfish/body',
    tail: 'creatures/clownfish/tail',
    tailX: -17,
    parts: [{ frame: 'creatures/clownfish/fin', x: 2, y: 5, motion: 'fin', amp: 0.4 }],
    length: 46,
    scale: [1.05, 1.2],
  },
  habitat: {
    zones: ['reef', 'arches', 'farReef', 'coralValley'],
    depth: [7, 19],
    groups: 29,
    perGroup: [1, 2],
    placement: 'plant',
    plant: 'anemone',
    spread: 20,
  },
  movement: { id: 'wander', params: { speed: 25, roamRadius: 8, bob: 4, bobRate: 2.2, edgeMargin: 8, turnRate: 3 } },
  play: { id: 'peekFollow', params: { peekHeight: 34, followTime: 9 } },
};
