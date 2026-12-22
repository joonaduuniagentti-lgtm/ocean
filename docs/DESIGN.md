# Meriseikkailu – game design and technical specification

(The repository is called `ocean`; the game's name on screen is Meriseikkailu.)

## 1. The game in one paragraph

Two sisters jump off the end of a dock into the sea, swim freely and play with sea creatures. A shark shows up now and then and has to be avoided; if it catches either sister the dive ends and they are back on the dock. The game is play first: there is no timer, no oxygen, no score. A light collection goal (the fish book) rewards meeting and playing with every species. The deeper you swim, the darker it gets, and below a certain depth the sisters' headlamps switch on.

Principles: swimming itself must feel good; creatures can never be "failed"; exciting but never scary; in the water within seconds; playable without reading; safe (no network, ads, accounts); new content is added as data.

## 2. Platform

- Phone browser, landscape, touch. Primary targets: recent iOS Safari and Android Chrome on mid-range phones (aspect ratios about 16:9 to 21:9). Tablets and desktop must work but are not tuned for.
- Static site built with Vite, deployed to GitHub Pages under a sub-path (use relative asset URLs, `base: './'`).
- Installable as a PWA (fullscreen, landscape, offline) – stage 6.
- Engine: Phaser, latest stable 4.x. It is a recent major version: verify every API against the installed types. If a required capability is missing or broken after a short spike, fall back to Phaser 3.90 and record the reason in `docs/DECISIONS.md`.
- TypeScript strict, Vitest, Playwright (use the system Chrome with software WebGL for headless runs), ESLint.

## 3. Screen, units and layout

- Logical screen height is always **720 units**. Logical width follows the device aspect ratio (about 1280 at 16:9, about 1600 at 20:9), clamped to 960–1760. Wider screens simply see more sea. Never letterbox with black bars.
- World units are logical units. **1 metre = 90 units.** Depth in metres = `y / 90`, with the water surface at `y = 0` and the sky above (negative y).
- Backing-store resolution = CSS size × `min(devicePixelRatio, 2)`, further capped so the long side is at most 1920 px. A quality tier can lower it (section 12).
- UI sits inside the safe area (`env(safe-area-inset-*)`), never under a notch or the home indicator. Minimum touch target: 48 CSS px, which is about **90 logical units** on a phone. Icon-only UI; no text needed for core play.
- Portrait orientation shows a "rotate your phone" overlay and pauses the game.
- Block browser gestures on the game surface: scrolling, pull-to-refresh, pinch and double-tap zoom, long-press callout, text selection, context menu.
- On the first tap of "Hyppää!" request fullscreen and landscape orientation lock where the browser supports it (fail silently elsewhere).

## 4. Game flow

1. **Boot/preload** – tiny, shows a simple progress indicator.
2. **Dock** (start screen) – the sisters stand at the end of the dock. Big "Hyppää!" button, fish-book button, settings button. First launch: a small panel asks for the two names (two text inputs, prefilled with the defaults, skippable). Names are stored locally only.
3. **Jump** – run-up, jump, splash, camera follows under the surface. About 3 s, skippable by tapping.
4. **Sea** – free swimming.
5. **Caught** – the shark lunges, no bite is shown, the screen fills with bubbles, cut to the dock where the sisters sit dripping and laughing. No blaming text. Jumping again is immediate.

What a catch resets: position, the following school, rides and any play in progress. What persists: fish book, names, settings.

The game pauses automatically when the page is hidden. A pause button opens a small menu (continue, fish book, settings, back to dock).

## 5. Controls and camera

One finger steers. Values below are starting points and live in `tuning.ts`.

- The lead sister swims toward the touch point. The finger may be anywhere; speed grows with distance up to a maximum. She stops about 110 units short of the finger so the finger never hides her. Releasing the finger lets her glide to a stop and tread water.
- Smooth acceleration and turning (steering behaviour, not instant velocity). The body tilts toward the swim direction (limited), and she faces left or right by flipping.
- At the surface her head pops above the water; she cannot leave the water. The seabed and rocks block movement.
- **Follower:** the other sister follows the lead's recorded trail about 0.5 s behind and a bit under two body lengths back, smoothed. When the lead stops she drifts up beside her. When the lead enters a hide zone or a tight spot she speeds up to close the gap.
- **Swap:** tapping the follower (generous hit radius, at least 90 units) or the swap button exchanges the roles with a short animation. Characters differ only in looks for now, but keep a per-character slot for abilities.
- **Tap vs steer:** steering starts immediately on touch-down. A touch that ends within 250 ms and moved less than 20 px counts as a tap on whatever tappable thing is under it. A second finger can tap while the first one steers.
- Mouse works like a finger on desktop.
- Camera follows the lead smoothly with look-ahead in the swim direction and clamps to the world bounds.

## 6. Characters

Two sisters, `big` and `little`; `little` is about 80 % of `big`'s size. Looks are described in `docs/VISUAL_GUIDE.md` and are parameterised (hair colour, swimsuit colours) in data.

Each is a rig of separate parts (head, hair pieces, torso, upper/lower arms or single arms, legs, headlamp) animated in code so motion adapts to speed and direction. Required animation states: stand, run-up and jump (dock), swim (kick and stroke rate follow speed), tread water, turn, head above surface, swap dash, ride (hanging on), hide/peek, startled (shark near), delighted (new species), sitting wet on the dock. Hair trails behind with a small lag. Eyes glance toward the nearest creature. Small bubbles rise while swimming.

The jump from the dock is a cannonball: both curl up with their knees to the chest in the air, hit the water with a big splash and a burst of bubbles, and uncurl under water. Swimming down turns the body head first (up to about 80° from level), so diving looks like diving.

**The fox.** A small orange fox in a black swimsuit and a clear glass helmet is the big sister's companion. It is not controlled (except in its own burrows in the caves, see below) and cannot be caught or lost: it sits beside the sisters on the dock, runs and cannonballs in after the big sister, and paddles along beside her (back along her heading and to her belly side, further back when she hangs still, never into the seabed). After a fast ride it simply catches up. Its feel values are in `FOX` in `src/config/tuning.ts`.

Headlamps are always worn. They switch on with a click below 28 m and in dark interiors, and off again above 24 m (hysteresis). The beam points along the swim direction.

## 7. World

One continuous sea, no loading screens. Size about **86 000 × 9 180 units** (roughly 955 m wide, 102 m deep) plus sky above the surface. The dock is at the top left; the seabed slopes down to the right with long gentle stretches to the deepest point of the trench, climbs again on the far side through new areas up to a sunny lagoon, and then the water turns cold: a polar sea that drops off a cliff into an abyss about 100 m deep, with a big iceberg above it, and rises again to a snowy shore with penguins. Beyond the shore a strip of land (snow, rock, then a sandy beach with palms) cannot be swum over; the only way on is the snow tunnel under it, to the **warm sea**: tropical shallows, the coral valley, the giant clam terrace with a boat above it, the sunken city, and a last beach where the world ends. Deep under the ground, a winding tunnel joins the warm trench to the polar abyss (see below). A swim from end to end takes many minutes; two sea currents work like water slides to cover the distance (see below).

| Zone | Approx. x range | Depth | Mood | Hiding places |
| --- | --- | --- | --- | --- |
| Shallows | 0–3200 | 0–8 m | bright turquoise, light rays, sand | dock posts, rocks |
| Seagrass meadow | 3200–6000 | 5–10 m | dense short grass, rays and blue fish | the seagrass bands |
| Coral reef | 6000–9400 | 8–14 m | most colourful, corals and anemones | coral nooks, rocks |
| Rock arches | 9400–11600 | 12–16 m | big stone arches, spires and a small cave | under the arches, behind the spires, the cave |
| Kelp forest | 11600–14400 | 15–20 m | tall swaying kelp, greenish light | almost anywhere in the kelp |
| Sandy plain | 14400–17000 | 19–23 m | open sand, garden eels, amphorae | none (no shark here) |
| Wreck | 17000–19000 | 22–26 m | dim, an old wooden ship on its side, an anchor | inside the wreck |
| Trench | 19000–28500 | 26–47 m | dark; only lamps and glowing life; whales glide in its middle depths | not needed (no shark) |
| Open water | above the trench and the rise, near the surface | 0–10 m | sun through the surface; dolphins, tuna, mantas | near dolphins |
| The rise | 28500–31500 | 22–35 m | a long rocky slope up out of the dark, big cliffs | not needed (no shark) |
| Sea-fan garden | 31500–34500 | 17–22 m | purple sand, tall fans in purple, orange and gold | not needed |
| Far reef | 34500–38500 | 7–17 m | a second bright coral reef | not needed |
| Lagoon | 38500–45000 | 0–5 m | very bright, white sand, seagrass | not needed |
| Polar sea | 45000–56600 | 0–100 m | cold clear water, ice floes, a big iceberg (most of it under water), penguins, seals, krill, white belugas in pods, schools of polar cod, round lumpfish, tiny winged sea angels; gardens of pale soft corals, sponges, fans and plumose anemones on its shelf, on the abyss floor and up the slope to the shore (none on the steep abyss walls); from x 46 700 a cliff down into the polar abyss, the deepest place of all: below about 62 m it goes nearly black, only the headlamps and what they light show (the sisters only faintly); rainbow comb jellies glow in it, a giant squid with a faint glint by its eye, glowing pink sea pigs walking its floor and the deepest chest live there; ends at a snowy shore with penguins standing on it | not needed |
| Land bridge | 56600–58900 | above water | snow, bare rock, a sandy beach with palms; the sisters stop at its shores | – |
| Tropical shallows | 58900–60700 | 0–13 m | bright, seagrass, starfish, hermit crabs | not needed (no shark beyond the kelp forest) |
| Coral valley | 60700–68300 | 16–17 m floor | a reef wall drops from the shallows into it (the snow tunnel comes out at its foot); reef formations stand along its sand — a low reef with a staghorn field, two big bommies, a reef with a window to swim through (a tower and a pillar joined by a span, a lip hanging over the sand), a pinnacle, and three small patch reefs in front of where neighbours meet — each a mass of reef rock in terraces with dark hollows, grown over with coral: tiers of table coral and staghorn thickets on the crowns, brain and boulder corals on the terraces, plate corals up the sides, sea fans and tube sponges, soft corals; the ground is exactly where the drawn rock is, so the sisters swim over the rock and among the coral; shoals of very small fish hover over the table corals and dart into a thicket when a sister comes close; two bommies are cleaning stations; sand channels with anemones (and clownfish) between some formations, a reef arch with soft corals hanging from its vault and a cave in a reef hill, a hazed skyline of reef further back; coral heads and anemones climb the slope to the clam terrace | the cave, under the arch |
| Giant clam terrace | 68300–72700 | about 9.5 m | white sand and tufts of seagrass; giant clams breathe slowly open and shut; garden eels, rays, mantas; a rowing boat with a pelican on the surface | not needed |
| Sunken city | 72700–82800 | 14 m streets, palace 8 m | a paved street of houses in two rows (paler ones behind) with tiled roofs and copper domes, a gate with a bell, a bell tower, columns, street lamps, a square with a fountain and two statues, a temple, a round temple, steps up a hill to the palace, a fallen arcade; kelp, sponges and sea urchins in the ruins; an octopus, a crab, a pufferfish and a moray eel peek out of some windows; at night the windows and lamps glow | not needed |
| Last beach | 82800–86000 | 0–12 m | sand rising out of the water, palms on the shore | not needed |

**The caves.** The cave mouth in the coral valley's reef hill is the way in: nothing marks it. A tap on it turns the screen dark for a moment and the sisters are in the caves (`world.cave` in `src/data/caves.ts`, `src/scenes/sea/CaveMode.ts`): their own part of the plane beyond the end of the sea, about 14 000 × 8 000 units (the fox's burrows lowest of all), big rooms joined by passages with a loop, so nobody has to turn back:

