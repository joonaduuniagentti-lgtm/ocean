import type { SpeciesDef } from '../../core/content/schema.ts';

/** Kampela: a flat fish hidden on the sand with only its two eyes showing; tap the eyes and it flutters off to a new spot. */
export const flounder: SpeciesDef = {
  id: 'flounder',
  name: 'species.flounder.name',
  hint: 'species.flounder.hint',
  art: {
    body: 'creatures/flounder/body',
    parts: [{ frame: 'creatures/flounder/eyes', x: 22, y: -14, motion: 'eyes' }],
    pose: 'flat',
    color: '#D9C495',
    length: 96,
    scale: [0.9, 1.15],
  },
  habitat: {
    zones: ['lagoon', 'plain', 'shallows'],
    depth: [2, 24],
    groups: 8,
    perGroup: [1, 1],
    placement: 'seabed',
    spread: 0,
  },
  movement: { id: 'hider', params: { camo: 0.85, spotRange: 380, creepInterval: 40, sink: 2 } },
  play: { id: 'hideSeek', params: { revealTime: 1.6, jetSpeed: 240, spotRange: 460, minMove: 200, hop: 36 } },
};
