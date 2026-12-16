import type { SpeciesDef } from '../../core/content/schema.ts';

/** Hummeri: lives among the rocks; tap it and it snaps its claw and scoots backwards. */
export const lobster: SpeciesDef = {
  id: 'lobster',
  name: 'species.lobster.name',
  hint: 'species.lobster.hint',
  art: {
    body: 'creatures/lobster/body',
    parts: [{ frame: 'creatures/lobster/claw', x: 36, y: -12, motion: 'wave', amp: 0.55 }],
    pose: 'flat',
    length: 110,
    scale: [0.9, 1.1],
  },
  habitat: {
    zones: ['arches', 'wreck'],
    depth: [15, 28],
    groups: 6,
    perGroup: [1, 1],
    placement: 'seabed',
    spread: 0,
  },
  movement: { id: 'sitter', params: { crawlSpeed: 30, crawlRange: 110, pause: 4, sink: 2 } },
  play: { id: 'tapTrick', params: { duration: 1.2, wave: 1, scuttle: 170, hop: 16, cooldown: 0.8 } },
};
