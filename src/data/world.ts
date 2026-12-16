/**
 * The whole sea (DESIGN §7): about 10 240 × 4 320 units, the dock at the top left and the seabed
 * sloping down to the trench on the right. Units: 90 per metre, y = 0 is the water surface.
 *
 * Everything here is data: change it and the game follows, no engine edits needed
 * (see docs/ADDING_CONTENT.md). `npm run check:content` validates it.
 */
import { mulberry32, range } from '../core/rng.ts';
import type { FarDef, ForegroundDef, GlowDef, PropDef, WorldDef } from '../core/world/types.ts';

const M = 90;

/** Pale light patches on the sand in the lit zones. */
function sandPatches(): PropDef[] {
  const rng = mulberry32(17);
  const out: PropDef[] = [];
  for (let x = 330; x < 4300; x += range(rng, 140, 300)) {
    out.push({ art: 'decor/sand-patch', x: Math.round(x), y: 'seabed', lift: -8, scale: range(rng, 0.6, 1.3), alpha: 0.5, layer: 'back' });
  }
  return out;
}

/** Far silhouettes along the whole sea: rocks everywhere, fish schools and kelp where they live. */
function farSilhouettes(): FarDef[] {
  const rng = mulberry32(29);
  const out: FarDef[] = [];
  const rocks = ['far/rock-1', 'far/rock-2', 'far/rock-3'];
  for (let x = 200; x < 10240; x += range(rng, 420, 700)) {
    out.push({
      art: rocks[Math.floor(rng() * 3)] as string,
      x: Math.round(x),
      depth: 'seabed',
      scale: range(rng, 0.9, 1.6),
      shade: 0.84,
      parallax: 0.5,
      flip: rng() < 0.5,
    });
  }
  for (const x of [900, 1900, 2900, 3800, 7600, 8600, 9600]) {
    out.push({ art: 'far/school', x, depth: range(rng, 2, 6), scale: range(rng, 0.9, 1.3), shade: 0.78, parallax: 0.5 });
  }
  for (let x = 4300; x < 6200; x += range(rng, 70, 120)) {
    out.push({
      art: 'far/kelp',
      x: Math.round(x),
      depth: 'seabed',
      scale: range(rng, 0.75, 1.15),
      shade: 1.1,
      parallax: 0.7,
      flip: rng() < 0.5,
    });
  }
  // Friendly angler fish drifting far away in the trench, their lures glowing.
  out.push(
    { art: 'far/angler', x: 8700, depth: 35.5, scale: 0.62, shade: 1, parallax: 0.6, baked: true, swim: { range: 520, speed: 24 }, glow: { x: 62, y: -42, color: '#9BFFB0', radius: 80, intensity: 0.45, halo: 0.55 } },
    { art: 'far/angler', x: 9800, depth: 42, scale: 0.5, shade: 1, parallax: 0.6, baked: true, flip: true, swim: { range: 380, speed: 18 }, glow: { x: 62, y: -42, color: '#9BFFB0', radius: 66, intensity: 0.45, halo: 0.55 } },
  );
  return out;
}

/** Glowing plants on the trench floor, in the jellyfish colours. */
function trenchGlows(): GlowDef[] {
  const colors = ['#7CF3FF', '#B8A2FF', '#FF9BE8', '#5CF2E4'];
  const xs = [7480, 7720, 7990, 8360, 8640, 8950, 9190, 9500, 9790, 10060];
  return xs.map((x, i) => ({
    x, y: 'seabed' as const, color: colors[i % colors.length] as string, radius: 150, intensity: 0.42, halo: 0.4, pulse: 0.25 + (i % 3) * 0.08,
    art: 'decor/glow-plant', scale: 0.9 + (i % 3) * 0.22, lightY: 112,
  }));
}

const FOREGROUND: ForegroundDef[] = [
  { art: 'fg/kelp', x: 40, height: 330, color: '#0F6A86', parallax: 1.3 },
  { art: 'fg/kelp', x: 120, height: 250, color: '#0C5C78', parallax: 1.3 },
  { art: 'fg/kelp', x: 1250, height: 260, color: '#0F6A86', parallax: 1.3 },
  { art: 'fg/kelp', x: 2050, height: 300, color: '#0C5C78', parallax: 1.3 },
  { art: 'fg/kelp', x: 3000, height: 280, color: '#0F6A86', parallax: 1.3 },
  { art: 'fg/kelp', x: 3900, height: 320, color: '#0C5C78', parallax: 1.3 },
  { art: 'fg/kelp', x: 4600, height: 520, color: '#084A52', parallax: 1.3 },
  { art: 'fg/kelp', x: 4680, height: 360, color: '#0A525A', parallax: 1.3 },
  { art: 'fg/kelp', x: 5250, height: 480, color: '#084A52', parallax: 1.3 },
  { art: 'fg/kelp', x: 5800, height: 540, color: '#084A52', parallax: 1.3 },
  { art: 'fg/kelp', x: 5880, height: 380, color: '#0A525A', parallax: 1.3 },
  { art: 'fg/kelp', x: 6700, height: 300, color: '#0A3E4A', parallax: 1.3 },
];

