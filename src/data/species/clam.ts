import type { SpeciesDef } from '../../core/content/schema.ts';

/** Simpukka: wait still next to it and it opens to show a pearl. */
export const clam: SpeciesDef = {
  id: 'clam',
  name: 'species.clam.name',
  hint: 'species.clam.hint',
  art: {
    body: 'creatures/clam/body',
    parts: [
      { frame: 'creatures/clam/pearl', x: 2, y: -20, motion: 'show' },
      { frame: 'creatures/clam/lid', x: -31, y: -14, motion: 'open', amp: -0.68 },
    ],
    pose: 'flat',
    length: 64,
    scale: [1, 1.15],
  },
  habitat: {
    zones: ['shallows', 'reef', 'plain'],
    depth: [3, 24],
    groups: 9,
    perGroup: [1, 1],
    placement: 'seabed',
    spread: 0,
  },
  movement: { id: 'sitter', params: { sink: 3, breathe: 0.02 } },
  play: { id: 'waitOpen', params: { radius: 180, waitTime: 1.4, openTime: 4.5, sparkleY: -22 } },
};
