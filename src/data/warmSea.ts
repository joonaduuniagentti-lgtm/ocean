/**
 * The warm sea beyond the snowy shore (DESIGN §7): a strip of land (snow, then rock, then a
 * sandy beach with palms) that the sisters cannot swim over, so the only way there is the
 * second tunnel, the snow tunnel, from a mouth in the polar abyss's wall to the coral valley.
 * Left to right:
 *
 *   tropical shallows → the coral valley (giant corals, coral arches and a coral cave) →
 *   the giant clam terrace (a rowing boat with a pelican above it) → the sunken city (houses, a
 *   bell tower, a temple, the square with its fountain, and the palace on its hill) → a beach
 *
 * Everything here is data for src/data/world.ts, which joins it to the rest of the sea. Builders
 * take the sand heightfield of the whole world, so things rest on the ground.
 */
import { mulberry32, range } from '../core/rng.ts';
import { footprintDrop, restingY, ROCK_SPREAD, type Heightfield, type ProfilePoint } from '../core/seabed.ts';
import type {
  AnemoneDef, CoralDef, DarkAreaDef, FarDef, FindDef, GlowDef, GroundStop, HideZoneDef, KelpFieldDef, PropDef, RockDef, VentDef, ZoneDef, BellDef,
} from '../core/world/types.ts';

/** The areas of the warm sea, left to right (x ranges in units). */
export const WARM_AREA = {
  bridge: [56600, 58900],
  tropic: [58900, 60700],
  valley: [60700, 68300],
  clams: [68300, 72700],
  city: [72700, 82800],
  east: [82800, 86000],
} as const;

export const WARM_WIDTH = 86000;

/** Seabed from the end of the snowy shore on (the land bridge is above the water: y < 0). */
export const WARM_SEABED: readonly ProfilePoint[] = [
  // The land: snow, rock, then the sandy beach down into the warm water.
  [56900, -140], [57400, -170], [57900, -160], [58300, -120], [58600, -60], [58850, 0], [59050, 60],
  // Tropical shallows.
  [59300, 150], [59600, 260], [59900, 380], [60200, 540], [60500, 760], [60800, 1000], [61100, 1200], [61400, 1330],
  // The coral valley: a wide floor 15-16.5 m down between the shallows and the clam terrace.
  [61800, 1400], [62300, 1450], [62900, 1420], [63500, 1480], [64100, 1440], [64700, 1490], [65300, 1430], [65900, 1470],
  [66500, 1420], [67000, 1330], [67500, 1150], [67900, 960], [68300, 850],
  // The giant clam terrace: shallow and bright.
  [68700, 820], [69300, 850], [69900, 830], [70500, 860], [71100, 840], [71700, 860], [72200, 880], [72600, 960],
  // The sunken city: its streets 14 m down, the palace on a hill 8 m down.
  [73000, 1100], [73400, 1220], [73900, 1270], [74600, 1290], [75400, 1270], [76200, 1300], [77000, 1280], [77800, 1300],
  [78500, 1270], [79100, 1180], [79600, 1000], [80100, 820], [80600, 740], [81200, 720], [81700, 760], [82200, 900], [82700, 1060],
  // Up the last beach out of the water.
  [83200, 1040], [83700, 860], [84200, 620], [84700, 400], [85100, 220], [85400, 90], [85650, 0], [85850, -70], [86000, -100],
];

/** Where scattered rocks keep away: the tunnel's mouth, the arches, the cave and the city's buildings. */
export const WARM_CLEAR: readonly (readonly [number, number])[] = [
  [55100, 59300], [60900, 61900], [62250, 62950], [64000, 64650], [65450, 66150],
  [73400, 74000], [75800, 76400], [76650, 77750], [77700, 78500], [79900, 81900],
];

// ------------------------------------------------------------------------- the snow tunnel

/** Its course [x, y] (waves are added on top, see world.ts), and grottos [x, extra radius, width]. */
export const SNOW_TUNNEL = {
  course: [
    [52850, 2350], [53250, 2420], [53650, 2540], [54300, 2680], [55200, 2800], [56200, 2880], [57100, 2900],
    [58000, 2840], [58900, 2640], [59700, 2360], [60400, 2040], [61000, 1720], [61500, 1430], [61900, 1220], [62400, 1120],
  ],
  grottos: [[57100, 170, 560], [59500, 110, 420]],
} as const;

// ------------------------------------------------------------------------- places

