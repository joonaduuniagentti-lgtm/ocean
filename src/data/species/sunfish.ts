import type { SpeciesDef } from '../../core/content/schema.ts';

/** Mola: a huge round, gentle fish drifting in the middle of the water; tap it and it turns a slow somersault. */
export const sunfish: SpeciesDef = {
  id: 'sunfish',
  name: 'species.sunfish.name',
  hint: 'species.sunfish.hint',
  art: {
    body: 'creatures/sunfish/body',
    parts: [
      { frame: 'creatures/sunfish/fin-top', x: -18, y: -62, behind: true, motion: 'fin', amp: 0.3 },
      { frame: 'creatures/sunfish/fin-bottom', x: -18, y: 62, behind: true, motion: 'fin', amp: 0.3, offset: 3.14 },
    ],
    pose: 'side',
    length: 160,
    scale: [0.9, 1.15],
  },
  habitat: {
    zones: ['openWater', 'trench', 'rise', 'plain'],
    depth: [4, 18],
    groups: 6,
    perGroup: [1, 1],
    placement: 'water',
    spread: 0,
  },
  movement: { id: 'wander', params: { speed: 18, roamRadius: 300, bob: 10, bobRate: 0.6, edgeMargin: 120, turnRate: 0.8, wiggleRate: 2.5 } },
  play: { id: 'tapTrick', params: { reach: 420, duration: 2.6, spin: 1, cooldown: 1 } },
};
