import type { SpeciesDef } from '../../core/content/schema.ts';

/** Rapu: crawls on the sand; tap it and it waves its claws, scuttles sideways and digs in. */
export const crab: SpeciesDef = {
  id: 'crab',
  name: 'species.crab.name',
  hint: 'species.crab.hint',
  art: {
    body: 'creatures/crab/body',
    parts: [
      { frame: 'creatures/crab/claw', x: -18, y: -29, motion: 'wave', amp: 0.55, mirror: true, behind: true },
      { frame: 'creatures/crab/claw', x: 18, y: -29, motion: 'wave', amp: 0.55, offset: 1.4, behind: true },
    ],
    pose: 'flat',
    length: 90,
    scale: [0.9, 1.1],
  },
  habitat: {
    zones: ['shallows', 'seagrass', 'reef', 'tropic', 'city'],
    depth: [2.5, 15],
    groups: 28,
    perGroup: [1, 1],
    placement: 'seabed',
    spread: 0,
  },
  movement: { id: 'sitter', params: { crawlSpeed: 45, crawlRange: 90, pause: 2.5, sink: 3 } },
  play: { id: 'tapTrick', params: { duration: 1.3, wave: 1, scuttle: 150, dig: 36, hideTime: 1.6 } },
};