- the gate room with daylight, ferns and moss; its bright mouth on the left leads back to the reef (swim into the light or tap it);
- the great hall, over two screens high and more than two wide, with columns from floor to roof, dripstone and sunbeams through cracks;
- the crystal hall: giant crystals grow from floor and roof, and the front ones ring a note when touched (like the snow tunnel's);
- the glow garden: bulbs and mushrooms light up as a sister passes and fade again after a while; glow worms on the roof, with a few fish drawn in them;
- the painted cave: the only dim room, so the headlamps come on there. Fish are painted on its wall in a paint that keeps the light: where a beam has been, the lines glow on and fade over about half a minute (`src/core/phosphor.ts`). They do not come alive;
- an open shaft between the crystal hall and the painted cave;
- the golden key on a stand in the passage between the glow garden and the painted cave. The first sister to touch it carries it over her head;
- a round stone door in the passage past the painted cave (a bubble shows the key it wants). Near it the key flies to the lock and turns and the door rolls up into the rock: behind it is the treasure vault, heaps of gold, gems and fifteen chests in four colours. Each jumps open as a sister comes close: light bursts out behind it, coins and gems fly up and it goes on twinkling. They stay open long enough to open all of them, and then gold sinks from the roof for a while. The gold twinkles, and coins spray up when she swims into a heap.
- the dark cave above the glow garden's left end, with six empty beds glimmering on its floor. Five glowing seeds float in the glow garden: a sister who touches one takes it along, and the seeds she carries trail behind her like beads. Near an empty bed the next seed flies down into it and a flower of light shoots up; the cave gets brighter with every plant. The bed in the middle takes only the golden seed, which the fox fetches from its burrow and which grows into a golden tree. When every bed has its plant the whole cave shines (`src/core/seedGarden.ts`). Plants stay until the game is started again;
- the shadow hall above the gate room, reached from the great hall: a big bright lamp on the floor and a calm wall. Whoever swims in front of the light casts a shadow about twice as big as herself on the wall, further from the light than she is (`src/render/ShadowWall.ts`). There is nothing to press;
- three burrows of the fox, in the gate room, the great hall and the shadow hall: a heap of boulders with a paw print and a round stone in front of a small mouth. When the sisters come near, the stone rolls away and the fox goes to sniff at the mouth. A tap on the mouth and the player steers the fox alone through a small winding tunnel with the camera closer, picking up pearls that ring a rising tune, to fetch what waits at its end: a hat, the golden seed or a collar with a star. The fox wears what it finds from then on. Back at the tunnel's mouth it comes out without the find, so nobody gets stuck; later runs have pearls only (`src/scenes/sea/FoxRun.ts`, `src/core/burrow.ts`). The sisters wait where they were.

Day and night are the same in the caves, there is no shark, and sounds have a soft echo. Olms live only here; cave fish and crystal jellies are shared with the tunnels. The door stays open until the game is started again; a carried key goes back to its stand on the dock, and carried seeds to where they floated. Nothing of the caves is saved.

**The mermaid magic.** A big glowing shell stands on a pedestal before the sunken city's palace (`world.charms`). Touching it turns both sisters into mermaids and gives the fox a fish tail and a back fin; touching it again, or going back to the dock, gives the legs back. They swim as before.

**Hot springs.** Three chimneys on the deep trench floor puff bubbles and warm light; the warm water rising above each one lifts the sisters up like a lift (`world.vents`, `VENT` in tuning). Tube worms and fluffy yeti crabs live round them.

**Sea currents.** Two long streams work like water slides (`world.currents`, `CURRENT` in tuning): one out from the end of the kelp forest over the trench to the sea-fan garden, one home from the edge of the sea-fan garden deep through the trench (about 22 m down) back to the kelp forest; the two span the same stretch, one under the other at both ends. Both wind gently up and down like deep-water streams (`meander` in the world data) instead of running dead straight. They show as a faint glowing band with streaks rushing along it, and turtles ride them. When the lead swims into one it carries both sisters and the fox to its end; a tap (or holding a finger down) lets go. The shark leaves riders alone.

**The shore.** Where the seabed rises out of the water (the snowy shore and the land bridge, the warm beach on its far side, and the last beach), the sisters stop at the water's edge, where there is still `SHORE.minDepth` of water: they cannot swim up onto land, and not even their reaching hands go onto the beach (`SHORE.reach`); the penguins stay on the snow. The fox stops there too. Under the ground (in the snow tunnel beneath the land) there is no beach to stop at.

**The snow tunnel.** The second tunnel starts in the polar abyss's wall under the snowy shore (about 26 m down, in the dark), runs about 29 m down under the land bridge through a big grotto (with a chest), climbs evenly under the tropical shallows (kept dim with dark areas, so the lamps stay on) and comes out at the foot of the coral valley's reef wall (about 14.5 m down). Its crystals go from icy blue by the cold sea through turquoise to coral pink toward the valley, and they sing: each one a sister touches rings a note (bigger ones lower, all from one pentatonic scale, so brushing along them plays a tune), wobbles and flashes; swimming past without touching leaves them quiet. It is the only way into the warm sea.

**The warm sea's things to do.** Giant clams breathe slowly (a turquoise mantle shows along their wavy lips): wait still next to one and it opens wide and gives a pearl (one from each clam, for the pelican). Two reefs in the coral valley are cleaning stations: stop still on one and cleaner shrimps and cleaner fish come to nibble the sister clean, which tickles: she giggles. In the sunken city creatures peek out of some windows: they duck when a sister rushes close and peek out again at one who waits still. Bells hang under the city gate and in the bell tower: swimming into one swings it and it rings at each swing, softer and softer, and the fish round the lead come to play (`world.bells`, `BELL` in tuning). The fountain in the square is a spring that lifts the sisters up almost to the surface. The pelican captain in its rowing boat collects pearls (see Helping).

**The tunnel.** A gently winding tunnel runs deep under the ground (`world.tunnels`): its mouth is in the trench's far slope just past the hot springs (about 38 m down); it winds under the rise, the reefs and the lagoon 40–55 m down, through three wider grottos, and comes out in the polar abyss's cliff (about 55 m down). It is dark inside: glowing crystals (warm amber and rose by the trench, violet in the middle, icy blue toward the cold sea), glow worms twinkling on threads under the ceiling, stalactites and stalagmites, and the headlamps show the way; bright crystals mark both mouths. Pale cave fish swim in schools in it (swim calmly through them and they come along), crystal jellies glow in the grottos, and the middle grotto hides a chest. The sisters, the fox and the creatures keep to the passage (`src/core/tunnel.ts`, pure and tested).

**Night mode.** A day/night button (top right, on the dock and while swimming) turns the sea to night over a couple of seconds, and the choice is saved. At night the water is moonlit blue and dark below 12 m, the headlamps are on, the sky has the moon and twinkling stars (northern lights over the polar sea), swimming near the surface stirs up glowing plankton round the moving hands and feet (nothing while floating still, nothing deeper down, nothing by day), the sea currents glow with plankton streaks so they can be seen in the dark, a lantern lights the dock, the shark sleeps, and night-only creatures come out (moon jellies near the surface, flashlight fish on the reefs; a moon marks them in the fish book).

**Helping in the sea.** Small tasks that need no reading: pictures and hearts only (`src/data/helping.ts`, rules in `src/core/helping.ts`):
- the turtle granny on the reef has lost her glasses, her pearl necklace and her sun hat; her speech bubble shows pictures of what is still missing. A sister swims to a thing to pick it up (it floats above her head) and brings it back: hearts, and the granny wears it;
- the pelican captain in its rowing boat over the giant clam terrace collects pearls: five white ones; a giant clam that opens for a sister gives one (each clam once), a sister carries one at a time (five trips), and each pearl brought back is strung on the rope along the boat. With all five, the pelican raises a sail and the boat sails slowly to and fro over the terrace, and now and then the pelican flies up off the boat, folds its wings and plunges into the water with a splash, and flies back with a fish in its beak, which it gulps down;
- lost babies wait with a speech bubble showing their mother: turtle hatchlings in the shallows (mother in the seagrass), a whale calf over the plain (mother over the trench), a penguin chick in the polar sea (mother on the snowy shore) and a sea cow's calf in the coral valley (mother grazing in the clam terrace's seagrass). They follow the lead when a sister comes by and swim to their mother when she is close: hearts;
- a purple octopus with a yellow bow (so it stands out from the other octopuses) plays hide and seek round the rock arches: tap it to start, it hides, tap it to find it; each round it hides somewhere harder and blends in better, and peeks and giggles bubbles when a sister is close.
Helping is not saved: every start of the game the things and the babies are lost again (the pearls back in the clams) and the octopus waits to play, so it can all be done again. Within one game what has been done stays done; a catch or going back to the dock drops what was carried and sends following babies back to wait.

