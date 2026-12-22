/**
 * Content validator (DESIGN §8): checks species and world data against the schema, the
 * behaviour and play registries, the art in the atlas and the strings. Pure; used by
 * `npm run check:content` and by the unit tests.
 */
import { isHexColor } from '../color.ts';
import { footprintDrop, Heightfield, ROCK_SPREAD } from '../seabed.ts';
import { planGroups } from '../spawnPlan.ts';
import { Tunnel } from '../tunnel.ts';
import { CaveShape } from '../cave.ts';
import type { ParamSpecs, SpeciesDef } from './schema.ts';
import { ART_POSES, PART_MOTIONS, PLACEMENTS, PLANT_KINDS } from './schema.ts';
import type { ColorAtDepth, FindDef, WorldDef } from '../world/types.ts';
import { shapeDistance } from '../world/hide.ts';
import { UNITS_PER_METRE } from '../world/expand.ts';

export interface ContentInput {
  species: readonly SpeciesDef[];
  world: WorldDef;
  strings: Readonly<Record<string, string>>;
  /** Every atlas frame name (art path without `.svg`). */
  artKeys: ReadonlySet<string>;
  behaviourParams: (id: string) => ParamSpecs | undefined;
  playParams: (id: string) => ParamSpecs | undefined;
  /**
   * Longest distance from any point the shark can reach to the nearest hide zone (units), so a
   * player who reacts to the warning can always get away. Omit to skip the check.
   */
  sharkCoverReach?: number;
}

export function validateContent(input: ContentInput): string[] {
  const errors: string[] = [];
  validateStrings(input.strings, errors);
  validateWorld(input.world, input.artKeys, errors);
  if (input.sharkCoverReach !== undefined) validateSharkCover(input.world, input.sharkCoverReach, errors);
  validateSpecies(input, errors);
  return errors;
}

function validateStrings(strings: Readonly<Record<string, string>>, errors: string[]): void {
  for (const [key, value] of Object.entries(strings)) {
    if (typeof value !== 'string' || value.trim() === '') errors.push(`strings.${key}: empty`);
  }
}

function checkParams(where: string, specs: ParamSpecs, given: Readonly<Record<string, number>>, errors: string[]): void {
  for (const [name, value] of Object.entries(given)) {
    const spec = specs[name];
    if (!spec) {
      errors.push(`${where}: unknown parameter "${name}" (known: ${Object.keys(specs).join(', ')})`);
      continue;
    }
    if (typeof value !== 'number' || !Number.isFinite(value)) errors.push(`${where}.${name}: not a number`);
    else if (value < spec.min || value > spec.max) errors.push(`${where}.${name}: ${value} outside ${spec.min}..${spec.max}`);
  }
}

