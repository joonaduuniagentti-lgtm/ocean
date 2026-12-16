# Decisions

Choices made while building stages 0–2, with the reason for each. Newest at the bottom of each section.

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
- Only UI that works is shown: no fish book or settings buttons yet.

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

## Testing

- `window.__ocean` is loaded with a dynamic import that production builds drop. `npm run shots` therefore uses a test-mode build in `dist-test/`; `npm run e2e` drives the real production build through touch, mouse and the `?debug=1` overlay's data attributes.
- The Playwright browser is `OCEAN_CHROME` if set, else `/usr/bin/google-chrome` if present, else Playwright's own Chromium. Headless runs use software WebGL.
- The deploy workflow lints, runs the unit tests (which include the content check) and builds. The browser tests are not part of it yet because they need a browser on the runner; adding `npx playwright install --with-deps chromium` and `npm run e2e` would do it.
