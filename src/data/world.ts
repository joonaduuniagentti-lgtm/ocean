/**
 * The whole sea (DESIGN §7): about 86 000 × 9 200 units. The dock is at the top left; the seabed
 * slopes gently down through eight areas to the dark trench, climbs again on the far side up to a
 * sunny lagoon, and then the water turns cold: a polar sea that drops into the deepest abyss of
 * all, with an iceberg above it, and ends at a snowy shore with penguins. A winding tunnel runs
 * deep under the ground from the warm trench's far slope (by the hot springs) to a mouth in the
 * polar abyss's wall. Past the shore is dry land; the snow tunnel under it leads from the abyss
 * to the warm sea (src/data/warmSea.ts):
 *
 *   shallows → seagrass meadow → coral reef → rock arches → kelp forest → sandy plain →
 *   wreck → drop-off and trench (open water above it) → the rise → sea-fan garden →
 *   far reef → lagoon → polar sea and its abyss → the snowy shore → (land) →
 *   tropical shallows → coral valley → giant clam terrace → sunken city → the last beach
 *   (and under it all: the tunnel from the trench to the abyss, the snow tunnel under the land)
 *
 * Units: 90 per metre, y = 0 is the water surface. Everything here is data: change it and the
 * game follows, no engine edits needed (see docs/ADDING_CONTENT.md). Decorations are scattered
 * deterministically from seeds. A rock rests on the deepest ground under it and is drawn behind
 * the seabed, so on a slope its uphill side is buried; rocks on slopes are made taller by the
 * drop, so they still stand clear (`npm run check:content` checks it).
 */
import { mulberry32, range } from '../core/rng.ts';
import { CURRENT } from '../config/tuning.ts';
import { Tunnel } from '../core/tunnel.ts';
import { bumpTop, footprintDrop, Heightfield, restingY, ROCK_SPREAD, type ProfilePoint } from '../core/seabed.ts';
import { CAVE } from './caves.ts';
import { buildWarmSea, SNOW_TUNNEL, WARM_AREA, WARM_CLEAR, WARM_GROUND, WARM_SEABED, WARM_WIDTH, WARM_ZONES } from './warmSea.ts';
import type {
  AnemoneDef, CoralDef, CurrentDef, TunnelDef, DarkAreaDef, FarDef, FindDef, ForegroundDef, GlowDef, HideZoneDef, KelpDef, KelpFieldDef, PropDef, RockDef, WorldDef,
} from '../core/world/types.ts';

const M = 90;
const WIDTH = WARM_WIDTH;

/** The areas along the sea, left to right (x ranges in units). */
const AREA = {
  shallows: [0, 3200],
  seagrass: [3200, 6000],
  reef: [6000, 9400],
  arches: [9400, 11600],
  kelp: [11600, 14400],
  plain: [14400, 17000],
  wreck: [17000, 19000],
  deep: [19000, 28500],
  rise: [28500, 31500],
  fans: [31500, 34500],
  farReef: [34500, 38500],
  lagoon: [38500, 45000],
  polar: [45000, WARM_AREA.bridge[0]],
} as const;

/** Seabed height line: [x, y]. Gentle all the way to the wreck, then the drop-off into the trench. */
const SEABED: readonly ProfilePoint[] = [
  [0, -70], [150, -30], [200, 0], [255, 110], [320, 205], [430, 255], [650, 290], [900, 360],
  [1300, 430], [1800, 500], [2300, 560], [2800, 620], [3200, 680],
  // Seagrass meadow: soft swells.
  [3600, 730], [4000, 790], [4400, 815], [4800, 870], [5200, 895], [5600, 950], [6000, 1005],
  // Coral reef.
  [6400, 1050], [6800, 1095], [7200, 1150], [7600, 1180], [8000, 1235], [8400, 1290], [8800, 1340], [9200, 1395], [9400, 1425],
  // Rock arches.
  [9800, 1470], [10200, 1505], [10600, 1540], [11000, 1600], [11400, 1660], [11600, 1690],
  // Kelp forest.
  [12000, 1735], [12400, 1775], [12800, 1815], [13200, 1855], [13600, 1895], [14000, 1935], [14400, 1975],
  // Sandy plain.
  [14800, 2000], [15200, 2020], [15600, 2045], [16000, 2075], [16400, 2105], [16800, 2135], [17000, 2155],
  // Wreck.
  [17400, 2195], [17800, 2235], [18200, 2265], [18600, 2320], [19000, 2390],
  // Drop-off.
  [19300, 2510], [19600, 2690], [20000, 2970], [20400, 3280], [20800, 3540], [21200, 3740],
  // Trench floor, deepest near x = 24 200, then climbing again.
  [21800, 3890], [22400, 3990], [23000, 4070], [23600, 4140], [24200, 4220], [24800, 4200], [25400, 4150], [26000, 4040],
  [26600, 3880], [27200, 3660], [27800, 3400], [28500, 3120],
  // The rise: a long rocky slope up out of the dark.
  [29000, 2900], [29500, 2680], [30000, 2470], [30500, 2290], [31000, 2140], [31500, 2020],
  // Sea-fan garden.
  [32000, 1930], [32500, 1850], [33000, 1770], [33500, 1690], [34000, 1610], [34500, 1520],
  // Far reef.
  [35000, 1410], [35500, 1290], [36000, 1180], [36500, 1060], [37000, 950], [37500, 840], [38000, 740], [38500, 650],
  // Lagoon: shallow and bright.
  [39000, 560], [39600, 470], [40200, 400], [40800, 340], [41400, 290], [42000, 240],
  [42600, 210], [43200, 210], [43800, 240], [44400, 300], [45000, 420],
  // The polar sea: a cold shelf, then a cliff straight down into the abyss (the tunnel comes out
  // in its wall), deepest near x = 50 000, then up to the snowy shore.
  [45600, 600], [46200, 840], [46700, 1150], [47000, 2100], [47200, 3500], [47500, 5000],
  [47800, 6200], [48500, 8100], [49300, 9000], [50100, 9050], [50900, 8600], [51700, 7000],
  [52400, 4800], [53000, 2800], [53600, 1400], [54200, 700], [54800, 300], [55300, 80], [55600, 20],
  [55900, -60], [56200, -90], [56500, -100],
  // Beyond the shore: the land bridge and the warm sea (src/data/warmSea.ts).
  ...WARM_SEABED,
];

/** The sand alone, for placing things on it while building the data. */
const SAND = new Heightfield(SEABED, WIDTH, 8);
const ground = (x: number): number => SAND.groundY(x);

/** Places that keep clear of scattered rocks (the arches, the caves, the wreck). */
const CLEAR: readonly (readonly [number, number])[] = [
  [9420, 10340], [10340, 10860], [10860, 11660], [17760, 18420], [200, 760],
  // Round the hot springs.
  [25050, 25450], [25750, 26150], [26450, 26850],
  // The tunnel's mouths.
  [26950, 28500], [46600, 47900],
  // The snow tunnel's polar mouth, and the warm sea's own places.
  [52500, 53500],
  ...WARM_CLEAR,
];
const clear = (x: number, half: number): boolean => CLEAR.every(([a, b]) => x + half < a || x - half > b);

// ------------------------------------------------------------------------- rocks

interface RockStyle {
  w: readonly [number, number];
  h: readonly [number, number];
  colors: readonly (readonly [string, string])[];
  every: readonly [number, number];
  arts?: readonly string[];
  sink?: number;
}

