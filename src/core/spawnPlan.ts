/**
 * Where each species' groups live, worked out from its habitat and the world data (pure, so the
 * same plan comes out every run and the tests can check it).
 * - `water` and `surface`: groups spread evenly along the zones' x ranges, at a depth inside both
 *   the habitat range and the open water above the seabed (`surface` stays near the top).
 * - `seabed`: members rest on the ground, at spots whose depth is inside the habitat range.
 * - `plant`: members live on decorations of `habitat.plant` (anemones, kelp, coral) in the zones.
 * - `tunnel`: groups spread evenly along the world's tunnels, in the passage (zones are ignored).
 */
import type { SpeciesDef } from './content/schema.ts';
import { mulberry32, range } from './rng.ts';
import { Tunnel } from './tunnel.ts';
import type { HideShape, WorldDef, ZoneDef } from './world/types.ts';
import { UNITS_PER_METRE, allKelp } from './world/expand.ts';

export interface GroupPlan {
  speciesId: string;
  x: number;
  y: number;
  /** Roaming area. */
  r: number;
  count: number;
  minY: number;
  maxY: number;
  /** Each member's home (seabed spot or plant); for `water` the starting spot. */
  homes: { x: number; y: number }[];
  /** Nearest cover for when the shark comes. */
  coverX: number;
  coverY: number;
}

export function seedFromString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Centre of a hide-zone shape. */
export function shapeCentre(s: HideShape, out: { x: number; y: number }): void {
  if (s.type === 'rect') {
    out.x = s.x + s.w / 2;
    out.y = s.y + s.h / 2;
  } else if (s.type === 'ellipse') {
    out.x = s.x;
    out.y = s.y;
  } else {
    let x = 0;
    let y = 0;
    for (const p of s.points) {
      x += p[0];
      y += p[1];
    }
    out.x = x / s.points.length;
    out.y = y / s.points.length;
  }
}

/** Cover for a group at (x, y): the nearest hide zone within reach, else the seabed below it. */
export function coverFor(world: WorldDef, x: number, y: number, groundY: (x: number) => number): { x: number; y: number } {
  const c = { x: 0, y: 0 };
  let best = 1500;
  let bx = x;
  let by = groundY(x) - 70;
  for (const h of world.hideZones) {
    shapeCentre(h.shape, c);
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < best) {
      best = d;
      bx = c.x;
      by = c.y;
    }
  }
  return { x: bx, y: by };
}

function zonesOf(species: SpeciesDef, world: WorldDef): ZoneDef[] {
  return world.zones.filter((z) => species.habitat.zones.includes(z.id));
}

function inZones(zones: readonly ZoneDef[], x: number, y: number): boolean {
  const d = y / UNITS_PER_METRE;
  return zones.some((z) => x >= z.x0 && x <= z.x1 && d >= z.top && d <= z.bottom);
}

/** Keep creatures where the sisters can reach them comfortably. */
const BOUNDS_MARGIN = 220;

function inSwimArea(world: WorldDef, x: number): boolean {
  return x >= world.swimBounds.left + BOUNDS_MARGIN && x <= world.swimBounds.right - BOUNDS_MARGIN;
}

/** Evenly spread positions along the zones' x ranges, one per group. */
function spreadAlong(zones: readonly ZoneDef[], n: number, rng: () => number): { x: number; zone: ZoneDef }[] {
  const total = zones.reduce((s, z) => s + (z.x1 - z.x0), 0);
  const out: { x: number; zone: ZoneDef }[] = [];
  if (total <= 0) return out;
  for (let g = 0; g < n; g++) {
    let along = ((g + 0.2 + rng() * 0.6) / n) * total;
    let zone = zones[0];
    for (const z of zones) {
      const len = z.x1 - z.x0;
      if (along <= len) {
        zone = z;
        break;
      }
      along -= len;
    }
    if (zone) out.push({ x: zone.x0 + along, zone });
  }
  return out;
}

interface PlantSpot {
  x: number;
  y: number;
}

