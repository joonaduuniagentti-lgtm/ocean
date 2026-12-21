import type { SpeciesDef } from '../../core/content/schema.ts';

/** Kristallimeduusa: a jellyfish cut like a gem, glowing in the tunnel's grottos; swim onto it and it rings its note through the cave. */
export const crystalJelly: SpeciesDef = {
  id: 'crystalJelly',
  name: 'species.crystalJelly.name',
  hint: 'species.crystalJelly.hint',
  art: {
    body: 'creatures/crystal-jelly/body',
    parts: [{ frame: 'creatures/jellyfish/tentacles', x: 0, y: 17, motion: 'fin', amp: 0.13, behind: true }],
    pose: 'upright',
    palette: ['#B9F2FF', '#E2C4FF', '#FFE3A8'],
    length: 68,
    scale: [0.8, 1.15],
  },
  habitat: {
    zones: ['cave'],
    depth: [38, 70],
    groups: 10,
    perGroup: [1, 2],
    placement: 'tunnel',
    spread: 120,
    caves: { rooms: ['crystal', 'garden', 'crystal', 'hall'], groups: 6 },
  },
  movement: { id: 'drifter', params: { pulseRate: 0.4, pulsePush: 45, sinkSpeed: 10, roamRadius: 120, drift: 7 } },
  play: { id: 'bounceGlow', params: { radius: 34, bounce: 0, nudge: 90, note: 7, scale: 5, cooldown: 0.8 } },
  glow: { radius: 120, intensity: 0.45, halo: 0.3, body: true },
};
