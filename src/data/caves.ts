/**
 * The caves behind the cave mouth of the coral valley (world.cave, src/core/cave.ts): their own
 * part of the plane to the right of the sea's end, reached through a gate (a tap on the mouth).
 * Big rooms joined by passages, with a loop so nobody has to turn back:
 *
 *     gate ── great hall ── crystal hall
 *                │   │          │
 *     glow garden┘   └── painted cave ── [door] ── treasure vault
 *          └── key ───────────┘
 *
 * Positions are written in the caves' own units (`X`, `Y` add the corner).
 */
import { mulberry32, range } from '../core/rng.ts';
import type { CaveDecorDef, CaveDef, CaveLook, CavePaintingDef, FindDef } from '../core/world/types.ts';

/** The caves' corner in the world. */
export const CAVE_X = 90000;
export const CAVE_Y = 1000;
const X = (x: number): number => CAVE_X + x;
const Y = (y: number): number => CAVE_Y + y;
const line = (...pts: (readonly [number, number, number])[]): (readonly [number, number, number])[] => pts.map(([x, y, r]) => [X(x), Y(y), r]);

const LOOK = {
  gate: { waterTop: '#9BF0EA', waterBottom: '#2C97BC', far: '#3E93B4', mid: '#4B6C96', edge: '#E8B79C', rock: '#6A5276', deep: '#32284A', light: '#FFFFFF' },
  hall: { waterTop: '#7CC6F2', waterBottom: '#2B5DA6', far: '#4673B4', mid: '#474F92', edge: '#A9A6F2', rock: '#443F7C', deep: '#201D42', light: '#F2F6FF' },
  crystal: { waterTop: '#D6A6F4', waterBottom: '#6A4FB4', far: '#8A62C4', mid: '#6C4298', edge: '#E3B4FF', rock: '#542F78', deep: '#291642', light: '#E6DCFF' },
  garden: { waterTop: '#2C8C96', waterBottom: '#134A68', far: '#1F6A7C', mid: '#1D5066', edge: '#7ADBC8', rock: '#1E3F58', deep: '#0C1E30', light: '#A9C6EA' },
  paint: { waterTop: '#B98A66', waterBottom: '#8E6450', far: '#A67A5C', mid: '#80594A', edge: '#E8B68C', rock: '#64443E', deep: '#2E1E22', light: '#2F3A60' },
  key: { waterTop: '#4E8CA6', waterBottom: '#2B587E', far: '#416C8E', mid: '#46507C', edge: '#E9CB8A', rock: '#47406A', deep: '#221E3A', light: '#D6DEF6' },
  vault: { waterTop: '#FFE09A', waterBottom: '#C98A44', far: '#D09A52', mid: '#A06E3C', edge: '#FFE3A0', rock: '#744E32', deep: '#382216', light: '#FFF4DC' },
} as const satisfies Record<string, CaveLook>;

/** The door between the painted cave and the vault. */
const DOOR = { x: X(10280), y: Y(3130) } as const;

// ------------------------------------------------------------------------- what stands and hangs there

interface Scatter {
  arts: readonly string[];
  /** From x to x, looking up or down from y (the caves' own units). */
  x: readonly [number, number];
  y: number;
  on: 'floor' | 'roof';
  every: readonly [number, number];
  scale: readonly [number, number];
  haze?: number;
  seed: number;
  more?: (rng: () => number) => Partial<CaveDecorDef>;
}

function scatter(s: Scatter): CaveDecorDef[] {
  const rng = mulberry32(s.seed);
  const out: CaveDecorDef[] = [];
  for (let x = s.x[0] + rng() * s.every[0]; x < s.x[1]; x += range(rng, s.every[0], s.every[1])) {
    out.push({
      art: s.arts[Math.floor(rng() * s.arts.length)] as string, x: X(Math.round(x)), y: Y(s.y), on: s.on,
      scale: Math.round(range(rng, s.scale[0], s.scale[1]) * 100) / 100, flip: rng() < 0.5,
      ...(s.haze === undefined ? {} : { haze: s.haze }), ...s.more?.(rng),
    });
  }
  return out;
}

const DRIPS = ['cave/drip-a', 'cave/drip-b', 'cave/drip-c'] as const;
const MITES = ['cave/mite-a', 'cave/mite-b'] as const;

