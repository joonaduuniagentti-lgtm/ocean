import type { SpeciesDef } from '../../core/content/schema.ts';

/** Katkarapu: a little striped shrimp on the seabed; tap it and it flicks itself backwards. */
export const shrimp: SpeciesDef = {
  id: 'shrimp',
  name: 'species.shrimp.name',
  hint: 'species.shrimp.hint',
  art: {
    body: 'creatures/shrimp/body',
    parts: [{ frame: 'creatures/shrimp/antenna', x: 20, y: -16, motion: 'wave', amp: 0.3 }],
    pose: 'flat',
    length: 46,
    scale: [0.9, 1.1],
  },
  habitat: {
    zones: ['fans', 'farReef', 'reef', 'arches', 'coralValley'],
    depth: [6, 24],
    groups: 17,
    perGroup: [1, 3],
    placement: 'seabed',
    spread: 120,
  },
  movement: { id: 'sitter', params: { crawlSpeed: 14, crawlRange: 60 } },
  play: { id: 'tapTrick', params: { reach: 360, duration: 0.8, hop: 40, scuttle: 150, cooldown: 0.5 } },
};
