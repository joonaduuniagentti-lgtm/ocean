import type { SpeciesDef } from '../../core/content/schema.ts';

/** Merilehmä: glides slowly low over the clam terrace's seagrass; tap it and it rolls lazily right round. */
export const dugong: SpeciesDef = {
  id: 'dugong',
  name: 'species.dugong.name',
  hint: 'species.dugong.hint',
  art: {
    body: 'creatures/dugong/body',
    parts: [
      { frame: 'creatures/dugong/flipper', x: 52, y: 26, motion: 'fin', amp: 0.3, angle: 0.5, behind: true },
      { frame: 'creatures/dugong/tail', x: -134, y: 6, motion: 'tail', amp: 0.2, behind: true },
      { frame: 'creatures/dugong/flipper', x: 34, y: 30, motion: 'wave', amp: 0.45, angle: 0.62 },
    ],
    pose: 'side',
    length: 290,
    scale: [0.86, 1],
  },
  habitat: {
    zones: ['clamField'],
    depth: [4, 9],
    groups: 2,
    perGroup: [1, 1],
    placement: 'water',
    spread: 0,
  },
  movement: { id: 'patrol', params: { speed: 46, range: 620, swing: 70, turnRate: 0.45, edgeMargin: 110, wiggleRate: 1.6 } },
  play: { id: 'tapTrick', params: { duration: 2.6, wave: 1, spin: 1, hop: 70, cooldown: 0.6 } },
};