/** Crystals: a colour each, a light, and most of them sing. */
const CRYSTALS = ['#9FE8FF', '#FF9EDC', '#C9A2FF', '#8FF0D0', '#FFD08A'] as const;
const crystal = (art: string, x: number, y: number, on: 'floor' | 'roof', scale: number, color: string, more: Partial<CaveDecorDef> = {}): CaveDecorDef => ({
  art, x: X(x), y: Y(y), on, scale, color, lean: 0.75, glow: { color, radius: 230 * Math.max(0.7, scale), power: 0.5, lift: 110 }, chime: true, ...more,
});
/** Glowing plants that light up as a sister passes. */
const PLANTS = [
  { art: 'cave/bulb-a', color: '#1E6A66', lights: ['#7CFFE0', '#8FD8FF', '#C8FF9A'], lift: 130 },
  { art: 'cave/bulb-b', color: '#1E6A66', lights: ['#7CFFE0', '#FFB0E8', '#C8FF9A'], lift: 80 },
  { art: 'cave/shroom-a', color: '#4B5C8E', lights: ['#6FE0FF', '#B49CFF', '#FF9EDC'], lift: 90 },
  { art: 'cave/shroom-b', color: '#4B5C8E', lights: ['#6FE0FF', '#B49CFF', '#FFC27A'], lift: 50 },
] as const;
const plant = (rng: () => number): Partial<CaveDecorDef> => {
  const p = PLANTS[Math.floor(rng() * PLANTS.length)] as (typeof PLANTS)[number];
  const light = p.lights[Math.floor(rng() * p.lights.length)] as string;
  return { art: p.art, color: p.color, color2: light, wakes: true, lean: 0.25, glow: { color: light, radius: 190, power: 0.55, lift: p.lift } };
};

