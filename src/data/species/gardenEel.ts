import type { SpeciesDef } from '../../core/content/schema.ts';

/** Hiekka-ankerias: a little group standing out of the sand, swaying; tap one and it ducks down into its hole. */
export const gardenEel: SpeciesDef = {
  id: 'gardenEel',
  name: 'species.gardenEel.name',
  hint: 'species.gardenEel.hint',
  art: {
    body: 'creatures/garden-eel/body',
    parts: [{ frame: 'creatures/garden-eel/top', x: 0, y: -40, motion: 'wave', amp: 0.22 }],
    pose: 'upright',
    length: 40,
    scale: [0.9, 1.2],
  },
  habitat: {
    zones: ['plain', 'seagrass', 'clamField'],
    depth: [8, 25],
    groups: 13,
    perGroup: [4, 6],
    placement: 'seabed',
    spread: 90,
  },
  movement: { id: 'sitter', params: { sink: 1, breathe: 0.05 } },
  play: { id: 'tapTrick', params: { duration: 0.6, wave: 1, dig: 95, hideTime: 2.2, cooldown: 1 } },
};