/** Spots on the decorations a `plant` species lives on, inside its zones and depth range. */
function plantSpots(species: SpeciesDef, world: WorldDef, groundY: (x: number) => number, zones: readonly ZoneDef[], rng: () => number): PlantSpot[] {
  const [d0, d1] = species.habitat.depth;
  const ok = (x: number, y: number): boolean => inSwimArea(world, x) && inZones(zones, x, y) && y >= d0 * UNITS_PER_METRE && y <= d1 * UNITS_PER_METRE;
  const out: PlantSpot[] = [];
  switch (species.habitat.plant) {
    case 'anemone':
      for (const a of world.anemones) {
        const y = groundY(a.x) - 24 * a.scale;
        if (ok(a.x, y)) out.push({ x: a.x, y });
      }
      break;
    case 'coral':
      for (const c of world.corals) {
        const y = groundY(c.x) - (c.lift ?? 0) - 55 * c.scale;
        if (ok(c.x, y)) out.push({ x: c.x, y });
      }
      break;
    case 'kelp':
      for (const k of allKelp(world)) {
        if (k.layer !== 'mid') continue;
        const base = groundY(k.x);
        const y = base - k.height * range(rng, 0.35, 0.7);
        if (ok(k.x, y) && y < base - 60) out.push({ x: k.x + range(rng, -12, 12), y });
      }
      break;
    case 'vent':
      // Round the foot of each chimney, a little to either side.
      for (const v of world.vents) {
        for (const dx of [-70, 70]) {
          const x = v.x + dx * v.scale;
          const y = groundY(x);
          if (ok(x, y)) out.push({ x, y });
        }
      }
      break;
    case 'station':
      // On top of the reef at each cleaning station.
      for (const st of world.stations) {
        const y = groundY(st.x) - 10;
        if (ok(st.x, y)) out.push({ x: st.x, y });
      }
      break;
    default:
      break;
  }
  return out.sort((a, b) => a.x - b.x);
}

/** Seabed spots already taken by earlier species, so sitters do not pile up on one spot. */
export interface Occupied {
  xs: number[];
  /** Smallest distance between two seabed groups. */
  gap: number;
}

export function createOccupied(gap = 170): Occupied {
  return { xs: [], gap };
}

/** Groups in the caves' rooms: spread over the open water in the middle of each room, away from its walls. */
function planCaves(species: SpeciesDef, world: WorldDef, out: GroupPlan[]): void {
  const c = species.habitat.caves;
  if (!c) return;
  const rng = mulberry32(seedFromString(`${species.id} caves`));
  const rooms = c.rooms.map((id) => world.cave.rooms.find((r) => r.id === id)).filter((r) => r !== undefined);
  for (let g = 0; g < c.groups && rooms.length > 0; g++) {
    const r = rooms[g % rooms.length] as (typeof rooms)[number];
    // Groups in the same room each get their own stretch of it.
    const turn = Math.floor(g / rooms.length);
    const share = Math.ceil(c.groups / rooms.length);
    const u = (turn + 0.25 + rng() * 0.5) / share;
    const x = r.x + (u * 2 - 1) * r.rx * 0.62;
    const top = r.y - r.ry * 0.5;
    const bottom = Math.min(r.y + r.ry * 0.5, (r.floor ?? r.y + r.ry) - 170);
    const y = range(rng, top, bottom);
    const n = Math.round(range(rng, species.habitat.perGroup[0], species.habitat.perGroup[1]));
    const homes = [];
    for (let i = 0; i < n; i++) homes.push({ x: x + (rng() - 0.5) * 2 * species.habitat.spread, y: Math.min(bottom, y + (rng() - 0.5) * species.habitat.spread * 0.6) });
    out.push({ speciesId: species.id, x, y, r: Math.max(species.habitat.spread, 60), count: n, minY: top, maxY: bottom, homes, coverX: x, coverY: y });
  }
}

/**
 * Plans every group of a species. Groups that find no room (no depth inside the range, no plant)
 * are dropped. Pass the same `occupied` to every species so seabed groups keep apart.
 */