Light: full daylight down to about 12 m, fading through twilight to dark at 28 m. Colours shift bluer and desaturate with depth. At night the sunken city's windows glow warm (`night: true` glows).

**Developer menu.** Holding the pause button for 4 seconds (a ring fills round it after the first one) opens a menu of places (a few from every area, in world order) instead of pausing: a tap on a place puts the sisters there and they carry on swimming (`src/data/devPlaces.ts`, `DEV_MENU` in tuning). A normal tap still pauses.

The world is described in data (`src/data/world.ts`, with the warm sea in `src/data/warmSea.ts` and the caves in `src/data/caves.ts`): seabed profile (a height line with collision), rocks/obstacles, zones, hide zones, decoration placements (kelp, coral, rocks, anemones), creature spawn regions and the shark's patrol area. Adding an area must not require engine changes.

## 8. Creatures and play

Every species reacts to the sisters in its own way; discovering the reaction is the play. All play comes from three gestures: swimming close, changing pace (slow, still, fast), and tapping a creature. No dragging, no menus.

Species (57; `docs/ADDING_CONTENT.md` has the full generated catalogue). The first twelve:

| Species (fi) | Zone | Play | Trigger |
| --- | --- | --- | --- |
| Pikkukalaparvi | all lit water | joins a little school swirling round the leading sister for a while | swim calmly through it |
| Rapu | shallows | waves claws, scuttles sideways into the sand | tap |
| Meritähti | shallows | spins and waves an arm | tap |
| Simpukka | shallows, reef | opens and shows a pearl | wait still next to it |
| Vuokkokala | reef | peeks out of its anemone, tags along briefly | wait quietly by the anemone |
| Pallokala | reef | puffs into a ball that can be nudged around | tap or bump |
| Kilpikonna | reef, kelp | calm ride along its route | tap when close |
| Merihevonen | kelp | follows shyly, does a flip | swim slowly past; tap for flip |
| Mustekala | kelp, wreck | hide and seek, changes colour when found | tap the blinking eyes |
| Delfiini | open water | fast ride and a leap over the surface; scares the shark away | tap when close |
| Meduusa | trench | glows, works as a trampoline, plays its own note | swim onto it |
| Lyhtykalaparvi | trench | gathers in the lamp beam and follows it | point the lamp at it |

