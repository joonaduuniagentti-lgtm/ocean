/**
 * The warm sea beyond the snowy shore (DESIGN §7): a strip of land (snow, then rock, then a
 * sandy beach with palms) that the sisters cannot swim over, so the only way there is the
 * second tunnel, the snow tunnel, from a mouth in the polar abyss's wall to the foot of the coral
 * valley's reef wall. Left to right:
 *
 *   tropical shallows → a reef wall down into the coral valley (reef formations grown over with coral,
 *   a reef arch and a cave in a reef hill, the reef further back behind them) → the giant clam
 *   terrace (a rowing boat with a pelican above it) → the sunken city (a gate, streets of houses
 *   in two rows, a bell tower, the square with its fountain and lamps, a temple, a round temple,
 *   steps up the hill to the palace, a fallen arcade) → a beach
 *
 * Everything here is data for src/data/world.ts, which joins it to the rest of the sea. Builders
 * take the sand heightfield of the whole world, so things rest on the ground.
 */
import { mulberry32, range } from '../core/rng.ts';
import { footprintDrop, restingY, ROCK_SPREAD, type Heightfield, type ProfilePoint } from '../core/seabed.ts';
import { REEF_FORMS, type ReefFormId } from './reefForms.ts';
import type {
  AnemoneDef, BellDef, CharmDef, CoralDef, DarkAreaDef, FarDef, FindDef, GlowDef, GroundStop, HideZoneDef, KelpDef, KelpFieldDef, PropDef, RockDef, ShoalDef, StationDef, VentDef, ZoneDef,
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
  // Tropical shallows, out to the edge of the reef wall.
  [59300, 150], [59600, 260], [59900, 380], [60200, 520], [60450, 640], [60600, 690],
  // The reef wall: nearly straight down into the coral valley (the snow tunnel comes out at its foot).
  [60680, 760], [60740, 950], [60800, 1210], [60860, 1440], [60940, 1505], [61100, 1515],
  // The coral valley's floor, 16-17 m down, with gentle swells.
  [61600, 1480], [62200, 1500], [62800, 1470], [63400, 1510], [64000, 1480], [64600, 1500], [65200, 1470], [65800, 1500],
  [66400, 1470], [66900, 1400], [67400, 1230], [67900, 1020], [68300, 880],
  // The giant clam terrace: shallow and bright.
  [68700, 830], [69300, 850], [69900, 830], [70500, 860], [71100, 840], [71700, 860], [72200, 880], [72600, 960],
  // The sunken city: its streets 14 m down, the palace on a hill 8 m down.
  [73000, 1100], [73400, 1220], [73900, 1270], [74600, 1290], [75400, 1270], [76200, 1300], [77000, 1280], [77800, 1300],
  [78500, 1270], [79100, 1180], [79600, 1000], [80100, 820], [80600, 740], [81200, 720], [81700, 760], [82200, 900], [82700, 1060],
  // Up the last beach out of the water.
  [83200, 1040], [83700, 860], [84200, 620], [84700, 400], [85100, 220], [85400, 90], [85650, 0], [85850, -70], [86000, -100],
];

// ------------------------------------------------------------------------- the snow tunnel

/** Its course [x, y] (waves are added on top, see world.ts), and grottos [x, extra radius, width]. */
export const SNOW_TUNNEL = {
  course: [
    [52850, 2350], [53250, 2400], [53650, 2470], [54300, 2540], [55200, 2590], [56200, 2610], [57100, 2620],
    [57700, 2590], [58300, 2480], [58900, 2240], [59500, 1990], [60000, 1760], [60400, 1560], [60650, 1420], [60850, 1320], [61250, 1300],
  ],
  grottos: [[57100, 170, 560], [59300, 110, 420]],
} as const;

/** Dim stretches of the snow tunnel's climb: [x, y, half length, angle in degrees] along its course. */
const SNOW_TUNNEL_DIM: readonly (readonly [number, number, number, number])[] = [
  [58600, 2370, 520, -21],
  [59500, 1990, 560, -24],
  [60250, 1630, 420, -27],
];

// ------------------------------------------------------------------------- places

/**
 * Where the reef formations of the coral valley stand, left to right (`flip` mirrors one). Each is
 * one whole picture (`art/reef/`): reef rock in terraces with coral grown over it; its solid rock
 * and where its shoals of small fish live are in `reefForms.ts`. The arch and the cave hill stand
 * between them. The small patch reefs are `front`: drawn last, over the feet of their neighbours,
 * so the reef has depth instead of standing in a row.
 */
