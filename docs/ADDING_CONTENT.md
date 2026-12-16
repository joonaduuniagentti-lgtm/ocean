# Adding content

New creatures, decorations and areas are data plus art. Engine code never checks a species or zone by id. After any change run:

```
npm run check:content   # validates species, world and strings (also part of npm test)
npm run dev             # then open /?debug=1&start=sea&x=<x>&depth=<metres> to look at the spot
npm run shots           # optional: screenshots of the key scenes in shots/
```

## Art conventions

Art is SVG in `art/`. The frame name is the path without `.svg` (`art/creatures/small-fish/body.svg` → `creatures/small-fish/body`). `npm run art` (run automatically by `dev` and `build`) packs everything into the texture atlas.

- **Units**: world units, 90 per metre. The big sister is about 220 units long; nothing important should be smaller than about 28 units.
- **Pivot**: the SVG's user-space point (0, 0) is the frame's pivot. Put it where the thing attaches: the base of a plant or rock (resting on the seabed at y = 0), the centre of a fish's body, the root of a tail. The `viewBox` only has to contain the drawing; empty borders are trimmed.
- **Colour**:
  - baked colours: draw in final colours; the game only darkens them with depth;
  - one-colour mask: draw in white; the data gives the colour;
  - two-colour mask: add `data-two-tone="1"` to the `<svg>` element and draw the main colour in black and the second colour (tips, highlights, dots) in white, greys mixing the two. The build makes `<name>` and `<name>.hi` masks; the data gives both colours. Use `data-two-tone="strip"` for art bent along a strip (kelp, hair).
- **Strips** (kelp, hair, limbs) are drawn horizontally: the start (kelp base, hair root) at x = 0, running along +x, centred on y = 0. The game bends them along a curve.
- **Optional attributes** on `<svg>`: `data-scale="0.5"` rasterises at half density (soft or blurred art), `data-extrude="2"` repeats the edge pixels (tiles and stretched solids).
- Procedural families (kelp, coral, anemone, rocks, far silhouettes, islands) come from `scripts/generate-art.ts`; edit it and run `npx tsx scripts/generate-art.ts` rather than editing those files.

## A new species

1. **Art**: `art/creatures/<name>/body.svg`, facing right, body centre at (0, 0); optionally `tail.svg` with its root at (0, 0). Baked colours are fine.
2. **Strings**: add `species.<id>.name` and `species.<id>.hint` (where to find it) to `src/data/strings.fi.ts`.
3. **Data**: create `src/data/species/<id>.ts` and add it to the list in `src/data/species/index.ts`:

```ts
import type { SpeciesDef } from '../../core/content/schema.ts';

export const smallFish: SpeciesDef = {
  id: 'smallFish',                         // camelCase, unique; also the fish book key
  name: 'species.smallFish.name',
  hint: 'species.smallFish.hint',
  art: {
    body: 'creatures/small-fish/body',
    tail: 'creatures/small-fish/tail',     // optional, wiggles separately
    tailX: -13,                            // where the tail joins the body
    length: 40,                            // body length in units (at least 28)
    scale: [0.85, 1.1],                    // random size per member
  },
  habitat: {
    zones: ['shallows', 'reef', 'kelp', 'openWater'],  // zone ids from world.ts
    depth: [1, 20],                        // metres
    groups: 10,                            // separate groups in the whole sea
    perGroup: [10, 16],                    // members per group
    placement: 'water',                    // 'water' | 'seabed' | 'plant' | 'surface'
    spread: 170,                           // start spread around the group centre
  },
  movement: { id: 'school', params: { speed: 80, roamRadius: 320 } },
  // play: { id: 'followSchool', params: { ... } },   // stage 3
};
```

4. **Movement** picks a behaviour by id with parameters. Available now:
   - `school`: keeps together (separation, alignment, cohesion), roams around the group's home, stays between the surface and the seabed and gives the swimmers room. Its parameters, ranges and defaults are listed in `src/entities/behaviours/school.ts`; anything left out uses the default. The validator rejects unknown names and values out of range.
5. **Play** (optional) picks a play by id the same way. The play registry (`src/entities/plays/registry.ts`) is empty until stage 3; a species without `play` simply swims.

The spawner plans the groups from the habitat (spread along the zones' x ranges, at a depth inside both the habitat range and the open water above the seabed). Groups sleep when they are far from the view and their sprites go back to a pool.

### A new kind of movement or play (code)

Only needed when no existing behaviour fits. Write a small module like `src/entities/behaviours/school.ts` implementing `BehaviourDef` (`id`, `params` with min, max, default and a description, `init`, `update`). Keep it free of rendering code and allocation-free in `update`, give it a unit test, and register it in `src/entities/behaviours/registry.ts`. Plays will register the same way in `src/entities/plays/registry.ts`.

## Decorations

All placements are in `src/data/world.ts`. Things on the seabed are placed by x only; the game finds the ground (including rocks) below them.

| List | What | Notes |
| --- | --- | --- |
| `rocks` | rocks and cliffs | `w`/`h` in units, `color` + `highlight`, `collide: true` adds a bump to the seabed collision, `sink` pushes the base into the sand |
| `kelp` | single kelp strands | `height`, `art` (`decor/kelp-a/b/c`), `color` + `midrib`, `layer: 'mid'` (behind the swimmers) or `'front'` |
| `kelpFields` | many strands at once | spread from `x0` to `x1` every `spacing` (± `jitter`), heights, art and colours picked with `seed` |
| `corals` | branching coral | `color` + `tip`, `scale`, `lift` raises it |
| `anemones` | anemones | tentacle `color` + `tip`, `base` colour; they sway and lean away from swimmers |
| `props` | anything else (the wreck, sand light patches) | `y: 'seabed'` or an absolute y, `layer: 'back'` (behind decor) or `'play'` |
| `far` | distant silhouettes (render layer 2) | `shade` < 1 is darker than the water there, > 1 paler; `parallax` 0..1 |
| `foreground` | dark soft plants at the front (render layer 5) | `parallax` > 1 |

To add a new decoration shape, add its SVG under `art/decor/` (pivot at its base), then reference the frame name in one of the lists.

## A new area

1. **Zone**: add an entry to `zones` in `src/data/world.ts`: its rectangle (`x0`, `x1`, `top`, `bottom` in metres), how far it fades into its neighbours (`feather`), its water colour and object tint by depth, light-ray strength and whether the shark may visit. Zones blend smoothly where they meet.
2. **Seabed**: adjust the `seabed` points (x ascending, y in units) and add `ground` colour stops for the new stretch.
3. **Hide zones**: add rectangles, ellipses or polygons to `hideZones` (used by the follower now and by the shark in stage 4).
4. **Decorations and creatures**: place decorations as above; list the zone id in the `habitat.zones` of species that should live there.
5. Validate with `npm run check:content` and look at it with `?start=sea&x=..&depth=..`.

If the world grows wider or deeper, update `width`, `bottom` and `swimBounds`; the camera and collision follow the data.