/** Coral arches in the valley (background you swim under) and the coral cave. */
const CORAL_ARCHES = [{ x: 62600, scale: 1.15 }, { x: 65800, scale: 1.3, flip: true }] as const;
const CORAL_CAVE = { x: 64320 } as const;

/** The city's buildings (background props, hazed into the water), left to right. */
const CITY = {
  gate: 73700,
  house1: 74450,
  house2: 75450,
  tower: 76100,
  fountain: 77200,
  temple: 78100,
  house3: 79000,
  palace: 80900,
} as const;
const TOWER_SCALE = 1.15;
const PALACE_SCALE = 0.95;

/** The rowing boat with the pelican, at the surface over the clam terrace. */
export const BOAT = { x: 70600, y: 12 } as const;

const STONE = { color: '#8E98B4', color2: '#C9D2E6' };

export interface WarmSea {
  rocks: RockDef[];
  corals: CoralDef[];
  anemones: AnemoneDef[];
  kelpFields: KelpFieldDef[];
  props: PropDef[];
  glows: GlowDef[];
  vents: VentDef[];
  bells: BellDef[];
  darkAreas: DarkAreaDef[];
  finds: FindDef[];
  hideZones: HideZoneDef[];
  far: FarDef[];
  /** Where the boat quest's things lie. */
  quest: { vase: { x: number; y: number }; goblet: { x: number; y: number }; key: { x: number; y: number }; crown: { x: number; y: number } };
}

const CORAL = {
  pink: ['#FF8FA8', '#FFD0DA'],
  orange: ['#FFB05A', '#FFE2B4'],
  purple: ['#C58BEA', '#EBD3FA'],
  rose: ['#E8909E', '#F8C8D0'],
  gold: ['#F2C54A', '#FFF0B8'],
  teal: ['#4FD1C5', '#C4FFF6'],
  red: ['#F2706A', '#FFC8BE'],
  blue: ['#7AA8FF', '#D6E4FF'],
} as const;