const REEFS: readonly { x: number; form: ReefFormId; flip?: boolean; front?: boolean }[] = [
  { x: 61620, form: 'reef/ledge' },
  { x: 62625, form: 'reef/bommie-a' },
  { x: 64240, form: 'reef/bommie-c' },
  { x: 65150, form: 'reef/bommie-b' },
  { x: 66600, form: 'reef/pinnacle', flip: true },
  // In front of where two neighbours meet (sand channels stay open elsewhere: between the low reef and
  // the first bommie, under the arch, before the cave).
  { x: 63120, form: 'reef/patch-a', front: true },
  { x: 64690, form: 'reef/patch-b', front: true },
  { x: 66362, form: 'reef/patch-c', front: true },
];
/** Cleaning stations: on a terrace of two big bommies. */
const STATIONS = [62625 + 215, 65150 + 62] as const;
/** The colours of reef rock (what a creature hiding on it blends into). */
const REEF_STONE = ['#8474B0', '#B8A8DA'] as const;
/** How many small coral heads there are for the sand (`reef/head-1` ...). */
const HEADS = 13;
/** The reef arch (background you swim under) and the cave in a reef hill. */
const REEF_ARCH = { x: 63450 } as const;
const REEF_CAVE = { x: 66050 } as const;

/** The city's front row of buildings (background props, hazed into the water), left to right. */
const CITY = {
  gate: 73550,
  house4: 74150,
  house3: 74620,
  house1: 75020,
  house2: 75760,
  tower: 76180,
  fountain: 77200,
  temple: 78300,
  rotunda: 79000,
  palace: 80900,
  arcade: 82050,
} as const;
/** The magic shell on its pedestal before the palace. */
export const MAGIC_SHELL = { x: 80440 } as const;
const TOWER_SCALE = 1.15;
const PALACE_SCALE = 0.95;

/** The rowing boat with the pelican, at the surface over the clam terrace. */
export const BOAT = { x: 70600, y: 12 } as const;

/** Where scattered things keep away: the tunnel's mouth, the arch, the cave and the city's buildings. */
export const WARM_CLEAR: readonly (readonly [number, number])[] = [
  [55100, 59300], [60550, 61150], [63050, 63850], [65750, 66350],
  [73300, 73800], [75950, 76400], [76650, 77750], [77950, 78650], [79850, 81950],
];

/** Roofs and domes in colour over the stone: terracotta tiles and green copper. */
const ROOF = {
  tiles: { color: '#C8775A', color2: '#EDAE90' },
  copper: { color: '#4FA89A', color2: '#A8E2D6' },
} as const;
/** The coloured roof drawn over each building that has one (same pivot as the building). */
const ROOFS: Readonly<Record<string, { art: string; paint: { color: string; color2: string } }>> = {
  'city/house-3': { art: 'city/house-3-roof', paint: ROOF.tiles },
  'city/house-2': { art: 'city/house-2-dome', paint: ROOF.copper },
  'city/tower': { art: 'city/tower-roof', paint: ROOF.tiles },
  'city/rotunda': { art: 'city/rotunda-dome', paint: ROOF.copper },
  'city/palace': { art: 'city/palace-domes', paint: ROOF.copper },
};

/** Stone colours of the city: blue-grey, sandstone and rose. */
const STONE = {
  blue: { color: '#8E98B4', color2: '#C9D2E6' },
  sand: { color: '#BCA886', color2: '#EADBBE' },
  rose: { color: '#AE939C', color2: '#E4CFD4' },
} as const;

export interface WarmSea {
  rocks: RockDef[];
  corals: CoralDef[];
  anemones: AnemoneDef[];
  kelp: KelpDef[];
  kelpFields: KelpFieldDef[];
  props: PropDef[];
  glows: GlowDef[];
  vents: VentDef[];
  bells: BellDef[];
  /** Cleaning stations on the coral valley's reefs. */
  stations: StationDef[];
  /** Shoals of small fish over the coral valley's reefs. */
  shoals: ShoalDef[];
  darkAreas: DarkAreaDef[];
  finds: FindDef[];
  charms: CharmDef[];
  hideZones: HideZoneDef[];
  far: FarDef[];
  /** The dark mouth of the cave hill: its middle and half its size. */
  caveMouth: { x: number; y: number; rx: number; ry: number };
}

type Pair = readonly [string, string];
/** Colours of the loose corals and sponges growing in the city's ruins (colour, tips). */
const RUIN_CORAL: readonly Pair[] = [['#C58BEA', '#EBD3FA'], ['#4FD1C5', '#C4FFF6'], ['#7AA8FF', '#D6E4FF'], ['#FF8FA8', '#FFD0DA'], ['#9BD86A', '#E2FFC8']];
/**
 * The kinds of loose coral among the city's ruins and their sizes (scale range), so a coral is about as
 * big as a sister's head and body, never a giant: branching, staghorn, brain, pillar, soft, tube, plate,
 * sea fan, table, sponge, sea whips. `w` is how often it is picked.
 */