const DECOR: CaveDecorDef[] = [
  // The gate: ferns and moss in the daylight, a few drips.
  ...scatter({ arts: DRIPS, x: [650, 2050], y: 1100, on: 'roof', every: [260, 420], scale: [0.5, 0.85], haze: 0.35, seed: 1 }),
  ...scatter({ arts: DRIPS, x: [500, 2100], y: 1150, on: 'roof', every: [380, 620], scale: [0.45, 0.8], seed: 2 }),
  ...scatter({ arts: ['cave/moss'], x: [150, 1500], y: 1150, on: 'roof', every: [210, 420], scale: [0.7, 1.15], seed: 3, more: () => ({ color: '#8FE0A0' }) }),
  ...scatter({ arts: ['cave/fern'], x: [250, 1700], y: 1300, on: 'floor', every: [230, 460], scale: [0.55, 0.95], seed: 4, more: (r) => ({ color: r() < 0.5 ? '#6FD8A0' : '#9BE8B0' }) }),
  ...scatter({ arts: MITES, x: [700, 2300], y: 1300, on: 'floor', every: [420, 700], scale: [0.5, 0.8], seed: 5 }),
  ...scatter({ arts: ['cave/mite-a', 'cave/mite-c'], x: [600, 2000], y: 1300, on: 'floor', every: [380, 640], scale: [0.5, 0.8], haze: 0.35, seed: 6 }),
  ...scatter({ arts: ['cave/pebbles'], x: [500, 2200], y: 1300, on: 'floor', every: [400, 760], scale: [0.5, 0.9], seed: 7 }),

  // The great hall: huge columns far back, great drips from the roof, mites and pebbles on its floor.
  { art: 'cave/column-a', x: X(3300), y: Y(2000), on: 'floor', scale: 1.9, haze: 0.7 },
  { art: 'cave/column-b', x: X(3720), y: Y(2000), on: 'floor', scale: 2.2, haze: 0.7 },
  { art: 'cave/column-a', x: X(4700), y: Y(2000), on: 'floor', scale: 2.35, haze: 0.7, flip: true },
  { art: 'cave/column-b', x: X(5680), y: Y(2000), on: 'floor', scale: 2, haze: 0.7 },
  { art: 'cave/column-a', x: X(4250), y: Y(2000), on: 'floor', scale: 2.2, haze: 0.35 },
  { art: 'cave/column-b', x: X(5950), y: Y(2000), on: 'floor', scale: 1.75, haze: 0.35, flip: true },
  ...scatter({ arts: ['cave/drip-c', 'cave/drip-d'], x: [2800, 6300], y: 1500, on: 'roof', every: [330, 560], scale: [0.9, 1.5], haze: 0.7, seed: 11 }),
  ...scatter({ arts: ['cave/drip-c', 'cave/drip-d', 'cave/drip-a'], x: [2750, 6250], y: 1500, on: 'roof', every: [300, 560], scale: [0.8, 1.35], haze: 0.35, seed: 12 }),
  ...scatter({ arts: DRIPS, x: [2700, 6300], y: 1500, on: 'roof', every: [340, 640], scale: [0.7, 1.15], seed: 13 }),
  ...scatter({ arts: ['cave/mite-c', 'cave/mite-a'], x: [2900, 6200], y: 2300, on: 'floor', every: [280, 520], scale: [0.8, 1.3], haze: 0.35, seed: 14 }),
  ...scatter({ arts: ['cave/mite-a', 'cave/mite-b', 'cave/mite-c'], x: [3100, 6000], y: 2400, on: 'floor', every: [430, 760], scale: [0.6, 0.95], seed: 15 }),
  ...scatter({ arts: ['cave/pebbles'], x: [3200, 6100], y: 2400, on: 'floor', every: [350, 700], scale: [0.6, 1.1], seed: 16 }),
  ...scatter({ arts: ['cave/fern'], x: [3000, 6200], y: 2400, on: 'floor', every: [420, 800], scale: [0.6, 0.9], seed: 17, more: () => ({ color: '#6FBFE0' }) }),
  crystal('cave/crystal-b', 2890, 1700, 'floor', 0.75, '#9FE8FF'),
  crystal('cave/crystal-b', 6240, 2100, 'floor', 0.8, '#C9A2FF'),

  // Up to the crystal hall, and the hall: giants leaning out of the walls.
  crystal('cave/crystal-b', 6420, 1090, 'floor', 0.6, '#C9A2FF'),
  crystal('cave/crystal-b', 6720, 1010, 'roof', 0.6, '#9FE8FF'),
  { art: 'cave/crystal-c', x: X(7280), y: Y(1000), on: 'floor', scale: 1.5, haze: 0.35, color: '#B48CFF', lean: 0.6 },
  { art: 'cave/crystal-a', x: X(8050), y: Y(1000), on: 'floor', scale: 1.7, haze: 0.4, color: '#FF9EDC', lean: 0.6 },
  { art: 'cave/crystal-c', x: X(8640), y: Y(1000), on: 'floor', scale: 1.5, haze: 0.35, flip: true, color: '#8FD8FF', lean: 0.6 },
  { art: 'cave/crystal-a', x: X(7650), y: Y(900), on: 'roof', scale: 1.4, haze: 0.4, color: '#9FC8FF', lean: 0.6 },
  { art: 'cave/crystal-a', x: X(8600), y: Y(900), on: 'roof', scale: 1.5, haze: 0.4, color: '#D8A2FF', lean: 0.6 },
  crystal('cave/crystal-a', 7180, 1000, 'floor', 1.05, CRYSTALS[1]),
  crystal('cave/crystal-b', 7480, 1100, 'floor', 0.85, CRYSTALS[0]),
  crystal('cave/crystal-a', 7830, 1100, 'floor', 1.3, CRYSTALS[2]),
  crystal('cave/crystal-b', 8130, 1100, 'floor', 0.7, CRYSTALS[4]),
  crystal('cave/crystal-a', 8420, 1100, 'floor', 1.1, CRYSTALS[0]),
  crystal('cave/crystal-b', 9260, 1000, 'floor', 0.8, CRYSTALS[1]),
  crystal('cave/crystal-b', 7360, 850, 'roof', 0.8, CRYSTALS[3]),
  crystal('cave/crystal-a', 7950, 800, 'roof', 0.95, CRYSTALS[1]),
  crystal('cave/crystal-b', 8260, 800, 'roof', 0.65, CRYSTALS[2]),
  crystal('cave/crystal-a', 8800, 850, 'roof', 0.85, CRYSTALS[4]),
  ...scatter({ arts: ['cave/pebbles'], x: [7100, 8700], y: 1100, on: 'floor', every: [360, 620], scale: [0.5, 0.8], seed: 21 }),

  // The glow garden.
  ...scatter({ arts: ['cave/bulb-a'], x: [750, 3100], y: 3550, on: 'floor', every: [150, 300], scale: [0.7, 1.25], seed: 31, more: plant }),
  ...scatter({ arts: ['cave/bulb-a', 'cave/shroom-a'], x: [700, 3100], y: 3500, on: 'floor', every: [220, 380], scale: [0.9, 1.4], haze: 0.4, seed: 32, more: (r) => ({ color: '#2A7A80', color2: r() < 0.5 ? '#7CFFE0' : '#8FC8FF', lean: 0.2 }) }),
  ...scatter({ arts: ['cave/fern'], x: [700, 3200], y: 3550, on: 'floor', every: [240, 460], scale: [0.6, 1.05], seed: 33, more: (r) => ({ color: r() < 0.5 ? '#46C8A8' : '#58B8D8' }) }),
  ...scatter({ arts: ['cave/moss'], x: [700, 3100], y: 3400, on: 'roof', every: [240, 440], scale: [0.9, 1.4], seed: 34, more: () => ({ color: '#3FA79A' }) }),
  ...scatter({ arts: DRIPS, x: [700, 3100], y: 3400, on: 'roof', every: [420, 760], scale: [0.6, 0.95], haze: 0.35, seed: 35 }),
  ...scatter({ arts: ['cave/pebbles'], x: [800, 3300], y: 3600, on: 'floor', every: [480, 800], scale: [0.6, 0.9], seed: 36 }),

  // The way to the key.
  ...scatter({ arts: ['cave/shroom-b', 'cave/bulb-b'], x: [3400, 5000], y: 3900, on: 'floor', every: [420, 680], scale: [0.6, 0.9], seed: 41, more: plant }),
  ...scatter({ arts: DRIPS, x: [3300, 6900], y: 3850, on: 'roof', every: [360, 640], scale: [0.35, 0.6], seed: 42 }),
  ...scatter({ arts: ['cave/pebbles', 'cave/mite-b'], x: [3500, 6800], y: 3800, on: 'floor', every: [380, 640], scale: [0.45, 0.75], seed: 43 }),
  crystal('cave/crystal-b', 4900, 4050, 'floor', 0.6, '#FFD08A'),
  crystal('cave/crystal-b', 5720, 4000, 'floor', 0.65, '#FFD08A'),
  { art: 'cave/key-stand', x: X(5330), y: Y(4100), on: 'floor', scale: 0.95, color: '#FFFFFF', lean: 0.2 },

  // The painted cave: a calm wall for the paintings, a few drips and mites at its edges.
  ...scatter({ arts: DRIPS, x: [6800, 9300], y: 2600, on: 'roof', every: [380, 660], scale: [0.55, 0.95], seed: 51 }),
  ...scatter({ arts: ['cave/mite-a', 'cave/mite-b'], x: [6900, 9200], y: 2800, on: 'floor', every: [420, 700], scale: [0.5, 0.8], seed: 52 }),
  ...scatter({ arts: ['cave/pebbles'], x: [6900, 9500], y: 2800, on: 'floor', every: [420, 760], scale: [0.5, 0.9], seed: 53 }),

  // The treasure vault: chests and gold all over its floor, more behind.
  ...scatter({ arts: ['cave/drip-c', 'cave/drip-a'], x: [10700, 12700], y: 2900, on: 'roof', every: [320, 560], scale: [0.6, 1], haze: 0.35, seed: 61 }),
  ...scatter({ arts: DRIPS, x: [10600, 12800], y: 2900, on: 'roof', every: [380, 640], scale: [0.5, 0.85], seed: 62 }),
];