export function buildWarmSea(sand: Heightfield, clear: (x: number, half: number) => boolean): WarmSea {
  const ground = (x: number): number => sand.groundY(x);

  // ----------------------------------------------------------------------- rocks
  const rocks: RockDef[] = [];
  const scatterRocks = (
    x0: number, x1: number, every: readonly [number, number], w: readonly [number, number], h: readonly [number, number],
    arts: readonly string[], colors: readonly (readonly [string, string])[], seed: number,
  ): void => {
    const rng = mulberry32(seed);
    for (let x = x0 + range(rng, 120, 360); x < x1 - 120; x += range(rng, every[0], every[1])) {
      const cx = Math.round(x);
      const ww = Math.round(range(rng, w[0], w[1]));
      if (!clear(cx, ww / 2)) continue;
      const hh = Math.round(range(rng, h[0], h[1])) + Math.round(footprintDrop(sand, cx, ww, ROCK_SPREAD));
      const [color, highlight] = colors[Math.floor(rng() * colors.length)] as readonly [string, string];
      const r: RockDef = { x: cx, w: ww, h: hh, art: arts[Math.floor(rng() * arts.length)] as string, color, highlight, collide: true };
      if (rng() < 0.5) r.flip = true;
      rocks.push(r);
    }
  };
  const sandRocks = [['#A9B4BE', '#DCE4EA'], ['#9AA8B4', '#D0DAE2']] as const;
  scatterRocks(59300, 60700, [520, 820], [100, 180], [40, 60], ['decor/rock-1', 'decor/rock-2', 'decor/rock-3'], sandRocks, 911);
  // Brain corals: round solid domes all over the valley floor.
  scatterRocks(60800, 68000, [300, 520], [150, 260], [70, 120], ['decor/coral-brain'], [
    ['#E08A9A', '#FFD3DC'], ['#E8B05A', '#FFE6B0'], ['#B98AE0', '#EAD6FF'], ['#6CC8B8', '#D2FFF4'],
  ], 912);
  scatterRocks(68400, 72600, [900, 1400], [110, 190], [40, 60], ['decor/rock-1', 'decor/rock-4'], sandRocks, 913);
  // Ruins scattered through the city: broken walls, column stumps and empty pedestals.
  scatterRocks(72900, 82600, [420, 700], [110, 200], [60, 110], ['city/wall', 'city/column-broken', 'city/pedestal', 'city/wall'], [
    ['#8E98B4', '#C9D2E6'], ['#9AA2B8', '#D2D8E8'], ['#A69C8C', '#DCD4C4'],
  ], 914);
  scatterRocks(82900, 85200, [600, 900], [100, 170], [36, 56], ['decor/rock-1', 'decor/rock-2'], sandRocks, 915);
  const rockStone = (x: number): { color: string; highlight: string } =>
    x % 2 ? { color: '#9AA2B8', highlight: '#D2D8E8' } : { color: '#8E98B4', highlight: '#C9D2E6' };
  // Rows of standing columns along the streets and in front of the temple: swim between them.
  const column = (x: number, h: number): void => {
    rocks.push({ x, w: 62, h: h + Math.round(footprintDrop(sand, x, 62, ROCK_SPREAD)), art: 'city/column', ...rockStone(x), collide: true });
  };
  for (const x of [74900, 75100]) column(x, 250);
  for (const x of [76550, 77850]) column(x, 230);
  for (const x of [79500, 79700]) column(x, 210);

  // ----------------------------------------------------------------------- corals
  const corals: CoralDef[] = [];
  const scatterCorals = (
    x0: number, x1: number, every: readonly [number, number], scale: readonly [number, number], arts: readonly string[],
    palette: readonly (readonly [string, string])[], seed: number,
  ): void => {
    const rng = mulberry32(seed);
    for (let x = x0 + range(rng, 40, 200); x < x1; x += range(rng, every[0], every[1])) {
      if (!clear(x, 50)) continue;
      const [color, tip] = palette[Math.floor(rng() * palette.length)] as readonly [string, string];
      const c: CoralDef = { x: Math.round(x), art: arts[Math.floor(rng() * arts.length)] as string, color, tip, scale: Math.round(range(rng, scale[0], scale[1]) * 100) / 100 };
      if (rng() < 0.5) c.flip = true;
      corals.push(c);
    }
  };
  const all = Object.values(CORAL);
  scatterCorals(59400, 60700, [420, 700], [0.6, 0.9], ['decor/coral-1', 'decor/coral-3', 'decor/coral-tube'], [CORAL.pink, CORAL.orange, CORAL.teal], 921);
  // The valley: big branching corals, tables, tubes, plates and fans, close together.
  scatterCorals(60900, 68000, [70, 150], [0.9, 1.5], ['decor/coral-1', 'decor/coral-2', 'decor/coral-3'], all, 922);
  scatterCorals(61000, 67900, [160, 300], [0.8, 1.35], ['decor/coral-table', 'decor/coral-tube', 'decor/coral-plate', 'decor/coral-fan', 'decor/coral-tube'], all, 923);
  // A few giant fans and tables standing taller than the sisters.
  scatterCorals(61400, 67600, [700, 1100], [1.6, 2.1], ['decor/coral-fan', 'decor/coral-table'], [CORAL.purple, CORAL.orange, CORAL.gold, CORAL.red], 924);
  scatterCorals(68500, 72500, [700, 1100], [0.6, 0.9], ['decor/coral-3', 'decor/coral-tube'], [CORAL.teal, CORAL.pink, CORAL.blue], 925);
  // Corals have grown over the city's ruins.
  scatterCorals(73000, 82600, [380, 640], [0.7, 1.1], ['decor/coral-1', 'decor/coral-2', 'decor/coral-fan', 'decor/coral-tube'], [CORAL.pink, CORAL.purple, CORAL.orange, CORAL.teal], 926);
  scatterCorals(83000, 84600, [600, 900], [0.6, 0.85], ['decor/coral-3', 'decor/coral-1'], [CORAL.pink, CORAL.orange], 927);

  // ----------------------------------------------------------------------- anemones
  const anemones: AnemoneDef[] = [];
  const looks = [
    { color: '#FF7FB0', tip: '#FFD1E3', base: '#C2518A' },
    { color: '#FF9A7A', tip: '#FFE0D1', base: '#C9603F' },
    { color: '#B8A2FF', tip: '#E6DCFF', base: '#7A62C4' },
    { color: '#7CF3FF', tip: '#D6FDFF', base: '#3A9AB0' },
    { color: '#9BEA6A', tip: '#E2FFC8', base: '#4E9A3A' },
  ];
  const scatterAnemones = (x0: number, x1: number, every: readonly [number, number], seed: number): void => {
    const rng = mulberry32(seed);
    for (let x = x0 + range(rng, 80, 260); x < x1; x += range(rng, every[0], every[1])) {
      if (!clear(x, 50)) continue;
      anemones.push({ art: 'decor/anemone', x: Math.round(x), scale: Math.round(range(rng, 0.85, 1.15) * 100) / 100, ...(looks[Math.floor(rng() * looks.length)] as (typeof looks)[number]) });
    }
  };
  scatterAnemones(61000, 67900, [220, 420], 931);
  scatterAnemones(73200, 82400, [700, 1100], 932);

  // ----------------------------------------------------------------------- seagrass
  const kelpFields: KelpFieldDef[] = [
    {
      x0: 59200, x1: 60500, spacing: 36, jitter: 14, height: [60, 130],
      arts: ['decor/kelp-c', 'decor/kelp-b'], colors: ['#4CC47F', '#3BB57A', '#5ACF8A'],
      midrib: '#B8F2CC', layer: 'mid', seed: 941, width: [0.5, 0.7],
    },
    // Tufts between the giant clams.
    {
      x0: 68500, x1: 72500, spacing: 150, jitter: 70, height: [50, 110],
      arts: ['decor/kelp-c'], colors: ['#4CC47F', '#5ACF8A'],
      midrib: '#B8F2CC', layer: 'mid', seed: 942, width: [0.5, 0.7],
    },
    {
      x0: 83300, x1: 84900, spacing: 40, jitter: 16, height: [50, 110],
      arts: ['decor/kelp-c', 'decor/kelp-b'], colors: ['#4CC47F', '#5ACF8A'],
      midrib: '#B8F2CC', layer: 'mid', seed: 943, width: [0.5, 0.7],
    },
  ];

  // ----------------------------------------------------------------------- props
  const props: PropDef[] = [];
  const sandPatches = (x0: number, x1: number, every: readonly [number, number], alpha: number, seed: number): void => {
    const rng = mulberry32(seed);
    for (let x = x0; x < x1; x += range(rng, every[0], every[1])) {
      props.push({ art: 'decor/sand-patch', x: Math.round(x), y: 'seabed', onSand: true, lift: -8, scale: range(rng, 0.6, 1.3), alpha, layer: 'back' });
    }
  };
  sandPatches(59100, 61000, [140, 300], 0.5, 951);
  sandPatches(68400, 72600, [160, 320], 0.5, 952);
  sandPatches(82900, 85500, [140, 300], 0.5, 953);

  // On the land: a snow hill, grey rocks, then palms on the beach.
  props.push(
    { art: 'props/snow-hill', x: 56700, y: 'seabed', onSand: true, lift: -8, scale: 1.1, layer: 'back' },
    { art: 'decor/rock-2', x: 57350, y: 'seabed', onSand: true, lift: -6, scale: 0.9, color: '#8A949C', color2: '#C2CAD0', layer: 'back' },
    { art: 'decor/rock-4', x: 57720, y: 'seabed', onSand: true, lift: -6, scale: 1.2, flip: true, color: '#7E8890', color2: '#B8C2CA', layer: 'back' },
    { art: 'props/palm', x: 58150, y: 'seabed', onSand: true, lift: -4, scale: 0.9, flip: true, layer: 'back' },
    { art: 'props/palm', x: 58420, y: 'seabed', onSand: true, lift: -4, scale: 1.1, layer: 'back' },
    { art: 'props/palm', x: 85780, y: 'seabed', onSand: true, lift: -4, scale: 1, flip: true, layer: 'back' },
    { art: 'props/palm', x: 85960, y: 'seabed', onSand: true, lift: -4, scale: 0.85, layer: 'back' },
  );

  // The coral valley: arches overgrown with coral, and a cave in a coral hill.
  for (const a of CORAL_ARCHES) {
    props.push({
      art: 'decor/coral-arch', x: a.x, y: restingY(sand, a.x, 600 * a.scale) + 16, scale: a.scale, color: '#D9798E', color2: '#FFC9D6', haze: 0.35, layer: 'under',
      ...('flip' in a ? { flip: a.flip } : {}),
    });
  }
  const caveY = restingY(sand, CORAL_CAVE.x, 520) + 14;
  props.push(
    { art: 'decor/cave', x: CORAL_CAVE.x, y: caveY, scale: 1.05, color: '#C9788C', color2: '#FFC2D0', haze: 0.35, layer: 'under' },
    { art: 'decor/cave-mouth', x: CORAL_CAVE.x, y: caveY, scale: 1.05, color: '#1A1530', layer: 'under' },
  );

  // The sunken city. Each building: its dark inside first, then the walls in front of it.
  const building = (art: string, x: number, scale: number, width: number, opts: { flip?: boolean; lift?: number } = {}): number => {
    const y = restingY(sand, x, width * scale) + (opts.lift ?? 18);
    const flip = opts.flip ? { flip: true } : {};
    props.push({ art: `${art}-inside`, x, y, scale, layer: 'under', ...flip });
    props.push({ art, x, y, scale, ...STONE, haze: 0.4, layer: 'under', ...flip });
    return y;
  };
  props.push({ art: 'city/gate', x: CITY.gate, y: restingY(sand, CITY.gate, 460) + 18, scale: 1.05, ...STONE, haze: 0.4, layer: 'under' });
  building('city/house-1', CITY.house1, 1.05, 300);
  building('city/house-2', CITY.house2, 1.1, 260, { flip: true });
  const towerY = building('city/tower', CITY.tower, TOWER_SCALE, 140);
  const templeY = building('city/temple', CITY.temple, 1, 660);
  building('city/house-1', CITY.house3, 0.95, 300, { flip: true });
  const palaceY = building('city/palace', CITY.palace, PALACE_SCALE, 900, { lift: 20 });
  // The square: the fountain between two statues, a fallen column and old jars.
  props.push(
    { art: 'city/fountain', x: CITY.fountain, y: 'seabed', lift: -10, scale: 1, ...STONE, layer: 'back' },
    { art: 'city/statue-dolphin', x: 76820, y: 'seabed', lift: -8, scale: 1.1, ...STONE, layer: 'back' },
    { art: 'city/statue-turtle', x: 77560, y: 'seabed', lift: -8, scale: 1, flip: true, ...STONE, layer: 'back' },
    { art: 'city/fallen-column', x: 75900, y: 'seabed', onSand: true, lift: -8, scale: 0.9, ...STONE, layer: 'back' },
    { art: 'city/fallen-column', x: 82150, y: 'seabed', onSand: true, lift: -8, scale: 1, flip: true, ...STONE, layer: 'back' },
    { art: 'city/statue-dolphin', x: 79250, y: 'seabed', lift: -8, scale: 0.9, flip: true, ...STONE, layer: 'back' },
  );
  const jars = mulberry32(961);
  for (let x = 73100; x < 82600; x += range(jars, 700, 1100)) {
    if (!clear(x, 40)) continue;
    const lying = jars() < 0.5;
    props.push({ art: lying ? 'props/amphora-lying' : 'props/amphora', x: Math.round(x), y: 'seabed', onSand: true, lift: -6, scale: range(jars, 0.8, 1), angle: lying ? 0 : range(jars, -8, 8), layer: 'back' });
  }

  // ----------------------------------------------------------------------- lights, bells, the fountain
  // At night the city's windows glow warm (as if someone still lived there).
  const glows: GlowDef[] = [];
  const lit = (x: number, y: number, r = 70): void => {
    glows.push({ x: Math.round(x), y: Math.round(y), color: '#FFC25C', radius: r, intensity: 0.55, halo: 0.6, pulse: 0.15, night: true });
  };
  const at = (bx: number, by: number, s: number, flip: boolean, ax: number, ay: number): [number, number] => [bx + (flip ? -ax : ax) * s, by + ay * s];
  const h1 = (x: number, s: number, flip: boolean): void => {
    const y = restingY(sand, x, 300 * s) + 18;
    for (const [ax, ay] of [[-93, -180], [93, -180], [-93, -68], [93, -68]] as const) lit(...at(x, y, s, flip, ax, ay));
  };
  h1(CITY.house1, 1.05, false);
  h1(CITY.house3, 0.95, true);
  const h2y = restingY(sand, CITY.house2, 260 * 1.1) + 18;
  for (const [ax, ay] of [[-62, -140], [62, -140], [0, -244]] as const) lit(...at(CITY.house2, h2y, 1.1, true, ax, ay));
  lit(...at(CITY.tower, towerY, TOWER_SCALE, false, 0, -226), 60);
  for (const [ax, ay] of [[-370, -190], [370, -190], [-225, -160], [225, -160], [0, -380]] as const) lit(...at(CITY.palace, palaceY, PALACE_SCALE, false, ax, ay), 80);
  lit(CITY.temple, templeY - 170, 120);

  // The bell in the tower's belfry, and a small one under the gate's arch.
  const bells: BellDef[] = [
    { x: CITY.tower, y: Math.round(towerY - 488 * TOWER_SCALE), scale: 0.95, radius: 150 },
    { x: CITY.gate, y: Math.round(restingY(sand, CITY.gate, 460) + 18 - 300 * 1.05), scale: 0.6, radius: 120 },
  ];

  // The fountain's spring lifts the sisters up out of the square, like the hot springs do.
  const vents: VentDef[] = [{ x: CITY.fountain, height: 1080, width: 150, scale: 1, mouth: 196, color: '#BFF6FF' }];

  // ----------------------------------------------------------------------- dark places, finds, cover
  const darkAreas: DarkAreaDef[] = [
    { id: 'coralCave', x: CORAL_CAVE.x, y: Math.round(ground(CORAL_CAVE.x) - 74), rx: 150, ry: 96, color: '#0E0A18' },
  ];
  const finds: FindDef[] = [
    {
      // In the snow tunnel's big grotto, under the land.
      id: 'snowTunnelChest', x: 57100, y: 'seabed', lift: 0, art: 'props/chest', lid: 'props/chest-lid', lidX: -34, lidY: -34, lidOpen: -1.9,
      treasure: 'props/chest-treasure', treasureY: -40, scale: 1.05, radius: 220, glow: '#BFFFF0',
    },
    {
      id: 'templeChest', x: CITY.temple + 150, y: 'seabed', lift: -2, art: 'props/chest', lid: 'props/chest-lid', lidX: -34, lidY: -34, lidOpen: -1.9,
      treasure: 'props/chest-treasure', treasureY: -40, scale: 0.9, radius: 190, glow: '#FFE27A',
    },
  ];
  const hideZones: HideZoneDef[] = [
    { id: 'coralCave', kind: 'cave', shape: { type: 'ellipse', x: CORAL_CAVE.x, y: Math.round(ground(CORAL_CAVE.x) - 70), rx: 140, ry: 90 } },
    ...CORAL_ARCHES.map((a, i) => ({ id: `coralArch${i}`, kind: 'rocks', shape: { type: 'ellipse' as const, x: a.x, y: Math.round(ground(a.x) - 140), rx: 180, ry: 120 } })),
  ];

  // ----------------------------------------------------------------------- far away
  const far: FarDef[] = [];
  const rng = mulberry32(971);
  for (let x = 72400; x < 83000; x += range(rng, 1300, 1900)) {
    far.push({ art: 'far/city', x: Math.round(x), depth: 'seabed', scale: range(rng, 0.9, 1.3), shade: 0.86, parallax: 0.5, flip: rng() < 0.5 });
  }
  for (let x = 59000; x < 85000; x += range(rng, 900, 1400)) {
    far.push({ art: 'far/school', x: Math.round(x), depth: range(rng, 2, 7), scale: range(rng, 0.9, 1.3), shade: 0.78, parallax: 0.5 });
  }

  return {
    rocks, corals, anemones, kelpFields, props, glows, vents, bells, darkAreas, finds, hideZones, far,
    quest: {
      // In the coral cave, among the giant clams, in the temple and in the palace's hall.
      vase: { x: CORAL_CAVE.x + 20, y: Math.round(ground(CORAL_CAVE.x + 20) - 30) },
      goblet: { x: 70250, y: Math.round(ground(70250) - 28) },
      key: { x: CITY.temple - 40, y: Math.round(ground(CITY.temple - 40) - 60) },
      crown: { x: CITY.palace, y: Math.round(palaceY - 70 * PALACE_SCALE) },
    },
  };

}