const KINDS: readonly { art: string; scale: readonly [number, number]; w: number }[] = [
  { art: 'decor/coral-1', scale: [0.5, 0.75], w: 3 },
  { art: 'decor/coral-2', scale: [0.5, 0.75], w: 2 },
  { art: 'decor/coral-3', scale: [0.5, 0.75], w: 2 },
  { art: 'decor/coral-staghorn', scale: [0.55, 0.8], w: 2 },
  { art: 'decor/coral-brain', scale: [0.32, 0.48], w: 2 },
  { art: 'decor/coral-pillar', scale: [0.45, 0.65], w: 1 },
  { art: 'decor/soft-coral', scale: [0.5, 0.7], w: 2 },
  { art: 'decor/coral-tube', scale: [0.4, 0.55], w: 1 },
  { art: 'decor/coral-plate', scale: [0.35, 0.5], w: 1 },
  { art: 'decor/coral-fan', scale: [0.4, 0.58], w: 1 },
  { art: 'decor/coral-table', scale: [0.35, 0.48], w: 1 },
  { art: 'decor/sponge', scale: [0.45, 0.6], w: 1 },
  { art: 'decor/sea-whip', scale: [0.5, 0.7], w: 1 },
];
type Kind = (typeof KINDS)[number];

/** One of a list, picked with `rng`. */
function pick<T>(list: readonly T[], rng: () => number): T {
  return list[Math.floor(rng() * list.length)] as T;
}

const ANEMONES = [
  { color: '#FF7FB0', tip: '#FFD1E3', base: '#C2518A' },
  { color: '#FF9A7A', tip: '#FFE0D1', base: '#C9603F' },
  { color: '#B8A2FF', tip: '#E6DCFF', base: '#7A62C4' },
  { color: '#7CF3FF', tip: '#D6FDFF', base: '#3A9AB0' },
  { color: '#9BEA6A', tip: '#E2FFC8', base: '#4E9A3A' },
];