/** Things of the vault, standing on its floor (own colours): behind the chests that open, then in front of them. */
const hoard = (art: string, x: number, scale: number, more: Partial<CaveDecorDef> = {}): CaveDecorDef => ({ art, x: X(x), y: Y(3100), on: 'floor', scale, lean: 0.6, ...more });
const HOARD: CaveDecorDef[] = [
  ...([[11020, 'treasure/heap-c', 1.25], [11560, 'treasure/heap-a', 1.2], [12100, 'treasure/heap-c', 1.3], [12480, 'treasure/heap-a', 0.95]] as const).map(([x, art, k]) => hoard(art, x, k, { sink: -52, flip: x % 40 === 0 })),
  hoard('treasure/fish', 11440, 1.15, { sink: -44 }),
  hoard('treasure/vase', 11790, 1.1, { sink: -40 }),
  hoard('treasure/vase', 12210, 1, { sink: -44, flip: true }),
  hoard('treasure/heap-a', 11620, 0.95),
  hoard('treasure/heap-b', 11130, 1),
  hoard('treasure/heap-c', 12250, 1, { flip: true }),
  hoard('treasure/heap-b', 12640, 0.95, { flip: true }),
  // Coins heaped up round the chests' feet.
  ...([[10900, 0.62], [11100, 0.7], [11345, 0.62], [11580, 0.74], [11850, 0.66], [12130, 0.72], [12400, 0.64], [12640, 0.66]] as const).map(([x, k], i) => hoard('treasure/heap-b', x, k, { sink: 26, flip: i % 2 === 0, front: true })),
];

