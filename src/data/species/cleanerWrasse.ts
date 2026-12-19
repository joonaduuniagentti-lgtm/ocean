import type { SpeciesDef } from '../../core/content/schema.ts';

/** Siivoojahuulikala: a small striped fish at a cleaning station; stop still beside it and it nibbles the sister clean. */
export const cleanerWrasse: SpeciesDef = {
  id: 'cleanerWrasse',
  name: 'species.cleanerWrasse.name',
  hint: 'species.cleanerWrasse.hint',
  art: {
    body: 'creatures/cleaner-wrasse/body',
    tail: 'creatures/cleaner-wrasse/tail',
    tailX: -24,
    length: 58,
    scale: [1, 1.15],
  },
  habitat: {
    zones: ['coralValley'],
    depth: [8, 18],
    groups: 2,
    perGroup: [2, 2],
    placement: 'plant',
    plant: 'station',
    spread: 60,
  },
  movement: { id: 'wander', params: { speed: 40, roamRadius: 70, roamInterval: 2.5, bob: 6, edgeMargin: 30 } },
  play: { id: 'clean', params: { radius: 300, waitTime: 0.8, speed: 210, hopTime: 0.7, cleanTime: 7, cooldown: 3 } },
};
