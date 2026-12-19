import type { SpeciesDef } from '../../core/content/schema.ts';

/** Merisiili: a purple spiky ball sitting on the rocks; tap it and it rolls a little way. */
export const seaUrchin: SpeciesDef = {
  id: 'seaUrchin',
  name: 'species.seaUrchin.name',
  hint: 'species.seaUrchin.hint',
  art: {
    body: 'creatures/sea-urchin/body',
    pose: 'flat',
    length: 52,
    scale: [0.85, 1.15],
  },
  habitat: {
    zones: ['rise', 'fans', 'farReef', 'arches', 'city'],
    depth: [8, 34],
    groups: 19,
    perGroup: [1, 3],
    placement: 'seabed',
    spread: 140,
  },
  movement: { id: 'sitter', params: {} },
  play: { id: 'tapTrick', params: { reach: 360, duration: 1.4, spin: 1, scuttle: 90, cooldown: 0.6 } },
};