// ------------------------------------------------------------------------- zones and ground

export const WARM_ZONES: ZoneDef[] = [
  {
    id: 'tropic', x0: WARM_AREA.tropic[0], x1: WARM_AREA.tropic[1], top: 0, bottom: 14, feather: 700, priority: 1,
    water: [
      { depth: 0, color: '#C4F8F2' }, { depth: 2.5, color: '#74E0E2' }, { depth: 6, color: '#36B4D6' },
      { depth: 12, color: '#1F86BC' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
    ],
    tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 6, color: '#F4FCFC' }, { depth: 12, color: '#DCEEF4' }, { depth: 30, color: '#50688E' }],
    rays: 1, shark: false,
  },
  {
    id: 'coralValley', x0: WARM_AREA.valley[0], x1: WARM_AREA.valley[1], top: 0, bottom: 18, feather: 700, priority: 1,
    water: [
      { depth: 0, color: '#B2F2F4' }, { depth: 3, color: '#5ED2E6' }, { depth: 8, color: '#2A9ED0' },
      { depth: 15, color: '#1C78B4' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
    ],
    tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 8, color: '#FCF8FA' }, { depth: 15, color: '#E8EEF6' }, { depth: 30, color: '#50688E' }],
    rays: 1, shark: false,
  },
  {
    id: 'clamField', x0: WARM_AREA.clams[0], x1: WARM_AREA.clams[1], top: 0, bottom: 12, feather: 700, priority: 1,
    water: [
      { depth: 0, color: '#C0F8F0' }, { depth: 2.5, color: '#6EDDDE' }, { depth: 6, color: '#34B2D4' },
      { depth: 12, color: '#1E84BA' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
    ],
    tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 6, color: '#F6FCFC' }, { depth: 12, color: '#DFEEF4' }, { depth: 30, color: '#50688E' }],
    rays: 1, shark: false,
  },
  {
    id: 'city', x0: WARM_AREA.city[0], x1: WARM_AREA.city[1], top: 0, bottom: 16, feather: 700, priority: 1,
    water: [
      { depth: 0, color: '#A8ECEC' }, { depth: 3, color: '#4FC2D8' }, { depth: 8, color: '#2488BC' },
      { depth: 14, color: '#17649E' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
    ],
    tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 8, color: '#EEF4F8' }, { depth: 14, color: '#D2E0EC' }, { depth: 30, color: '#50688E' }],
    rays: 0.8, shark: false,
  },
  {
    id: 'eastBeach', x0: WARM_AREA.east[0], x1: WARM_WIDTH, top: 0, bottom: 12, feather: 700, priority: 1,
    water: [
      { depth: 0, color: '#C4F8F2' }, { depth: 2.5, color: '#74E0E2' }, { depth: 6, color: '#36B4D6' },
      { depth: 12, color: '#1F86BC' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
    ],
    tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 6, color: '#F4FCFC' }, { depth: 12, color: '#DCEEF4' }, { depth: 30, color: '#50688E' }],
    rays: 1, shark: false,
  },
  {
    // Inside the snow tunnel (only the passage is water here).
    id: 'cave2', x0: 53300, x1: 61000, top: 17, bottom: 36, feather: 300, priority: 2,
    water: [{ depth: 0, color: '#0E2E50' }, { depth: 17, color: '#0C2848' }, { depth: 36, color: '#081A34' }],
    tint: [{ depth: 0, color: '#CCD8EA' }, { depth: 36, color: '#B8C6DE' }],
    rays: 0, shark: false,
  },
];

