# Adding content

New creatures, decorations and areas are data plus art. Engine code never checks a species or zone by id (a unit test enforces it). After any change run:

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
  - one-colour mask: draw in white (light greys for shading); the data gives the colour;
  - two-colour mask: add `data-two-tone="1"` to the `<svg>` element and draw the main colour in black and the second colour (tips, highlights, dots) in white, greys mixing the two. The build makes `<name>` and `<name>.hi` masks; the data gives both colours. Use `data-two-tone="strip"` for art bent along a strip (kelp, hair).
- **Strips** (kelp, hair, limbs) are drawn horizontally: the start (kelp base, hair root) at x = 0, running along +x, centred on y = 0. The game bends them along a curve.
- **Optional attributes** on `<svg>`: `data-scale="0.5"` rasterises at half density (soft or blurred art), `data-scale="2"` at double density (small creatures, so their fish book portrait stays crisp), `data-extrude="2"` repeats the edge pixels (tiles and stretched solids).
- Procedural families (kelp, coral, anemone, rocks, far silhouettes, islands) come from `scripts/generate-art.ts`; edit it and run `npx tsx scripts/generate-art.ts` rather than editing those files.

## A new species

A species is **art + strings + one data entry**. Nothing else: the spawner, the fish book (card, portrait, silhouette, stars), meeting, taps, friends greeting the sisters, depth tint and the content check all work from the entry.

### 1. Art

`art/creatures/<name>/body.svg`, facing **right**, drawn in its own colours (or as a white mask, see `color` below). Pivot:

- swimmers (`water`, `surface`, `plant`, `tunnel` placements): the centre of the body;
- seabed creatures (`seabed` placement): the middle of the base, where it touches the sand.

Draw cute and readable (see `docs/VISUAL_GUIDE.md`): no outlines, one highlight stroke, dot eyes with a white glint, a small smile, pink cheeks. Small creatures (under about 100 units) get `data-scale="2"`.

Parts that move on their own are separate files with the pivot at their joint: a tail at its root, a claw at its shoulder, a shell lid at its hinge, a pearl at its centre, the eyes of a camouflaged creature at their centre.

### 2. Strings

Add `species.<id>.name` (the fish book title) and `species.<id>.hint` (where to find it; shown under the silhouette until it is met) to `src/data/strings.fi.ts`.

### 3. Data

Create `src/data/species/<id>.ts` and add it to the list in `src/data/species/index.ts` (the list order is the fish book order). The crab, annotated:

```ts
import type { SpeciesDef } from '../../core/content/schema.ts';

export const crab: SpeciesDef = {
  id: 'crab',                                  // camelCase, unique; also the fish book key
  name: 'species.crab.name',
  hint: 'species.crab.hint',
  art: {
    body: 'creatures/crab/body',
    parts: [                                   // drawn with the body, in this order
      { frame: 'creatures/crab/claw', x: -18, y: -29, motion: 'wave', amp: 0.55, mirror: true, behind: true },
      { frame: 'creatures/crab/claw', x: 18, y: -29, motion: 'wave', amp: 0.55, offset: 1.4, behind: true },
    ],
    pose: 'flat',                              // how the body turns (below)
    length: 90,                                // body length in units: tap area, meeting distance
    scale: [0.9, 1.1],                         // random size per member
  },
  habitat: {
    zones: ['shallows', 'reef'],               // zone ids from world.ts
    depth: [2.5, 12],                          // metres
    groups: 6,                                 // separate groups in the whole sea
    perGroup: [1, 1],                          // members per group
    placement: 'seabed',                       // 'water' | 'seabed' | 'plant' | 'surface' | 'tunnel' | 'cave'
    spread: 0,                                 // how far members start from the group centre
  },
  movement: { id: 'sitter', params: { crawlSpeed: 45, crawlRange: 90, pause: 2.5, sink: 3 } },
  play: { id: 'tapTrick', params: { duration: 1.3, wave: 1, scuttle: 150, dig: 36, hideTime: 1.6 } },
};
```

All fields (`src/core/content/schema.ts` is the reference):

| Field | Meaning |
| --- | --- |
| `art.body` | Atlas key of the body. |
| `art.tail`, `art.tailX` | Shorthand for a `tail` part joined at `tailX` along the body. |
| `art.parts` | Extra parts: `frame`, joint `x`/`y` in body units, `motion` (below), optional `amp` (swing in radians), `offset` (phase), `angle` (rest angle), `behind` (drawn behind the body), `mirror` (flipped copy, e.g. the other claw; its motion mirrors too), `showAt` (a `show` part appears only once the play is this far along, 0..1). |
| `art.pose` | `swim` (default: nose along the travel direction, never upside down), `side` (mirrored left/right with a turn, tilted a little: turtles, pufferfish), `upright` (mirrored left/right, stays upright: seahorse, octopus), `flat` (never mirrored, follows the seabed slope: crabs, starfish, clams). |
| `art.color` | The body and parts are white masks filled with this colour. Needed for camouflage (`hider`), which blends the colour toward the ground. |
| `art.palette` | Instead of `art.color`: a list of mask colours; members take them in turn (jellyfish in three colours). |
| `art.length`, `art.scale` | Size. `length` must be at least 28. |
| `habitat.zones`, `depth`, `groups`, `perGroup`, `spread` | Where and how many. The check fails if the habitat fits nowhere in the world. |
| `habitat.placement` | `water`: groups spread along the zones in open water. `surface`: the same, kept near the top. `seabed`: on the ground, at spots inside the depth range, kept apart from other species' seabed spots. `plant`: on world decorations of kind `habitat.plant` (`anemone`, `kelp`, `coral`, `vent`, `station`: a cleaning station on top of a reef, world `stations`) inside the zones. `tunnel`: spread along the world's tunnels, inside the passage (the zones still have to exist; use `cave`). Swimming behaviours keep to the passage by themselves (`ctx.floorAt`, `ctx.ceilingAt`). |
| `habitat.caves` | Optional `{ rooms, groups }`: groups living in the caves' rooms too, one room after another (room ids in `src/data/caves.ts`). With `placement: 'cave'` the species lives only there (`zones` empty, `groups` 0). |
| `movement` | Behaviour id and parameters (catalogue below). Anything left out uses the default; unknown names and values out of range fail the check. |
| `play` | Optional play id and parameters (catalogue below). A species without a play just swims (taps still make it wiggle). |
| `glow` | Light in dark water (below). |
| `guard` | `{ radius }`: sisters this close to a member are safe from the shark, and the shark keeps away from it (dolphins). |
| `signals` | `false`: does not swim over to answer the sisters' hand signals. Mobile species that are not placed on the `seabed` answer by default (come, go away, shall we play?) with no extra data; set this for something so big it would fill the screen (the whale). |

