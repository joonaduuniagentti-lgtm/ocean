import type { SpeciesDef } from '../../core/content/schema.ts';

/** Mustekala: hides camouflaged on the seabed; tap its blinking eyes to find it. */
export const octopus: SpeciesDef = {
  id: 'octopus',
  name: 'species.octopus.name',
  hint: 'species.octopus.hint',
  art: {
    body: 'creatures/octopus/body',
    parts: [{ frame: 'creatures/octopus/eyes', x: 5, y: -38, motion: 'eyes' }],
    pose: 'upright',
    color: '#E77DB6',
    length: 84,
    scale: [1, 1.1],
  },
  habitat: {
    zones: ['arches', 'kelp', 'wreck', 'city'],
    depth: [14, 27],
    groups: 15,
    perGroup: [1, 1],
    placement: 'seabed',
    spread: 0,
  },
  movement: { id: 'hider', params: { camo: 0.92, spotRange: 300, creepInterval: 30, sink: 3 } },
  play: { id: 'hideSeek', params: { revealTime: 2.4, jetSpeed: 320, spotRange: 380 } },
};