const ROCK_STYLES: Record<keyof typeof AREA, RockStyle> = {
  shallows: { w: [100, 190], h: [40, 56], every: [420, 700], colors: [['#6C8FA8', '#9DBBCF'], ['#8FA3B8', '#C2D0DC'], ['#5F86A2', '#8FB2C8']] },
  seagrass: { w: [110, 210], h: [40, 70], every: [520, 820], colors: [['#7F98A8', '#B4C8D4'], ['#6F8C9E', '#A6BCCA']] },
  reef: { w: [150, 300], h: [60, 120], every: [300, 520], colors: [['#7C8FC4', '#B3C2EC'], ['#8D9BD0', '#C0CCF0']] },
  arches: { w: [140, 260], h: [60, 110], every: [360, 560], colors: [['#6F7FA8', '#A6B4D8'], ['#7C88B0', '#B0BCDC']] },
  kelp: { w: [180, 280], h: [50, 70], every: [380, 620], colors: [['#17605F', '#2E7E7A'], ['#14595A', '#2A7472']] },
  plain: { w: [120, 240], h: [44, 80], every: [480, 760], colors: [['#8C93A6', '#BAC2D2'], ['#7E879C', '#AEB7C8']] },
  wreck: { w: [160, 260], h: [70, 100], every: [420, 640], colors: [['#4E6A80', '#7890A8']] },
  deep: { w: [180, 320], h: [70, 140], every: [420, 700], colors: [['#56699E', '#8EA2D8'], ['#4A5C92', '#8EA2D8'], ['#3F4F84', '#8EA2D8']], sink: 10 },
  rise: { w: [200, 380], h: [90, 170], every: [300, 520], colors: [['#56699E', '#8EA2D8'], ['#5E6FA4', '#94A8DC'], ['#4A5C92', '#8EA2D8']], sink: 10 },
  fans: { w: [140, 260], h: [60, 110], every: [380, 620], colors: [['#7A73A8', '#B2ABD8'], ['#6E6A9E', '#A8A2D0']] },
  farReef: { w: [150, 300], h: [60, 120], every: [320, 540], colors: [['#7C8FC4', '#B3C2EC'], ['#8D9BD0', '#C0CCF0']] },
  lagoon: { w: [100, 190], h: [36, 56], every: [520, 860], colors: [['#9FB6C4', '#D2E2EA'], ['#8FA8B8', '#C6D8E2']] },
  polar: { w: [140, 280], h: [50, 100], every: [420, 700], colors: [['#7A8CA0', '#B8C8D8'], ['#6E8096', '#AEC0D2']] },
};

/** Below this (units, 10 m) the polar sea has no rocks: its abyss walls are left bare. */
const POLAR_ROCK_DEPTH = 900;

function rocks(): RockDef[] {
  const out: RockDef[] = [];
  const arts = ['decor/rock-1', 'decor/rock-2', 'decor/rock-3', 'decor/rock-4'];
  let seed = 101;
  for (const [id, [x0, x1]] of Object.entries(AREA) as [keyof typeof AREA, readonly [number, number]][]) {
    const st = ROCK_STYLES[id];
    const rng = mulberry32(seed++);
    for (let x = x0 + range(rng, 120, 360); x < x1 - 120; x += range(rng, st.every[0], st.every[1])) {
      const w = Math.round(range(rng, st.w[0], st.w[1]));
      const h = Math.round(range(rng, st.h[0], st.h[1]));
      const cx = Math.round(x);
      if (!clear(cx, w / 2) || cx < 400 || cx > 55100) continue;
      // None on the polar abyss's steep walls: in the dark one only bumps into them.
      if (id === 'polar' && SAND.groundY(cx) > POLAR_ROCK_DEPTH) continue;
      // It rests on the deepest ground under it with its uphill side buried: on a slope it is made
      // taller by the drop, so it still stands as tall as planned above the uphill ground.
      const hh = h + Math.round(footprintDrop(SAND, cx, w, ROCK_SPREAD));
      const [color, highlight] = st.colors[Math.floor(rng() * st.colors.length)] as readonly [string, string];
      const rock: RockDef = { x: cx, w, h: hh, art: arts[Math.floor(rng() * arts.length)] as string, color, highlight, collide: true };
      if (st.sink) rock.sink = st.sink;
      if (rng() < 0.5) rock.flip = true;
      out.push(rock);
    }
  }
  // Tall spires among the arches.
  SPIRES.forEach((x, i) => {
    out.push({ x, w: 240, h: 380, art: 'decor/cliff-2', color: i % 2 ? '#66779F' : '#6F7FA8', highlight: '#A6B4D8', collide: true, sink: 14, flip: i % 2 === 1 });
  });
  // Big cliffs: on the drop-off into the trench, on its floor, and up the rise on the far side.
  // On a slope each is made taller by the drop under it, so it stands out of the slope.
  const cliff = (x: number, w: number, h: number, art: string, color: string, flip = false): void => {
    out.push({ x, w, h: h + Math.round(footprintDrop(SAND, x, w, ROCK_SPREAD)), art, color, highlight: '#8EA2D8', collide: true, sink: 20, flip });
  };
  cliff(19450, 420, 240, 'decor/cliff-1', '#56699E');
  cliff(20150, 280, 300, 'decor/cliff-2', '#4A5C92', true);
  cliff(20900, 420, 260, 'decor/cliff-1', '#4F6296', true);
  cliff(22900, 420, 240, 'decor/cliff-1', '#56699E');
  cliff(24700, 280, 320, 'decor/cliff-2', '#4A5C92', true);
  cliff(27000, 420, 250, 'decor/cliff-1', '#4F6296');
  cliff(28700, 280, 320, 'decor/cliff-2', '#56699E');
  cliff(29600, 420, 260, 'decor/cliff-1', '#5E6FA4', true);
  cliff(30500, 280, 300, 'decor/cliff-2', '#4A5C92');
  return out;
}

// ------------------------------------------------------------------------- plants

const CORAL = {
  pink: ['#FF8FA8', '#FFD0DA'],
  orange: ['#FFB05A', '#FFE2B4'],
  purple: ['#C58BEA', '#EBD3FA'],
  rose: ['#E8909E', '#F8C8D0'],
  gold: ['#F2C54A', '#FFF0B8'],
} as const;

function corals(): CoralDef[] {
  const out: CoralDef[] = [];
  const arts = ['decor/coral-1', 'decor/coral-2', 'decor/coral-3'];
  const kinds = Object.values(CORAL);
  const scatter = (x0: number, x1: number, every: readonly [number, number], scale: readonly [number, number], seed: number, palette = kinds): void => {
    const rng = mulberry32(seed);
    for (let x = x0 + range(rng, 40, 200); x < x1; x += range(rng, every[0], every[1])) {
      if (!clear(x, 60)) continue;
      const [color, tip] = palette[Math.floor(rng() * palette.length)] as readonly [string, string];
      // Rooted: it grows from behind the seabed's (or a rock's) edge, which hides its foot.
      out.push({ x: Math.round(x), art: arts[Math.floor(rng() * 3)] as string, color, tip, scale: Math.round(range(rng, scale[0], scale[1]) * 100) / 100, behind: true, lift: -8 });
    }
  };
  scatter(1000, 3100, [380, 700], [0.7, 0.95], 201);
  scatter(3300, 5900, [700, 1100], [0.6, 0.85], 202);
  scatter(6000, 9400, [90, 200], [0.8, 1.3], 203);
  scatter(9400, 11600, [260, 480], [0.7, 1.05], 204, [CORAL.purple, CORAL.pink, CORAL.rose]);
  scatter(17000, 19000, [600, 900], [0.7, 0.9], 205, [CORAL.rose]);
  scatter(21300, 28300, [240, 420], [0.8, 1.1], 206, [CORAL.pink, CORAL.purple, CORAL.orange]);
  scatter(28600, 31400, [420, 700], [0.8, 1.1], 207, [CORAL.purple, CORAL.rose]);
  // The sea-fan garden: tall fans in purple, orange and gold.
  scatter(31500, 34500, [120, 240], [1.1, 1.6], 208, [CORAL.purple, CORAL.orange, CORAL.gold, CORAL.purple]);
  scatter(34500, 38500, [90, 200], [0.8, 1.3], 209);
  scatter(38600, 42300, [600, 1000], [0.6, 0.9], 210, [CORAL.pink, CORAL.orange]);
  return out;
}

/**
 * The cold sea's gardens: soft corals, sponges, sea whips and fans in pale cold colours on its
 * shelf, on the abyss's floor (seen in the lamps' light) and on the gentle slope up to the shore;
 * none on the abyss's steep walls.
 */
const POLAR_GARDENS: readonly (readonly [number, number])[] = [[45150, 46550], [48700, 51400], [54150, 55250]];
const POLAR_KINDS = [
  { art: 'decor/soft-coral', scale: [0.6, 0.9] },
  { art: 'decor/sponge', scale: [0.5, 0.75] },
  { art: 'decor/sea-whip', scale: [0.6, 0.9] },
  { art: 'decor/coral-fan', scale: [0.45, 0.7] },
] as const;
const POLAR_COLORS: readonly (readonly [string, string])[] = [['#F4A6B8', '#FFE0E8'], ['#FFB27A', '#FFE4CC'], ['#E8EEF4', '#FFFFFF'], ['#E6D27A', '#FFF4C4'], ['#B8A8E8', '#E8E0FF']];