/** Chests that open when a sister comes close (they stay open long enough to open all of them), the back row first. */
const chest = (color: 'brown' | 'teal' | 'violet' | 'red', x: number, scale: number, lift: number, glow: string): FindDef => ({
  id: `vaultChest${x}`, x: X(x), y: Y(3100), lift, art: `treasure/${color}-shut`, openArt: `treasure/${color}-open`, scale, radius: 260, glow, rays: true, closeAfter: 40,
});
const CHESTS: FindDef[] = [
  chest('red', 10990, 1, 40, '#FFE27A'), chest('violet', 11240, 1.2, 46, '#FFD0F4'), chest('brown', 11530, 1.05, 52, '#FFE27A'),
  chest('teal', 11760, 1.1, 44, '#9FF4FF'), chest('red', 12030, 1.15, 48, '#FFE27A'), chest('violet', 12330, 1.1, 44, '#FFD0F4'), chest('brown', 12560, 1, 40, '#FFE27A'),
  chest('brown', 10930, 0.85, 0, '#FFE27A'), chest('teal', 11110, 0.95, 0, '#9FF4FF'), chest('red', 11360, 0.9, 0, '#FFE27A'), chest('violet', 11640, 1, 0, '#FFD0F4'),
  chest('brown', 11880, 0.95, 0, '#FFE27A'), chest('teal', 12140, 1, 0, '#9FF4FF'), chest('red', 12430, 0.95, 0, '#FFE27A'), chest('violet', 12640, 0.85, 0, '#FFD0F4'),
];

const PAINT = ['#7CFFC4', '#C8FF7A', '#8FE0FF', '#FFB4F0'] as const;
const fish = (art: string, x: number, y: number, scale: number, hue: number, more: Partial<CavePaintingDef> = {}): CavePaintingDef => ({ art, x: X(x), y: Y(y), scale, color: PAINT[hue] as string, ...more });

