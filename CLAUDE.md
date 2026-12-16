# Ocean – working agreement

Ocean is a small side-view swimming game for phone browsers (TypeScript, Vite, Phaser).
Read `docs/DESIGN.md` and `docs/VISUAL_GUIDE.md` before changing anything. They are the source of truth.
`docs/ADDING_CONTENT.md` explains how new creatures and areas are added without touching engine code.

## Hard rules

1. **This repository is public. Keep it clean.**
   - No names of real people, no ages, places, photos, or text about who the game is for or why it exists.
   - The two playable characters are only ever called `big` / `little` in code and "Isosisko" / "Pikkusisko" as default display names. Real names are typed in by the player and stay in `localStorage`.
   - Commit messages, comments, docs and test fixtures follow the same rule.
   - Do not copy text from any reference material outside this repository into it.
2. **No network at runtime.** No analytics, ads, accounts, remote fonts, CDNs or third-party requests. Everything ships in the bundle.
3. **Only original or CC0 assets.** List any third-party asset in `CREDITS.md` with its source and license.
4. **Phone first.** Every feature must run at 60 fps on a mid-range phone in landscape. See the performance budget in `docs/DESIGN.md`.
5. **Content is data.** Creatures, world layout, tuning values and UI strings live in `src/data/` and `src/config/`. Engine code must not special-case a species by id.
6. **`main` is always playable.** Work on a branch, keep commits small, never push. The project lead reviews, merges and pushes.

## Conventions

- Code, comments, commit messages and docs: English. Player-facing text: Finnish, only in `src/data/strings.fi.ts`.
- TypeScript `strict`. No `any` unless a library forces it. Game logic that can be pure (movement maths, follower trail, shark state machine, save migration, content validation) lives in plain modules with unit tests, separate from rendering.
- No per-frame allocations in update loops. Pool objects that spawn often (bubbles, particles, fish).
- All feel-related numbers go in `src/config/tuning.ts`, never inline.
- Verify library APIs against the installed package's type definitions and current docs, not from memory.

## Commands (keep these working)

- `npm run dev` – dev server
- `npm run build` – type-check and production build into `dist/`
- `npm test` – unit tests (Vitest)
- `npm run lint` – ESLint
- `npm run check:content` – validates all content data (also part of `npm test`)
- `npm run e2e` – Playwright smoke test against the production build
- `npm run shots` – saves screenshots of key scenes to `shots/` (git-ignored) for visual review

## Definition of done for any change

`npm run lint && npm test && npm run build && npm run e2e` pass, screenshots look right, no rule above is broken, and the docs are updated when behaviour or content format changed.