function polarGarden(): CoralDef[] {
  const out: CoralDef[] = [];
  const rng = mulberry32(221);
  for (const [x0, x1] of POLAR_GARDENS) {
    for (let x = x0 + range(rng, 20, 120); x < x1; x += range(rng, 110, 260)) {
      if (!clear(x, 40) || Math.abs(ground(x + 40) - ground(x - 40)) > 60) continue;
      const kind = POLAR_KINDS[Math.floor(rng() * POLAR_KINDS.length)] as (typeof POLAR_KINDS)[number];
      const [color, tip] = POLAR_COLORS[Math.floor(rng() * POLAR_COLORS.length)] as readonly [string, string];
      out.push({ x: Math.round(x), art: kind.art, color, tip, scale: Math.round(range(rng, kind.scale[0], kind.scale[1]) * 100) / 100, behind: true, lift: -8, ...(rng() < 0.5 ? { flip: true } : {}) });
    }
  }
  return out;
}

function anemones(): AnemoneDef[] {
  const out: AnemoneDef[] = [];
  const pink = { color: '#FF7FB0', tip: '#FFD1E3', base: '#C2518A' };
  const coral = { color: '#FF9A7A', tip: '#FFE0D1', base: '#C9603F' };
  const lilac = { color: '#B8A2FF', tip: '#E6DCFF', base: '#7A62C4' };
  const cyan = { color: '#7CF3FF', tip: '#D6FDFF', base: '#3A9AB0' };
  const scatter = (x0: number, x1: number, every: readonly [number, number], looks: readonly (typeof pink)[], seed: number): void => {
    const rng = mulberry32(seed);
    for (let x = x0 + range(rng, 80, 260); x < x1; x += range(rng, every[0], every[1])) {
      if (!clear(x, 50)) continue;
      out.push({ art: 'decor/anemone', x: Math.round(x), scale: Math.round(range(rng, 0.8, 1) * 100) / 100, ...(looks[Math.floor(rng() * looks.length)] as typeof pink) });
    }
  };
  scatter(6000, 9400, [320, 520], [pink, pink, coral], 301);
  scatter(9400, 11600, [520, 800], [pink, lilac], 302);
  scatter(21300, 28300, [700, 1100], [lilac, cyan, pink], 303);
  scatter(31500, 34500, [360, 600], [lilac, coral, pink], 304);
  scatter(34500, 38500, [320, 520], [pink, pink, coral], 305);
  // Plumose anemones, white and peach, in the cold sea's gardens.
  const plume = { color: '#F2F4F6', tip: '#FFFFFF', base: '#C8D0D8' };
  const peach = { color: '#FFC2A0', tip: '#FFE8DA', base: '#D88E6A' };
  for (const [x0, x1] of POLAR_GARDENS) scatter(x0, x1, [380, 640], [plume, plume, peach], 306 + Math.round(x0 / 1000));
  return out;
}

/** Single kelp strands by the rocks of the lit areas and the wreck. */
function kelp(): KelpDef[] {
  const out: KelpDef[] = [];
  const rng = mulberry32(401);
  const add = (x: number, height: number, art: string, color: string, midrib: string): void => {
    out.push({ x: Math.round(x), height: Math.round(height), art, color, midrib, layer: 'mid' });
  };
  add(345, 185, 'decor/kelp-b', '#2FA36F', '#7ED9A0');
  add(372, 135, 'decor/kelp-c', '#27915F', '#7ED9A0');
  add(395, 110, 'decor/kelp-c', '#3BB57A', '#7ED9A0');
  for (let x = 1100; x < 3100; x += range(rng, 380, 640)) add(x, range(rng, 140, 260), rng() < 0.5 ? 'decor/kelp-b' : 'decor/kelp-c', '#2FA36F', '#7ED9A0');
  for (let x = 6200; x < 9300; x += range(rng, 700, 1100)) add(x, range(rng, 220, 320), 'decor/kelp-a', '#27915F', '#7ED9A0');
  for (let x = 17100; x < 18900; x += range(rng, 260, 420)) if (clear(x, 20)) add(x, range(rng, 220, 360), 'decor/kelp-a', '#1F7A60', '#6CC59A');
  for (let x = 34700; x < 38400; x += range(rng, 700, 1100)) add(x, range(rng, 220, 320), 'decor/kelp-a', '#27915F', '#7ED9A0');
  return out;
}

const KELP_FIELDS: KelpFieldDef[] = [
  // The seagrass meadow: short, dense blades.
  {
    x0: 3260, x1: 5960, spacing: 30, jitter: 12, height: [70, 150],
    arts: ['decor/kelp-c', 'decor/kelp-b'], colors: ['#3BB57A', '#2FA36F', '#4CC47F', '#36A86E'],
    midrib: '#A6EDC0', layer: 'mid', seed: 51, width: [0.5, 0.75],
  },
  // Seagrass in the lagoon, in patches with white sand between.
  {
    x0: 38800, x1: 40400, spacing: 34, jitter: 14, height: [60, 130],
    arts: ['decor/kelp-c', 'decor/kelp-b'], colors: ['#4CC47F', '#3BB57A', '#5ACF8A'],
    midrib: '#B8F2CC', layer: 'mid', seed: 55, width: [0.5, 0.7],
  },
  {
    x0: 41000, x1: 42300, spacing: 40, jitter: 16, height: [50, 110],
    arts: ['decor/kelp-c'], colors: ['#4CC47F', '#5ACF8A'],
    midrib: '#B8F2CC', layer: 'mid', seed: 57, width: [0.5, 0.7],
  },
  // Tufts on the sandy plain.
  {
    x0: 14500, x1: 16950, spacing: 260, jitter: 90, height: [60, 120],
    arts: ['decor/kelp-c'], colors: ['#4F9A7C', '#5AA886'],
    midrib: '#9FD9BC', layer: 'mid', seed: 53, width: [0.5, 0.7],
  },
  // The kelp forest: tall strands behind the swimmers, fewer in front of them.
  {
    x0: 11700, x1: 14360, spacing: 64, jitter: 22, height: [360, 640],
    arts: ['decor/kelp-a', 'decor/kelp-b'], colors: ['#1F9A70', '#27A777', '#188A66'],
    midrib: '#8BE3AE', layer: 'mid', seed: 41, width: [0.9, 1.25],
  },
  {
    x0: 11760, x1: 14300, spacing: 230, jitter: 60, height: [420, 600],
    arts: ['decor/kelp-a'], colors: ['#0F7A5C', '#12835F'],
    midrib: '#5FCB98', layer: 'front', seed: 43, width: [1.1, 1.35],
  },
];

// ------------------------------------------------------------------------- the wreck, the caves, props

/** The wreck lies on the plain's far end; everything about it is placed relative to it. */
const WRECK = { x: 18050, y: Math.round(ground(18050) + 30), angle: 4.5 };
/** The wreck's art was laid out with its pivot at (6620, 2209); its hold and chest follow it. */
const wx = (x: number): number => x - 6620 + WRECK.x;
const wy = (y: number): number => y - 2209 + WRECK.y;

/** Caves in the rock arches: a big rock with a dark mouth; inside it is dark (lamps on) and safe. */
const CAVES = [
  { id: 'caveA', x: 10600 },
] as const;
const ARCHES = [9880, 11260] as const;
/** Arches are drawn this much larger than their art. */
const ARCH_SCALE = 1.2;
/** Tall rock spires among the arches: something to hide behind high up in the water. */
const SPIRES = [9520, 10280, 10930] as const;

/** The iceberg in the polar sea: its pivot is the waterline; its art reaches about 650 units down. */
const ICEBERG = { x: 51300, scale: 1 } as const;

/** Hot springs on the deep trench floor: chimneys whose warm columns lift the sisters up. */
const VENTS = [
  { x: 25250, height: 1500, width: 190, scale: 1.1 },
  { x: 25950, height: 1350, width: 170, scale: 0.9 },
  { x: 26650, height: 1450, width: 190, scale: 1.2 },
] as const;

/**
 * Two sea currents, like water slides: one out from the end of the kelp forest over the trench to
 * the sea-fan garden, and one home near the surface from the far reef all the way back to the
 * shallows by the dock.
 */