Plus an ambient effect: at night, swimming near the surface stirs up glowing plankton.

**Fish book:** one page per species; unmet species show as a silhouette with a hint about their zone. Three stars per species: met (swam close), played (triggered its play once), friend (played three times). Friend species come to say hello when the sisters pass. Opened from the dock and the pause menu. A full book triggers a small celebration at the dock.

### Hand signals

The sisters talk with their hands under water. Three round buttons at the top centre (shown only while swimming), each a picture of a little figure signing:

| Button | Signal | The lead | Her sister | Creatures nearby |
| --- | --- | --- | --- | --- |
| figure, arrows pointing in | come here | beckons with one hand | dashes to her side | swim over and gather in a fan in front of her face, looking at her, for about 7 s |
| figure, arrows pointing out | go away | flicks one hand out | backs off and waits a moment | dart away from her, then carry on as before |
| figure with both arms wide open, palms up, hearts | shall we play? | holds both hands out in front, palms up, bouncing, laughing | answers with the same open arms, hearts between them | a happy somersault, then swirl round her (following her as she swims) with hearts, for about 14 s |

- Signing is done with the arms only, in whatever pose she is swimming in (she keeps swimming, gliding or treading water as she was) for about 1.7 s; a small speech bubble over her head shows the same picture as the button, so it reads without words. Seen from the side, open arms show as both hands offered in front of her, palms up.
- Up to 12 of the nearest free creatures within about 7 m answer, the nearest first. Mobile species in open water answer (schools, wanderers, patrollers, drifters); bottom dwellers and creatures in their homes (sitters, hiders) wiggle back instead of swimming over. A species can opt out with `signals: false` (the whale: it would fill the screen). Creatures busy with a play, a greeting or a ride do not answer.
- "Shall we play?" next to the waiting hide-and-seek octopus starts its game.
- Answers end early when the shark comes or the sisters ride away. While the sisters ride something (a creature or a current) their hands are busy: the signal buttons are dimmed and rest. Signals do not count in the fish book; they are just for fun.
- Tuning: `SIGNALS`; the creature side is a pure module (`src/entities/signals.ts`) with unit tests.

