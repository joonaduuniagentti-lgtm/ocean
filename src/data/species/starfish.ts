import type { SpeciesDef } from '../../core/content/schema.ts';

/** Meritähti: rests on the sand; tap it and it waves an arm and spins. */
export const starfish: SpeciesDef = {
  id: 'starfish',
  name: 'species.starfish.name',
  hint: 'species.starfish.hint',
  art: {
    body: 'creatures/starfish/body',
    parts: [{ frame: 'creatures/starfish/arm', x: 0, y: -22, angle: -0.314, motion: 'wave', amp: 0.5, behind: true }],
    pose: 'flat',
    length: 64,
    scale: [1, 1.2],
  },
  habitat: {
    zones: ['shallows', 'seagrass', 'tropic', 'eastBeach'],
    depth: [2, 11],
    groups: 21,
    perGroup: [1, 1],
    placement: 'seabed',
    spread: 0,
  },
  movement: { id: 'sitter', params: { sink: 4, breathe: 0.04 } },
  play: { id: 'tapTrick', params: { duration: 1.2, wave: 1, spin: 1, hop: 56 } },
};
