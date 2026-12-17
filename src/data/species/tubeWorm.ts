import type { SpeciesDef } from '../../core/content/schema.ts';

/** Putkimato: white tubes with red plumes round the hot springs; tap one and it pulls its plume in. */
export const tubeWorm: SpeciesDef = {
  id: 'tubeWorm',
  name: 'species.tubeWorm.name',
  hint: 'species.tubeWorm.hint',
  art: {
    body: 'creatures/tube-worm/body',
    pose: 'flat',
    length: 40,
    scale: [0.9, 1.3],
  },
  habitat: {
    zones: ['trench'],
    depth: [30, 47],
    groups: 6,
    perGroup: [3, 5],
    placement: 'plant',
    plant: 'vent',
    spread: 40,
  },
  movement: { id: 'sitter', params: {} },
  play: { id: 'tapTrick', params: { reach: 380, duration: 0.6, dig: 60, hideTime: 1.6, cooldown: 0.4 } },
};