/** Ground colours from the snowy shore on: snow, bare rock, beach sand, coral sand, white sand, paving, sand. */
export const WARM_GROUND: GroundStop[] = [
  { x: 56900, edge: '#FFFFFF', body: '#EEF5FA', deep: '#D6E4EE' },
  { x: 57300, edge: '#B4B0A6', body: '#9A958A', deep: '#837E74' },
  { x: 57800, edge: '#B4B0A6', body: '#9A958A', deep: '#837E74' },
  { x: 58300, edge: '#FFF3CC', body: '#F3DFA8', deep: '#E6CD8C' },
  { x: 60300, edge: '#FFF3CC', body: '#F3DFA8', deep: '#E6CD8C' },
  { x: 61100, edge: '#FCE6D6', body: '#EFCDB8', deep: '#DCB29A' },
  { x: 67700, edge: '#FCE6D6', body: '#EFCDB8', deep: '#DCB29A' },
  { x: 68400, edge: '#FFF8E0', body: '#F7E8BE', deep: '#E8D49E' },
  { x: 72300, edge: '#FFF8E0', body: '#F7E8BE', deep: '#E8D49E' },
  { x: 73100, edge: '#DCD4C2', body: '#C2B8A2', deep: '#A89E88' },
  { x: 82300, edge: '#DCD4C2', body: '#C2B8A2', deep: '#A89E88' },
  { x: 83000, edge: '#FFF3CC', body: '#F3DFA8', deep: '#E6CD8C' },
  { x: WARM_WIDTH, edge: '#FFF3CC', body: '#F3DFA8', deep: '#E6CD8C' },
];
