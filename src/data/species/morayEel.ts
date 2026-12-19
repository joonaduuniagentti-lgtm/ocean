import type { SpeciesDef } from '../../core/content/schema.ts';

/** Mureena: lies along the rocky seabed with its spots blending in; find it by its eyes and it slides off to a new spot. */
export const morayEel: SpeciesDef = {
  id: 'morayEel',
  name: 'species.morayEel.name',
  hint: 'species.morayEel.hint',
  art: {
    body: 'creatures/moray-eel/body',
    parts: [{ frame: 'creatures/moray-eel/eyes', x: 62, y: -26, motion: 'eyes' }],
    pose: 'flat',
    color: '#7E9A48',
    length: 150,
    scale: [0.9, 1.15],
  },
  habitat: {
    zones: ['arches', 'rise', 'fans', 'city'],
    depth: [12, 34],
    groups: 16,
    perGroup: [1, 1],
    placement: 'seabed',
    spread: 0,
  },
  movement: { id: 'hider', params: { camo: 0.82, spotRange: 380, creepInterval: 36, sink: 2 } },
  play: { id: 'hideSeek', params: { revealTime: 1.8, jetSpeed: 240, spotRange: 480, minMove: 220, hop: 30 } },
};