const CURRENTS: readonly CurrentDef[] = [
  {
    id: 'out', radius: 120, speed: 1250, turtles: 3,
    points: meander([[14000, 950], [16000, 980], [19000, 1050], [22000, 1150], [25000, 1200], [28000, 1300], [30000, 1430], [31300, 1440], [32200, 1340]], 110, 2600),
  },
  {
    // Deeper, like a real deep-water current. Both streams span the same stretch: this one starts
    // at the edge of the sea-fan garden right under where the other one ends (far enough below it
    // not to catch a sister the other one lets go), runs down over the rise and the trench and up
    // along the plain, and ends right under where the other one starts, by the kelp forest.
    id: 'home', radius: 120, speed: 1500, turtles: 4,
    points: meander([[32200, 1600], [31200, 1740], [30500, 1880], [28000, 2000], [25000, 2050], [22000, 2050], [19500, 1900], [17000, 1560], [15000, 1420], [14000, 1370]], 100, 2400),
  },
];

/**
 * A gently winding stream: extra points between the given ones, shifted up and down along the
 * way (amplitude in units, one wave every `wave` units), fading in and out at the ends.
 */
function meander(points: readonly (readonly [number, number])[], amp: number, wave: number): [number, number][] {
  const out: [number, number][] = [];
  let dist = 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as readonly [number, number];
    const b = points[i] as readonly [number, number];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i] as readonly [number, number];
    const b = points[i + 1] as readonly [number, number];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(len / (wave / 4)));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const d = dist + len * t;
      const fade = Math.min(1, d / wave, (total - d) / wave);
      out.push([Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t + amp * fade * Math.sin((d / wave) * Math.PI * 2))]);
    }
    dist += len;
  }
  const last = points[points.length - 1] as readonly [number, number];
  out.push([last[0], last[1]]);
  return out;
}

/** How a tunnel is carved: its course, grottos and how much its line waves. */
interface TunnelCourse {
  /** The line's course: [x, y], x increasing; waves are added on top, fading out toward the mouths. */
  course: readonly (readonly [number, number])[];
  /** Grottos: [x, extra radius, width]. */
  grottos: readonly (readonly [number, number, number])[];
  /** Wave sizes (units) and how far from each mouth they fade in. */
  wave: number;
  ripple: number;
  fadeIn: number;
  fadeOut: number;
  /** Straight lines between the course points instead of eased ones (for a long, even climb). */
  linear?: boolean;
}

/** Points [x, y, radius] every 100 units along a gently winding tunnel, never straight. */
function carveTunnel(c: TunnelCourse): [number, number, number][] {
  const { course, grottos } = c;
  const x0 = (course[0] as readonly [number, number])[0];
  const x1 = (course[course.length - 1] as readonly [number, number])[0];
  const out: [number, number, number][] = [];
  let k = 0;
  for (let x = x0; x <= x1; x += 100) {
    while (k < course.length - 2 && x > (course[k + 1] as readonly [number, number])[0]) k++;
    const a = course[k] as readonly [number, number];
    const b = course[k + 1] as readonly [number, number];
    const t = (x - a[0]) / (b[0] - a[0]);
    const base = a[1] + (b[1] - a[1]) * (c.linear ? t : t * t * (3 - 2 * t));
    const fade = Math.min(1, (x - x0) / c.fadeIn, (x1 - x) / c.fadeOut);
    let r = 165 + 14 * Math.sin(x / 650);
    let calm = 1;
    for (const [gx, extra, w] of grottos) {
      const g = Math.exp(-(((x - gx) / w) ** 2));
      r += extra * g;
      calm -= 0.7 * g;
    }
    const wave = Math.max(0, fade) * calm * (c.wave * Math.sin(x / 300) + c.ripple * Math.sin(x / 110 + 1.3));
    out.push([x, Math.round(base + wave), Math.round(r)]);
  }
  const last = out[out.length - 1] as [number, number, number];
  if (last[0] < x1) out.push([x1, (course[course.length - 1] as readonly [number, number])[1], 165]);
  return out;
}

/**
 * The tunnel: from a mouth in the trench's far slope, just past the hot springs (about 38 m down),
 * winding under the rise, the reefs and the lagoon (40-55 m down), through three wider grottos,
 * to a mouth in the polar abyss's wall (about 55 m down). Its line is gently wavy, never straight.
 */
function tunnelPoints(): [number, number, number][] {
  return carveTunnel({
    course: [
      [27100, 3450], [27500, 3500], [27900, 3610], [28600, 3850], [29400, 4000], [31000, 4150], [33000, 4300],
      [36000, 4420], [39200, 4560], [42000, 4700], [44400, 4800], [46200, 4900], [46900, 4980], [47350, 5000], [47750, 4990],
    ],
    grottos: [[33000, 150, 520], [39200, 175, 600], [44300, 130, 480]],
    wave: 135,
    ripple: 32,
    fadeIn: 1700,
    fadeOut: 900,
  });
}

const TUNNEL: TunnelDef = {
  id: 'deepTunnel',
  points: tunnelPoints(),
  rock: '#56608A',
  rockFar: '#363E62',
  edge: '#8E9AC8',
  water: '#0E2A4E',
  // Warm amber and rose by the trench, violet in the middle, icy blue toward the cold sea.
  crystals: ['#FFB86B', '#FF8FC8', '#C49BFF', '#8EA8FF', '#7FE6FF', '#C8F6FF'],
  worms: '#8FF6FF',
};
const TUNNEL_SHAPE = new Tunnel(TUNNEL);

/**
 * The snow tunnel: from a mouth in the polar abyss's wall under the snowy shore (about 26 m down),
 * under the land bridge (32 m down, through a big grotto) and the tropical shallows, rising into
 * the light to a mouth in the coral valley's slope (about 14 m down).
 */
const SNOW: TunnelDef = {
  id: 'snowTunnel',
  points: carveTunnel({ course: SNOW_TUNNEL.course, grottos: SNOW_TUNNEL.grottos, wave: 80, ripple: 20, fadeIn: 1500, fadeOut: 3400, linear: true }),
  rock: '#5A6A8A',
  rockFar: '#38445E',
  edge: '#9AB4CC',
  water: '#0E2E50',
  // Icy by the cold sea, turquoise under the land, coral pink toward the warm valley.
  crystals: ['#C8F6FF', '#7FE6FF', '#5CF2E4', '#8FFFD0', '#FFB0C8', '#FF8FA8'],
  worms: '#B8FFF0',
  // Its crystals sing as the sisters swim past.
  chime: true,
};

/** The warm sea's decorations and places (they rest on the sand). */
const WARM = buildWarmSea(SAND, clear);

/** Pale light patches on the sand in the lit areas. */
function sandPatches(): PropDef[] {
  const rng = mulberry32(17);
  const out: PropDef[] = [];
  for (let x = 330; x < 9400; x += range(rng, 140, 300)) {
    out.push({ art: 'decor/sand-patch', x: Math.round(x), y: 'seabed', onSand: true, lift: -8, scale: range(rng, 0.6, 1.3), alpha: 0.5, layer: 'back' });
  }
  for (let x = 14500; x < 16900; x += range(rng, 260, 480)) {
    out.push({ art: 'decor/sand-patch', x: Math.round(x), y: 'seabed', onSand: true, lift: -8, scale: range(rng, 0.7, 1.2), alpha: 0.32, layer: 'back' });
  }
  for (let x = 34600; x < 42200; x += range(rng, 140, 300)) {
    out.push({ art: 'decor/sand-patch', x: Math.round(x), y: 'seabed', onSand: true, lift: -8, scale: range(rng, 0.6, 1.3), alpha: 0.5, layer: 'back' });
  }
  return out;
}