### Content architecture (important)

Many more species will be added after the first version. Adding one must take: one or a few art files, one data entry, its strings. No engine edits.

- `src/data/species/` – one entry per species: id, string keys, art keys and size, habitat/spawn rules (zone or depth range, x range, count, placement: water / seabed / plant / surface), movement behaviour id + params, play id + params, glow settings, book hint.
- Movement behaviours (`school`, `wander`, `sitter`, `patrol`, `hider`, `drifter`, …) and plays (`followSchool`, `tapTrick`, `waitOpen`, `peekFollow`, `puffBall`, `ride`, `hideSeek`, `bounceGlow`, `lightAttract`, …) are small modules registered by id in a registry. A new species usually combines existing ones with different params; code is only needed for a brand-new kind of play.
- A content validator checks every entry (schema, referenced behaviour/play ids exist, art keys exist in the atlas, strings exist) and runs in tests and CI.
- Off-screen creatures sleep (no AI, no rendering) and are pooled.
- `docs/ADDING_CONTENT.md` walks through adding a species, a decoration and a new area, and is kept current.

## 9. Shark

Cartoonish and grumpy, never a monster. One shark.

Visit sequence: **warning** (music shifts, its shadow passes in the background layer, small fish dart into cover, a fin icon at the screen edge shows the direction; about 4 s) → **patrol** (calm, limited forward vision cone, can be passed from behind or at distance) → **notice** (pauses and turns toward the sisters; this beat gives time to react) → **chase** (a little slower than the sisters, and it turns clumsily: swimming away, weaving and hiding all work) → **give up** (after about 5 s without seeing them) → leaves.