export function buildWarmSea(sand: Heightfield, clear: (x: number, half: number) => boolean): WarmSea {
  const ground = (x: number): number => sand.groundY(x);
  const rocks: RockDef[] = [];
  const corals: CoralDef[] = [];
  const anemones: AnemoneDef[] = [];
  const kelp: KelpDef[] = [];
  const props: PropDef[] = [];
  const glows: GlowDef[] = [];
  const far: FarDef[] = [];
  const shoals: ShoalDef[] = [];

  const pickKind = (rng: () => number, from: readonly Kind[] = KINDS): Kind => {
    let k = rng() * from.reduce((n, kind) => n + kind.w, 0);
    for (const kind of from) {
      k -= kind.w;
      if (k <= 0) return kind;
    }
    return from[0] as Kind;
  };
  /** A coral of a kind, sized within its range times `size`. */
  const coral = (x: number, kind: Kind, pair: Pair, rng: () => number, size = 1, extra: Partial<CoralDef> = {}): void => {
    const c: CoralDef = { x: Math.round(x), art: kind.art, color: pair[0], tip: pair[1], scale: Math.round(range(rng, kind.scale[0], kind.scale[1]) * size * 100) / 100, ...extra };
    if (rng() < 0.5) c.flip = true;
    corals.push(c);
  };
  /** A coral rooted in the sand: it grows from behind the seabed's edge, so the sand hides its foot. */
  const rooted = (x: number, kind: Kind, pair: Pair, rng: () => number, size = 1): void => coral(x, kind, pair, rng, size, { behind: true, lift: -8 });
  /** A small coral head on the sand, its foot sunk into it (the sand is drawn over it). */
  const head = (x: number, rng: () => number, size = 1): void => {
    // On a slope it leans with the sand and sits a little deeper, so its downhill side does not hang over it.
    const slope = (ground(x + 40) - ground(x - 40)) / 80;
    const p: PropDef = { art: `reef/head-${1 + Math.floor(rng() * HEADS)}`, x: Math.round(x), y: 'seabed', onSand: true, lift: -6 - Math.round(Math.abs(slope) * 16), scale: Math.round(range(rng, 0.85, 1.05) * size * 100) / 100, layer: 'under' };
    if (Math.abs(slope) > 0.08) p.angle = Math.round((Math.atan(slope) * 180 / Math.PI) * 0.75);
    if (rng() < 0.5) p.flip = true;
    props.push(p);
  };
  const anemone = (x: number, rng: () => number): void => {
    anemones.push({ art: 'decor/anemone', x: Math.round(x), scale: Math.round(range(rng, 0.75, 0.95) * 100) / 100, ...pick(ANEMONES, rng) });
  };
  const rock = (x: number, w: number, h: number, art: string, pair: Pair, flip = false, collide = true): void => {
    const r: RockDef = { x: Math.round(x), w: Math.round(w), h: Math.round(h + footprintDrop(sand, x, w, ROCK_SPREAD)), art, color: pair[0], highlight: pair[1], collide };
    if (flip) r.flip = true;
    rocks.push(r);
  };
  const scatterRocks = (x0: number, x1: number, every: readonly [number, number], w: readonly [number, number], h: readonly [number, number], arts: readonly string[], colors: readonly Pair[], seed: number): void => {
    const rng = mulberry32(seed);
    for (let x = x0 + range(rng, 120, 360); x < x1 - 120; x += range(rng, every[0], every[1])) {
      const ww = Math.round(range(rng, w[0], w[1]));
      if (!clear(x, ww / 2)) continue;
      rock(x, ww, range(rng, h[0], h[1]), pick(arts, rng), pick(colors, rng), rng() < 0.5);
    }
  };
  const sandPatches = (x0: number, x1: number, every: readonly [number, number], alpha: number, seed: number): void => {
    const rng = mulberry32(seed);
    for (let x = x0; x < x1; x += range(rng, every[0], every[1])) {
      if (!clear(x, 30)) continue;
      props.push({ art: 'decor/sand-patch', x: Math.round(x), y: 'seabed', onSand: true, lift: -8, scale: range(rng, 0.6, 1.3), alpha, layer: 'back' });
    }
  };
  const sandRocks: readonly Pair[] = [['#A9B4BE', '#DCE4EA'], ['#9AA8B4', '#D0DAE2']];

  // ----------------------------------------------------------------------- the land and the shallows
  props.push(
    { art: 'props/snow-hill', x: 56700, y: 'seabed', onSand: true, lift: -8, scale: 1.1, layer: 'back' },
    { art: 'decor/rock-2', x: 57350, y: 'seabed', onSand: true, lift: -6, scale: 0.9, color: '#8A949C', color2: '#C2CAD0', layer: 'back' },
    { art: 'decor/rock-4', x: 57720, y: 'seabed', onSand: true, lift: -6, scale: 1.2, flip: true, color: '#7E8890', color2: '#B8C2CA', layer: 'back' },
    { art: 'props/palm', x: 58150, y: 'seabed', onSand: true, lift: -4, scale: 0.9, flip: true, layer: 'back' },
    { art: 'props/palm', x: 58420, y: 'seabed', onSand: true, lift: -4, scale: 1.1, layer: 'back' },
    { art: 'props/palm', x: 85780, y: 'seabed', onSand: true, lift: -4, scale: 1, flip: true, layer: 'back' },
    { art: 'props/palm', x: 85960, y: 'seabed', onSand: true, lift: -4, scale: 0.85, layer: 'back' },
  );
  sandPatches(59100, 60500, [140, 300], 0.5, 951);
  scatterRocks(59300, 60450, [520, 820], [100, 180], [40, 60], ['decor/rock-1', 'decor/rock-2', 'decor/rock-3'], sandRocks, 911);
  {
    // Small corals in the shallows, thicker toward the edge of the reef wall.
    const rng = mulberry32(921);
    for (let x = 59500; x < 60560; x += range(rng, 140, 300) * (x > 60100 ? 0.6 : 1)) {
      if (!clear(x, 30)) continue;
      head(x, rng, 0.8);
    }
  }

  // ----------------------------------------------------------------------- the coral valley
  // The reef further back: a skyline of reef and coral, hazed into the water, behind it all.
  {
    const rng = mulberry32(931);
    for (let x = 60950; x < 67800; x += range(rng, 700, 950)) {
      const sc = range(rng, 0.78, 0.96);
      props.push({
        art: rng() < 0.5 ? 'reef/back-1' : 'reef/back-2', x: Math.round(x), y: restingY(sand, x, 900 * sc) + 30, scale: sc,
        color: '#6E62A2', color2: '#E2D8F6', haze: 0.62, flip: rng() < 0.5, layer: 'under',
      });
    }
    for (let x = 60900; x < 68200; x += range(rng, 500, 800)) {
      far.push({ art: 'far/reef', x: Math.round(x), depth: 'seabed', scale: range(rng, 0.9, 1.4), shade: 0.9, parallax: 0.5, flip: rng() < 0.5 });
    }
  }
  // The reef formations: each one whole picture standing on the deepest sand under its rock (the
  // sand covers its foot), with the rock's outline as an unseen solid rock, and its shoals.
  const shoalsOf = (form: ReefFormId, x: number, y: number, flip: boolean): void => {
    for (const [dx, h, hideDx, hideH] of REEF_FORMS[form].shoals) {
      const k = flip ? -1 : 1;
      shoals.push({ art: shoals.length % 2 === 0 ? 'reef/shoal-a' : 'reef/shoal-b', x: x + k * dx, y: y - h, rx: 96, ry: 30, hideX: x + k * hideDx, hideY: y - hideH, count: 12, scale: 1 });
    }
  };
  const stand = (r: (typeof REEFS)[number]): void => {
    const form = REEF_FORMS[r.form];
    const rest = restingY(sand, r.x, form.w, ROCK_SPREAD);
    const y = Math.round(rest) + 8;
    const p: PropDef = { art: r.form, x: r.x, y, scale: 1, layer: 'under' };
    if (r.flip) p.flip = true;
    props.push(p);
    const outline = r.flip ? [...form.outline].reverse().map(([dx, h]) => [-dx, h] as const) : form.outline;
    rocks.push({
      x: r.x, w: form.w, h: Math.max(...outline.map(([, h]) => h)), sink: y - rest, art: r.form,
      color: REEF_STONE[0], highlight: REEF_STONE[1], collide: true, unseen: true, outline,
    });
    shoalsOf(r.form, r.x, y, r.flip === true);
  };
  REEFS.filter((r) => !r.front).forEach(stand);
  // The reef arch (you swim under it) and the cave in a reef hill: pictures in the same hand.
  const archY = Math.round(restingY(sand, REEF_ARCH.x, 520)) + 14;
  props.push({ art: 'reef/arch', x: REEF_ARCH.x, y: archY, scale: 1, layer: 'under' });
  shoalsOf('reef/arch', REEF_ARCH.x, archY, false);
  const caveY = Math.round(restingY(sand, REEF_CAVE.x, 540)) + 12;
  props.push({ art: 'reef/cave', x: REEF_CAVE.x, y: caveY, scale: 1, layer: 'under' });
  shoalsOf('reef/cave', REEF_CAVE.x, caveY, false);
  // The patch reefs, in front of them all.
  REEFS.filter((r) => r.front).forEach(stand);
  {
    // On the sand between the formations: anemones (the clownfish live in them) and coral heads,
    // never on a formation (its coral is in its picture), and more heads up the slope to the clam terrace.
    const rng = mulberry32(954);
    const onReef = (x: number, margin: number): boolean =>
      REEFS.some((r) => Math.abs(x - r.x) < REEF_FORMS[r.form].w / 2 + margin) ||
      Math.abs(x - REEF_ARCH.x) < REEF_FORMS['reef/arch'].w / 2 + margin + 30 ||
      Math.abs(x - REEF_CAVE.x) < REEF_FORMS['reef/cave'].w / 2 + margin;
    sandPatches(61000, 67000, [180, 320], 0.45, 953);
    // Two anemones in the shelter of the arch.
    anemone(REEF_ARCH.x - 84, rng);
    anemone(REEF_ARCH.x + 70, rng);
    // An anemone in the first free place after every stretch without one.
    const homes: number[] = [REEF_ARCH.x - 84, REEF_ARCH.x + 70];
    let last = 0;
    for (let x = 61180; x < 68250; x += 20) {
      if (x - last < 300 || !clear(x, 50) || onReef(x, 46)) continue;
      anemone(x, rng);
      homes.push(x);
      last = x;
    }
    // Coral heads in the rest of the free sand, right up to the feet of the formations.
    for (let x = 61180; x < 68280; x += range(rng, 90, 170)) {
      if (!clear(x, 40) || onReef(x, 14) || homes.some((h) => Math.abs(h - x) < 76)) continue;
      head(x, rng, x > 66900 ? 0.9 : 1);
    }
  }

  // ----------------------------------------------------------------------- the giant clam terrace
  sandPatches(68400, 72600, [160, 320], 0.5, 955);
  scatterRocks(68400, 72600, [900, 1400], [110, 190], [40, 60], ['decor/rock-1', 'decor/rock-4'], sandRocks, 913);
  {
    const rng = mulberry32(956);
    for (let x = 68500; x < 72500; x += range(rng, 500, 850)) {
      if (!clear(x, 40)) continue;
      head(x, rng, 0.85);
    }
  }

  // ----------------------------------------------------------------------- the sunken city
  // Each building: its dark inside first, then the walls in front of it (holes for doors and windows).
  /** Someone peeking out of a window: the window sill (art units from the building's pivot) and who. */
  type Peek = { ax: number; ay: number; art: string };
  const building = (art: string, x: number, scale: number, width: number, stone: { color: string; color2: string }, haze: number, opts: { flip?: boolean; lift?: number; peeks?: readonly Peek[] } = {}): number => {
    const y = restingY(sand, x, width * scale) + (opts.lift ?? 18);
    const flip = opts.flip ? { flip: true } : {};
    if (art !== 'city/gate' && art !== 'city/arcade') props.push({ art: `${art}-inside`, x, y, scale, layer: 'under', ...flip });
    // Between the inside and the walls, so they show only through the window.
    for (const p of opts.peeks ?? []) props.push({ art: p.art, x: Math.round(x + (opts.flip ? -p.ax : p.ax) * scale), y: Math.round(y + p.ay * scale), scale, layer: 'under', peek: true, ...flip });
    props.push({ art, x, y, scale, ...stone, haze, layer: 'under', ...flip });
    const roof = ROOFS[art];
    if (roof) props.push({ art: roof.art, x, y, scale, ...roof.paint, haze, layer: 'under', ...flip });
    return y;
  };
  // The back row: lower, paler houses behind the street, so the city looks full.
  {
    const rng = mulberry32(961);
    const types: readonly (readonly [string, number])[] = [['city/house-1', 300], ['city/house-3', 200], ['city/house-4', 380], ['city/house-2', 260], ['city/rotunda', 280], ['city/house-3', 200]];
    const stones = [STONE.blue, STONE.sand, STONE.rose];
    let k = 0;
    for (let x = 73250; x < 79300; x += range(rng, 300, 420)) {
      const [art, width] = types[k++ % types.length] as readonly [string, number];
      building(art, Math.round(x), range(rng, 0.68, 0.8), width, pick(stones, rng), 0.5, { flip: rng() < 0.5, lift: -10 });
    }
    for (const x of [80150, 81650]) building('city/house-3', x, 0.75, 200, STONE.sand, 0.5, { lift: -10 });
  }
  // The front row along the street.
  const gateY = building('city/gate', CITY.gate, 1.05, 460, STONE.blue, 0.2);
  // Some of the windows have someone peeking out of them.
  const h4y = building('city/house-4', CITY.house4, 0.95, 400, STONE.sand, 0.2, { peeks: [{ ax: 0, ay: -170, art: 'city/peek-crab' }] });
  const h3y = building('city/house-3', CITY.house3, 1, 220, STONE.rose, 0.2);
  const h1y = building('city/house-1', CITY.house1, 1, 300, STONE.blue, 0.2, { peeks: [{ ax: 93, ay: -150, art: 'city/peek-octopus' }] });
  const h2y = building('city/house-2', CITY.house2, 1.05, 260, STONE.sand, 0.2, { flip: true, peeks: [{ ax: 62, ay: -118, art: 'city/peek-puffer' }] });
  const towerY = building('city/tower', CITY.tower, TOWER_SCALE, 140, STONE.blue, 0.2, { peeks: [{ ax: 0, ay: -200, art: 'city/peek-octopus' }] });
  const templeY = building('city/temple', CITY.temple, 1, 660, STONE.blue, 0.2);
  const rotundaY = building('city/rotunda', CITY.rotunda, 1, 280, STONE.rose, 0.2);
  const palaceY = building('city/palace', CITY.palace, PALACE_SCALE, 900, STONE.sand, 0.12, { lift: 20, peeks: [{ ax: -370, ay: -150, art: 'city/peek-eel' }] });
  building('city/arcade', CITY.arcade, 0.9, 860, STONE.blue, 0.22);
  // Steps up the hill to the palace (their feet behind the sand).
  for (let x = 79380; x < 80200; x += 220) props.push({ art: 'city/steps', x, y: Math.round(ground(x) + 22), scale: 0.95, ...STONE.sand, haze: 0.2, layer: 'under' });
  // Paving along the street and over the square, lamps, the fountain, statues, a fallen column, jars.
  {
    const rng = mulberry32(962);
    for (let x = 73350; x < 79150; x += range(rng, 280, 310)) props.push({ art: 'city/paving', x: Math.round(x), y: 'seabed', onSand: true, lift: -6, scale: range(rng, 0.9, 1), ...STONE.sand, layer: 'back' });
    for (let x = 80250; x < 81700; x += range(rng, 280, 310)) props.push({ art: 'city/paving', x: Math.round(x), y: 'seabed', onSand: true, lift: -6, scale: 0.95, ...STONE.sand, layer: 'back' });
  }
  const lamps = [73950, 74850, 75450, 76550, 77000, 77420, 77880, 78750, 80350, 81450];
  for (const x of lamps) props.push({ art: 'city/lamp', x, y: 'seabed', lift: -6, scale: 1, color: '#5E7A72', color2: '#FFE7A8', layer: 'back' });
  props.push(
    { art: 'city/fountain', x: CITY.fountain, y: 'seabed', lift: -10, scale: 1, ...STONE.blue, layer: 'back' },
    { art: 'city/statue-dolphin', x: 76800, y: 'seabed', lift: -8, scale: 1.1, ...STONE.blue, layer: 'back' },
    { art: 'city/statue-turtle', x: 77620, y: 'seabed', lift: -8, scale: 1, flip: true, ...STONE.blue, layer: 'back' },
    { art: 'city/fallen-column', x: 75420, y: 'seabed', onSand: true, lift: -8, scale: 0.85, ...STONE.blue, layer: 'back' },
    { art: 'city/fallen-column', x: 82700, y: 'seabed', onSand: true, lift: -8, scale: 1, flip: true, ...STONE.blue, layer: 'back' },
    { art: 'props/amphora', x: 74380, y: 'seabed', onSand: true, lift: -6, scale: 0.9, angle: -6, layer: 'back' },
    { art: 'props/amphora-lying', x: 76420, y: 'seabed', onSand: true, lift: -6, scale: 0.9, layer: 'back' },
    { art: 'props/amphora', x: 78720, y: 'seabed', onSand: true, lift: -6, scale: 0.8, angle: 8, layer: 'back' },
    { art: 'props/amphora-lying', x: 81300, y: 'seabed', onSand: true, lift: -6, scale: 0.85, flip: true, layer: 'back' },
  );
  // Columns along the street and before the temple (not solid: the sisters swim in front of
  // them), a few broken walls and pedestals (solid, low, to swim over).
  const column = (x: number, h: number, art = 'city/column'): void => rock(x, 62, h, art, [STONE.blue.color, STONE.blue.color2], false, false);
  column(75260, 250);
  column(75380, 200, 'city/column-broken');
  column(77930, 230);
  column(78680, 160, 'city/column-broken');
  column(79560, 210);
  column(81850, 140, 'city/column-broken');
  rock(73930, 150, 80, 'city/wall', [STONE.sand.color, STONE.sand.color2]);
  rock(79280, 170, 90, 'city/wall', [STONE.rose.color, STONE.rose.color2], true);
  rock(82350, 160, 70, 'city/wall', [STONE.blue.color, STONE.blue.color2]);
  rock(81550, 110, 70, 'city/pedestal', [STONE.sand.color, STONE.sand.color2]);
  rock(MAGIC_SHELL.x, 170, 84, 'city/pedestal', [STONE.rose.color, STONE.rose.color2]);
  // Life in the ruins: kelp swaying between the houses, sponges, soft corals and sea whips, anemones.
  {
    const rng = mulberry32(963);
    for (const x of [74390, 75560, 76000, 78690, 79420, 81200, 82500]) {
      kelp.push({ x, height: Math.round(range(rng, 260, 420)), art: rng() < 0.5 ? 'decor/kelp-a' : 'decor/kelp-b', color: '#2C9A74', midrib: '#7ED9A6', layer: 'mid' });
    }
    const small = KINDS.filter((k) => ['decor/sponge', 'decor/soft-coral', 'decor/sea-whip', 'decor/coral-brain'].includes(k.art));
    for (let x = 73200; x < 82700; x += range(rng, 380, 640)) {
      if (!clear(x, 40)) continue;
      rooted(x, pickKind(rng, small), pick(RUIN_CORAL, rng), rng, 0.8);
      if (rng() < 0.3) anemone(x + 60, rng);
    }
  }

  // ----------------------------------------------------------------------- the last beach
  sandPatches(82900, 85500, [140, 300], 0.5, 957);
  scatterRocks(82900, 85200, [600, 900], [100, 170], [36, 56], ['decor/rock-1', 'decor/rock-2'], sandRocks, 915);
  {
    const rng = mulberry32(958);
    for (let x = 83000; x < 84600; x += range(rng, 380, 700)) head(x, rng, 0.85);
  }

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
    // The meadow where the sea cow grazes.
    {
      x0: 70950, x1: 72150, spacing: 44, jitter: 18, height: [55, 120],
      arts: ['decor/kelp-c', 'decor/kelp-b'], colors: ['#4CC47F', '#3BB57A', '#5ACF8A'],
      midrib: '#B8F2CC', layer: 'mid', seed: 945, width: [0.5, 0.7],
    },
    // Tufts along the city's streets.
    {
      x0: 73300, x1: 82500, spacing: 260, jitter: 110, height: [40, 90],
      arts: ['decor/kelp-c'], colors: ['#4CA87F', '#5AB88A'],
      midrib: '#A8E6C0', layer: 'mid', seed: 944, width: [0.45, 0.6],
    },
    {
      x0: 83300, x1: 84900, spacing: 40, jitter: 16, height: [50, 110],
      arts: ['decor/kelp-c', 'decor/kelp-b'], colors: ['#4CC47F', '#5ACF8A'],
      midrib: '#B8F2CC', layer: 'mid', seed: 943, width: [0.5, 0.7],
    },
  ];

  // ----------------------------------------------------------------------- lights, bells, the fountain
  // At night the city's windows and lamps glow warm (as if someone still lived there).
  const lit = (x: number, y: number, r = 70): void => {
    glows.push({ x: Math.round(x), y: Math.round(y), color: '#FFC25C', radius: r, intensity: 0.55, halo: 0.6, pulse: 0.15, night: true });
  };
  const at = (bx: number, by: number, s: number, flip: boolean, ax: number, ay: number): [number, number] => [bx + (flip ? -ax : ax) * s, by + ay * s];
  for (const [ax, ay] of [[-93, -180], [93, -180], [-93, -68], [93, -68]] as const) lit(...at(CITY.house1, h1y, 1, false, ax, ay));
  for (const [ax, ay] of [[-62, -140], [62, -140], [0, -244]] as const) lit(...at(CITY.house2, h2y, 1.05, true, ax, ay));
  for (const [ax, ay] of [[0, -198], [0, -330]] as const) lit(...at(CITY.house3, h3y, 1, false, ax, ay), 60);
  for (const [ax, ay] of [[-120, -190], [0, -190], [120, -190]] as const) lit(...at(CITY.house4, h4y, 0.95, false, ax, ay), 60);
  lit(...at(CITY.tower, towerY, TOWER_SCALE, false, 0, -226), 60);
  for (const [ax, ay] of [[-370, -190], [370, -190], [-225, -160], [225, -160], [0, -380]] as const) lit(...at(CITY.palace, palaceY, PALACE_SCALE, false, ax, ay), 80);
  lit(CITY.temple, templeY - 170, 120);
  lit(CITY.rotunda, rotundaY - 120, 90);
  for (const x of lamps) lit(x, ground(x) + 6 - 210, 110);

  // The bell in the tower's belfry, and a small one under the gate's arch.
  const bells: BellDef[] = [
    { x: CITY.tower, y: Math.round(towerY - 488 * TOWER_SCALE), scale: 0.95, radius: 150 },
    { x: CITY.gate, y: Math.round(gateY - 300 * 1.05), scale: 0.6, radius: 120 },
  ];

  // The fountain's spring lifts the sisters up out of the square, like the hot springs do.
  const vents: VentDef[] = [{ x: CITY.fountain, height: 1080, width: 150, scale: 1, mouth: 196, color: '#BFF6FF' }];

  // ----------------------------------------------------------------------- dark places, finds, cover
  const darkAreas: DarkAreaDef[] = [
    { id: 'reefCave', x: REEF_CAVE.x, y: Math.round(ground(REEF_CAVE.x) - 72), rx: 145, ry: 92, color: '#0E0A18', behind: true },
    // Where the snow tunnel climbs toward the valley it is no longer deep enough to be dark by
    // itself: it stays a dim cave (lamps on) until close to its mouth. (Set along its course.)
    ...SNOW_TUNNEL_DIM.map(([x, y, rx, angle], i) => ({ id: `snowTunnelDim${i}`, x, y, rx, ry: 260, angle, color: '#22324C' })),
  ];
  const finds: FindDef[] = [
    {
      // In the snow tunnel's big grotto, under the land.
      id: 'snowTunnelChest', x: 57100, y: 'seabed', lift: 0, art: 'props/chest', lid: { art: 'props/chest-lid', x: -34, y: -34, open: -1.9, treasure: 'props/chest-treasure', treasureY: -40 }, scale: 1.05, radius: 220, glow: '#BFFFF0',
    },
    {
      id: 'templeChest', x: CITY.temple + 150, y: 'seabed', lift: -2, art: 'props/chest', lid: { art: 'props/chest-lid', x: -34, y: -34, open: -1.9, treasure: 'props/chest-treasure', treasureY: -40 }, scale: 0.9, radius: 190, glow: '#FFE27A',
    },
  ];
  const hideZones: HideZoneDef[] = [
    { id: 'reefCave', kind: 'cave', shape: { type: 'ellipse', x: REEF_CAVE.x, y: Math.round(ground(REEF_CAVE.x) - 70), rx: 140, ry: 90 } },
    { id: 'reefArch', kind: 'rocks', shape: { type: 'ellipse', x: REEF_ARCH.x, y: Math.round(ground(REEF_ARCH.x) - 120), rx: 160, ry: 110 } },
  ];

  // ----------------------------------------------------------------------- far away
  {
    const rng = mulberry32(971);
    for (let x = 72400; x < 83000; x += range(rng, 1100, 1600)) {
      far.push({ art: 'far/city', x: Math.round(x), depth: 'seabed', scale: range(rng, 0.9, 1.3), shade: 0.86, parallax: 0.5, flip: rng() < 0.5 });
    }
    for (let x = 59000; x < 85000; x += range(rng, 900, 1400)) {
      far.push({ art: 'far/school', x: Math.round(x), depth: range(rng, 2, 7), scale: range(rng, 0.9, 1.3), shade: 0.78, parallax: 0.5 });
    }
  }

  // The magic shell in the palace's courtyard: touching it turns the sisters into mermaids.
  const charms: CharmDef[] = [{ id: 'mermaidShell', x: MAGIC_SHELL.x, y: 'seabed', lift: 6, art: 'props/magic-shell', scale: 0.9, heartY: 34, radius: 46, glow: '#9FF4FF' }];

  return {
    rocks, corals, anemones, kelp, kelpFields, props, glows, vents, bells, darkAreas, finds, charms, hideZones, far,
    // On the two big bommies of the coral valley (cleaner shrimps and cleaner fish live there).
    stations: STATIONS.map((x) => ({ x })),
    shoals,
    caveMouth: { x: REEF_CAVE.x, y: Math.round(caveY - 92), rx: 150, ry: 95 },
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
  { x: 60550, edge: '#FFF3CC', body: '#F3DFA8', deep: '#E6CD8C' },
  { x: 60950, edge: '#FCE6D6', body: '#EFCDB8', deep: '#DCB29A' },
  { x: 67700, edge: '#FCE6D6', body: '#EFCDB8', deep: '#DCB29A' },
  { x: 68400, edge: '#FFF8E0', body: '#F7E8BE', deep: '#E8D49E' },
  { x: 72300, edge: '#FFF8E0', body: '#F7E8BE', deep: '#E8D49E' },
  { x: 73100, edge: '#DCD4C2', body: '#C2B8A2', deep: '#A89E88' },
  { x: 82300, edge: '#DCD4C2', body: '#C2B8A2', deep: '#A89E88' },
  { x: 83000, edge: '#FFF3CC', body: '#F3DFA8', deep: '#E6CD8C' },
  { x: WARM_WIDTH, edge: '#FFF3CC', body: '#F3DFA8', deep: '#E6CD8C' },
];