function validateSpecies(input: ContentInput, errors: string[]): void {
  const zoneIds = new Set(input.world.zones.map((z) => z.id));
  const ground = new Heightfield(input.world.seabed, input.world.width, 8);
  const ids = new Set<string>();
  const maxDepth = input.world.bottom / UNITS_PER_METRE;
  for (const s of input.species) {
    const at = `species "${s.id}"`;
    if (!/^[a-z][a-zA-Z0-9]*$/.test(s.id)) errors.push(`${at}: id must be camelCase`);
    if (ids.has(s.id)) errors.push(`${at}: duplicate id`);
    ids.add(s.id);
    if (!(s.name in input.strings)) errors.push(`${at}: name string "${s.name}" missing from strings.fi.ts`);
    if (!(s.hint in input.strings)) errors.push(`${at}: hint string "${s.hint}" missing from strings.fi.ts`);
    if (!input.artKeys.has(s.art.body)) errors.push(`${at}: art "${s.art.body}" not found in art/`);
    if (s.art.tail !== undefined && !input.artKeys.has(s.art.tail)) errors.push(`${at}: art "${s.art.tail}" not found in art/`);
    if (s.art.tailX !== undefined && !Number.isFinite(s.art.tailX)) errors.push(`${at}: art.tailX must be a number`);
    if (s.art.pose !== undefined && !ART_POSES.includes(s.art.pose)) errors.push(`${at}: unknown art.pose "${s.art.pose}" (known: ${ART_POSES.join(', ')})`);
    if (s.art.color !== undefined && !isHexColor(s.art.color)) errors.push(`${at}: art.color must be '#RRGGBB'`);
    (s.art.parts ?? []).forEach((part, i) => {
      const pa = `${at}: art.parts[${i}]`;
      if (!input.artKeys.has(part.frame)) errors.push(`${pa}: art "${part.frame}" not found in art/`);
      if (!PART_MOTIONS.includes(part.motion)) errors.push(`${pa}: unknown motion "${part.motion}" (known: ${PART_MOTIONS.join(', ')})`);
      if (part.showAt !== undefined && !(part.showAt >= 0 && part.showAt < 1)) errors.push(`${pa}: showAt must be from 0 up to (not including) 1`);
      for (const k of ['x', 'y', 'amp', 'offset', 'angle'] as const) {
        const v = part[k];
        if (v !== undefined && !Number.isFinite(v)) errors.push(`${pa}.${k}: not a number`);
      }
    });
    if (!(s.art.length >= 28)) errors.push(`${at}: art.length must be at least 28 units (readable on a phone)`);
    if (!(s.art.scale[0] > 0 && s.art.scale[0] <= s.art.scale[1])) errors.push(`${at}: art.scale must be [min, max] > 0`);
    const h = s.habitat;
    // A species of the caves alone needs only its rooms there.
    const onlyCaves = h.placement === 'cave';
    if (onlyCaves && !h.caves) errors.push(`${at}: placement 'cave' needs habitat.caves`);
    if (h.caves) {
      for (const r of h.caves.rooms) if (!input.world.cave.rooms.some((q) => q.id === r)) errors.push(`${at}: unknown cave room "${r}"`);
      if (!(Number.isInteger(h.caves.groups) && h.caves.groups >= 1)) errors.push(`${at}: habitat.caves.groups must be a positive integer`);
    }
    if (h.zones.length === 0 && !onlyCaves) errors.push(`${at}: habitat.zones is empty`);
    for (const z of h.zones) if (!zoneIds.has(z)) errors.push(`${at}: unknown zone "${z}"`);
    if (!(h.depth[0] >= 0 && h.depth[0] < h.depth[1] && h.depth[1] <= maxDepth)) {
      errors.push(`${at}: habitat.depth must be increasing within 0..${maxDepth} m`);
    }
    if (!onlyCaves && !(Number.isInteger(h.groups) && h.groups >= 1)) errors.push(`${at}: habitat.groups must be a positive integer`);
    if (!(h.perGroup[0] >= 1 && h.perGroup[0] <= h.perGroup[1])) errors.push(`${at}: habitat.perGroup must be [min, max] >= 1`);
    if (!PLACEMENTS.includes(h.placement)) errors.push(`${at}: unknown placement "${h.placement}"`);
    if (s.time !== undefined && s.time !== 'night') errors.push(`${at}: time must be 'night' (or left out)`);
    if (h.placement === 'plant' && (h.plant === undefined || !PLANT_KINDS.includes(h.plant))) {
      errors.push(`${at}: placement 'plant' needs habitat.plant (one of ${PLANT_KINDS.join(', ')})`);
    }
    if (h.placement !== 'plant' && h.plant !== undefined) errors.push(`${at}: habitat.plant is only used with placement 'plant'`);
    if (!(h.spread >= 0)) errors.push(`${at}: habitat.spread must be >= 0`);
    const moveSpecs = input.behaviourParams(s.movement.id);
    if (!moveSpecs) errors.push(`${at}: unknown movement behaviour "${s.movement.id}"`);
    else checkParams(`${at}.movement`, moveSpecs, s.movement.params, errors);
    if (s.play) {
      const playSpecs = input.playParams(s.play.id);
      if (!playSpecs) errors.push(`${at}: unknown play "${s.play.id}"`);
      else checkParams(`${at}.play`, playSpecs, s.play.params, errors);
    }
    if (s.art.palette !== undefined) {
      if (s.art.palette.length === 0 || !s.art.palette.every(isHexColor)) errors.push(`${at}: art.palette must list '#RRGGBB' colours`);
      if (s.art.color !== undefined) errors.push(`${at}: use either art.color or art.palette`);
    }
    if (s.glow) {
      const g = s.glow;
      if (g.color !== undefined && !isHexColor(g.color)) errors.push(`${at}: glow.color must be '#RRGGBB'`);
      if (g.color === undefined && s.art.color === undefined && s.art.palette === undefined) errors.push(`${at}: glow needs a colour (or art.color / art.palette)`);
      if (!(g.radius > 0)) errors.push(`${at}: glow.radius must be positive`);
      for (const k of ['intensity', 'halo'] as const) {
        const v = g[k];
        if (v !== undefined && !(v >= 0 && v <= 1)) errors.push(`${at}: glow.${k} must be 0..1`);
      }
    }
    if (s.guard && !(s.guard.radius > 0)) errors.push(`${at}: guard.radius must be positive`);
    // The habitat must actually fit somewhere in the world.
    if (zoneIds.size > 0 && h.zones.every((z) => zoneIds.has(z)) && PLACEMENTS.includes(h.placement)) {
      if (planGroups(s, input.world, (x) => ground.groundY(x)).length === 0) {
        errors.push(`${at}: no room for any group (check habitat zones, depth and placement against the world)`);
      }
    }
  }
}

