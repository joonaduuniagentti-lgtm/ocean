# Decisions

Choices made while building the game, with the reason for each. Newest at the bottom of each section.

## Engine and tooling

- **Phaser 4.3.0** (latest stable). A short spike checked everything stages 0–2 need: atlas frames with custom pivots, `Mesh2D` (textured triangles that batch with sprites), `Rope`, render textures, particle emitters, multi-touch pointers (`input.addPointer`), a zoomed camera with a top-left origin, and `Scale.FIT` with a changing game size. All worked in headless Chrome with software WebGL, so there was no fallback to Phaser 3.90.
- **Two-colour tint mode is not used.** In Phaser 4.3.0 the `MULTIPLY_TWO` tint mode rendered untinted in testing (the fragment shader compares the interpolated tint-mode value with exact float equality; only mode 0 is reliable). Two-colour art (swimsuit + dots, hair + highlight, coral + tips, kelp + midrib) is therefore split at atlas build time into a whole-shape mask and a `.hi` mask of its light parts, and the game tints both with plain multiply. Colours stay in data.
- **TypeScript 6.0**, not 7: `typescript-eslint` supports TypeScript below 6.1 only.
- **Audio is disabled** in the game config until stage 6, which avoids the browser's autoplay warnings.
- **Frame time clamp 66 ms.** Longer frames run the game slower rather than jumping.

## Screen and UI

- **Screen model** (`src/core/screen.ts`): the canvas backing store is the CSS size × min(DPR, 2), capped to 1920 px on the long side and scaled by the quality tier. `Scale.FIT` shows it at the CSS size (it always has the window's aspect ratio, so there are no bars). Cameras use a top-left origin and a zoom of backing height / 720, so 720 logical units fill the height; very wide or narrow screens fit the clamped logical width instead.
- **The UI is DOM over the canvas** (render layer 8): crisp text in the bundled font, real buttons with labels for assistive tech, and safe-area placement with `env(safe-area-inset-*)`. Sizes are in logical units through a CSS variable `--u` (CSS px per unit) with a 48 CSS px floor for touch targets. The `Ui` scene owns the wiring between these elements and the game.
- **Dock and jump are phases of the `Sea` scene**, not separate Phaser scenes: the dock is a place in the one continuous world and the jump is a camera move from it into the water, so there is no second copy of the world and no loading. Scenes: `Boot`, `Sea` (dock → jump → swim), `Ui`.
- Pausing (menu open or phone upright) pauses the `Sea` scene; it keeps rendering the frozen frame behind the menu. When the page is hidden during a dive the pause menu opens, so play does not resume by itself.
- Only UI that works is shown: no settings button yet (calm mode is a toggle in the pause menu for now).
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

## Swimming fixes

- **Swim ↔ tread** now fades with speed (no on/off switch with hysteresis), the pose blend is eased, and the body tilt follows the animated turn rather than the facing, so stopping, starting and turning no longer pass through odd poses.
- **The sisters keep apart**: `keepApart` (pure, tested) treats the bodies as ellipses and slides the follower up or down when they would overlap, looking a quarter second ahead, so on a sharp U-turn they pass side by side.
- **Feet** are collision circles that follow the pose, so treading legs stand on the sand instead of sinking into it.
- **The jump splash** has a crown of water, more drops, expanding ripples and more bubbles.

## Testing

- `window.__ocean` is loaded with a dynamic import that production builds drop. `npm run shots` therefore uses a test-mode build in `dist-test/`; `npm run e2e` drives the real production build through touch, mouse and the `?debug=1` overlay's data attributes.
- The Playwright browser is `OCEAN_CHROME` if set, else `/usr/bin/google-chrome` if present, else Playwright's own Chromium. Headless runs use software WebGL.
- The deploy workflow lints, runs the unit tests (which include the content check) and builds. The browser tests are not part of it yet because they need a browser on the runner; adding `npx playwright install --with-deps chromium` and `npm run e2e` would do it.
- `npm run e2e` has two projects: the smoke test drives the production build (no test hooks; it also meets a species by starting next to one and finds it in the book), and `e2e/flows.spec.ts` uses the test build's hooks for what cannot be reached quickly by hand (a forced shark catch). A bundle older than its sources is rebuilt first, so the browser tests never run stale code.
- The stage 3 and 4 gameplay landed as one larger commit because the creature state, the spawner replacement and the scene integration had to change together to keep every commit building; later work is in small commits.
