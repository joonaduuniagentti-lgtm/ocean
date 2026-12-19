# Decisions

Choices made while building the game, with the reason for each. Newest at the bottom of each section.

## Engine and tooling

- **Phaser 4.3.0** (latest stable). A short spike checked everything stages 0–2 need: atlas frames with custom pivots, `Mesh2D` (textured triangles that batch with sprites), `Rope`, render textures, particle emitters, multi-touch pointers (`input.addPointer`), a zoomed camera with a top-left origin, and `Scale.FIT` with a changing game size. All worked in headless Chrome with software WebGL, so there was no fallback to Phaser 3.90.
- **Two-colour tint mode is not used.** In Phaser 4.3.0 the `MULTIPLY_TWO` tint mode rendered untinted in testing (the fragment shader compares the interpolated tint-mode value with exact float equality; only mode 0 is reliable). Two-colour art (swimsuit + dots, hair + highlight, coral + tips, kelp + midrib) is therefore split at atlas build time into a whole-shape mask and a `.hi` mask of its light parts, and the game tints both with plain multiply. Colours stay in data.
- **TypeScript 6.0**, not 7: `typescript-eslint` supports TypeScript below 6.1 only.
- **Phaser's own audio is disabled** in the game config; the game's sound is generated directly with Web Audio (stage 6), which avoids Phaser's autoplay warnings and asset loading.
- **Frame time clamp 66 ms.** Longer frames run the game slower rather than jumping.
- **No startup cap on frame steps** (`FRAME.startupCapFrames`, Phaser's `fps.panicMax`, 120 by default). Phaser's cap holds every step at a 60th of a second for 120 frames after the start and after each return to the page; on a phone drawing 15 frames a second the game would crawl at a quarter speed for eight seconds. Game time keeps real time down to 15 frames a second; below that the 66 ms clamp slows it.
- **Taps are timed by the input events' own time stamps**, not by when the handlers run. A finger lifted during a long frame is handled late; with the handler clock a quick tap on the follower could count as a hold on a janky phone.

## Screen and UI

- **Screen model** (`src/core/screen.ts`): the canvas backing store is the CSS size × min(DPR, 2), capped to 1920 px on the long side and scaled by the quality tier. `Scale.FIT` shows it at the CSS size (it always has the window's aspect ratio, so there are no bars). Cameras use a top-left origin and a zoom of backing height / 720, so 720 logical units fill the height; very wide or narrow screens fit the clamped logical width instead.
- **The UI is DOM over the canvas** (render layer 8): crisp text in the bundled font, real buttons with labels for assistive tech, and safe-area placement with `env(safe-area-inset-*)`. Sizes are in logical units through a CSS variable `--u` (CSS px per unit) with a 48 CSS px floor for touch targets. The `Ui` scene owns the wiring between these elements and the game.
- **Dock and jump are phases of the `Sea` scene**, not separate Phaser scenes: the dock is a place in the one continuous world and the jump is a camera move from it into the water, so there is no second copy of the world and no loading. Scenes: `Boot`, `Sea` (dock → jump → swim), `Ui`.
- Pausing (menu open or phone upright) pauses the `Sea` scene; it keeps rendering the frozen frame behind the menu. When the page is hidden during a dive the pause menu opens, so play does not resume by itself.
- Only UI that works is shown. Since stage 6 the settings (sound, music, calm mode, names, starting the book again) have their own panel, opened from a button on the dock and from the pause menu, which no longer has the calm-mode toggle.
- **The fish book button is on the dock, in the swim corner next to the swap button, and in the pause menu.** DESIGN §8 and the task name the dock and the pause menu; the visual guide's shallows scene also shows it while swimming, and it is where the "something new" dot is seen. Opening the book pauses the game; closing it from the pause menu returns to the menu.
- **The fish book is DOM**, like the rest of the UI: crisp text, real buttons, native touch scrolling (elements marked `data-scroll` are exempt from the page's gesture blocking). Portraits are drawn once per state from the same atlas images the game uses (body and parts at rest, mask colours applied), so a new species gets its card with no extra art. Unmet species show a flat silhouette and the hint; met ones show the name only. Small art is capped at 2.2× magnification so it never blurs.
- **The bubble wipe after a catch is a DOM animation**; the cut to the dock happens on its timer when the screen is covered, so the two always match even when the game runs slowly.

## Art pipeline

- **SVG sources in `art/`, packed at build time** (`scripts/build-atlas.ts`: resvg-js renders, maxrects-packer packs, pngjs writes) into `src/generated/` (git-ignored). `npm run art` runs before `dev` and `build` and skips work when nothing changed. Everything fits one page (about 1200 × 1600 px, 250 KB PNG).
- Frames are rasterised at **1.25 px per unit** (phones show about 1.1 device px per unit). Soft art (rays, glows, far silhouettes) uses a lower `data-scale`; every frame records its density in the atlas data, and the art helpers display each frame at its authored size.
- A frame's pivot is the SVG's user-space origin, so rig parts are drawn in body coordinates around their joint.
- Procedural families (kelp, coral, anemone, rocks, far silhouettes, islands) are written by `scripts/generate-art.ts`; the outputs are committed like other art and can be regenerated.
- **Limbs, hair and kelp are bent strips** (`Mesh2D`, which batches with images), so arms and legs curve smoothly as the visual guide's soft style asks, and kelp sways and bends without extra draw calls. The seabed is one static `Mesh2D` coloured through a small palette texture built from the world's ground colours.
- The water gradient is two vertex-coloured `Rope` strips covering the view. A rope does not batch with images, but it is the first thing drawn, so it costs one draw call. A typical frame is about 5 draw calls.

## World and look

- **Water colour is anchored to depth**, per zone, and zones blend smoothly by distance to their rectangles (`src/core/atmosphere.ts`). Objects take a multiply tint by depth; the sisters take only part of it so they stay readable. The darkness and headlamp pass (stage 5) has a hook (`src/render/LightPass.ts`) in its place in the layer order; the lamps are worn and off.
- **Collision is a height line**: the seabed profile plus rounded bumps for rocks. There are no overhangs; the wreck's hold is a hide zone, not a solid.
- **Far silhouettes** use horizontal parallax only; they stand on the seabed below where they appear and take their colour from the water there, so they read as distance in every zone.
- **Follow distance** is measured along the leader's path (290 units, at least 0.5 s back). The design asks for "a bit under two body lengths"; measured from centre to centre, 290 units keeps the two bodies close without overlapping (the follower's head stays about a hand's length behind the leader's feet), which read better on a small screen than a wider gap. It is one number in `tuning.ts`.
- The **hair length rule** is enforced in the hair simulation itself: after every step each hair point is clamped in body coordinates so that no drawn part reaches past the lower back. Unit tests stress the simulation and check the standing-pose art.
- Expressions: "delighted" shows during the dive; "startled" exists in the rig but has no trigger until the shark arrives (stage 4).
- On the dock the sisters sit down on the edge after a while of idling; "back to dock" from the pause menu brings them back sitting and dripping (the same state a catch will use in stage 4).

## Creatures (stage 3)

- **`CreatureSystem` replaces the spawner** and owns everything per creature: planning, waking and sleeping, behaviours and plays, taps, meeting, friends greeting, ride hold points and drawing. Engine code never names a species; a unit test scans `src/` for species ids outside `src/data`.
- **Behaviours and plays share one context and one state shape.** A play that moves the creature sets `held` (the behaviour pauses); `mode` 0 means idle; plays write animation channels (`act`, `size`, `spin`, `lift`, `squash`, `camo`, `blink`, `behind`) that the renderer turns into motion of the art parts. This keeps plays pure and testable (`tests/helpers/creatures.ts` runs them without Phaser) and lets new species reuse them with different parameters.
- **Art parts and poses are data** (`art.parts`, `art.pose`) rather than per-species code: claws wave, a lid opens, a pearl or spikes pop in, eyes blink and stay uncamouflaged. The four poses (`swim`, `side`, `upright`, `flat`) cover every first-version creature; side-view art turns around through a quick squash (scale passes through 0) like the sisters do.
- **Placement**: `plant` species live on world decorations of a kind (`anemone`, `kelp`, `coral`) inside their zones; seabed groups of all species keep 170 units apart so crabs, clams and starfish do not pile up; nothing spawns within 220 units of the swim bounds. The content check fails a habitat that fits nowhere.
- **Meeting** is swimming within `max(190, 0.8 × length)` of a member; a play can mark itself `meetOnPlay` (the camouflaged octopus counts only once found). **Friend** = three plays; the counter stops there. Each trick counts when it starts (a trick cannot be farmed faster than it takes to play).
- **Every tap gets an answer**: the play's tap handler, or a small wiggle and bubbles. A tap closer to a creature's centre (relative to its tap radius) than to the follower's goes to the creature; otherwise it swaps. Tap radius is at least 52 units (touch targets over 90 units across).
- **Rides**: the `ride` play declares two hold points in body units; the framework turns them into world points every frame with the same pose maths as the renderer. The lead holds the top, the follower the side below, so the two never overlap. A held finger (0.35 s) or a tap lets go; a leap finishes before the sisters let go. The camera may look up into the sky during a ride so a dolphin's leap stays in view.
- **Small fish follow in a chain** (each fish follows the one ahead, the first follows the follower's hips), which makes a line at any length with no trail buffer. Calm is at most 230 units/s (the lead's top speed is 340), scattering at 300: swimming *through* a school at full speed scatters it, but a line already following keeps up with normal swimming and only breaks up on a dash (a swap) or when the shark comes.
- **Friends greet** with a per-species cooldown (35 s): mobile species swim over to the lead's face and wiggle with hearts, sitters hop and wave in place, hiding species return home afterwards.
- **Creatures take 70 % of the depth tint** (the sisters 55 %), so they stay readable in the green kelp water.
- Small creature art is rasterised at double density (`data-scale="2"`); the atlas is still one page (about 1540 × 1540 px).
- **Trench species**: their movement (`drifter`) exists already; their plays (`bounceGlow`, `lightAttract`) arrive in stage 5. A unit test validates jellyfish and lantern-fish entries against stub plays to show the data model can express them.

## Shark (stage 4)

- **Pure state machine** in `src/core/shark.ts` (away → warning → patrol → notice → chase ⇄ lunge → search → leave), unit-tested in `tests/shark.test.ts`; `SharkDirector` feeds it the sisters, hide zones, guards and calm mode and shows the result. All timings and speeds are in `tuning.ts` (`SHARK`, `SHARK_FX`).
- Vision is a forward cone (patrol ±32°, 620 units; chase ±69°, 950 units), so passing behind or far away is safe. The chase speed is 115 % of the sisters' top speed but the turn rate is 1.15 rad/s and turning costs up to 45 % speed: the test shows a straight dash is caught and swerving across its path when it comes close lasts more than twice as long. Its pitch is limited to ±34°, so diving away works and it never looks like it is plunging at them.
- **Hidden** means both sisters are inside hide zones; then the shark cannot see either and searches the last place it saw them, giving up after 5 s. Hidden sisters fade to 72 % and peek at the shark with the worried face; close to a noticing or chasing shark they look startled (the face only: an earlier version also pushed them back, which slowed the escape).
- **"A player who reacts can always get away"** is a content rule: every point the shark can reach must be within `SHARK_COVER_REACH` (the warning plus the notice beat at three quarters of top speed, about 1300 units) of a hide zone or of an edge of the shark's area the sisters can swim past. With the current world the open water beyond x = 7000 is outside the shark's area, so the dolphins' guard (which makes nearby sisters invisible and sends the shark away) is implemented and tested but rarely comes into play there.
- No shark in the first 75 s of each dive (the timer restarts on every jump), then visits every 45–90 s; a visit waits while the sisters are out of the shark's reach. Turning calm mode on sends a visiting shark away at once.
- A catch, like "back to the dock" from the menu, goes through one reset: every play ends, rides and the following line end, the shark goes away and the dive timer restarts; the book and settings stay.
- Audio is not in yet; `src/systems/audio.ts` defines the hooks the game already calls (a tension level every frame from the shark's phase, and cues).

## Depth (stage 5)

- **One small light map, multiplied over the play layer.** A `DynamicTexture` at 0.3 px per world unit (about 470 × 220 px on a phone; quality tiers lower it to 0.24 and 0.18) is redrawn each frame while the view reaches twilight or a dark area: a vertex-coloured strip for the ambient light by depth, darker patches for dark areas, then every light stamped additively (a soft glow, a flat-topped disc, or the beam cone). Drawn over the play layer with a multiply blend, it gives "real colours in the beam, silhouettes outside"; upscaling with linear filtering softens every edge for free. Cost: one extra full-screen blended quad plus a few dozen tiny stamps, and nothing at all in the lit zones (the pass, the cones and the halos are hidden there).
- **Colours behind the light map are lifted.** The water gradient, far silhouettes and the shark's shadow are divided by the ambient light before drawing, so after the multiply they look exactly as the world data says. Inside a beam they show their lit colour, so the world's night colour is chosen about twice the deep water colour: lit water is then a neutral grey, and the beam reads cream-grey like the visual guide rather than blue. Zone tint ramps below 20 m were lightened accordingly (they now only shift hue; the light pass does the darkening), and the trench seabed and wreck colours are now their lit colours.
- **The beam is drawn twice, cheaply:** as light in the light map, and as a soft cream cone sprite in the water just behind the play layer, so creatures and rocks inside the beam cover the cone (as the visual guide's trench describes: real colours inside the beams) instead of being washed out by it. Glow halos are additive sprites over the darkness.
- **The sisters stay readable** with a body-shaped light (a stretched flat disc along the body and one on the head) plus a faint cool aura, instead of a wide glow that would light the water around them. Glowing creatures choose: `glow.body` lights the whole body (jellyfish), otherwise only the glowing spot shines (lantern fish are silhouettes with glowing dots until a beam reaches them).
- **Lamps** switch per sister on her own depth (on below 28 m or in a dark area, off above 24 m outside dark areas) with a short on-off-on flicker and a click cue, so the follower clicks on a moment after the lead. The beam follows the head's direction and shortens while a sister turns round (it points at the viewer mid-turn). Lamp switching, darkness and colour lifting are pure functions in `src/core/light.ts`, unit-tested.
- **Drifting motes are lit like the rest** (they sit before the light map), so in the dark they appear only inside the beams, like dust in a torch beam.
- **Trench species are data** on two new plays: `bounceGlow` (a trampoline: the play asks the framework to push the sister away through `ctx.bounce`, then glows and sends its pentatonic note through `ctx.fx.note`) and `lightAttract` (members gather at a spot in a beam and follow it; counts when enough of a group are in the beam, using the group's new shared `busy`/`playT` scratch). Jellyfish take three colours from `art.palette`; the `drifter` behaviour keeps them off the floor.
- **The angler fish is far-layer ambience,** not a species: a baked far silhouette that swims slowly to and fro and carries a lure light. It is not in the fish book (twelve species).
- **The wreck lies along the slope** (it was tilted against it), so its broken-open hold has the seabed as its floor and needs no new collision. It is three pieces on one pivot: the dark inside (behind), the hull with the opening (behind the swimmers), and broken planks, ribs and hanging weed (in front of the swimmers). The hold is a hide zone and a dark area; the chest inside is a generic world `find` (opens when a sister comes close, closes a while after they leave; pure logic in `src/core/find.ts`). Its find is not saved: it is a little surprise each dive, not a collection goal.
- **Glowing plankton** is one pooled additive particle emitter (at most 180 specks), emitted from the sisters' legs at a rate that follows their speed, the darkness and the quality tier.

## Polish (stage 6)

- **Sound is synthesized** (`src/systems/SynthAudio.ts`): a music bus (the sea as filtered looped noise that swells like waves, a bright C major 9 pad for lit water and a dark A minor pad for the deep, crossfaded by depth; a low two-note pulse for the shark that beats faster as the tension rises and ducks the pads; soft pentatonic plinks now and then) and a sound bus (splash, bubbles, swap, taps, creature tricks, a new species, friends, the book chime, lamp clicks, the shark's warning, the catch, the jellyfish notes on a pentatonic scale). Quiet by default (master 0.5, music 0.3). The mix is a pure function (`src/core/audioMix.ts`). The context is created on the first tap, faded out and suspended while paused or hidden, and resumed on the next tap if a browser refuses to resume it by itself.
- **Names**: asked once on the dock (`seen.names` in the save), prefilled with the default display names, skippable with the close button. A name equal to the default is stored as empty, so changing the defaults later still works. Names only ever reach the page as input values, text and attributes, never as HTML (a browser test types HTML-looking names). They show in the fish book header and the swap button's label; the swap button itself stays two faces (no room for text on a phone).
- **The names panel does not pause** the dock: the sisters keep waving behind it.
- **Reset** clears the fish book and the celebration only; names, settings and the seen hints stay. It asks for a confirmation in the panel itself (no browser dialog).
- **First-run hints** are DOM animations (a hand holding a finger ahead of the lead, then a hand tapping a nearby creature), decided by a pure state machine (`src/core/hints.ts`); each is remembered once shown. Browser tests start as a returning player (an init script marks the panel and hints as seen) unless the URL contains `onboarding`.
- **PWA**: the manifest and icons are relative to the page, so the game works under a GitHub Pages sub-path. Icons are rendered at build time from the game's face art (`scripts/build-icons.ts`, git-ignored output). The service worker is generated after the build with the list of files (`scripts/service-worker.ts`): it precaches everything, serves assets cache-first (ignoring `Vary`, which differs between the precache and module requests) and the page network-first with the cached page offline. A new version installs in the background and only takes over once no page runs the old one (no `skipWaiting`), so a game in progress never mixes two versions.
- **Phone UX**: an audit (`npm run ux`) checks every visible button and input at 844 × 390, 915 × 412 and 667 × 375 with simulated notch insets: all are at least 50 CSS px and clear of the insets. The fish book hints were raised to at least 12 px. At 667 × 375 the big sister is 115 CSS px long and a small fish 21 px, and creature tap areas are 54 px across; the camera keeps 720 logical units of height on every phone (DESIGN §3), so small phones see the same amount of sea rather than a zoomed-in part of it.
- **CI** runs the browser tests with Playwright's Chromium (software WebGL works there) in their own job; deploying waits for them.

## Swimming fixes

- **Swim ↔ tread** now fades with speed (no on/off switch with hysteresis), the pose blend is eased, and the body tilt follows the animated turn rather than the facing, so stopping, starting and turning no longer pass through odd poses.
- **The sisters keep apart**: `keepApart` (pure, tested) treats the bodies as ellipses and slides the follower up or down when they would overlap, looking a quarter second ahead, so on a sharp U-turn they pass side by side.
- **Feet** are collision circles that follow the pose, so treading legs stand on the sand instead of sinking into it.
- **The jump splash** has a crown of water, more drops, expanding ripples and more bubbles.

## Testing

- `window.__ocean` is loaded with a dynamic import that production builds drop. `npm run shots` therefore uses a test-mode build in `dist-test/`; `npm run e2e` drives the real production build through touch, mouse and the `?debug=1` overlay's data attributes.
- The Playwright browser is `OCEAN_CHROME` if set, else `/usr/bin/google-chrome` if present, else Playwright's own Chromium. Headless runs use software WebGL.
- The deploy workflow lints, runs the unit tests (which include the content check), builds, and runs the browser tests in a separate job with Playwright's Chromium (`CI` makes `e2e/browser.ts` use it); deploying needs both.
- `npm run e2e` has two projects: the smoke test drives the production build (no test hooks; it also meets a species by starting next to one and finds it in the book), and `e2e/flows.spec.ts` uses the test build's hooks for what cannot be reached quickly by hand (a forced shark catch). A bundle older than its sources is rebuilt first, so the browser tests never run stale code.
- Browser tests never sleep for a fixed time and expect the game to have moved on: they wait for a condition (debug attributes, the test hooks, game-clock time). `OCEAN_E2E_CPU_SLOWDOWN=8 npm run e2e` throttles each page's CPU through the DevTools protocol (`e2e/fixtures.ts`) to rehearse a slow CI runner or phone; the suite must pass the same way, only slower.
- The stage 3 and 4 gameplay landed as one larger commit because the creature state, the spawner replacement and the scene integration had to change together to keep every commit building; later work is in small commits.

## Round 2

- **A much longer sea** (26 000 units instead of 10 240): three new areas between the old ones (a seagrass meadow, rock arches with a small cave, a sandy plain) and every old area made longer. Rocks, corals, anemones, kelp and props are placed by seeded generators in `src/data/world.ts`, so the layout is the same every dive.
- **Rocks rest on the sand.** A rock's base is the deepest ground under its footprint (`restingY` in `src/core/seabed.ts`), rocks are only placed where the ground under them is nearly flat, and the content validator rejects a rock whose ground drops by more than 0.4 of its height. Rocks, arches and the cave are drawn behind the seabed mesh, so their feet sink into the sand instead of showing a cut edge.
- **No light around the sisters.** The pale halo came from lights placed on their bodies. They are gone; in dark water the sisters are drawn after the light map and simply tinted towards a cool night blue, so they stay readable without glowing. Only the lamp lights things.
- **Schools follow for a while.** A follower stays about seven seconds (±25 %), then peels off and will not rejoin for a while; at most eight follow at once, so a long swim no longer collects every school in the sea.
- **Jellyfish no longer bounce the sisters.** Touching one makes it ring its note and drift aside (`bounce: 0`, `nudge`); the bounce is still available as a parameter.
- **The shark was rebuilt for feel**: turning and speed changes are rate-limited (tested), it catches only on contact with a sister's body circles, lunges with an opening mouth, and patrols only where every point has a hiding place in reach. Deep, open areas (the plain, the wreck, the trench) are shark-free.
- **Diving head first**: the swim tilt limit rose from 32° to 82°.
- **Sitting creatures never stand on end**: on steep ground their tilt is limited to 0.4 rad (`groundTilt`).
- **The fox** is a companion, not a player character or a creature: it has no collision with the shark and is not in the fish book.

## Round 3

- **The sea goes on past the trench** (44 000 units): after the deepest point the seabed climbs through the rise, a sea-fan garden and a far reef to a lagoon and a small island where the sea ends. No shark there.
- **Rocks stand on slopes again.** Round 2 only placed rocks on level ground, which dropped the big cliffs of the drop-off. Now every rock rests on the deepest ground under its whole width, is drawn behind the seabed, and is made taller by the drop under it, so its uphill side is buried and it still stands clear. The validator only asks that at least 40 units show uphill.
- **Following fish form a school round the leading sister** instead of a line behind the follower: each follower takes a slot on a slowly turning disc just behind her middle; the disc grows with the number of fish (up to 18 at once). They stay about twelve seconds.
- **Whales are about 1.6× bigger and live in the middle depths** (12–21 m) over the trench and the rise; the surface belongs to dolphins, tuna and mantas.
- **The fox wears a clear helmet**, its smaller ears bent under the glass.
- **Fourteen more species** (34 in all), mostly for the new areas and the middle depths. The rule "anything living only in the dark glows" is tested.
- **Solid or background, at a glance.** Rocks the sisters bump into get a dark rim (`LAYERS.solidOutline`); big formations they swim in front of (arches, the cave) are hazed toward the water colour (`PropDef.haze`) and have no rim. Before, both looked the same and it was hard to tell which stone blocks the way.

## Round 4

- **The polar sea comes after the lagoon** (the lagoon stays; the island is gone): the world is 55 000 units wide. The camera now looks up into the sky when the lead swims right under the surface (`FRAMING.surfaceTop`), so the iceberg's peaks, the islands and the moon can be seen.
- **Hot springs and currents are world data**, like rocks: `world.vents` and `world.currents`, validated (inside the world, in open water). Riding a current reuses the creature ride (`RideState`), so the swim phase treats both alike.
- **Night mode is a light-pass setting, not a second world.** The darkness by depth gets a night floor (moonlit near the surface, dark from 12 m); above the surface everything is multiplied by a moonlit blue, and the night sky is drawn "lifted" so it shows its own colours. The moon, stars and northern lights are drawn after the light map so they keep their glow.
- **Night-only species** (`time: 'night'`) do not wake by day and fade in with the night. The planned creatures had outgrown `SPAWN.maxCreatures` (the last species in the list were silently dropped); the cap was raised and a test now checks that every species gets its groups.
- **Helping is its own small system** (quests, reunions, hide and seek) with pure, tested rules in `src/core/helping.ts` and pictures as data. No words anywhere: speech bubbles show pictures, success shows hearts.

## Round 5

- **The shark hunts only the lead.** Escaping is the player's skill; a catch decided by where the follower happened to trail behind felt unfair. The follower can no longer be targeted, and the lead hiding is enough to hide.
- (Replaced later in the round: the first try was an island with a tunnel through it; it was removed, see the tunnel below.)
- **The shore stops the sisters in the water** (`SHORE.minDepth`) rather than letting them swim onto land: walking on land would need a new rig mode, and the snowy shore is the end of the sea.
- **The polar sea became the deepest place** (about 100 m). The world's `bottom` grew to 102 m; the light pass and the atmosphere already work by depth, so nothing else had to change.
- **Currents meander** by adding gentle up-and-down waves to their paths in the data (`meander`), so the engine still follows a list of points.
- **Hand signals change only the arms.** A first version turned the lead to face the viewer (the front-view rig) to sign; it changed her whole pose, which is not what signing under water should look like. Now the arm angles are set in her own facing frame (forward is where she faces, up is up on screen) and converted to body angles, so a sign reads the same whether she swims along, dives or treads water. Creature answers are their own state on top of behaviours and plays (like greetings), so every mobile species answers without per-species code, and a species can opt out in data.

## Round 6

- **The tunnel is carved through the ground.** `world.tunnels` describes a passage by its middle line and radius; inside its band at each x the ground does not count. One pure module (`src/core/tunnel.ts`) answers "does this point belong to the tunnel, and where are its walls" for the sisters (`collideWithTunnels`, used instead of the seabed collision near a tunnel), the fox, the creatures (`ctx.floorAt` / `ctx.ceilingAt` replace reading the seabed for anything that swims) and spawning (`placement: 'tunnel'`). Something a little way into the rock round the passage is pushed back into it rather than up to the seabed, so a body that turns against a wall never pops up through the rock.
- **The tunnel draws itself** in chunks of Graphics (only the chunks near the view are visible): cave rock fading into the seabed above, the passage, rims, spikes, crystals with their own lights, and glow worms drawn after the light map so they shine in the dark.
- **The abyss is darker than the darkness model allowed**, so the world's darkness got an optional `abyss` band (toward near black, 62–82 m) used by the light map and by the sisters' dimming.
- **Plankton only at night near the surface**, stirred by moving hands, feet and the fox's paws; the idle twinkle along the surface and the daytime trail in the deep were removed. Each speck flares up and fades, with a few soft glow clouds.
- **Currents glow in the dark**: a twin of each streak drawn after the light map, as bright as the water there is dark, and soft lights along the stream that also show the turtles riding it.
- **The name on screen is Vesiseikkailu** (title, page title, app manifest); the repository and code keep `ocean`.

## Audit after round 6

- **The shark bites only what it sees.** Its contact test used to check both sisters, so it could catch the follower (or a hidden lead) by brushing past while chasing; now only a visible target can be caught. Unit tested.
- **Hiding moods are per sister.** Since only the lead's hiding matters, each sister shows the hiding look when she herself is in cover (it used to need both).
- **The shore stop uses the front of the body**, not its middle, so her hands do not reach onto the snow; the penguin mother's reach was widened to match, with a test that every mother can be reached.
- **Tunnel chunks are culled up and down too.** They were shown whenever their x range was in view, so swimming over the reefs and the lagoon far above the tunnel still drew its rock.
- **Small fixes:** the gesture bubble hides on rides and catches; a swap drops a pending answer to a signal; signal buttons rest while riding; the title is light at night; a few per-frame closures and arrays were removed from update code.
- **Helping starts over every game.** Lost things, lost babies and the octopus's game are no longer saved: each start of the game they are waiting to be helped again, so the helping can be played again and again. Within one game, what was given back stays given back. Older saves drop the fields on load. The fish book is still saved.
- **No rocks on the polar abyss's walls.** Rocks are scattered by area; in the polar sea none are placed where the ground is deeper than about 10 m. On the steep walls they stood far out (made taller by the drop under them) and in the dark one only bumped into them.

## Round 7: the warm sea

- **A new region past the snowy shore, reached only through a tunnel.** The land bridge rises out of the water, so the shore stop keeps the sisters off it from both sides; the shore stop is skipped under the ground, where the snow tunnel passes beneath the beach. The warm sea is its own data module (`src/data/warmSea.ts`) whose seabed is appended to the world's and whose builders get the whole world's sand.
- **Tunnels are carved by one function** (`carveTunnel` in the world data: a course, grottos, wave sizes and how far from each mouth the waves fade). The first tunnel is unchanged. The snow tunnel's waves are smaller and fade out over a long stretch toward the valley, where it climbs.
- **Where a tunnel's floor comes up to the ground at a mouth, the rock under the floor thins out** (`TUNNEL_FX.rockBelowFade`), so a mouth in a gentle slope ends without an edge.
- **The coral valley and the city reuse the decoration types.** New corals are coral arts; brain corals, broken walls, column stumps and pedestals are solid rocks with their own art (`RockStyle.arts`); buildings and arches are hazed background props, each building with a dark inside drawn behind its door and window holes.
- **Bells are a small new world feature** (`world.bells`, pure swing in `src/core/bell.ts`, drawn by `BellLayer`): a push by a sister swimming into it, a damped swing, a ring at the end of each big enough swing, and the fish come to play (the same as the "play" hand signal).
- **Springs can be fountains**: a vent may give its own mouth height and colour.
- **Glows can be night-only** (lit windows), scaled by how dark the night is.
- **Giant clams breathe**: `waitOpen` got `breathe` and `breatheRate`, and a `show` part can wait for the play to be far along (`showAt`), so the pearl stays hidden while it breathes.
- **Quests with more things**: the speech bubble widens for more than three things and can sit to the side (`bubbleX`): over the boat it would be off the top of the screen.
- **The developer menu** opens on a 10 second hold of the pause button; the click that ends the hold does not pause. The places are data. Rock footprints are sampled more finely (20 points) so things rest exactly on the deepest ground under them on the valley's swells; the creature limit is 2000. Species that also live in the new areas got more groups, so the old areas keep as many of them as before.

## Round 7, reworked after review

- **The coral valley is built from reef outcrops**, not corals scattered on sand. Each outcrop is a few solid reef rocks heaped into a mound (`decor/reef-rock-*`), with corals in three passes: a paler, hazed back row along the top (`CoralDef.haze`), a dense front row, and plates, soft corals and sponges growing out of its face (negative `lift`). Each outcrop takes one palette so neighbours differ but each is in harmony. Coral kinds have their own size ranges (`KINDS` in the warm sea data), about as big as a sister's head and body; nothing giant. A band of reef further back (`decor/reef-back-*`, hazed) and far reef silhouettes give depth. Corals on the arch and the cave sit on their outlines through `lift`.
- **Rock rims are drawn before all rocks**, so rocks heaped together are outlined as one mound, without dark seams between them.
- **The snow tunnel comes out at the foot of a reef wall**: the valley starts with a nearly vertical drop, and the tunnel's last stretch is level with its floor, so there is no groove in front of the mouth. It climbs in straight stretches (`linear` in `carveTunnel`) to stay gentle, and dark areas keep its shallow part dim.
- **Cave rock over a tunnel fades in from the seabed's colour** over part of the ground above it (at most `rockAbove`), instead of starting solid right under the sand; under shallow ground it used to look like a flat slab cut into the beach.
- **The sunken city is a street**: paving, lamps, a back row of paler houses behind the front row, more house kinds (a tall gabled house, a house with an arcade, a round temple, an arcade ruin, steps), coloured roofs and domes drawn over the buildings (`ROOFS`), less haze so the stone colours show, and small sponges, soft corals and kelp instead of big corals.
- **No foreground plants in the warm sea**: the dark blurred kelp silhouettes in front of everything read as smudges in its bright water.