export function planGroups(species: SpeciesDef, world: WorldDef, groundY: (x: number) => number, occupied: Occupied = createOccupied()): GroupPlan[] {
  const rng = mulberry32(seedFromString(species.id));
  const h = species.habitat;
  const zones = zonesOf(species, world);
  const margin = species.art.length * 1.5;
  const out: GroupPlan[] = [];
  const count = (): number => Math.round(range(rng, h.perGroup[0], h.perGroup[1]));
  if (h.caves) planCaves(species, world, out);
  if (h.placement === 'cave') return out;
  const finish = (plan: Omit<GroupPlan, 'coverX' | 'coverY'>): void => {
    const cover = coverFor(world, plan.x, plan.y, groundY);
    out.push({ ...plan, coverX: cover.x, coverY: cover.y });
  };

  if (h.placement === 'plant') {
    const spots = plantSpots(species, world, groundY, zones, rng);
    const n = Math.min(h.groups, spots.length);
    for (let g = 0; g < n; g++) {
      const spot = spots[Math.floor(((g + 0.5) * spots.length) / n)] as PlantSpot;
      const members = count();
      const homes = [];
      for (let i = 0; i < members; i++) homes.push({ x: spot.x + (i - (members - 1) / 2) * species.art.length * 0.5, y: spot.y - i * 6 });
      finish({ speciesId: species.id, x: spot.x, y: spot.y, r: Math.max(h.spread, 30), count: members, minY: spot.y - 400, maxY: spot.y + 40, homes });
    }
    return out;
  }

  if (h.placement === 'seabed') {
    for (const { x: x0 } of spreadAlong(zones, h.groups, rng)) {
      // Find a spot nearby whose seabed depth is inside the range and inside the species' zones.
      let x = Number.NaN;
      for (let k = 0; k < 60; k++) {
        const cx = x0 + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 40;
        const gy = groundY(cx);
        const d = gy / UNITS_PER_METRE;
        const free = occupied.xs.every((ox) => Math.abs(ox - cx) >= occupied.gap);
        if (free && inSwimArea(world, cx) && d >= h.depth[0] && d <= h.depth[1] && inZones(zones, cx, gy - 1)) {
          x = cx;
          break;
        }
      }
      if (!Number.isFinite(x)) continue;
      occupied.xs.push(x);
      const members = count();
      const homes = [];
      for (let i = 0; i < members; i++) {
        const mx = x + (members > 1 ? range(rng, -1, 1) * h.spread : 0);
        homes.push({ x: mx, y: groundY(mx) });
      }
      const y = groundY(x);
      finish({ speciesId: species.id, x, y, r: Math.max(h.spread, 60), count: members, minY: y - 200, maxY: y, homes });
    }
    return out;
  }

  if (h.placement === 'tunnel') {
    // Evenly along all tunnels, away from the mouths, in the middle of the passage.
    const tunnels = world.tunnels.map((d) => new Tunnel(d));
    const lengths = tunnels.map((t) => Math.max(0, t.x1 - t.x0 - 1600));
    const total = lengths.reduce((a, b) => a + b, 0);
    for (let g = 0; g < h.groups && total > 0; g++) {
      let d = ((g + 0.5) / h.groups) * total + (rng() - 0.5) * (total / h.groups) * 0.4;
      let k = 0;
      while (k < tunnels.length - 1 && d > (lengths[k] as number)) d -= lengths[k++] as number;
      const t = tunnels[k] as Tunnel;
      const x = t.x0 + 800 + d;
      const y = t.centreAt(x);
      const half = Math.max(10, t.halfAt(x) - margin);
      const members = count();
      const homes = [];
      for (let i = 0; i < members; i++) {
        const hx = x + (rng() - 0.5) * 2 * h.spread;
        const hy = t.centreAt(hx) + (rng() - 0.5) * Math.max(10, t.halfAt(hx) - margin);
        homes.push({ x: hx, y: hy });
      }
      finish({ speciesId: species.id, x, y, r: Math.max(h.spread, 60), count: members, minY: y - half, maxY: y + half, homes });
    }
    return out;
  }

  // water / surface
  const water = (near: number): void => {
    for (const { x, zone } of spreadAlong(zones, h.groups, rng)) {
      const ground = groundY(x);
      const top = h.placement === 'surface' ? Math.max(near * 0.5, 40) : near;
      const minY = Math.max(h.depth[0] * UNITS_PER_METRE, zone.top * UNITS_PER_METRE, top);
      const maxY = Math.min(h.depth[1] * UNITS_PER_METRE, zone.bottom * UNITS_PER_METRE, ground - near);
      if (maxY - minY < species.art.length * 0.5) continue;
      const y = h.placement === 'surface' ? minY + (maxY - minY) * range(rng, 0.2, 0.5) : range(rng, minY + (maxY - minY) * 0.25, minY + (maxY - minY) * 0.75);
      const members = count();
      const homes = [];
      for (let i = 0; i < members; i++) homes.push({ x: x + (rng() - 0.5) * 2 * h.spread, y: y + (rng() - 0.5) * h.spread * 0.6 });
      finish({ speciesId: species.id, x, y, r: Math.max(h.spread, 60), count: members, minY, maxY, homes });
    }
  };
  water(margin);
  // A big swimmer of shallow water finds no room that far from the surface and the seabed: closer, then.
  if (out.length === 0) water(species.art.length * 0.5);
  return out;
}