function props(): PropDef[] {
  const out: PropDef[] = [...sandPatches()];
  for (const x of ARCHES) {
    // Arches and the cave are background you swim in front of: hazed into the water, no outline.
    out.push({ art: 'decor/arch', x, y: restingY(SAND, x, 520 * ARCH_SCALE) + 14, scale: ARCH_SCALE, color: '#6F7FA8', color2: '#A6B4D8', haze: 0.5, layer: 'under' });
  }
  for (const c of CAVES) {
    const y = restingY(SAND, c.x, 520) + 14;
    out.push({ art: 'decor/cave', x: c.x, y, scale: 1, color: '#66779F', color2: '#9EADD2', haze: 0.5, layer: 'under' });
    out.push({ art: 'decor/cave-mouth', x: c.x, y, scale: 1, color: '#0B1A2E', layer: 'under' });
  }
  // Old clay jars on the plain, an anchor by the wreck.
  const rng = mulberry32(61);
  for (let x = 14700; x < 16900; x += range(rng, 380, 620)) {
    const lying = rng() < 0.5;
    out.push({ art: lying ? 'props/amphora-lying' : 'props/amphora', x: Math.round(x), y: 'seabed', onSand: true, lift: -6, scale: range(rng, 0.8, 1), angle: lying ? 0 : range(rng, -8, 8), layer: 'back' });
  }
  out.push({ art: 'props/anchor', x: 17420, y: 'seabed', onSand: true, lift: -10, scale: 0.9, angle: -14, layer: 'back' });
  // A few jars in the lagoon.
  out.push(
    { art: 'props/amphora-lying', x: 39900, y: 'seabed', onSand: true, lift: -6, scale: 0.9, layer: 'back' },
    { art: 'props/amphora', x: 41650, y: 'seabed', onSand: true, lift: -6, scale: 0.85, angle: 6, layer: 'back' },
  );
  // The polar sea: ice floes on the surface, the iceberg (most of it under water), and the snowy
  // shore at the end of the sea with penguins standing on it.
  for (const [x, sc] of [[45500, 1], [46300, 0.8], [47100, 0.9], [47900, 1.2], [48800, 0.8], [49600, 1.1], [50500, 0.9], [52600, 1.2], [53600, 0.8], [54300, 1]] as const) {
    out.push({ art: 'props/ice-floe', x, y: 4, scale: sc, layer: 'back' });
  }
  out.push({ art: 'props/iceberg', x: ICEBERG.x, y: 0, scale: ICEBERG.scale, layer: 'back' });
  for (const v of VENTS) out.push({ art: 'props/vent', x: v.x, y: 'seabed', onSand: true, lift: -14, scale: v.scale, layer: 'back' });
  out.push(
    { art: 'props/snow-hill', x: 55700, y: 'seabed', onSand: true, lift: -8, scale: 1, layer: 'back' },
    { art: 'props/snow-hill', x: 56150, y: 'seabed', onSand: true, lift: -8, scale: 1.3, flip: true, layer: 'back' },
    { art: 'props/penguin-stand', x: 55640, y: 'seabed', onSand: true, lift: -2, scale: 0.9, flip: true, layer: 'back' },
    { art: 'props/penguin-stand', x: 55790, y: 'seabed', onSand: true, lift: -2, scale: 1, layer: 'back' },
    { art: 'props/penguin-stand', x: 55930, y: 'seabed', onSand: true, lift: -2, scale: 0.7, layer: 'back' },
  );
  // The wreck: its dark hold, the hull, and broken planks in front of the swimmers (one pivot).
  out.push(
    { art: 'props/wreck-hold', x: WRECK.x, y: WRECK.y, scale: 1, angle: WRECK.angle, flip: true, layer: 'back' },
    { art: 'props/wreck', x: WRECK.x, y: WRECK.y, scale: 1, angle: WRECK.angle, flip: true, layer: 'play' },
    { art: 'props/wreck-front', x: WRECK.x, y: WRECK.y, scale: 1, angle: WRECK.angle, flip: true, layer: 'front' },
  );
  return out;
}

const DARK_AREAS: DarkAreaDef[] = [
  { id: 'wreckHold', x: wx(6668), y: wy(2106), rx: 290, ry: 120, angle: 13, color: '#0A0E16' },
  ...CAVES.map((c) => ({ id: c.id, x: c.x, y: Math.round(ground(c.x) - 70), rx: 150, ry: 96, color: '#0A0E16' })),
];

const FINDS: FindDef[] = [
  {
    id: 'wreckChest', x: wx(6705), y: 'seabed', lift: -2, art: 'props/chest', lid: 'props/chest-lid', lidX: -34, lidY: -34, lidOpen: -1.9,
    treasure: 'props/chest-treasure', treasureY: -40, scale: 1, radius: 190, glow: '#FFE27A',
  },
  {
    id: 'caveChest', x: CAVES[0].x + 30, y: 'seabed', lift: -2, art: 'props/chest', lid: 'props/chest-lid', lidX: -34, lidY: -34, lidOpen: -1.9,
    treasure: 'props/chest-treasure', treasureY: -40, scale: 0.8, radius: 170, glow: '#FFE27A',
  },
  {
    id: 'reefChest', x: 36720, y: 'seabed', lift: -2, art: 'props/chest', lid: 'props/chest-lid', lidX: -34, lidY: -34, lidOpen: -1.9,
    treasure: 'props/chest-treasure', treasureY: -40, scale: 0.9, radius: 180, glow: '#FFE27A',
  },
  {
    // In the middle grotto of the tunnel.
    id: 'tunnelChest', x: 39200, y: TUNNEL_SHAPE.centreAt(39200) + TUNNEL_SHAPE.halfAt(39200) + 4, art: 'props/chest', lid: 'props/chest-lid', lidX: -34, lidY: -34,
    lidOpen: -1.9, treasure: 'props/chest-treasure', treasureY: -40, scale: 1.1, radius: 230, glow: '#FFD7F4',
  },
  {
    id: 'abyssChest', x: 50000, y: 'seabed', lift: -2, art: 'props/chest', lid: 'props/chest-lid', lidX: -34, lidY: -34, lidOpen: -1.9,
    treasure: 'props/chest-treasure', treasureY: -40, scale: 1.2, radius: 220, glow: '#BFF4FF',
  },
  {
    id: 'trenchChest', x: 24250, y: 'seabed', lift: -2, art: 'props/chest', lid: 'props/chest-lid', lidX: -34, lidY: -34, lidOpen: -1.9,
    treasure: 'props/chest-treasure', treasureY: -40, scale: 1.1, radius: 200, glow: '#9BFFE8',
  },
];

// ------------------------------------------------------------------------- hiding places

/** A band of cover along the seabed between x0 and x1, `h` units tall. */
function groundBand(x0: number, x1: number, h: number): [number, number][] {
  const top: [number, number][] = [];
  const bottom: [number, number][] = [];
  for (let x = x0; x <= x1; x += (x1 - x0) / 6) {
    top.push([Math.round(x), Math.round(ground(x) - h)]);
    bottom.unshift([Math.round(x), Math.round(ground(x) + 20)]);
  }
  return [...top, ...bottom];
}

function hideZones(world: { rocks: readonly RockDef[] }): HideZoneDef[] {
  const out: HideZoneDef[] = [
    { id: 'dockPosts', kind: 'dockPosts', shape: { type: 'rect', x: 225, y: 0, w: 470, h: 260 } },
    { id: 'meadowA', kind: 'seagrass', shape: { type: 'poly', points: groundBand(3300, 4600, 130) } },
    { id: 'meadowB', kind: 'seagrass', shape: { type: 'poly', points: groundBand(4700, 5900, 130) } },
    { id: 'kelpForest', kind: 'kelp', shape: { type: 'poly', points: groundBand(11650, 14350, 600) } },
    // Under each arch, and behind each spire (high up in the water).
    ...ARCHES.map((x, i) => ({ id: `arch${i}`, kind: 'rocks', shape: { type: 'ellipse' as const, x, y: Math.round(ground(x) - 130), rx: 170, ry: 120 } })),
    ...SPIRES.map((x, i) => ({ id: `spire${i}`, kind: 'rocks', shape: { type: 'ellipse' as const, x, y: Math.round(restingY(SAND, x, 240) - 220), rx: 120, ry: 200 } })),
    ...CAVES.map((c) => ({ id: c.id, kind: 'cave', shape: { type: 'ellipse' as const, x: c.x, y: Math.round(ground(c.x) - 70), rx: 140, ry: 90 } })),
    {
      id: 'wreckHold', kind: 'wreck',
      shape: {
        type: 'poly',
        points: [[6880, 2100], [6835, 2070], [6733, 2040], [6615, 2010], [6505, 1995], [6458, 2030], [6440, 2092], [6470, 2125], [6600, 2172], [6742, 2205], [6855, 2198]].map(
          ([x, y]) => [wx(x as number), wy(y as number)] as [number, number],
        ),
      },
    },
  ];
  // Nooks behind the bigger rocks of the shallows, the reef and the plain.
  const nooks: [number, number][] = [[900, 3200], [6000, 9400], [14400, 17200]];
  let lastX = -1e9;
  for (const r of world.rocks) {
    if (!nooks.some(([a, b]) => r.x >= a && r.x <= b) || r.h < 44 || r.x - lastX < 650) continue;
    lastX = r.x;
    out.push({ id: `nook${r.x}`, kind: 'rocks', shape: { type: 'ellipse', x: r.x, y: Math.round(restingY(SAND, r.x, r.w) - r.h * 0.5), rx: Math.round(r.w * 0.6), ry: Math.round(r.h * 0.9 + 20) } });
  }
  return out;
}