**Glow** (`glow`): `{ color?, radius, intensity?, halo?, body?, x?, y? }`. In twilight and dark water the creature adds a light of `radius` units that brightens its surroundings by `intensity` (0..1, default 0.55) and a visible halo of opacity `halo` (default 0.35), shining from (`x`, `y`) in body units. Without `color` it glows in the member's own mask colour. `body: true` lights the whole body so it shows its own colours in the dark (jellyfish); otherwise only the spot shines and the body stays a silhouette until a headlamp beam reaches it (lantern fish). While a creature plays (`act`), its glow brightens. In daylight a glow does nothing, so it costs nothing there.

**Light and plays**: every sister's headlamp is in the context (`lamp` 0..1, `lampX/Y`, unit direction `lampDX/DY`, reach `lampRange`, `lampCos` of half its opening); `inBeam()` in `src/core/light.ts` tests a point. A play can push a sister away with `ctx.bounce(i, vx, vy)` (a trampoline) and make music with `ctx.fx.note(x, y, semitone)`: the audio system plays the note (semitones above its base note), so a species' sound is data too.

Part motions: `tail` swings with the swim cycle; `fin` flaps gently; `wave` waves a little at rest and strongly while the creature plays; `open` turns by `amp` as the play opens it (a lid); `show` is only visible while the creature plays, popping in (a pearl, spikes); `eyes` stays uncamouflaged on top and blinks; `none` is static. The play drives them through the creature's `act` channel (0..1).

### 4. Check and look

`npm run check:content`, then find a member with `?start=sea&x=..&depth=..` (the hint and zones tell you where), or use the test hooks in a dev build: `__ocean.visit('<id>')` puts the sisters next to one, `__ocean.tapCreature(i)` taps it.

### The species, all built from the same parts