/**
 * Every point the shark can reach must be within `reach` of cover (DESIGN §9, §15): a hide zone,
 * or the edge of the shark's area where the sisters can swim on (it never follows them out).
 */
function validateSharkCover(w: WorldDef, reach: number, errors: string[]): void {
  const ground = new Heightfield(w.seabed, w.width, 8);
  const p = w.sharkPatrol;
  const allowed = (x: number, y: number): boolean => {
    const d = y / UNITS_PER_METRE;
    return !w.zones.some((z) => !z.shark && x >= z.x0 && x <= z.x1 && d >= z.top && d <= z.bottom);
  };
  for (let x = p.x0; x <= p.x1; x += 100) {
    const floor = ground.groundY(x);
    for (let y = p.top * UNITS_PER_METRE; y <= Math.min(p.bottom * UNITS_PER_METRE, floor - 40); y += 100) {
      if (!allowed(x, y)) continue;
      let best = Number.POSITIVE_INFINITY;
      for (const h of w.hideZones) best = Math.min(best, shapeDistance(h.shape, x, y));
      if (p.x0 > w.swimBounds.left) best = Math.min(best, x - p.x0);
      if (p.x1 < w.swimBounds.right) best = Math.min(best, p.x1 - x);
      if (floor > p.bottom * UNITS_PER_METRE + 60) best = Math.min(best, p.bottom * UNITS_PER_METRE - y);
      if (best > reach) {
        errors.push(`world.hideZones: no cover within ${Math.round(reach)} units of (${x}, ${y}) where the shark can go`);
        return;
      }
    }
  }
}

function checkRamp(where: string, ramp: readonly ColorAtDepth[], errors: string[]): void {
  if (ramp.length === 0) errors.push(`${where}: empty`);
  for (let i = 0; i < ramp.length; i++) {
    const r = ramp[i] as ColorAtDepth;
    if (!isHexColor(r.color)) errors.push(`${where}[${i}]: bad colour "${r.color}"`);
    if (i > 0 && !(r.depth > (ramp[i - 1] as ColorAtDepth).depth)) errors.push(`${where}[${i}]: depths must increase`);
  }
}

