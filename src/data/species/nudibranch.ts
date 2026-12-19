import type { SpeciesDef } from '../../core/content/schema.ts';

/** Merietana: a purple sea slug creeping over the reef; tap it and its orange frills dance. */
export const nudibranch: SpeciesDef = {
  id: 'nudibranch',
  name: 'species.nudibranch.name',
  hint: 'species.nudibranch.hint',
  art: {
    body: 'creatures/nudibranch/body',
    parts: [
      { frame: 'creatures/nudibranch/frills', x: -12, y: -14, motion: 'wave', amp: 0.5, behind: true },
      { frame: 'creatures/nudibranch/frills', x: 6, y: -15, motion: 'wave', amp: 0.5, offset: 1.2 },
    ],
    pose: 'flat',
    length: 76,
    scale: [0.9, 1.1],
  },
  habitat: {
    zones: ['reef', 'arches', 'coralValley'],
    depth: [8, 19],
    groups: 19,
    perGroup: [1, 1],
    placement: 'seabed',
    spread: 0,
  },
  movement: { id: 'sitter', params: { crawlSpeed: 10, crawlRange: 80, pause: 2, sink: 1, breathe: 0.04 } },
  play: { id: 'tapTrick', params: { duration: 1.6, wave: 1, hop: 10, cooldown: 0.5 } },
};