export const WORLD: WorldDef = {
  width: 10240,
  bottom: 48 * M,
  skyTop: -900,
  seabed: [
    [0, -70], [150, -30], [200, 0], [255, 110], [320, 205], [430, 255], [650, 290], [900, 360],
    [1200, 450], [1500, 520], [1800, 585], [2100, 645], [2400, 720],
    [2650, 770], [2900, 805], [3150, 865], [3400, 935], [3650, 1015], [3900, 1105], [4150, 1225], [4400, 1340],
    [4650, 1420], [4900, 1500], [5150, 1585], [5400, 1680], [5700, 1800], [6000, 1960],
    [6250, 2060], [6500, 2140], [6750, 2200], [7000, 2330], [7200, 2480],
    [7350, 2700], [7550, 3100], [7800, 3550], [8100, 3900], [8500, 4120], [9000, 4220],
    [9500, 4240], [9900, 4150], [10100, 3950], [10240, 3700],
  ],
  zones: [
    {
      id: 'shallows', x0: 0, x1: 2400, top: 0, bottom: 9, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#B4F3F2' }, { depth: 2.8, color: '#58CFE2' }, { depth: 8, color: '#1F90C8' },
        { depth: 15, color: '#17689E' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 8, color: '#EEF8FB' }, { depth: 15, color: '#C2DAE8' }, { depth: 30, color: '#50688E' }],
      rays: 1, shark: true,
    },
    {
      id: 'reef', x0: 2400, x1: 4400, top: 0, bottom: 15, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#ABEFF1' }, { depth: 3.5, color: '#55CAE0' }, { depth: 9, color: '#2289C2' },
        { depth: 15, color: '#16659C' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 10, color: '#F4FAFC' }, { depth: 15, color: '#D8E8F0' }, { depth: 30, color: '#50688E' }],
      rays: 0.85, shark: true,
    },
    {
      id: 'kelp', x0: 4400, x1: 6000, top: 0, bottom: 22, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#B4F3E6' }, { depth: 6, color: '#9BEBD4' }, { depth: 12, color: '#5CC9B8' },
        { depth: 15.5, color: '#37B3A8' }, { depth: 22, color: '#0E5C70' }, { depth: 30, color: '#082E4A' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 12, color: '#E6F6F0' }, { depth: 18, color: '#BEDDD6' }, { depth: 23, color: '#9EC2C0' }, { depth: 30, color: '#90B2B8' }],
      rays: 0.6, shark: true,
    },
    {
      id: 'wreck', x0: 6000, x1: 7200, top: 0, bottom: 28, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#A8EEF0' }, { depth: 8, color: '#2A8FB8' }, { depth: 16, color: '#1C6288' },
        { depth: 22, color: '#154E6C' }, { depth: 28, color: '#0D3352' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 15, color: '#B8CEDA' }, { depth: 22, color: '#A2BACA' }, { depth: 28, color: '#9CB2C6' }, { depth: 40, color: '#98AEC4' }],
      rays: 0.25, shark: true,
    },
    {
      id: 'openWater', x0: 7200, x1: 10240, top: 0, bottom: 10, feather: 500, priority: 3,
      water: [
        { depth: 0, color: '#B8F2F6' }, { depth: 3, color: '#60D0E6' }, { depth: 10, color: '#2484C4' },
        { depth: 20, color: '#12507E' }, { depth: 30, color: '#0C2E55' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 10, color: '#DCEAF2' }, { depth: 20, color: '#9AB4CC' }],
      rays: 1, shark: true,
    },
    {
      id: 'trench', x0: 7200, x1: 10240, top: 10, bottom: 48, feather: 600, priority: 1,
      water: [
        { depth: 0, color: '#2484C4' }, { depth: 10, color: '#1A6298' }, { depth: 20, color: '#103F6C' },
        { depth: 28, color: '#0C2E55' }, { depth: 36, color: '#071A38' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#E4EEF4' }, { depth: 20, color: '#C2D0E2' }, { depth: 28, color: '#B6C6DC' }, { depth: 48, color: '#AEBED6' }],
      rays: 0, shark: false,
    },
  ],
  ground: [
    { x: 0, edge: '#B9C79F', body: '#A5B48E', deep: '#8E9F7B' },
    { x: 230, edge: '#B9C79F', body: '#A5B48E', deep: '#8E9F7B' },
    { x: 330, edge: '#FFF3CC', body: '#F3DFA8', deep: '#E6CD8C' },
    { x: 2300, edge: '#FFF3CC', body: '#F3DFA8', deep: '#E6CD8C' },
    { x: 2700, edge: '#FDEBC4', body: '#EDD6A2', deep: '#D7BD87' },
    { x: 4250, edge: '#FDEBC4', body: '#EDD6A2', deep: '#D7BD87' },
    { x: 4700, edge: '#3E8C7E', body: '#1F6F6A', deep: '#165552' },
    { x: 5900, edge: '#3E8C7E', body: '#1F6F6A', deep: '#165552' },
    { x: 6300, edge: '#7C9894', body: '#5A727C', deep: '#425866' },
    { x: 7050, edge: '#7C9894', body: '#5A727C', deep: '#425866' },
    { x: 7400, edge: '#6476AC', body: '#4A5B8E', deep: '#3A4878' },
    { x: 10240, edge: '#6476AC', body: '#4A5B8E', deep: '#3A4878' },
  ],
  hideZones: [
    { id: 'dockPosts', kind: 'dockPosts', shape: { type: 'rect', x: 225, y: 0, w: 470, h: 260 } },
    { id: 'shallowRock', kind: 'rocks', shape: { type: 'ellipse', x: 1350, y: 470, rx: 140, ry: 70 } },
    { id: 'reefNookA', kind: 'coral', shape: { type: 'ellipse', x: 2520, y: 700, rx: 190, ry: 90 } },
    { id: 'reefNookB', kind: 'coral', shape: { type: 'ellipse', x: 3380, y: 860, rx: 200, ry: 100 } },
    { id: 'reefNookC', kind: 'coral', shape: { type: 'ellipse', x: 3980, y: 1030, rx: 190, ry: 100 } },
    { id: 'kelpForest', kind: 'kelp', shape: { type: 'poly', points: [[4450, 1000], [5980, 1450], [5980, 1950], [4450, 1400]] } },
    {
      id: 'wreckHold', kind: 'wreck',
      shape: { type: 'poly', points: [[6880, 2100], [6835, 2070], [6733, 2040], [6615, 2010], [6505, 1995], [6458, 2030], [6440, 2092], [6470, 2125], [6600, 2172], [6742, 2205], [6855, 2198]] },
    },
  ],
  rocks: [
    { x: 430, w: 120, h: 44, art: 'decor/rock-1', color: '#6C8FA8', highlight: '#9DBBCF', collide: true },
    { x: 780, w: 110, h: 40, art: 'decor/rock-2', color: '#8FA3B8', highlight: '#C2D0DC', collide: true },
    { x: 1350, w: 190, h: 52, art: 'decor/rock-3', color: '#5F86A2', highlight: '#8FB2C8', collide: true },
    { x: 1960, w: 140, h: 48, art: 'decor/rock-2', color: '#8FA3B8', highlight: '#C2D0DC', collide: true, flip: true },
    { x: 2470, w: 260, h: 110, art: 'decor/rock-1', color: '#7C8FC4', highlight: '#B3C2EC', collide: true },
    { x: 2640, w: 150, h: 60, art: 'decor/rock-4', color: '#8D9BD0', highlight: '#C0CCF0', collide: true },
    { x: 3030, w: 220, h: 86, art: 'decor/rock-3', color: '#7C8FC4', highlight: '#B3C2EC', collide: true },
    { x: 3380, w: 300, h: 120, art: 'decor/rock-1', color: '#7C8FC4', highlight: '#B3C2EC', collide: true, flip: true },
    { x: 3620, w: 160, h: 66, art: 'decor/rock-4', color: '#8D9BD0', highlight: '#C0CCF0', collide: true },
    { x: 3980, w: 260, h: 104, art: 'decor/rock-3', color: '#7C8FC4', highlight: '#B3C2EC', collide: true },
    { x: 4270, w: 200, h: 80, art: 'decor/rock-2', color: '#8D9BD0', highlight: '#C0CCF0', collide: true },
    { x: 4820, w: 200, h: 50, art: 'decor/rock-1', color: '#17605F', highlight: '#2E7E7A', collide: true },
    { x: 5260, w: 260, h: 62, art: 'decor/rock-3', color: '#14595A', highlight: '#2A7472', collide: true },
    { x: 5720, w: 220, h: 56, art: 'decor/rock-2', color: '#17605F', highlight: '#2E7E7A', collide: true },
    { x: 6170, w: 240, h: 84, art: 'decor/rock-4', color: '#4E6A80', highlight: '#7890A8', collide: true },
    { x: 7060, w: 210, h: 92, art: 'decor/rock-1', color: '#4E6A80', highlight: '#7890A8', collide: true },
    { x: 7640, w: 420, h: 240, art: 'decor/cliff-1', color: '#56699E', highlight: '#8EA2D8', collide: true, sink: 20 },
    { x: 8230, w: 260, h: 330, art: 'decor/cliff-2', color: '#4A5C92', highlight: '#8EA2D8', collide: true, sink: 20 },
    { x: 8720, w: 300, h: 140, art: 'decor/rock-3', color: '#3F4F84', highlight: '#8EA2D8', collide: true },
    { x: 9000, w: 200, h: 70, art: 'decor/rock-2', color: '#4A5C92', highlight: '#8EA2D8', collide: true },
    { x: 9320, w: 420, h: 260, art: 'decor/cliff-1', color: '#56699E', highlight: '#8EA2D8', collide: true, sink: 20, flip: true },
    { x: 9640, w: 240, h: 64, art: 'decor/rock-4', color: '#3F4F84', highlight: '#8EA2D8', collide: true },
    { x: 9880, w: 260, h: 330, art: 'decor/cliff-2', color: '#4A5C92', highlight: '#8EA2D8', collide: true, sink: 20, flip: true },
    { x: 7430, w: 180, h: 70, art: 'decor/rock-2', color: '#56699E', highlight: '#8EA2D8', collide: true, sink: 10 },
    { x: 8480, w: 240, h: 96, art: 'decor/rock-1', color: '#4A5C92', highlight: '#8EA2D8', collide: true },
    { x: 9160, w: 170, h: 64, art: 'decor/rock-4', color: '#56699E', highlight: '#8EA2D8', collide: true },
    { x: 10090, w: 200, h: 90, art: 'decor/rock-3', color: '#4A5C92', highlight: '#8EA2D8', collide: true, sink: 10 },
  ],
  kelp: [
    { x: 345, height: 185, art: 'decor/kelp-b', color: '#2FA36F', midrib: '#7ED9A0', layer: 'mid' },
    { x: 372, height: 135, art: 'decor/kelp-c', color: '#27915F', midrib: '#7ED9A0', layer: 'mid' },
    { x: 395, height: 110, art: 'decor/kelp-c', color: '#3BB57A', midrib: '#7ED9A0', layer: 'mid' },
    { x: 1235, height: 210, art: 'decor/kelp-b', color: '#2FA36F', midrib: '#7ED9A0', layer: 'mid' },
    { x: 1275, height: 150, art: 'decor/kelp-c', color: '#27915F', midrib: '#7ED9A0', layer: 'mid' },
    { x: 2290, height: 300, art: 'decor/kelp-a', color: '#27915F', midrib: '#7ED9A0', layer: 'mid' },
    { x: 2860, height: 260, art: 'decor/kelp-b', color: '#2FA36F', midrib: '#7ED9A0', layer: 'mid' },
    { x: 3770, height: 300, art: 'decor/kelp-a', color: '#27915F', midrib: '#7ED9A0', layer: 'mid' },
    { x: 3805, height: 220, art: 'decor/kelp-b', color: '#3BB57A', midrib: '#7ED9A0', layer: 'mid' },
    { x: 6420, height: 340, art: 'decor/kelp-a', color: '#1F7A60', midrib: '#6CC59A', layer: 'mid' },
    { x: 6950, height: 280, art: 'decor/kelp-b', color: '#1F7A60', midrib: '#6CC59A', layer: 'mid' },
  ],
  kelpFields: [
    {
      x0: 4420, x1: 5980, spacing: 64, jitter: 22, height: [360, 640],
      arts: ['decor/kelp-a', 'decor/kelp-b'], colors: ['#1F9A70', '#27A777', '#188A66'],
      midrib: '#8BE3AE', layer: 'mid', seed: 41, width: [0.9, 1.25],
    },
    {
      x0: 4480, x1: 5950, spacing: 230, jitter: 60, height: [420, 600],
      arts: ['decor/kelp-a'], colors: ['#0F7A5C', '#12835F'],
      midrib: '#5FCB98', layer: 'front', seed: 43, width: [1.1, 1.35],
    },
  ],
  corals: [
    { x: 1010, art: 'decor/coral-2', color: '#FFB05A', tip: '#FFE2B4', scale: 0.75 },
    { x: 1420, art: 'decor/coral-1', color: '#FF8FA8', tip: '#FFD0DA', scale: 1 },
    { x: 1990, art: 'decor/coral-3', color: '#C58BEA', tip: '#EBD3FA', scale: 0.75 },
    { x: 2190, art: 'decor/coral-1', color: '#FF8FA8', tip: '#FFD0DA', scale: 0.95 },
    { x: 2420, art: 'decor/coral-2', color: '#FFB05A', tip: '#FFE2B4', scale: 1 },
    { x: 2530, art: 'decor/coral-1', color: '#FF8FA8', tip: '#FFD0DA', scale: 1.2 },
    { x: 2610, art: 'decor/coral-3', color: '#C58BEA', tip: '#EBD3FA', scale: 0.8 },
    { x: 2780, art: 'decor/coral-2', color: '#FFB05A', tip: '#FFE2B4', scale: 0.85 },
    { x: 2960, art: 'decor/coral-1', color: '#C58BEA', tip: '#EBD3FA', scale: 0.9 },
    { x: 3100, art: 'decor/coral-3', color: '#FF8FA8', tip: '#FFD0DA', scale: 1.1 },
    { x: 3260, art: 'decor/coral-2', color: '#FFB05A', tip: '#FFE2B4', scale: 0.9 },
    { x: 3330, art: 'decor/coral-1', color: '#FF8FA8', tip: '#FFD0DA', scale: 1.3 },
    { x: 3450, art: 'decor/coral-3', color: '#C58BEA', tip: '#EBD3FA', scale: 1 },
    { x: 3560, art: 'decor/coral-2', color: '#FFB05A', tip: '#FFE2B4', scale: 0.85 },
    { x: 3700, art: 'decor/coral-1', color: '#FF8FA8', tip: '#FFD0DA', scale: 0.9 },
    { x: 3930, art: 'decor/coral-3', color: '#FFB05A', tip: '#FFE2B4', scale: 1.1 },
    { x: 4040, art: 'decor/coral-1', color: '#C58BEA', tip: '#EBD3FA', scale: 1.15 },
    { x: 4180, art: 'decor/coral-2', color: '#FF8FA8', tip: '#FFD0DA', scale: 0.9 },
    { x: 4300, art: 'decor/coral-3', color: '#FFB05A', tip: '#FFE2B4', scale: 0.9 },
    { x: 6600, art: 'decor/coral-2', color: '#E8909E', tip: '#F8C8D0', scale: 0.8 },
    { x: 7660, art: 'decor/coral-1', color: '#FF8FA8', tip: '#FFD0DA', scale: 1.1 },
    { x: 8180, art: 'decor/coral-3', color: '#C58BEA', tip: '#EBD3FA', scale: 0.9 },
    { x: 8760, art: 'decor/coral-1', color: '#FF8FA8', tip: '#FFD0DA', scale: 1 },
    { x: 9420, art: 'decor/coral-2', color: '#C58BEA', tip: '#EBD3FA', scale: 1.1 },
    { x: 7890, art: 'decor/coral-3', color: '#C58BEA', tip: '#EBD3FA', scale: 0.85 },
    { x: 8400, art: 'decor/coral-1', color: '#FF8FA8', tip: '#FFD0DA', scale: 1 },
    { x: 8580, art: 'decor/coral-2', color: '#FFB05A', tip: '#FFE2B4', scale: 0.8 },
    { x: 9060, art: 'decor/coral-3', color: '#FF8FA8', tip: '#FFD0DA', scale: 1.05 },
    { x: 9580, art: 'decor/coral-1', color: '#C58BEA', tip: '#EBD3FA', scale: 0.9 },
    { x: 9720, art: 'decor/coral-2', color: '#FF8FA8', tip: '#FFD0DA', scale: 1 },
    { x: 10000, art: 'decor/coral-3', color: '#FFB05A', tip: '#FFE2B4', scale: 0.9 },
  ],
  anemones: [
    { art: 'decor/anemone', x: 2230, scale: 0.85, color: '#FF7FB0', tip: '#FFD1E3', base: '#C2518A' },
    { art: 'decor/anemone', x: 2700, scale: 0.95, color: '#FF7FB0', tip: '#FFD1E3', base: '#C2518A' },
    { art: 'decor/anemone', x: 3180, scale: 1, color: '#FF7FB0', tip: '#FFD1E3', base: '#C2518A' },
    { art: 'decor/anemone', x: 3520, scale: 0.9, color: '#FF9A7A', tip: '#FFE0D1', base: '#C9603F' },
    { art: 'decor/anemone', x: 3880, scale: 1, color: '#FF7FB0', tip: '#FFD1E3', base: '#C2518A' },
    { art: 'decor/anemone', x: 4210, scale: 0.85, color: '#FF7FB0', tip: '#FFD1E3', base: '#C2518A' },
    { art: 'decor/anemone', x: 8820, scale: 0.8, color: '#FF7FB0', tip: '#FFD1E3', base: '#C2518A' },
    { art: 'decor/anemone', x: 8070, scale: 0.85, color: '#B8A2FF', tip: '#E6DCFF', base: '#7A62C4' },
    { art: 'decor/anemone', x: 9290, scale: 0.9, color: '#FF7FB0', tip: '#FFD1E3', base: '#C2518A' },
    { art: 'decor/anemone', x: 9660, scale: 0.8, color: '#7CF3FF', tip: '#D6FDFF', base: '#3A9AB0' },
  ],
  props: [
    ...sandPatches(),
    // The wreck lies along the slope, broken open into its dark hold (an inside, a hull, broken
    // planks in front of the swimmers; all three share one pivot).
    { art: 'props/wreck-hold', x: 6620, y: 2209, scale: 1, angle: 4.5, flip: true, layer: 'back' },
    { art: 'props/wreck', x: 6620, y: 2209, scale: 1, angle: 4.5, flip: true, layer: 'play' },
    { art: 'props/wreck-front', x: 6620, y: 2209, scale: 1, angle: 4.5, flip: true, layer: 'front' },
  ],
  far: farSilhouettes(),
  darkness: { from: 18, full: 31, night: '#0D2E62' },
  darkAreas: [{ id: 'wreckHold', x: 6668, y: 2106, rx: 290, ry: 120, angle: 13, color: '#0A0E16' }],
  glows: trenchGlows(),
  finds: [
    {
      id: 'wreckChest', x: 6705, y: 'seabed', lift: -2, art: 'props/chest', lid: 'props/chest-lid', lidX: -34, lidY: -34, lidOpen: -1.9,
      treasure: 'props/chest-treasure', treasureY: -40, scale: 1, radius: 190, glow: '#FFE27A',
    },
  ],
  foreground: FOREGROUND,
  dock: {
    x0: 150,
    x1: 700,
    deckY: -98,
    posts: [262, 456, 650],
    ladderX: 668,
    stand: { big: 612, little: 528 },
    jumpX: 700,
    towel: { x: 290, w: 105 },
    shore: { x: 215, art: 'dock/shore' },
  },
  sky: {
    colors: ['#8FD3FF', '#D5F1FF', '#FFF4D8'],
    sun: { x: 1280, y: -420, parallax: 0.12 },
    clouds: [
      { x: 300, y: -430, scale: 1.2, parallax: 0.15 },
      { x: 780, y: -480, scale: 0.85, parallax: 0.15 },
      { x: 1050, y: -330, scale: 1.05, parallax: 0.15 },
      { x: 1700, y: -470, scale: 1, parallax: 0.15 },
      { x: 2300, y: -380, scale: 0.9, parallax: 0.15 },
    ],
    islands: [
      { x: 690, art: 'sky/island-1', scale: 1, parallax: 0.3 },
      { x: 1110, art: 'sky/island-2', scale: 1, parallax: 0.3 },
      { x: 2100, art: 'sky/island-1', scale: 0.8, parallax: 0.3 },
      { x: 2900, art: 'sky/island-2', scale: 0.9, parallax: 0.3 },
      { x: 3800, art: 'sky/island-1', scale: 1.1, parallax: 0.3 },
    ],
  },
  swimBounds: { left: 260, right: 10150 },
  sharkPatrol: { x0: 700, x1: 7000, top: 1, bottom: 26 },
  entry: { x: 930, depth: 1.8 },
};