// ------------------------------------------------------------------------- far away and in front

/** Far silhouettes along the whole sea: rocks everywhere, fish schools and kelp where they live. */
function farSilhouettes(): FarDef[] {
  const rng = mulberry32(29);
  const out: FarDef[] = [];
  const art = ['far/rock-1', 'far/rock-2', 'far/rock-3'];
  for (let x = 200; x < WIDTH; x += range(rng, 420, 700)) {
    out.push({ art: art[Math.floor(rng() * 3)] as string, x: Math.round(x), depth: 'seabed', scale: range(rng, 0.9, 1.6), shade: 0.84, parallax: 0.5, flip: rng() < 0.5 });
  }
  for (let x = 900; x < 17000; x += range(rng, 900, 1400)) {
    out.push({ art: 'far/school', x: Math.round(x), depth: range(rng, 2, 7), scale: range(rng, 0.9, 1.3), shade: 0.78, parallax: 0.5 });
  }
  for (let x = 19500; x < 31500; x += range(rng, 1200, 1800)) {
    out.push({ art: 'far/school', x: Math.round(x), depth: range(rng, 2, 6), scale: range(rng, 0.9, 1.3), shade: 0.78, parallax: 0.5 });
  }
  for (let x = 11500; x < 14500; x += range(rng, 70, 120)) {
    out.push({ art: 'far/kelp', x: Math.round(x), depth: 'seabed', scale: range(rng, 0.75, 1.15), shade: 1.1, parallax: 0.7, flip: rng() < 0.5 });
  }
  for (let x = 31500; x < 42500; x += range(rng, 900, 1400)) {
    out.push({ art: 'far/school', x: Math.round(x), depth: range(rng, 2, 7), scale: range(rng, 0.9, 1.3), shade: 0.78, parallax: 0.5 });
  }
  for (let x = 3400; x < 5900; x += range(rng, 160, 260)) {
    out.push({ art: 'far/kelp', x: Math.round(x), depth: 'seabed', scale: range(rng, 0.35, 0.55), shade: 1.06, parallax: 0.7, flip: rng() < 0.5 });
  }
  // Friendly angler fish drifting far away in the trench, their lures glowing.
  const lure = { x: 62, y: -42, color: '#9BFFB0', intensity: 0.45, halo: 0.55 };
  out.push(
    { art: 'far/angler', x: 22100, depth: 35.5, scale: 0.62, shade: 1, parallax: 0.6, baked: true, swim: { range: 520, speed: 24 }, glow: { ...lure, radius: 80 } },
    { art: 'far/angler', x: 23700, depth: 42, scale: 0.5, shade: 1, parallax: 0.6, baked: true, flip: true, swim: { range: 380, speed: 18 }, glow: { ...lure, radius: 66 } },
    { art: 'far/angler', x: 25000, depth: 38, scale: 0.56, shade: 1, parallax: 0.6, baked: true, swim: { range: 460, speed: 20 }, glow: { ...lure, radius: 72 } },
    { art: 'far/angler', x: 26400, depth: 40, scale: 0.52, shade: 1, parallax: 0.6, baked: true, flip: true, swim: { range: 420, speed: 19 }, glow: { ...lure, radius: 68 } },
    { art: 'far/angler', x: 27700, depth: 33, scale: 0.6, shade: 1, parallax: 0.6, baked: true, swim: { range: 500, speed: 22 }, glow: { ...lure, radius: 76 } },
  );
  return out;
}

/** Glowing plants on the trench floor, in the jellyfish colours. */
function trenchGlows(): GlowDef[] {
  const colors = ['#7CF3FF', '#B8A2FF', '#FF9BE8', '#5CF2E4'];
  const rng = mulberry32(71);
  const out: GlowDef[] = [];
  let i = 0;
  for (let x = 20900; x < 30600; x += range(rng, 230, 380)) {
    // Not in front of the tunnel's mouth.
    if (x > 27000 && x < 28500) continue;
    out.push({
      x: Math.round(x), y: 'seabed', color: colors[i % colors.length] as string, radius: 150, intensity: 0.42, halo: 0.4, pulse: 0.25 + (i % 3) * 0.08,
      art: 'decor/glow-plant', scale: 0.9 + (i % 3) * 0.22, lightY: 112,
    });
    i++;
  }
  return out;
}

function foreground(): ForegroundDef[] {
  const out: ForegroundDef[] = [
    { art: 'fg/kelp', x: 40, height: 330, color: '#0F6A86', parallax: 1.3 },
    { art: 'fg/kelp', x: 120, height: 250, color: '#0C5C78', parallax: 1.3 },
  ];
  const rng = mulberry32(81);
  const add = (x0: number, x1: number, every: readonly [number, number], h: readonly [number, number], colors: readonly string[]): void => {
    for (let x = x0; x < x1; x += range(rng, every[0], every[1])) {
      out.push({ art: 'fg/kelp', x: Math.round(x), height: Math.round(range(rng, h[0], h[1])), color: colors[Math.floor(rng() * colors.length)] as string, parallax: 1.3 });
    }
  };
  add(1200, 11500, [800, 1200], [240, 330], ['#0F6A86', '#0C5C78']);
  add(11600, 14400, [300, 520], [360, 540], ['#084A52', '#0A525A']);
  add(14800, 19000, [1000, 1500], [260, 320], ['#0A3E4A']);
  add(31800, 42000, [900, 1300], [240, 330], ['#0F6A86', '#0C5C78']);
  return out;
}

/**
 * Room to swim under a sea current without being caught: rocks keep this far below where it
 * catches the lead (a cliff is lowered to fit, a smaller rock left out). Without it the slope's
 * rocks pushed a sister swimming along the seabed up into the stream.
 */
const UNDER_CURRENT = 170;

/** Where a current catches the lead at x, as the lowest y of its catching zone (-Infinity if none there). */
function currentFloor(x: number): number {
  let y = Number.NEGATIVE_INFINITY;
  for (const c of CURRENTS) {
    const ps = c.points;
    for (let i = 1; i < ps.length; i++) {
      const a = ps[i - 1] as readonly [number, number];
      const b = ps[i] as readonly [number, number];
      const lo = Math.min(a[0], b[0]);
      const hi = Math.max(a[0], b[0]);
      if (x < lo || x > hi || hi === lo) continue;
      const t = (x - lo) / (hi - lo);
      const py = a[0] <= b[0] ? a[1] + (b[1] - a[1]) * t : b[1] + (a[1] - b[1]) * t;
      y = Math.max(y, py + c.radius * CURRENT.catchAt);
    }
  }
  return y;
}

function clearOfCurrents(list: readonly RockDef[]): RockDef[] {
  const out: RockDef[] = [];
  for (const r of list) {
    // (A rock with an outline is a reef formation's solid shape: none stands under a current.)
    if (!r.collide || r.outline) {
      out.push(r);
      continue;
    }
    // The same bump the game builds for it (src/scenes/sea/SeaScene.ts).
    const baseY = restingY(SAND, r.x, r.w, ROCK_SPREAD) + (r.sink ?? 0);
    const fits = (h: number): boolean => {
      for (let x = r.x - r.w * 0.45; x <= r.x + r.w * 0.45; x += 10) {
        const floor = currentFloor(x);
        if (Number.isFinite(floor) && bumpTop({ x: r.x, baseY, w: r.w * 0.9, h: h * 0.95 }, x) < floor + UNDER_CURRENT) return false;
      }
      return true;
    };
    let h = r.h;
    while (!fits(h) && h >= 120) h -= 10;
    if (h === r.h) out.push(r);
    else if (h >= 120) out.push({ ...r, h });
  }
  return out;
}

const ROCKS = clearOfCurrents([...rocks(), ...WARM.rocks]);