function validateWorld(w: WorldDef, art: ReadonlySet<string>, errors: string[]): void {
  const color = (where: string, c: string | undefined): void => {
    if (c !== undefined && !isHexColor(c)) errors.push(`${where}: bad colour "${c}"`);
  };
  const artKey = (where: string, key: string): void => {
    if (!art.has(key)) errors.push(`${where}: art "${key}" not found in art/`);
  };
  const findArt = (at: string, f: FindDef): void => {
    for (const k of [f.art, f.lid?.art, f.lid?.treasure, f.openArt]) if (k !== undefined) artKey(at, k);
    if ((f.lid === undefined) === (f.openArt === undefined)) errors.push(`${at}: needs either a lid or openArt`);
  };
  for (let i = 1; i < w.seabed.length; i++) {
    const a = w.seabed[i - 1];
    const b = w.seabed[i];
    if (a && b && !(b[0] > a[0])) errors.push(`world.seabed[${i}]: x must increase`);
  }
  const first = w.seabed[0];
  const last = w.seabed[w.seabed.length - 1];
  if (!first || !last || first[0] > 0 || last[0] < w.width) errors.push('world.seabed must span the whole world width');
  for (const p of w.seabed) if (p[1] > w.bottom) errors.push(`world.seabed: point at x=${p[0]} is below world.bottom`);

  const zoneIds = new Set<string>();
  for (const z of w.zones) {
    const at = `world.zones "${z.id}"`;
    if (zoneIds.has(z.id)) errors.push(`${at}: duplicate id`);
    zoneIds.add(z.id);
    if (!(z.x0 < z.x1 && z.top < z.bottom)) errors.push(`${at}: empty rectangle`);
    checkRamp(`${at}.water`, z.water, errors);
    checkRamp(`${at}.tint`, z.tint, errors);
    if (!(z.rays >= 0 && z.rays <= 1)) errors.push(`${at}: rays must be 0..1`);
  }
  // Every x of the world must belong to at least one zone.
  for (let x = 0; x <= w.width; x += 64) {
    if (!w.zones.some((z) => x >= z.x0 && x <= z.x1)) {
      errors.push(`world.zones: no zone covers x=${x}`);
      break;
    }
  }

  w.ground.forEach((g, i) => {
    color(`world.ground[${i}].edge`, g.edge);
    color(`world.ground[${i}].body`, g.body);
    color(`world.ground[${i}].deep`, g.deep);
    const prev = w.ground[i - 1];
    if (prev && !(g.x > prev.x)) errors.push(`world.ground[${i}]: x must increase`);
  });
  if (w.ground.length === 0) errors.push('world.ground is empty');

  const hideIds = new Set<string>();
  for (const h of w.hideZones) {
    if (hideIds.has(h.id)) errors.push(`world.hideZones "${h.id}": duplicate id`);
    hideIds.add(h.id);
    if (h.shape.type === 'poly' && h.shape.points.length < 3) errors.push(`world.hideZones "${h.id}": polygon needs 3 points`);
  }
  // A rock rests on the deepest ground under it and is drawn behind the seabed, so on a slope
  // its uphill side is buried in the sand. It must still stand at least 40 units clear of the
  // uphill ground, or it would hardly show (make it taller on a slope).
  const sand = new Heightfield(w.seabed, w.width, 8);
  w.rocks.forEach((r, i) => {
    artKey(`world.rocks[${i}]`, r.art);
    color(`world.rocks[${i}].color`, r.color);
    color(`world.rocks[${i}].highlight`, r.highlight);
    const drop = footprintDrop(sand, r.x, r.w, ROCK_SPREAD) + (r.sink ?? 0);
    // (An unseen rock is the solid shape of a picture drawn as a prop: nothing of its own to show.)
    if (!r.unseen && r.h - drop < 40) errors.push(`world.rocks[${i}] at x=${r.x}: the seabed falls ${Math.round(drop)} units under it, so only ${Math.round(r.h - drop)} of its ${r.h} units show uphill; make it taller`);
  });
  w.kelp.forEach((k, i) => {
    artKey(`world.kelp[${i}]`, k.art);
    color(`world.kelp[${i}].color`, k.color);
    color(`world.kelp[${i}].midrib`, k.midrib);
  });
  w.kelpFields.forEach((f, i) => {
    if (!(f.x0 < f.x1 && f.spacing > 0)) errors.push(`world.kelpFields[${i}]: bad range or spacing`);
    f.arts.forEach((a) => artKey(`world.kelpFields[${i}]`, a));
    f.colors.forEach((c) => color(`world.kelpFields[${i}].colors`, c));
  });
  w.corals.forEach((c, i) => {
    artKey(`world.corals[${i}]`, c.art);
    color(`world.corals[${i}].color`, c.color);
    color(`world.corals[${i}].tip`, c.tip);
    if (c.haze !== undefined && !(c.haze >= 0 && c.haze <= 1)) errors.push(`world.corals[${i}]: haze must be between 0 and 1`);
  });
  w.anemones.forEach((a, i) => {
    artKey(`world.anemones[${i}]`, a.art);
    artKey(`world.anemones[${i}]`, `${a.art}-base`);
    color(`world.anemones[${i}].color`, a.color);
    color(`world.anemones[${i}].tip`, a.tip);
    color(`world.anemones[${i}].base`, a.base);
  });
  w.currents.forEach((c, i) => {
    if (c.points.length < 2) errors.push(`world.currents[${i}]: needs at least two points`);
    if (!(c.radius > 0 && c.speed > 0 && c.turtles >= 0)) errors.push(`world.currents[${i}]: radius and speed must be positive`);
    // The stream must run through open water: under the surface and clear of the seabed.
    const g = new Heightfield(w.seabed, w.width, 8);
    for (const [x, y] of c.points) {
      if (y - c.radius < 30 || y + c.radius > g.groundY(x) - 60) errors.push(`world.currents[${i}] "${c.id}": point (${x}, ${y}) is too close to the surface or the seabed`);
    }
  });
  w.tunnels.forEach((tn, i) => {
    const at = `world.tunnels[${i}] "${tn.id}"`;
    if (!tn.points.every((p, k) => k === 0 || p[0] > (tn.points[k - 1] as readonly number[])[0]!)) errors.push(`${at}: x must increase`);
    if (!tn.points.every((p) => p[2] > 0)) errors.push(`${at}: every radius must be positive`);
    for (const col of [tn.rock, tn.rockFar, tn.edge, tn.water, tn.worms, ...tn.crystals]) if (!isHexColor(col)) errors.push(`${at}: bad colour ${col}`);
    if (tn.points.length < 2) return;
    const sand = new Heightfield(w.seabed, w.width, 8);
    const t = new Tunnel(tn);
    // Both ends out in open water in front of their mouths.
    for (const x of [t.x0, t.x1]) {
      if (t.centreAt(x) + t.halfAt(x) > sand.groundY(x) - 10) errors.push(`${at}: its end at x ${x} must be out in the water, clear of the seabed`);
    }
    // Under the water everywhere, and somewhere actually under the ground.
    let under = false;
    for (let x = t.x0; x <= t.x1; x += 50) {
      if (t.centreAt(x) - t.halfAt(x) < 60) errors.push(`${at}: too close to the surface at x ${x}`);
      if (t.centreAt(x) - t.halfAt(x) > sand.groundY(x) + 100) under = true;
    }
    if (!under) errors.push(`${at}: never goes under the ground`);
  });
  w.shoals.forEach((sh, i) => {
    const at = `world.shoals[${i}]`;
    artKey(at, sh.art);
    if (!(sh.x > 0 && sh.x < w.width && sh.hideX > 0 && sh.hideX < w.width)) errors.push(`${at}: it must be inside the world`);
    if (!(sh.count > 0 && sh.count <= 24)) errors.push(`${at}: count must be 1 to 24`);
    if (!(sh.rx > 0 && sh.ry > 0 && sh.scale > 0)) errors.push(`${at}: its spread and scale must be positive`);
    // In open water, and its hiding place within a quick dart.
    if (!(sh.y > 40 && sh.y < sand.groundY(sh.x) - 30)) errors.push(`${at}: it must hover in the water over the seabed`);
    if (Math.hypot(sh.hideX - sh.x, sh.hideY - sh.y) > 500) errors.push(`${at}: its hiding place is too far away`);
  });
  w.rocks.forEach((r, i) => {
    if (!r.outline) return;
    if (r.outline.length < 2 || !r.outline.every((p, k) => p[1] >= 0 && (k === 0 || p[0] > (r.outline?.[k - 1] as readonly [number, number])[0]))) {
      errors.push(`world.rocks[${i}]: its outline needs at least two points, dx ascending, heights not negative`);
    }
  });
  w.stations.forEach((st, i) => {
    if (!(st.x > 0 && st.x < w.width)) errors.push(`world.stations[${i}]: x must be inside the world`);
  });
  w.bells.forEach((b, i) => {
    if (!(b.x > 0 && b.x < w.width)) errors.push(`world.bells[${i}]: x must be inside the world`);
    if (!(b.y > 0)) errors.push(`world.bells[${i}]: it must hang under the water`);
    if (!(b.scale > 0 && b.radius > 0)) errors.push(`world.bells[${i}]: scale and radius must be positive`);
  });
  w.vents.forEach((v, i) => {
    if (!(v.x > 0 && v.x < w.width)) errors.push(`world.vents[${i}]: x must be inside the world`);
    if (v.color !== undefined) color(`world.vents[${i}].color`, v.color);
    if (v.mouth !== undefined && !(v.mouth >= 0)) errors.push(`world.vents[${i}]: mouth must not be negative`);
    if (!(v.height > 0 && v.width > 0 && v.scale > 0)) errors.push(`world.vents[${i}]: height, width and scale must be positive`);
  });
  w.props.forEach((p, i) => {
    artKey(`world.props[${i}]`, p.art);
    color(`world.props[${i}].color`, p.color);
    color(`world.props[${i}].color2`, p.color2);
    if (p.haze !== undefined && !(p.haze >= 0 && p.haze <= 1)) errors.push(`world.props[${i}]: haze must be between 0 and 1`);
  });
  w.far.forEach((f, i) => {
    artKey(`world.far[${i}]`, f.art);
    if (!(f.shade > 0 && f.shade <= 2)) errors.push(`world.far[${i}]: shade must be in (0, 2]`);
    if (!(f.parallax > 0 && f.parallax < 1)) errors.push(`world.far[${i}]: parallax must be between 0 and 1`);
  });
  w.far.forEach((f, i) => {
    if (f.glow) {
      color(`world.far[${i}].glow.color`, f.glow.color);
      if (!(f.glow.radius > 0 && f.glow.intensity >= 0 && f.glow.intensity <= 1 && f.glow.halo >= 0 && f.glow.halo <= 1)) errors.push(`world.far[${i}].glow: radius > 0, intensity and halo 0..1`);
    }
    if (f.swim && !(f.swim.range >= 0 && f.swim.speed > 0)) errors.push(`world.far[${i}].swim: range >= 0 and speed > 0`);
  });
  color('world.darkness.night', w.darkness.night);
  if (!(w.darkness.from >= 0 && w.darkness.from < w.darkness.full)) errors.push('world.darkness: from must be less than full');
  w.darkAreas.forEach((a, i) => {
    color(`world.darkAreas[${i}].color`, a.color);
    if (!(a.rx > 0 && a.ry > 0)) errors.push(`world.darkAreas[${i}]: rx and ry must be positive`);
  });
  w.glows.forEach((g, i) => {
    color(`world.glows[${i}].color`, g.color);
    if (g.art !== undefined) artKey(`world.glows[${i}]`, g.art);
    if (!(g.radius > 0 && g.intensity >= 0 && g.intensity <= 1 && g.halo >= 0 && g.halo <= 1)) errors.push(`world.glows[${i}]: radius > 0, intensity and halo 0..1`);
  });
  w.finds.forEach((f, i) => {
    findArt(`world.finds[${i}]`, f);
    color(`world.finds[${i}].glow`, f.glow);
    if (!(f.radius > 0 && f.scale > 0)) errors.push(`world.finds[${i}]: radius and scale must be positive`);
  });
  w.charms.forEach((c, i) => {
    artKey(`world.charms[${i}]`, c.art);
    color(`world.charms[${i}].glow`, c.glow);
    if (!(c.radius > 0 && c.scale > 0)) errors.push(`world.charms[${i}]: radius and scale must be positive`);
  });
  validateCave(w, artKey, color, findArt, errors);
  w.foreground.forEach((f, i) => {
    artKey(`world.foreground[${i}]`, f.art);
    color(`world.foreground[${i}].color`, f.color);
  });
  for (const p of w.dock.posts) if (p < w.dock.x0 || p > w.dock.x1) errors.push(`world.dock: post at ${p} is off the deck`);
  artKey('world.dock.shore', w.dock.shore.art);
  w.sky.islands.forEach((s, i) => artKey(`world.sky.islands[${i}]`, s.art));
  w.sky.colors.forEach((c) => color('world.sky.colors', c));
  if (w.entry.x < w.swimBounds.left || w.entry.x > w.swimBounds.right) errors.push('world.entry is outside swimBounds');
}