| Species | Placement | Pose, parts | Movement | Play (main params) |
| --- | --- | --- | --- | --- |
| `smallFish` | water | swim, tail | `school` | `followSchool` (calm 230, scatter 300; up to 18 swirl round the lead for about 12 s, then peel off) |
| `crab` | seabed | flat, two mirrored `wave` claws | `sitter` (crawls) | `tapTrick` (wave, scuttle 150, dig 36) |
| `starfish` | seabed | flat, one `wave` arm | `sitter` | `tapTrick` (wave, spin 1, hop 56) |
| `clam` | seabed | flat, `open` lid, `show` pearl | `sitter` | `waitOpen` (wait 1.4 s) |
| `clownfish` | plant: anemone | swim, tail, `fin` | `wander` (tiny radius) | `peekFollow` |
| `pufferfish` | water | side, tail, `fin`, `show` spikes | `wander` | `puffBall` (size 1.75) |
| `turtle` | water | side, three `fin` flippers | `patrol` | `ride` (pace 2.4) |
| `seahorse` | plant: kelp | upright, `fin` | `wander` | `shyFollow` |
| `octopus` | seabed | upright, mask `color`, `eyes` | `hider` | `hideSeek` |
| `dolphin` | surface | swim, tail, `fin`; `guard` 520 | `patrol` (leaps) | `ride` (pace 2.3, leaps) |
| `jellyfish` | water | upright, `fin` tentacles, `palette`; `glow` with `body` | `drifter` | `bounceGlow` (bounce 0: rings its own pentatonic note and drifts aside, nudge 90) |
| `lanternFish` | water | swim, tail; `glow` spot at (4, 4.6) | `school` | `lightAttract` (gathers at 55 % of the beam) |
| `hermitCrab` | seabed | flat, a `wave` claw behind | `sitter` (crawls) | `tapTrick` (wave, hop 30) |
| `blueFish` | water | swim, tail | `school` | `followSchool` (up to 16 follow for about 11 s) |
| `stingray` | seabed | flat, camouflaged, `eyes`, tail | `hider` | `hideSeek` (jets off when found) |
| `butterflyfish` | water | side | `wander` | `shyFollow` (keeps 120 away) |
| `nudibranch` | seabed | flat, `wave` frills | `sitter` (very slow) | `tapTrick` (waves its frills) |
| `lobster` | seabed | flat, a `wave` claw | `sitter` (crawls) | `tapTrick` (snaps, scuttles 170 backwards) |
| `gardenEel` | seabed | upright, `wave` top | `sitter` | `tapTrick` (dig 95: ducks into the sand) |
| `whale` | water (12–21 m) | side, tail, fins | `patrol` (slow, wide) | `ride` (pace 2.2, both sisters on its back) |
| `flounder` | seabed | flat, camouflaged, `eyes` | `hider` | `hideSeek` |
| `angelfish` | water | side, tail | `wander` | `shyFollow` |
| `parrotfish` | water | swim, tail | `wander` | `tapTrick` (spin, hop) |
| `boxfish` | water | side, tail | `wander` | `tapTrick` (spin, hop) |
| `morayEel` | seabed | flat, camouflaged, `eyes` | `hider` | `hideSeek` |
| `tuna` | water | swim, tail | `school` (fast) | `followSchool` (bigger, wider school) |
| `sunfish` | water | side, `fin` top and bottom | `wander` (slow) | `tapTrick` (slow somersault) |
| `mantaRay` | water | side, two `fin` wings | `patrol` | `ride` |
| `squid` | water | swim, tail (arms) | `school` | `followSchool` |
| `anglerfish` | water | side, `wave` lure; `glow` at the lure | `wander` | `tapTrick` (waggles, hops) |
| `seaUrchin` | seabed | flat | `sitter` | `tapTrick` (rolls) |
| `shrimp` | seabed | flat, `wave` antennae | `sitter` (crawls) | `tapTrick` (flicks backwards) |
| `lionfish` | water | side, tail, `fin` fans | `wander` | `shyFollow` |
| `cuttlefish` | water | side, `wave` arms | `wander` | `shyFollow` |
| `tubeWorm` | plant `vent` | flat | `sitter` | `tapTrick` (pulls in: dig 60) |
| `yetiCrab` | plant `vent` | flat, two `wave` claws | `sitter` (crawls) | `tapTrick` (waves, hops) |
| `penguin` | surface (polar) | swim, `tail` feet, `fin` flipper | `patrol` (fast, leaps) | `tapTrick` (spin) |
| `seal` | water (polar) | side, tail, flipper | `patrol` | `ride` |
| `krill` | water (polar) | swim, tail | `school` | `followSchool` |
| `icefish` | water (polar) | side, tail | `wander` | `shyFollow` |
| `moonJelly` | water, `time: 'night'` | upright, `fin` tentacles; palette, body glow | `drifter` | `bounceGlow` (rings its note) |
| `flashlightFish` | water, `time: 'night'` | swim, tail; `glow` at the cheek | `school` | `lightAttract` |
| `giantClam` | seabed (the clam terrace) | flat, `open` lid | `sitter` | `waitOpen` (breathes 0.42 open, wait 1.6 s); each gives one pearl for the pelican's boat |
| `cleanerShrimp` | plant `station` | side, `wave` antennae | `sitter` (crawls) | `clean` |
| `cleanerWrasse` | plant `station` | swim, tail | `wander` (small radius) | `clean` |
| `beluga` | water (polar, in pods) | swim, tail, `fin` flipper | `patrol` | `tapTrick` (rolls over: spin, hop) |
| `polarCod` | water (polar) | swim, tail | `school` | `followSchool` |
| `lumpfish` | water (polar shallows) | side, tail | `wander` | `tapTrick` (rolls) |
| `seaAngel` | water (polar, down into the dark) | upright, two `fin` wings (one `mirror`); body glow | `drifter` | `shyFollow` |
| `combJelly` | water (the polar abyss) | upright; body glow | `drifter` | `bounceGlow` (rings its note) |
| `seaPig` | seabed (the polar abyss's floor) | side, `wave` feelers; body glow | `sitter` (crawls) | `tapTrick` (hops, waves) |

### What the framework does for every species

- **Spawning and sleeping**: groups are planned from the habitat (`src/core/spawnPlan.ts`), wake near the view and sleep (pooled sprites, no updates) away from it. A group that is busy (a play holds a member, a ride, a greeting) stays awake.
- **Meeting**: a sister within `max(190, 0.8 × length)` units of a member meets the species (first star). Plays marked `meetOnPlay` (hide and seek) only count once found.
- **Taps**: the tap area is `max(52, 0.55 × length)` units around the body's centre (touch targets of at least 90 units across). The play's `tap` handler reacts; if it does not, the creature wiggles, so no tap goes unanswered. A tap closer to a creature than to the follower goes to the creature.
- **Fish book**: one card per entry in `SPECIES`, a portrait drawn from the art at rest, a silhouette with the hint until met, three stars (met, played once, friend after `CREATURES.friendPlays` plays).
- **Friends** greet the sisters when they pass: mobile species swim over and wiggle (hearts), sitters hop and wave in place.
- **Depth and hiding**: creatures take most of the depth tint; `c.behind` draws a member behind the seabed and plants (a clownfish in its anemone, a crab dug into the sand); `c.camo` blends a mask colour toward `c.coverColor`.
- **The shark**: small fish (`school`) dart to their group's cover while it is around; `guard` creatures keep it away.

## Catalogue of behaviours and plays

This section is generated from the code by `npm run docs:catalogue` (run it after changing a module); a unit test checks that every behaviour, play and parameter is listed.

<!-- catalogue:start -->

### Movement behaviours

#### `school`

Schooling fish: keep together, roam around home, give the swimmers room, dart into cover when the shark comes.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `speed` | 80 | 10..400 | cruising speed, units per second |
| `maxSpeed` | 170 | 10..600 | speed when startled or catching up |
| `neighbourRadius` | 80 | 20..300 | how far a member looks for schoolmates |
| `separation` | 30 | 5..200 | distance members keep from each other |
| `separationWeight` | 1.8 | 0..10 | strength of keeping apart |
| `alignmentWeight` | 0.9 | 0..10 | strength of swimming the same way |
| `cohesionWeight` | 0.7 | 0..10 | strength of staying together |
| `homeWeight` | 0.6 | 0..10 | pull toward the roaming target |
| `roamRadius` | 280 | 0..2000 | how far the group roams around its home |
| `roamInterval` | 6 | 0.5..60 | seconds between new roaming targets |
| `avoidRadius` | 130 | 0..400 | room given to the swimmers |
| `avoidWeight` | 2.5 | 0..20 | strength of giving way to the swimmers |
| `edgeMargin` | 70 | 0..300 | distance kept from the surface and the seabed |
| `turnRate` | 3.5 | 0.5..20 | how quickly the velocity follows the desired one, per second |
| `wiggleRate` | 9 | 0..40 | tail beats in radians per second at cruising speed |

#### `wander`

A lone swimmer drifting between spots near its home, bobbing; optionally shy.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `speed` | 45 | 5..400 | cruising speed, units per second |
| `roamRadius` | 160 | 0..1500 | how far it drifts from its home |
| `roamInterval` | 4 | 0.5..60 | seconds between new spots |
| `turnRate` | 2 | 0.5..20 | how quickly the velocity follows the desired one, per second |
| `bob` | 6 | 0..60 | vertical bobbing amplitude in units |
| `bobRate` | 1.4 | 0..10 | bobbing speed, radians per second |
| `shyRadius` | 0 | 0..400 | keeps this far from the swimmers (0 = not shy) |
| `edgeMargin` | 50 | 0..300 | distance kept from the surface and the seabed |
| `wiggleRate` | 7 | 0..40 | tail beats in radians per second |

#### `sitter` (stays put: greets in place)

Rests on the seabed at its spot, following the slope; can crawl a little to and fro.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `crawlSpeed` | 0 | 0..200 | crawling speed in units per second (0 = stays put) |
| `crawlRange` | 0 | 0..600 | how far it crawls from its spot |
| `pause` | 3 | 0..60 | seconds of rest between crawls |
| `sink` | 2 | -40..40 | how deep it sits in the sand, in units |
| `breathe` | 0.03 | 0..0.3 | gentle squash at rest (0 = none) |

#### `patrol`

Swims a route to and fro across its home, turning smoothly; can leap out of the water near the surface.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `speed` | 70 | 5..600 | cruising speed, units per second |
| `range` | 600 | 50..3000 | half the length of the route, along x from home |
| `swing` | 60 | 0..400 | how much it rises and sinks along the route, in units |
| `turnRate` | 0.9 | 0.1..10 | how fast it turns, radians per second |
| `leapInterval` | 0 | 0..120 | seconds between leaps on its own (0 = only when a play asks) |
| `leapSpeed` | 700 | 100..1500 | upward speed of a leap, units per second |
| `edgeMargin` | 90 | 0..400 | distance kept from the surface and the seabed |
| `wiggleRate` | 3 | 0..40 | tail or flipper beats in radians per second |

#### `hider` (stays put: greets in place)

Sits camouflaged on the seabed, breathing and blinking; creeps to another spot now and then.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `camo` | 0.9 | 0..1 | how strongly it blends into the ground (1 = fully) |
| `spotRange` | 260 | 0..1200 | how far from home its hiding spots are |
| `creepInterval` | 25 | 0..300 | seconds between creeping to a new spot on its own (0 = never) |
| `creepSpeed` | 30 | 5..200 | creeping speed, units per second |
| `sink` | 4 | -40..40 | how deep it sits in the sand, in units |
| `blinkInterval` | 2.6 | 0.5..20 | seconds between blinks |

#### `drifter`

Floats with slow pulses, rising and sinking around its home (jellyfish).

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `pulseRate` | 0.5 | 0.05..4 | pulses per second |
| `pulsePush` | 60 | 0..300 | upward speed of a pulse, units per second |
| `sinkSpeed` | 14 | 0..100 | sinking speed between pulses |
| `roamRadius` | 220 | 0..1500 | how far it drifts from home |
| `drift` | 10 | 0..100 | sideways drift speed |
| `floorGap` | 110 | 20..600 | distance kept above the seabed (it rises gently when lower) |

### Plays

#### `followSchool` — swim calmly through the school

Members join a little school swirling round the leading sister when the sisters swim calmly through; rushing scatters them.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `joinRadius` | 110 | 20..400 | how close a sister must pass for a member to join |
| `calmSpeed` | 230 | 0..600 | members join when the sister is at most this fast |
| `scatterSpeed` | 300 | 0..900 | members scatter when the sister passes faster than this |
| `dashSpeed` | 430 | 0..1200 | the line breaks up when the lead goes faster than this (a dash) |
| `maxFollowers` | 16 | 1..64 | most fish following at once (all species together) |
| `followTime` | 7 | 1..120 | seconds a member follows before it swims on (varies a little per fish) |
| `rejoinAfter` | 20 | 0..300 | seconds before a member that has followed may join again |
| `flockRadius` | 120 | 30..400 | radius of the following school with eight fish in it (grows with more) |
| `trail` | 70 | 0..400 | how far behind her middle the school swirls |
| `swirl` | 0.35 | 0..3 | how fast the school turns round its middle (radians per second) |
| `followSpeed` | 440 | 50..1000 | top speed while following |
| `playCount` | 5 | 1..64 | number of followers that counts as played |
| `loseDistance` | 900 | 100..4000 | a member gives up when it falls this far behind |
| `scatterTime` | 0.9 | 0.1..5 | seconds a scattered member darts away before regrouping |

#### `tapTrick` — tap it

A short trick when tapped: wave, spin, hop, scuttle sideways and dig into the sand.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `reach` | 0 | 0..3000 | a sister must be this close (0 = anywhere on screen) |
| `duration` | 1.2 | 0.2..6 | seconds of the trick |
| `wave` | 1 | 0..1 | how hard its `wave` parts swing |
| `spin` | 0 | -4..4 | full turns (negative turns the other way) |
| `hop` | 0 | 0..200 | hop height in units |
| `scuttle` | 0 | 0..600 | distance it scuttles sideways, away from the sisters |
| `dig` | 0 | 0..100 | how deep it digs into the sand at the end (0 = no digging) |
| `hideTime` | 1.5 | 0..10 | seconds it stays dug in |
| `cooldown` | 0.4 | 0..10 | seconds before it can do the trick again |

#### `waitOpen` — wait still next to it

Opens up and shows its treasure when a sister waits still beside it.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `radius` | 170 | 30..600 | how close the sister must wait |
| `stillSpeed` | 45 | 0..200 | counts as still below this speed |
| `waitTime` | 1.4 | 0.2..10 | seconds of waiting before it opens |
| `openTime` | 4 | 0.5..30 | seconds it stays open |
| `fastSpeed` | 260 | 50..1000 | a sister faster than this close by makes it shut |
| `cooldown` | 2 | 0..30 | seconds before it can open again |
| `sparkleY` | -14 | -200..200 | height of the treasure above its pivot, for the sparkle |
| `breathe` | 0 | 0..0.8 | while nobody waits it slowly opens this far and closes again (0 = stays shut) |
| `breatheRate` | 0.12 | 0.02..1 | slow breaths per second |

#### `peekFollow` — wait quietly near its home

Hides in its plant and peeks out; comes out and tags along when a sister waits quietly nearby.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `radius` | 260 | 30..800 | how close the sister must wait |
| `calmSpeed` | 110 | 0..400 | counts as quiet below this speed |
| `waitTime` | 1.2 | 0..10 | seconds of quiet before it comes out |
| `followTime` | 9 | 1..60 | seconds it tags along |
| `peekInterval` | 3 | 0.5..30 | seconds between peeks while hiding |
| `peekHeight` | 30 | 0..120 | how far it rises when peeking |
| `speed` | 190 | 20..800 | swimming speed while out |
| `keep` | 95 | 30..400 | distance from the sister while tagging along |

#### `puffBall` — tap it or bump into it

Puffs up into a ball that both sisters can nudge around; deflates after a while untouched.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `radius` | 26 | 5..200 | body radius in units at normal size (contact distance) |
| `bumpSpeed` | 110 | 0..600 | a sister bumping into it faster than this puffs it up |
| `size` | 1.75 | 1..4 | size when puffed up |
| `puffTime` | 7 | 1..60 | seconds untouched before it deflates |
| `drag` | 0.8 | 0..10 | how quickly the ball slows down, per second |
| `bounce` | 0.6 | 0..1.2 | bounciness against the sisters and the seabed |
| `kick` | 0.55 | 0..3 | how much of a sister's speed goes into a nudge |
| `cooldown` | 1.5 | 0..30 | seconds before it can puff again |

#### `ride` — tap it when a sister is close

Both sisters hold on and ride along; can go fast and leap out of the water.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `reach` | 200 | 30..1000 | how close a sister must be (from the edge of its body) |
| `time` | 14 | 1..120 | seconds of riding before the sisters let go |
| `pace` | 1.6 | 0.2..10 | speed multiplier while ridden |
| `leapInterval` | 0 | 0..60 | seconds between leaps during the ride (0 = none) |
| `holdX` | 0 | -600..600 | where the lead sister's hands hold on, body units along it |
| `holdY` | -30 | -600..600 | ...and across it (negative is the top) |
| `hold2X` | -60 | -600..600 | where the follower's hands hold on |
| `hold2Y` | -24 | -600..600 | ...and across it |
| `cooldown` | 2 | 0..60 | seconds before it can be ridden again |

#### `hideSeek` — tap the blinking eyes

Hide and seek: tap the camouflaged creature to find it; it shows its colours and swims to a new hiding spot. The species only counts as met once found.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `reach` | 0 | 0..3000 | a sister must be this close (0 = anywhere on screen) |
| `revealTime` | 2.2 | 0.3..10 | seconds it stays revealed before swimming off |
| `jetSpeed` | 300 | 50..1000 | speed when swimming to the new spot |
| `spotRange` | 380 | 50..2000 | how far from home the new spot may be |
| `minMove` | 140 | 0..1000 | the new spot is at least this far from the old one |
| `hop` | 34 | 0..200 | height of the happy hop when found |
| `flash` | 1 | 0..1 | how strongly it flashes when found (its `show` parts, a colour ring) |

#### `shyFollow` — swim slowly past; tap it for a flip

Follows a slow sister shyly at a distance and darts home if she rushes; does a flip when tapped.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `radius` | 300 | 30..900 | how close the sister must pass |
| `slowSpeed` | 150 | 0..400 | it follows a sister slower than this |
| `fleeSpeed` | 270 | 0..900 | it darts home when she goes faster than this |
| `keep` | 135 | 20..600 | distance it keeps from her |
| `speed` | 95 | 10..600 | its swimming speed while following |
| `followTime` | 14 | 1..120 | seconds before it goes home on its own |
| `countAfter` | 1.5 | 0..20 | seconds of following that count as played |
| `spin` | 1 | -4..4 | turns in the flip |
| `hop` | 36 | 0..200 | height of the flip |

#### `bounceGlow` — swim onto it

A trampoline: a sister swimming onto it bounces off; it squashes, glows brighter and plays its own note.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `radius` | 34 | 10..300 | body radius in units at scale 1 (where a sister touches it) |
| `bounce` | 560 | 0..1500 | speed the sister bounces off with, units per second (0: she is not bounced, the creature is nudged aside instead) |
| `nudge` | 90 | 0..600 | speed the creature is nudged aside with when touched (units per second) |
| `lift` | 0.35 | 0..1 | extra upward share of the bounce (a trampoline throws up) |
| `cooldown` | 0.45 | 0..5 | seconds before it can bounce the same sister again |
| `glowTime` | 1.3 | 0.2..5 | seconds it glows brighter after a bounce or a tap |
| `squash` | 0.5 | 0..1 | how much it squashes when bounced on |
| `note` | 0 | 0..24 | base note in semitones above the audio base note |
| `scale` | 5 | 1..11 | members get notes from this many steps of a pentatonic scale |
| `countEvery` | 2.5 | 0..60 | bounces closer together than this count as one play |

#### `lightAttract` — point a headlamp at it

Members gather in a headlamp beam and follow it; they drift home when the light leaves them.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `gatherAt` | 0.55 | 0.1..1 | where along the beam they gather (share of its reach) |
| `spread` | 70 | 0..300 | how widely they spread around that spot, in units |
| `speed` | 260 | 20..800 | swimming speed while following the light |
| `linger` | 2.5 | 0..30 | seconds they keep following after leaving the beam |
| `playCount` | 5 | 1..64 | members of a group in the beam together that count as played |
| `cooldown` | 20 | 0..300 | seconds before the same group counts again |

#### `clean` — stop still next to its station

A cleaner: a sister who stops still by its home gets nibbled clean all over and giggles.

| Parameter | Default | Range | What it does |
| --- | --- | --- | --- |
| `radius` | 260 | 50..800 | how close to its home the sister must stop |
| `waitTime` | 0.8 | 0..10 | seconds she must be still |
| `speed` | 170 | 20..600 | how fast it swims to her and back |
| `hopTime` | 0.8 | 0.2..5 | seconds at a spot before the next |
| `cleanTime` | 6 | 1..30 | seconds of cleaning before it goes home |
| `fastSpeed` | 150 | 40..900 | she swims off faster than this: it goes home |
| `cooldown` | 3 | 0..30 | seconds at home before it comes again |

<!-- catalogue:end -->

### A new kind of movement or play (code)

Only needed when no existing module fits; most new species combine existing ones with different parameters.

- **Behaviour**: a module like `src/entities/behaviours/wander.ts` implementing `BehaviourDef`: `id`, `doc`, `params` (each with `min`, `max`, `default`, `doc`), `mobile` (can swim over to greet), `reach(params)` (how far members get from home), `init`, `update`. Register it in `src/entities/behaviours/registry.ts`.
- **Play**: a module like `src/entities/plays/tapTrick.ts` implementing `PlayDef`: `id`, `doc`, `trigger`, `params`, optional `meetOnPlay`, optional `init`, `update`, optional `tap`, and `reset` (a catch or going back to the dock ends every play at once). Register it in `src/entities/plays/registry.ts`.

Rules for both: pure logic, no rendering, no allocations in `update`. They only read the context (`ctx.swimmers` with each sister's position, speed, stillness and body capsule; `ctx.ground`; `ctx.alarm` while the shark is around; `ctx.ride`; `ctx.chain`) and write the creature's state and animation channels (`act`, `size`, `spin`, `lift`, `squash`, `camo`, `blink`, `behind`). A play sets `held` while it moves the creature itself (the behaviour pauses), keeps `mode` at 0 when idle, calls `ctx.played(c)` when its play happens (the fish book star) and may trigger `ctx.fx` effects. Give it a unit test using `tests/helpers/creatures.ts`, then run `npm run docs:catalogue`.

## Decorations

All placements are in `src/data/world.ts` (the warm sea's in `src/data/warmSea.ts`, joined into the same lists). Things on the seabed are placed by x only; the game finds the ground (including rocks) below them.

| List | What | Notes |
| --- | --- | --- |
| `rocks` | rocks and cliffs, and anything built the same way (broken walls, column stumps, standing columns) | `w`/`h` in units, `art` (a two-tone rock-shaped art, pivot at its base), `color` + `highlight`, `collide: true` adds a bump to the seabed collision (leave it off for something the sisters swim in front of, like the city's standing columns), `unseen: true` makes it solid but not drawn (the solid shape of a reef formation, which is drawn as a prop; `art` then names that picture), `outline` gives its solid top as [dx, height] points instead of a rounded mound, `sink` pushes the base into the sand |
| `kelp` | single kelp strands | `height`, `art` (`decor/kelp-a/b/c`), `color` + `midrib`, `layer: 'mid'` (behind the swimmers) or `'front'` |
| `kelpFields` | many strands at once | spread from `x0` to `x1` every `spacing` (± `jitter`), heights, art and colours picked with `seed` |
| `corals` | coral and other reef life: branching, staghorn, brain, pillar, soft coral, tube, plate, fan, table (`decor/coral-*`, `decor/soft-coral`), sponges and sea whips (all two-tone) | `color` + `tip`, `scale`, `lift` raises it (negative sinks it: a coral on a rock's face), `haze` (0..1) blends it toward the water as if further back, `behind: true` draws it behind the rocks, the sand and the formations that `cover` corals, so with its foot sunk (negative `lift`) it grows out of them |
| `anemones` | anemones (plump tentacles with pale bulbs on a short column; drawn by `scripts/generate-art.ts`) | tentacle `color` + `tip`, `base` colour; they sway and lean away from swimmers; `plant: 'anemone'` species live in them. Put them on the sand, not on a reef formation |
| `props` | anything else (the wreck, sand light patches) | `y: 'seabed'` or an absolute y, `layer: 'back'` (behind decor), `'play'` or `'front'` (in front of the swimmers: the wreck's broken planks). Pieces sharing one pivot (`x`, `y`, `angle`, `flip`) line up exactly. With `layer: 'under'`: `cover: true` draws it over the corals growing behind things (an arch or cave with coral along its top); `peek: true` makes it someone peeking out of a window (see Buildings) |
| `shoals` | shoals of very small fish over a reef (not creatures of the fish book) | `art` (a tiny fish facing right, `reef/shoal-a`, `-b`), where it hovers (`x`, `y`) and how far it spreads (`rx`, `ry`), where it hides (`hideX`, `hideY`), `count`, `scale`. When a sister comes close they dart into their hiding place one after another and come out again a moment after she has gone (`SHOAL` in tuning, `src/core/shoal.ts`) |
| `stations` | cleaning stations on reefs | `x` on top of a reef; species with `plant: 'station'` live there (the cleaner shrimps and the cleaner fish) |
| `far` | distant silhouettes (render layer 2) | `shade` < 1 is darker than the water there, > 1 paler; `parallax` 0..1; `baked: true` keeps the art's colours; `swim: { range, speed }` drifts it to and fro; `glow: { x, y, color, radius, intensity, halo }` adds a light (the anglers' lures) |
| `glows` | fixed lights (glowing plants) | `x`, `y` (`'seabed'` + `lift`), `color`, `radius`, `intensity`, `halo`, `pulse` (cycles/s); optional `art` (a white mask in the glow colour, pivot at its base), `scale`, and `lightY` (height of the light on the art); `night: true` lights it only at night (the sunken city's windows) |
| `finds` | something to find (the wreck's chest) | body `art`, `lid` turning by `lidOpen` radians around (`lidX`, `lidY`), `treasure` popping up at `treasureY` and glowing in `glow`; it opens when a sister comes within `radius` and closes a while after they leave |
| `foreground` | dark soft plants at the front (render layer 5) | `parallax` > 1 |
| `vents` | hot springs (and the city's fountain) | `x`, column `height` and `width`, chimney `scale`; the chimney itself is a `props/vent` prop at the same x. The warm column lifts the sisters (`VENT` in tuning). `plant: 'vent'` species live round them. Something else can be the spring: give its `mouth` height (units at scale 1 above the foot) and the column's `color` (the fountain is a `city/fountain` prop) |
| `bells` | bells hanging in the water | `x`, `y` of the point it hangs from, `scale`, and the `radius` within which a sister swimming at least `BELL.minSpeed` pushes it. It swings and rings (`BELL` in tuning), and the fish round the lead come to play |
| `currents` | sea currents (water slides) | `points` the stream flows through in order, `radius` (half its width), `speed`, number of `turtles` riding it. Wrap the points in `meander(points, amplitude, wavelength)` to make the stream wind gently up and down. The content check keeps every point clear of the surface and the seabed |
| `tunnels` | a winding tunnel through the ground | `points`: [x, y, radius] along its middle line, x ascending (the world data builds them with `carveTunnel`: a course, grottos, waves fading in from each mouth, and `linear` for even straight climbs); both ends must be out in open water in front of the mouths, and it must go under the ground somewhere (the content check tests both). Colours: `rock` next to the passage, `rockFar`, the wet `edge`, the passage's `water`, `crystals` from the first mouth to the last, `worms`. `chime: true` makes its crystals sing: closer together, each rings a pentatonic note by its size when a sister's body touches it, and flashes (`CHIME` in tuning). On a slope crystals lean with the rock and sit deeper so their feet stay in it. Everything else (crystals, glow worms, spikes, the mouths' beacons) is placed from it. Species with `placement: 'tunnel'` live in it |

To add a new decoration shape, add its SVG under `art/decor/` (pivot at its base), then reference the frame name in one of the lists.

**Reefs** in the coral valley are whole pictures, not corals placed one by one: each formation in `art/reef/` (`bommie-a`, `-b`, `-c`, `pinnacle`, `ledge`, `patch-a`..`c`) is one drawing of reef rock in terraces with coral grown over it — lit from above, with shade under the table corals and where a coral meets the rock — in its own colours (a baked prop, no `color`). `src/data/reefForms.ts` holds what the game needs to know about each drawing: the width of its rock (`w`), the `outline` of its solid rock as [dx, height] points, and its `shoals` (where small fish hover over a table coral and the thicket they dart into). `REEFS` in `src/data/warmSea.ts` lists where the formations stand (`flip` mirrors one; `front` draws a small patch reef last, over the feet of its neighbours). The builder stands each on the deepest sand under its rock as an `under` prop (the sand covers its foot) and adds one `unseen` solid rock with that outline, so the ground is exactly where the picture's rock is: the sisters swim over the rock and among the coral, and creatures sit on the drawn rock. Walls in an outline are steep ramps (half inside the wall, half outside), so a swimmer is lifted over them smoothly; spans and overhangs (the window of `bommie-c`, its lip) are left out of the outline, like the reef arch: the sisters swim in front of them. A new reef is a line in `REEFS`; a new formation is a drawing plus its entry in `reefForms.ts`. Drawing one: back to front — coral behind the skyline in paler tones, then the rock's blocks from the highest and furthest to the lowest and nearest (each with a light rim on top and its shadow on the block behind), each block followed by the coral standing on it. Every coral's whole foot must be on its block (a flat-footed coral on a sloping surface is turned to stand on it), nothing may be drawn over a hollow, and plate corals have their root inside a wall. Keep to a few species per formation, each in its own colour and repeated (tiers of table coral — wide thin plates on slender feet — a staghorn thicket, one big brain coral, a sea fan), with one or two big ones and the rest small; a coral is at most about as long as a sister. Leave sand channels between some formations for anemones and small coral heads (`reef/head-1`..`13`, `under` props sunk into the sand, leaning with a slope); the reef arch and the cave hill are drawn the same way (`reef/arch`, `reef/cave`), and a hazed skyline of reef stands behind it all (`reef/back-1`, `-2`: the same kind of drawing in two colours).

**Buildings** (the sunken city, `art/city/`) are hazed background props in the `'under'` layer, drawn as two props at the same spot: first `<name>-inside` (a dark room, baked colours) and then the building itself (two-tone stone, with its doors and windows cut out as holes), so the inside shows through the holes; a building with a coloured roof or dome gets a third prop over it with the same pivot (`city/*-roof`, `city/*-dome`, see `ROOFS`). Lit windows and lamps at night are `glows` with `night: true` placed on them. Someone peeking out of a window (`city/peek-*`, baked colours, pivot on the window sill, its body reaching down behind the wall) is a prop with `peek: true` between the inside and the walls (`building(..., { peeks })` puts it there): it rises into view now and then, ducks when a sister rushes close and peeks out at one who waits still (`PEEK` in tuning).

Rocks rest on the deepest ground under their whole width and are drawn behind the seabed, so on a slope their uphill side is buried: make a rock on a slope taller by the drop (the generator in `world.ts` does this) so at least 40 units show uphill. Solid rocks (`collide: true`) get a dark rim; big formations the sisters only swim in front of (arches, caves) are props with `haze` (0..1), which blends them toward the water colour.

### Night-only creatures

`time: 'night'` on a species keeps it away by day; it comes out and fades in when night mode is on. Give it a `glow` so it can be seen in the dark. The fish book marks it with a moon.

### Helping in the sea

`src/data/helping.ts` holds the turtle granny's quest (where she sits, her lost things, their pictures and where she wears them), the pelican's boat quest (the boat at the surface; its five pearls are `hidden` until a giant clam opens for a sister and gives one (`from`: the species and how far above it the pearl comes out); `oneAtATime` lets a sister carry only one of them at a time; each brought back is strung on the boat's rope; `done` lists what appears when all are back (the sail rising), where the owner then `roam`s and its `dive` for a fish (the poses to fly, plunge and sit with the fish, the fish and where the beak holds it; the path is `PELICAN_DIVE` in tuning); `bubbleX` moves the speech bubble to the side), the lost babies (where they wait, their mother, pictures of both) and the hide-and-seek octopus (its spots in order and how well it blends in at each). Pictures are lists of atlas frames with offsets, so existing creature art can be reused (the mother turtle is the turtle species' art at a bigger size). Add another quest or another family by adding an entry; no engine code is needed.

### The magic shell

`world.charms` holds magic shells (`CharmDef`: where it stands, its art, the height and radius of what is touched, its glow). Touching one turns both sisters into mermaids and touching it again turns them back (`src/core/magic.ts`; it must be left before it works again). The tails' colours are in `src/data/characters.ts`, the feel in `MERMAID` and `CHARM_FX` in tuning.

### The developer menu

`src/data/devPlaces.ts` lists the places the developer menu (a 4 second hold on the pause button) can jump to, in world order: an `id`, a `label` key in `strings.fi.ts`, `x` and `depth` in metres. Add a line or two for a new area.

### The caves

`src/data/caves.ts` describes the caves behind the reef's cave mouth (`CaveDef` in `src/core/world/types.ts`); no engine code is needed to change them:

- `rooms` (ellipses, with a flat `floor`), `passages` (points with a radius, at least about 200) and `solids` (rock standing in the rooms) are melted into one shape (`src/core/cave.ts`). It is both the collision and the drawing, so what looks solid is solid. Passages may branch and cross. `npm test` swims a sister along every passage both ways.
- Each room has a `look`: its colours and its `light` (darker than about half and the headlamps come on). Looks blend into each other by distance.
- `decor` stands on the floor or hangs from the roof found from a point in the water (`x`, `y`, `on`). `haze` puts it on the walls further back. `scatter()` places many. Things on rock too steep to stand on are left out (`CaveLayer.left` lists them). `glow` lights it, `chime` makes a crystal sing, `wakes` lights a plant as a sister passes. Dripstone without a `color` takes the colour of its wall; columns stretch from floor to roof.
- `paintings` place line drawings from `src/data/cavePaintings.ts` (short path strings, `src/core/linePath.ts`), `stars` the glow worms (or a painting drawn in them), `shafts` the sunbeams, `finds` the opening chests, `heaps` the coins.
- A find (`FindDef`, here and in the sea) opens either by a `lid` that turns or by changing into its `openArt`; `rays` bursts light behind it and `closeAfter` keeps it open longer. Decor with `front` is drawn before the chests.
- `seeds` float in the water until a sister takes them; `beds` stand on the floor of the room named by `dark`, one for each seed and one `golden`. A bed's `art` is the plant that grows there (`color` its stem, `color2` its flower).
- `shadow` is the bright wall: the middle and size of the light, the unlit `wall` colour the shadows have, and `grow`, how much bigger than the swimmer a shadow is. Give its room a look with one water colour.
- `burrows` are the fox's tunnels: `hole` a point above the floor where the mouth stands, `points` the tunnel itself (radius about 110–190, away from the rooms, so only the fox gets there), `pockets` side branches with extra pearls, and `gift` what waits at the end. With `wear` the fox puts it on, `x`, `y` from its head's joint; without it the gift is the golden seed. `areas` give the tunnels their colours. `npm test` steers a fox through every burrow.
- `key`, `door`, `entrance` and `exit` are the places of the key, the door and the two gates.

### Light and darkness

Night mode adds to this (see `NIGHT` in tuning): a darkness floor that is moonlit near the surface and full from 12 m, a moonlit colour above the surface, and the night sky.

`darkness: { from, full, night }` sets how objects darken with depth: untouched above `from` metres, multiplied by the `night` colour below `full`. The water colours in `zones` stay exactly as written (the light pass compensates), so zone tint ramps below the twilight only shift hue and saturation; the darkness itself comes from the light pass, and inside a headlamp beam things show those tinted colours. `darkAreas` (ellipses with `angle` and a multiply `color`) are darker places such as the wreck's hold; headlamps switch on inside them whatever the depth. A dark area with `behind: true` is only dark behind the sisters (the reef's cave mouth): the headlamps stay off in front of it.

## A new area

1. **Zone**: add an entry to `zones` in `src/data/world.ts`: its rectangle (`x0`, `x1`, `top`, `bottom` in metres), how far it fades into its neighbours (`feather`), its water colour and object tint by depth, light-ray strength and whether the shark may visit (`shark`).
2. **Seabed**: adjust the `seabed` points (x ascending, y in units) and add `ground` colour stops for the new stretch.
3. **Hide zones**: add rectangles, ellipses or polygons to `hideZones`. Both sisters inside one hide from the shark; the follower also hurries after a hiding lead. The content check requires cover within `SHARK_COVER_REACH` units (about 1300: the warning plus the shark's notice beat at three quarters of top speed) of every point the shark can reach (`sharkPatrol`, minus zones with `shark: false`); the edge of the shark's area counts as cover where the sisters can swim on past it.
4. **Decorations and creatures**: place decorations as above; list the zone id in the `habitat.zones` of species that should live there.
5. Validate with `npm run check:content` and look at it with `?start=sea&x=..&depth=..`.

If the world grows wider or deeper, update `width`, `bottom`, `swimBounds` and `sharkPatrol`; the camera, collision and the shark follow the data.
