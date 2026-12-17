import type { SpeciesDef } from '../../core/content/schema.ts';

/** Karvarapu: a fluffy white crab by the hot springs; tap it and it waves its hairy claws and hops. */
export const yetiCrab: SpeciesDef = {
  id: 'yetiCrab',
  name: 'species.yetiCrab.name',
  hint: 'species.yetiCrab.hint',
  art: {
    body: 'creatures/yeti-crab/body',
    parts: [
      { frame: 'creatures/yeti-crab/claw', x: 18, y: -18, motion: 'wave', amp: 0.5 },
      { frame: 'creatures/yeti-crab/claw', x: -18, y: -18, motion: 'wave', amp: 0.5, mirror: true, offset: 1.2 },
    ],
    pose: 'flat',
    length: 60,
    scale: [0.9, 1.1],
  },
  habitat: {
    zones: ['trench'],
    depth: [30, 47],
    groups: 5,
    perGroup: [1, 2],
    placement: 'plant',
    plant: 'vent',
    spread: 60,
  },
  movement: { id: 'sitter', params: { crawlSpeed: 16, crawlRange: 70 } },
  play: { id: 'tapTrick', params: { reach: 380, duration: 1.2, wave: 1, hop: 30, cooldown: 0.5 } },
};
