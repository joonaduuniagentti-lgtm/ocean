import type { SpeciesDef } from '../../core/content/schema.ts';

/** Siivoojakatkarapu: lives at a cleaning station on a reef; stop still beside it and it comes to nibble the sister clean. */
export const cleanerShrimp: SpeciesDef = {
  id: 'cleanerShrimp',
  name: 'species.cleanerShrimp.name',
  hint: 'species.cleanerShrimp.hint',
  art: {
    body: 'creatures/cleaner-shrimp/body',
    parts: [{ frame: 'creatures/cleaner-shrimp/antenna', x: 22, y: -17, motion: 'wave', amp: 0.35 }],
    pose: 'side',
    length: 56,
    scale: [1.1, 1.25],
  },
  habitat: {
    zones: ['coralValley'],
    depth: [8, 18],
    groups: 2,
    perGroup: [3, 3],
    placement: 'plant',
    plant: 'station',
    spread: 60,
  },
  movement: { id: 'sitter', params: { crawlSpeed: 16, crawlRange: 40, pause: 2 } },
  play: { id: 'clean', params: { radius: 280, waitTime: 0.8, speed: 170, hopTime: 0.9, cleanTime: 7, cooldown: 3 } },
};
