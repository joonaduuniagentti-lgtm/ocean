/**
 * Content validator (DESIGN §8): checks species and world data against the schema, the
 * behaviour and play registries, the art in the atlas and the strings. Pure; used by
 * `npm run check:content` and by the unit tests.
 */
import { isHexColor } from '../color.ts';
import type { ParamSpecs, SpeciesDef } from './schema.ts';
import { PLACEMENTS } from './schema.ts';
import type { ColorAtDepth, WorldDef } from '../world/types.ts';
import { UNITS_PER_METRE } from '../world/expand.ts';

export interface ContentInput {
  species: readonly SpeciesDef[];
  world: WorldDef;
  strings: Readonly<Record<string, string>>;
  /** Every atlas frame name (art path without `.svg`). */
  artKeys: ReadonlySet<string>;
  behaviourParams: (id: string) => ParamSpecs | undefined;
  playParams: (id: string) => ParamSpecs | undefined;
}

export function validateContent(input: ContentInput): string[] {
  const errors: string[] = [];
  validateStrings(input.strings, errors);
  validateWorld(input.world, input.artKeys, errors);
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
    if (!(s.art.length >= 28)) errors.push(`${at}: art.length must be at least 28 units (readable on a phone)`);
    if (!(s.art.scale[0] > 0 && s.art.scale[0] <= s.art.scale[1])) errors.push(`${at}: art.scale must be [min, max] > 0`);
    const h = s.habitat;
    if (h.zones.length === 0) errors.push(`${at}: habitat.zones is empty`);
    for (const z of h.zones) if (!zoneIds.has(z)) errors.push(`${at}: unknown zone "${z}"`);
    if (!(h.depth[0] >= 0 && h.depth[0] < h.depth[1] && h.depth[1] <= maxDepth)) {
      errors.push(`${at}: habitat.depth must be increasing within 0..${maxDepth} m`);
    }
    if (!(Number.isInteger(h.groups) && h.groups >= 1)) errors.push(`${at}: habitat.groups must be a positive integer`);
    if (!(h.perGroup[0] >= 1 && h.perGroup[0] <= h.perGroup[1])) errors.push(`${at}: habitat.perGroup must be [min, max] >= 1`);
    if (!PLACEMENTS.includes(h.placement)) errors.push(`${at}: unknown placement "${h.placement}"`);
    if (!(h.spread >= 0)) errors.push(`${at}: habitat.spread must be >= 0`);
    const moveSpecs = input.behaviourParams(s.movement.id);
    if (!moveSpecs) errors.push(`${at}: unknown movement behaviour "${s.movement.id}"`);
    else checkParams(`${at}.movement`, moveSpecs, s.movement.params, errors);
    if (s.play) {
      const playSpecs = input.playParams(s.play.id);
      if (!playSpecs) errors.push(`${at}: unknown play "${s.play.id}"`);
      else checkParams(`${at}.play`, playSpecs, s.play.params, errors);
    }
    if (s.glow && (!isHexColor(s.glow.color) || !(s.glow.radius > 0))) errors.push(`${at}: glow needs a colour and a radius`);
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
  w.rocks.forEach((r, i) => {
    artKey(`world.rocks[${i}]`, r.art);
    color(`world.rocks[${i}].color`, r.color);
    color(`world.rocks[${i}].highlight`, r.highlight);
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
  });
  w.anemones.forEach((a, i) => {
    artKey(`world.anemones[${i}]`, a.art);
    artKey(`world.anemones[${i}]`, `${a.art}-base`);
    color(`world.anemones[${i}].color`, a.color);
    color(`world.anemones[${i}].tip`, a.tip);
    color(`world.anemones[${i}].base`, a.base);
  });
  w.props.forEach((p, i) => {
    artKey(`world.props[${i}]`, p.art);
    color(`world.props[${i}].color`, p.color);
    color(`world.props[${i}].color2`, p.color2);
  });
  w.far.forEach((f, i) => {
    artKey(`world.far[${i}]`, f.art);
    if (!(f.shade > 0 && f.shade <= 2)) errors.push(`world.far[${i}]: shade must be in (0, 2]`);
    if (!(f.parallax > 0 && f.parallax < 1)) errors.push(`world.far[${i}]: parallax must be between 0 and 1`);
  });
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
