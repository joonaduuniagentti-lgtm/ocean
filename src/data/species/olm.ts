import type { SpeciesDef } from '../../core/content/schema.ts';

/** Olmi: a long pale salamander of the caves with feathery gills; swim slowly past and it follows shyly, tap it and it loops the loop. */
export const olm: SpeciesDef = {
  id: 'olm',
  name: 'species.olm.name',
  hint: 'species.olm.hint',
  art: {
    body: 'creatures/olm/body',
    parts: [
      { frame: 'creatures/olm/leg', x: 30, y: 8, motion: 'fin', amp: 0.35, offset: 1.6, behind: true },
      { frame: 'creatures/olm/tail', x: -58, y: 0, motion: 'tail', amp: 0.4, behind: true },
      { frame: 'creatures/olm/gills', x: 44, y: -8, motion: 'fin', amp: 0.16, behind: true },
      { frame: 'creatures/olm/leg', x: -26, y: 9, motion: 'fin', amp: 0.35 },
      { frame: 'creatures/olm/leg', x: 36, y: 10, motion: 'fin', amp: 0.35, offset: 3.1 },
    ],
    pose: 'side',
    length: 195,
    scale: [0.8, 1.05],
  },
  habitat: {
    zones: [],
    depth: [15, 60],
    groups: 0,
    perGroup: [1, 1],
    placement: 'cave',
    spread: 0,
    caves: { rooms: ['garden', 'paint', 'key', 'hall', 'garden', 'paint'], groups: 6 },
  },
  movement: { id: 'wander', params: { speed: 38, roamRadius: 260, roamInterval: 6, bob: 8, bobRate: 1, edgeMargin: 60, turnRate: 1.3, wiggleRate: 4 } },
  play: { id: 'shyFollow', params: { radius: 330, slowSpeed: 230, fleeSpeed: 420, keep: 170, speed: 150, followTime: 20, spin: 1, hop: 30 } },
};
