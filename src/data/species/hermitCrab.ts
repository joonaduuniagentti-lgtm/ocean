import type { SpeciesDef } from '../../core/content/schema.ts';

/** Erakkorapu: carries its shell along the sand; tap it and it waves and hops in its shell. */
export const hermitCrab: SpeciesDef = {
  id: 'hermitCrab',
  name: 'species.hermitCrab.name',
  hint: 'species.hermitCrab.hint',
  art: {
    body: 'creatures/hermit-crab/body',
    parts: [{ frame: 'creatures/hermit-crab/claw', x: 14, y: -10, motion: 'wave', amp: 0.6, behind: true }],
    pose: 'flat',
    length: 56,
    scale: [0.9, 1.1],
  },
  habitat: {
    zones: ['shallows', 'seagrass', 'tropic', 'eastBeach'],
    depth: [2, 11],
    groups: 17,
    perGroup: [1, 1],
    placement: 'seabed',
    spread: 0,
  },
  movement: { id: 'sitter', params: { crawlSpeed: 26, crawlRange: 120, pause: 3, sink: 2 } },
  play: { id: 'tapTrick', params: { duration: 1.4, wave: 1, hop: 30, spin: 0, cooldown: 0.6 } },
};