/** The caves: every picture and colour exists, things start in the water, and the way in and out leads into water. */
function validateCave(w: WorldDef, artKey: (at: string, key: string) => void, color: (at: string, c: string) => void, findArt: (at: string, f: FindDef) => void, errors: string[]): void {
  const c = w.cave;
  if (!(c.x0 > w.width)) errors.push('world.cave: must lie beyond the end of the sea');
  const shape = new CaveShape(c);
  const wet = (at: string, x: number, y: number, room = 20): void => {
    if (!(shape.rockAt(x, y) > room)) errors.push(`world.cave.${at}: (${Math.round(x)}, ${Math.round(y)}) is in the rock`);
  };
  c.rooms.forEach((r) => {
    wet(`rooms.${r.id}`, r.x, r.y, 150);
    for (const [k, v] of Object.entries(r.look)) color(`world.cave.rooms.${r.id}.look.${k}`, v);
  });
  c.decor.forEach((d, i) => {
    artKey(`world.cave.decor[${i}]`, d.art);
    for (const v of [d.color, d.color2, d.glow?.color]) if (v !== undefined) color(`world.cave.decor[${i}]`, v);
    if (!(d.scale > 0)) errors.push(`world.cave.decor[${i}]: scale must be positive`);
  });
  c.paintings.forEach((p, i) => {
    color(`world.cave.paintings[${i}].color`, p.color);
    wet(`paintings[${i}]`, p.x, p.y);
  });
  c.finds.forEach((f, i) => {
    findArt(`world.cave.finds[${i}]`, f);
    wet(`finds[${i}]`, f.x, f.y as number);
  });
  c.burrows.forEach((b) => {
    wet(`burrows.${b.id}.hole`, b.hole.x, b.hole.y, 60);
    for (const p of [b.points[0], b.points[b.points.length - 1]]) if (p) wet(`burrows.${b.id}`, p[0], p[1], 60);
    artKey(`world.cave.burrows.${b.id}`, b.gift.art);
    if (b.gift.wear) artKey(`world.cave.burrows.${b.id}`, b.gift.wear.art);
  });
  c.seeds.forEach((s, i) => {
    wet(`seeds[${i}]`, s.x, s.y);
    color(`world.cave.seeds[${i}]`, s.color);
  });
  c.beds.forEach((b, i) => {
    wet(`beds[${i}]`, b.x, b.y);
    artKey(`world.cave.beds[${i}]`, b.art);
    color(`world.cave.beds[${i}]`, b.color);
    color(`world.cave.beds[${i}]`, b.color2);
  });
  if (c.beds.filter((b) => !b.golden).length !== c.seeds.length || c.beds.filter((b) => b.golden).length !== 1) errors.push('world.cave.beds: one bed for each seed and one for the golden seed');
  if (!c.rooms.some((r) => r.id === c.dark)) errors.push(`world.cave.dark: unknown room "${c.dark}"`);
  color('world.cave.shadow.color', c.shadow.color);
  color('world.cave.shadow.wall', c.shadow.wall);
  wet('key', c.key.x, c.key.y);
  wet('door', c.door.x, c.door.y, 100);
  wet('entrance.to', c.entrance.toX, c.entrance.toY, 100);
}