export const WORLD: WorldDef = {
  width: WIDTH,
  bottom: 102 * M,
  skyTop: -900,
  seabed: SEABED,
  zones: [
    {
      id: 'shallows', x0: AREA.shallows[0], x1: AREA.shallows[1], top: 0, bottom: 9, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#B4F3F2' }, { depth: 2.8, color: '#58CFE2' }, { depth: 8, color: '#1F90C8' },
        { depth: 15, color: '#17689E' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 8, color: '#EEF8FB' }, { depth: 15, color: '#C2DAE8' }, { depth: 30, color: '#50688E' }],
      rays: 1, shark: true,
    },
    {
      id: 'seagrass', x0: AREA.seagrass[0], x1: AREA.seagrass[1], top: 0, bottom: 12, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#B9F4E8' }, { depth: 3, color: '#62D3D6' }, { depth: 9, color: '#2A98BE' },
        { depth: 15, color: '#1A6EA0' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 9, color: '#F0F9F6' }, { depth: 15, color: '#CCE2E4' }, { depth: 30, color: '#50688E' }],
      rays: 0.95, shark: true,
    },
    {
      id: 'reef', x0: AREA.reef[0], x1: AREA.reef[1], top: 0, bottom: 16, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#ABEFF1' }, { depth: 3.5, color: '#55CAE0' }, { depth: 9, color: '#2289C2' },
        { depth: 16, color: '#16659C' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 10, color: '#F4FAFC' }, { depth: 16, color: '#D8E8F0' }, { depth: 30, color: '#50688E' }],
      rays: 0.85, shark: true,
    },
    {
      id: 'arches', x0: AREA.arches[0], x1: AREA.arches[1], top: 0, bottom: 19.5, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#A6EAF0' }, { depth: 4, color: '#4CB8DA' }, { depth: 12, color: '#1E78B4' },
        { depth: 20, color: '#155A8C' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 12, color: '#E6F0F6' }, { depth: 20, color: '#C2D4E2' }, { depth: 30, color: '#8AA2BC' }],
      rays: 0.7, shark: true,
    },
    {
      id: 'kelp', x0: AREA.kelp[0], x1: AREA.kelp[1], top: 0, bottom: 22.5, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#B4F3E6' }, { depth: 6, color: '#9BEBD4' }, { depth: 12, color: '#5CC9B8' },
        { depth: 15.5, color: '#37B3A8' }, { depth: 22, color: '#0E5C70' }, { depth: 30, color: '#082E4A' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 12, color: '#E6F6F0' }, { depth: 18, color: '#BEDDD6' }, { depth: 23, color: '#9EC2C0' }, { depth: 30, color: '#90B2B8' }],
      rays: 0.6, shark: true,
    },
    {
      id: 'plain', x0: AREA.plain[0], x1: AREA.plain[1], top: 0, bottom: 24.5, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#A8E6EE' }, { depth: 6, color: '#3AA2CC' }, { depth: 14, color: '#1C6C9E' },
        { depth: 24, color: '#124A76' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 14, color: '#DDE8F0' }, { depth: 24, color: '#AFC2D4' }, { depth: 30, color: '#9CB2C6' }],
      rays: 0.45, shark: false,
    },
    {
      id: 'wreck', x0: AREA.wreck[0], x1: AREA.wreck[1], top: 0, bottom: 28, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#A8EEF0' }, { depth: 8, color: '#2A8FB8' }, { depth: 16, color: '#1C6288' },
        { depth: 22, color: '#154E6C' }, { depth: 28, color: '#0D3352' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 15, color: '#B8CEDA' }, { depth: 22, color: '#A2BACA' }, { depth: 28, color: '#9CB2C6' }, { depth: 40, color: '#98AEC4' }],
      rays: 0.25, shark: false,
    },
    {
      id: 'openWater', x0: AREA.deep[0], x1: AREA.rise[1], top: 0, bottom: 10, feather: 500, priority: 3,
      water: [
        { depth: 0, color: '#B8F2F6' }, { depth: 3, color: '#60D0E6' }, { depth: 10, color: '#2484C4' },
        { depth: 20, color: '#12507E' }, { depth: 30, color: '#0C2E55' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 10, color: '#DCEAF2' }, { depth: 20, color: '#9AB4CC' }],
      rays: 1, shark: false,
    },
    {
      id: 'trench', x0: AREA.deep[0], x1: AREA.deep[1], top: 10, bottom: 48, feather: 600, priority: 1,
      water: [
        { depth: 0, color: '#2484C4' }, { depth: 10, color: '#1A6298' }, { depth: 20, color: '#103F6C' },
        { depth: 28, color: '#0C2E55' }, { depth: 36, color: '#071A38' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#E4EEF4' }, { depth: 20, color: '#C2D0E2' }, { depth: 28, color: '#B6C6DC' }, { depth: 48, color: '#AEBED6' }],
      rays: 0, shark: false,
    },
    {
      id: 'rise', x0: AREA.rise[0], x1: AREA.rise[1], top: 10, bottom: 40, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#2484C4' }, { depth: 10, color: '#1A6298' }, { depth: 20, color: '#12497A' },
        { depth: 28, color: '#0D3560' }, { depth: 36, color: '#081E40' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#E4EEF4' }, { depth: 20, color: '#C2D0E2' }, { depth: 28, color: '#B6C6DC' }, { depth: 48, color: '#AEBED6' }],
      rays: 0.15, shark: false,
    },
    {
      id: 'fans', x0: AREA.fans[0], x1: AREA.fans[1], top: 0, bottom: 24, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#AEE8F4' }, { depth: 5, color: '#58B6E0' }, { depth: 12, color: '#2A78C0' },
        { depth: 19, color: '#24569C' }, { depth: 26, color: '#163A72' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 12, color: '#ECEEF8' }, { depth: 19, color: '#CCD0EA' }, { depth: 26, color: '#A8B0D8' }],
      rays: 0.55, shark: false,
    },
    {
      id: 'farReef', x0: AREA.farReef[0], x1: AREA.farReef[1], top: 0, bottom: 18, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#ABEFF1' }, { depth: 3.5, color: '#55CAE0' }, { depth: 9, color: '#2289C2' },
        { depth: 16, color: '#16659C' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 10, color: '#F4FAFC' }, { depth: 16, color: '#D8E8F0' }, { depth: 30, color: '#50688E' }],
      rays: 0.9, shark: false,
    },
    {
      id: 'lagoon', x0: AREA.lagoon[0], x1: AREA.lagoon[1], top: 0, bottom: 9, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#C4F8F2' }, { depth: 2.5, color: '#74E0E2' }, { depth: 6, color: '#36B4D6' },
        { depth: 12, color: '#1F86BC' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 6, color: '#F4FCFC' }, { depth: 12, color: '#DCEEF4' }, { depth: 30, color: '#50688E' }],
      rays: 1, shark: false,
    },
    {
      id: 'polar', x0: AREA.polar[0], x1: AREA.polar[1], top: 0, bottom: 18, feather: 900, priority: 1,
      water: [
        { depth: 0, color: '#D4F6F8' }, { depth: 3, color: '#86D4E4' }, { depth: 9, color: '#3E9CC4' },
        { depth: 16, color: '#246E9E' }, { depth: 30, color: '#0C2E55' }, { depth: 48, color: '#030B1E' },
      ],
      tint: [{ depth: 0, color: '#FFFFFF' }, { depth: 8, color: '#EEF6FA' }, { depth: 16, color: '#D2E2EE' }, { depth: 30, color: '#50688E' }],
      rays: 0.8, shark: false,
    },
    {
      id: 'polarDeep', x0: 46700, x1: 54600, top: 16, bottom: 102, feather: 700, priority: 1,
      water: [
        { depth: 0, color: '#3E9CC4' }, { depth: 16, color: '#246E9E' }, { depth: 30, color: '#0E3460' },
        { depth: 50, color: '#06183A' }, { depth: 102, color: '#02081A' },
      ],
      tint: [{ depth: 0, color: '#EEF6FA' }, { depth: 20, color: '#D2E2EE' }, { depth: 40, color: '#B6C8DE' }, { depth: 102, color: '#AEBED6' }],
      rays: 0, shark: false,
    },
    {
      // Inside the tunnel (only the passage is water here; the rest is rock).
      id: 'cave', x0: 27600, x1: 47300, top: 38, bottom: 70, feather: 300, priority: 2,
      water: [{ depth: 0, color: '#0E2A4E' }, { depth: 38, color: '#0A2244' }, { depth: 70, color: '#06162E' }],
      tint: [{ depth: 0, color: '#C8D2EA' }, { depth: 70, color: '#B4C0DE' }],
      rays: 0, shark: false,
    },
    ...WARM_ZONES,
  ],
  ground: [
    { x: 0, edge: '#B9C79F', body: '#A5B48E', deep: '#8E9F7B' },
    { x: 230, edge: '#B9C79F', body: '#A5B48E', deep: '#8E9F7B' },
    { x: 330, edge: '#FFF3CC', body: '#F3DFA8', deep: '#E6CD8C' },
    { x: 3000, edge: '#FFF3CC', body: '#F3DFA8', deep: '#E6CD8C' },
    { x: 3500, edge: '#F4E7B8', body: '#E4D49C', deep: '#CDB980' },
    { x: 5700, edge: '#F4E7B8', body: '#E4D49C', deep: '#CDB980' },
    { x: 6300, edge: '#FDEBC4', body: '#EDD6A2', deep: '#D7BD87' },
    { x: 9100, edge: '#FDEBC4', body: '#EDD6A2', deep: '#D7BD87' },
    { x: 9700, edge: '#D2CCBC', body: '#B7B19E', deep: '#9A9584' },
    { x: 11300, edge: '#D2CCBC', body: '#B7B19E', deep: '#9A9584' },
    { x: 11900, edge: '#3E8C7E', body: '#1F6F6A', deep: '#165552' },
    { x: 14100, edge: '#3E8C7E', body: '#1F6F6A', deep: '#165552' },
    { x: 14700, edge: '#E2D7B6', body: '#CBBF9C', deep: '#ADA283' },
    { x: 16700, edge: '#E2D7B6', body: '#CBBF9C', deep: '#ADA283' },
    { x: 17300, edge: '#7C9894', body: '#5A727C', deep: '#425866' },
    { x: 18800, edge: '#7C9894', body: '#5A727C', deep: '#425866' },
    { x: 19400, edge: '#6476AC', body: '#4A5B8E', deep: '#3A4878' },
    { x: 30600, edge: '#6476AC', body: '#4A5B8E', deep: '#3A4878' },
    { x: 31600, edge: '#9A8FBE', body: '#7C72A4', deep: '#635A8A' },
    { x: 34000, edge: '#9A8FBE', body: '#7C72A4', deep: '#635A8A' },
    { x: 34900, edge: '#FDEBC4', body: '#EDD6A2', deep: '#D7BD87' },
    { x: 38000, edge: '#FDEBC4', body: '#EDD6A2', deep: '#D7BD87' },
    { x: 38900, edge: '#FFF8E0', body: '#F7E8BE', deep: '#E8D49E' },
    { x: 44400, edge: '#FFF8E0', body: '#F7E8BE', deep: '#E8D49E' },
    { x: 45400, edge: '#C8D4DE', body: '#A9B8C6', deep: '#8E9EAE' },
    { x: 54600, edge: '#C8D4DE', body: '#A9B8C6', deep: '#8E9EAE' },
    { x: 55200, edge: '#FFFFFF', body: '#EEF5FA', deep: '#D6E4EE' },
    ...WARM_GROUND,
  ],
  hideZones: [...hideZones({ rocks: ROCKS }), ...WARM.hideZones],
  rocks: ROCKS,
  kelp: [...kelp(), ...WARM.kelp],
  kelpFields: [...KELP_FIELDS, ...WARM.kelpFields],
  corals: [...corals(), ...polarGarden(), ...WARM.corals],
  anemones: [...anemones(), ...WARM.anemones],
  props: [...props(), ...WARM.props],
  far: [...farSilhouettes(), ...WARM.far],
  darkness: { from: 18, full: 31, night: '#0D2E62', abyss: { from: 62, full: 82, color: '#010206' } },
  darkAreas: [...DARK_AREAS, ...WARM.darkAreas],
  glows: [...trenchGlows(), ...WARM.glows],
  vents: [...VENTS, ...WARM.vents],
  currents: CURRENTS,
  bells: WARM.bells,
  stations: WARM.stations,
  shoals: WARM.shoals,
  tunnels: [TUNNEL, SNOW],
  finds: [...FINDS, ...WARM.finds],
  charms: WARM.charms,
  cave: {
    ...CAVE,
    // The mouth in the reef's cave hill leads to the caves, and the caves' mouth back to it.
    entrance: { ...CAVE.entrance, ...WARM.caveMouth },
    exit: { ...CAVE.exit, toX: WARM.caveMouth.x + 60, toY: WARM.caveMouth.y - 40 },
  },
  foreground: foreground(),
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
      { x: 3100, y: -450, scale: 1.1, parallax: 0.15 },
      { x: 3900, y: -360, scale: 0.9, parallax: 0.15 },
      { x: 4700, y: -470, scale: 1, parallax: 0.15 },
      { x: 5400, y: -390, scale: 0.95, parallax: 0.15 },
      { x: 6100, y: -460, scale: 1.1, parallax: 0.15 },
      { x: 6800, y: -350, scale: 0.85, parallax: 0.15 },
      { x: 7500, y: -440, scale: 1, parallax: 0.15 },
      { x: 8200, y: -380, scale: 0.9, parallax: 0.15 },
      { x: 8900, y: -460, scale: 1.05, parallax: 0.15 },
      // Over the warm sea.
      { x: 9600, y: -400, scale: 0.95, parallax: 0.15 },
      { x: 10300, y: -470, scale: 1.1, parallax: 0.15 },
      { x: 11000, y: -360, scale: 0.9, parallax: 0.15 },
      { x: 11700, y: -450, scale: 1, parallax: 0.15 },
      { x: 12400, y: -390, scale: 1.05, parallax: 0.15 },
      { x: 13100, y: -460, scale: 0.9, parallax: 0.15 },
    ],
    islands: [
      { x: 690, art: 'sky/island-1', scale: 1, parallax: 0.3 },
      { x: 1110, art: 'sky/island-2', scale: 1, parallax: 0.3 },
      { x: 2100, art: 'sky/island-1', scale: 0.8, parallax: 0.3 },
      { x: 2900, art: 'sky/island-2', scale: 0.9, parallax: 0.3 },
      { x: 3800, art: 'sky/island-1', scale: 1.1, parallax: 0.3 },
      { x: 5200, art: 'sky/island-2', scale: 0.8, parallax: 0.3 },
      { x: 6900, art: 'sky/island-1', scale: 0.9, parallax: 0.3 },
      { x: 8400, art: 'sky/island-2', scale: 1, parallax: 0.3 },
      { x: 10200, art: 'sky/island-1', scale: 0.8, parallax: 0.3 },
      { x: 11600, art: 'sky/island-2', scale: 1.1, parallax: 0.3 },
      { x: 12900, art: 'sky/island-1', scale: 1, parallax: 0.3 },
      { x: 14100, art: 'sky/island-2', scale: 0.85, parallax: 0.3 },
      // Icy peaks far away behind the polar sea.
      { x: 14900, art: 'sky/ice-peaks', scale: 0.9, parallax: 0.3 },
      { x: 15700, art: 'sky/ice-peaks', scale: 1.15, parallax: 0.3 },
      { x: 16500, art: 'sky/ice-peaks', scale: 1, parallax: 0.3 },
      // Warm islands with palms far away behind the warm sea.
      { x: 17900, art: 'sky/island-palm', scale: 0.9, parallax: 0.3 },
      { x: 19000, art: 'sky/island-2', scale: 0.8, parallax: 0.3 },
      { x: 20100, art: 'sky/island-palm', scale: 1.1, parallax: 0.3 },
      { x: 21400, art: 'sky/island-1', scale: 0.85, parallax: 0.3 },
      { x: 22600, art: 'sky/island-palm', scale: 0.8, parallax: 0.3 },
      { x: 23900, art: 'sky/island-2', scale: 1, parallax: 0.3 },
      { x: 25100, art: 'sky/island-palm', scale: 1, parallax: 0.3 },
    ],
  },
  swimBounds: { left: 260, right: WIDTH - 100 },
  // The shark keeps to the lit areas up to the kelp forest: the plain, the wreck and the trench
  // are too deep and open to hide in from the surface, so they are calm, and so is everything
  // beyond the trench.
  sharkPatrol: { x0: 700, x1: 14600, top: 1, bottom: 26 },
  entry: { x: 930, depth: 1.8 },
};