export const CAVE: CaveDef = {
  x0: X(-1000), y0: Y(-900), x1: X(13800), y1: Y(5200),
  rough: 34,
  rooms: [
    { id: 'gate', x: X(1250), y: Y(1250), rx: 1020, ry: 600, floor: Y(1640), look: LOOK.gate },
    { id: 'hall', x: X(4500), y: Y(1800), rx: 2000, ry: 1330, floor: Y(2800), look: LOOK.hall },
    { id: 'crystal', x: X(8150), y: Y(900), rx: 1250, ry: 720, floor: Y(1400), look: LOOK.crystal },
    { id: 'garden', x: X(1900), y: Y(3520), rx: 1450, ry: 720, floor: Y(4000), look: LOOK.garden },
    { id: 'paint', x: X(8050), y: Y(2760), rx: 1500, ry: 780, floor: Y(3260), look: LOOK.paint },
    { id: 'key', x: X(5250), y: Y(4060), rx: 560, ry: 420, floor: Y(4330), look: LOOK.key },
    { id: 'vault', x: X(11650), y: Y(3000), rx: 1280, ry: 820, floor: Y(3520), look: LOOK.vault },
  ],
  passages: [
    // The mouth to the open sea, on the left.
    { points: line([-900, 1300, 330], [-300, 1290, 300], [400, 1270, 280]) },
    // Gate to the hall.
    { points: line([1950, 1330, 270], [2350, 1440, 235], [2850, 1560, 280]) },
    // Hall up to the crystal hall.
    { points: line([6100, 1330, 280], [6500, 1090, 235], [7000, 1010, 280]) },
    // Hall down to the glow garden.
    { points: line([3250, 2560, 290], [2950, 2820, 235], [2600, 3150, 280]) },
    // Hall to the painted cave.
    { points: line([6000, 2380, 290], [6420, 2540, 235], [6850, 2640, 290]) },
    // Down from the crystal hall to the painted cave.
    { points: line([8850, 1300, 250], [8980, 1750, 215], [8850, 2250, 260]) },
    // Glow garden to the key, and on up to the painted cave.
    { points: line([3000, 3700, 270], [3500, 3930, 225], [4050, 3860, 215], [4500, 4030, 225], [4950, 4060, 260]) },
    { points: line([5600, 4000, 250], [6050, 3780, 215], [6500, 3620, 215], [7050, 3260, 260]) },
    // To the door and through it.
    { points: line([9250, 2980, 270], [9750, 3110, 235], [10300, 3130, 225], [10750, 3100, 280]) },
  ],
  solids: [
    // The great hall's hanging rock, its stumps and the shelf by the gate.
    { points: line([5250, 380, 330], [5230, 760, 190], [5200, 1060, 95]) },
    { points: line([3900, 2950, 330], [3930, 2680, 200], [3960, 2430, 100]) },
    { points: line([5250, 2960, 260], [5260, 2720, 130]) },
    // A low bridge of rock in the glow garden.
    { points: line([1250, 4120, 260], [1290, 3900, 110]) },
  ],
  shafts: [
    { x: X(1050), y: Y(650), w0: 90, w1: 260, length: 1050, angle: 12, color: '#E8FFF0', alpha: 0.3 },
    { x: X(3500), y: Y(620), w0: 150, w1: 420, length: 2300, angle: 9, color: '#E4F4FF', alpha: 0.42 },
    { x: X(3960), y: Y(500), w0: 90, w1: 260, length: 2200, angle: 11, color: '#FFF6D8', alpha: 0.34 },
    { x: X(4620), y: Y(440), w0: 190, w1: 520, length: 2500, angle: 8, color: '#E4F4FF', alpha: 0.4 },
    { x: X(5700), y: Y(650), w0: 110, w1: 320, length: 2100, angle: 12, color: '#FFF6D8', alpha: 0.36 },
    { x: X(8050), y: Y(230), w0: 120, w1: 380, length: 1250, angle: 6, color: '#FFE4FF', alpha: 0.32 },
    { x: X(11500), y: Y(2150), w0: 150, w1: 520, length: 1500, angle: 7, color: '#FFF0B8', alpha: 0.5 },
    { x: X(12150), y: Y(2200), w0: 90, w1: 320, length: 1400, angle: 10, color: '#FFF0B8', alpha: 0.42 },
  ],
  decor: [...DECOR, ...HOARD],
  paintings: [
    fish('whale', 7620, 2560, 1.35, 0),
    fish('spotted', 8330, 2480, 1.05, 1),
    fish('angel', 8830, 2660, 1.0, 2),
    fish('zigzag', 8180, 2860, 1.05, 3),
    fish('scales', 7150, 2850, 0.95, 2, { flip: true }),
    fish('spiral', 7650, 2990, 0.9, 1),
    fish('ray', 8620, 3000, 0.75, 0, { angle: 16 }),
    fish('small', 7060, 2540, 1, 1, { angle: -6 }),
    fish('small', 7180, 2470, 0.85, 1, { angle: -8 }),
    fish('small', 7220, 2580, 0.8, 1, { angle: -4 }),
    fish('small', 8060, 2320, 0.9, 3, { flip: true, angle: 8 }),
    fish('small', 7930, 2350, 0.8, 3, { flip: true, angle: 5 }),
    fish('small', 9180, 2880, 0.95, 0),
    fish('small', 9270, 2960, 0.8, 0, { angle: 8 }),
    fish('small', 8260, 3080, 0.85, 2, { flip: true }),
  ],
  stars: [
    { x: X(650), x1: X(3150), y: Y(3350), count: 190, color: '#8FF7FF' },
    { x: X(0), x1: X(0), y: Y(3300), count: 0, color: '#C8FFF4', picture: { art: 'angel', x: X(1480), y: Y(3170), scale: 0.95, every: 44 } },
    { x: X(0), x1: X(0), y: Y(3300), count: 0, color: '#C8FFF4', picture: { art: 'spiral', x: X(2250), y: Y(3220), scale: 0.9, every: 40 } },
    { x: X(3200), x1: X(6900), y: Y(3850), count: 60, color: '#FFE9A8' },
    { x: X(2700), x1: X(6300), y: Y(1500), count: 46, color: '#BFE4FF' },
  ],
  finds: CHESTS,
  heaps: [
    { x: X(11620), y: Y(3470), r: 250 }, { x: X(11130), y: Y(3480), r: 140 }, { x: X(12250), y: Y(3480), r: 210 }, { x: X(12640), y: Y(3470), r: 130 },
  ],
  key: { x: X(5330), y: Y(4120) },
  door: { x: DOOR.x, y: DOOR.y, hw: 175, hh: 330 },
  entrance: { x: 0, y: 0, rx: 1, ry: 1, toX: X(900), toY: Y(1250), facing: 1 },
  exit: { x: X(-60), y: Y(1290), rx: 330, ry: 300, toX: 0, toY: 0, facing: 1, swimX: X(120) },
};