- Hide zones: kelp, coral nooks, caves, wreck interior, dock posts. Hidden sisters turn slightly transparent and peek out; the shark sniffs around and moves on. The lead hiding is enough.
- Near dolphins or riding one, the sisters are safe.
- The shark only ever hunts the sister the player is steering (the lead). The one following behind is never chased or caught, even if the shark brushes past her (it only bites a sister it can see: never a hidden or guarded one): otherwise a well-steered escape could still end in a catch because of where the follower happened to be.
- The shark patrols only from the shallows to the end of the kelp forest (x ≤ 14 600) and never below 26 m. The sandy plain, the wreck, open water and the trench are shark-free, because the plain has nowhere to hide. Every place the shark can reach has a hiding place within reach (checked by the content validator).
- It catches only by touching a sister: its mouth has to reach her body. It turns and speeds up smoothly (no sudden bursts), opens its mouth in a short lunge when close, and the catch is a quick gulp before the bubble wipe.
- Starting values: no shark for the first 75 s of a dive; 45–90 s between visits; a visit lasts about 25 s; top speed 92 % of the sisters' (swimming away works); it gives up after 2.5 s without seeing them, or after 6 s of chasing in all.
- Settings include a calm mode with no shark at all.

## 10. Rendering layers (back to front)

1. Water colour gradient that depends on depth.
2. Far silhouettes (rocks, distant schools, the shark's shadow) with slower parallax.
3. Light rays from the surface (lit zones only).
4. Play layer: seabed, plants, creatures, sisters.
5. Foreground plants/rocks with faster parallax.
6. Darkness and lights: headlamp beams, glowing creatures.
7. Bubbles, plankton, drifting motes.
8. UI.

In the caves layers 1–3 and the sea's own play layers are hidden and the caves' take their places: water, two walls of rock further back, paintings and sunbeams behind the headlamps' cones; dripstone, crystals, plants, treasure and the front rock before the creatures; glow worms and glowing paint after the light map; the carried key in front of the sisters.

Life: kelp and anemones sway and bend as the sisters pass; fish swim with a body wave rather than as rigid sprites; the surface shimmers; sand puffs when touching the bottom; splash on the jump.

## 11. Audio (stage 6)

Generated in code with Web Audio at first (no asset files needed): a calm ambient bed that changes with depth, a tension layer when the shark is near, and effects (splash, bubbles, creature tricks, book chime, lamp click). Audio starts on the first tap. Separate toggles for sound and music.

## 12. Performance budget (phone first)

Target: steady 60 fps on a mid-range phone; never a sustained drop below 45.

- One or two texture atlases (each at most 2048 × 2048) so sprites batch; aim for under about 60 draw calls per frame.
- Art is authored as SVG and rasterised into atlases at build time (or at boot at a DPR-appropriate scale). No large full-screen bitmaps: gradients, rays and darkness are drawn procedurally.
- At most about 200 awake entities and 300 particles; everything off-screen sleeps; pools for anything that spawns often.
- No per-frame allocations in hot paths. Spatial hashing for schooling/neighbour queries.
- The darkness/light pass uses a single reduced-resolution render target and runs only in twilight and dark zones.
- Avoid full-screen multi-pass filters and blur at runtime.
- Adaptive quality: measure frame time; three tiers that step down resolution scale (1.0 → 0.85 → 0.7), particle counts, ray count and plankton, and step back up when there is headroom.
- Initial download small (aim for at most about 1.5 MB compressed including the engine) and the dock visible within about 3 s on a mobile connection.
- Pause the loop when hidden. Passive listeners, `touch-action: none`.
- Provide `npm run perf` or a debug overlay (`?debug=1`) that reports update time, entity count and draw calls so regressions are visible.

## 13. Persistence

`localStorage` key `ocean.save.v1`, JSON: version, names, settings (sound, music, calm mode, quality override), fish book progress, night mode and the one-time hints. Helping in the sea is deliberately not saved (see §7). Versioned with a migration function and safe defaults when storage is unavailable.

## 14. Code structure (guideline)

```
art/                 SVG sources (sprites, rig parts, decorations)
scripts/             build-time tools (atlas builder, screenshots, content check)
src/config/          tuning.ts, quality tiers
src/data/            world.ts, species/, strings.fi.ts, characters.ts
src/core/            pure logic: steering, trail follower, shark FSM, save, content schema
src/systems/         input, camera, depth/light, spawner, hide zones, audio, quality
src/entities/        swimmer rig, creature base, behaviours/, plays/, shark
src/scenes/          Boot, Dock, Sea, UI, Book, Settings
tests/               unit tests; e2e/ for Playwright
docs/                this file, VISUAL_GUIDE.md, ADDING_CONTENT.md, DECISIONS.md
```

Debug/test hooks: `?debug=1` overlay; `?start=sea&x=..&depth=..` to start at a position; a `window.__ocean` test API available only in dev/test builds for the smoke test and screenshots.

## 15. Stages

| Stage | Content | Done when |
| --- | --- | --- |
| 0 Foundation | tooling, empty game, CI and Pages deploy workflow | the link opens on a phone in landscape |
| 1 Swim feel | steering, follower, swap, camera, collisions | swimming feels good even in an empty sea |
| 2 Look | characters, water, light, bubbles, dock and jump, decorations | matches the visual guide |
| 3 Creatures and book | creature framework, the 10 lit-zone species, fish book, save | each play works and stars persist |
| 4 Shark | behaviour, warnings, hide zones, catch flow, calm mode | a player who reacts to the warning can always get away |
| 5 Depth | whole sea, darkening, headlamps, wreck, the 2 trench species, plankton | you can swim from the dock to the trench floor and the lamps come on |
| 6 Polish | audio, menus, names, PWA, performance pass, first-run hint | playable without instructions |
