/**
 * `window.__ocean`: hooks for automated tests and screenshots. Loaded only in dev and test
 * builds (the import is removed from production builds).
 */
import { GameEvents } from '../app/context.ts';
import type { Expression } from '../entities/swimmer/SideRig.ts';
import type { SeaScene } from '../scenes/sea/SeaScene.ts';
import type { CharacterId } from '../data/characters.ts';

export interface OceanTestApi {
  ready: true;
  /** The scene itself, for poking at objects from a test. */
  scene: SeaScene;
  phase(): string;
  lead(): string;
  state(): unknown;
  jump(): void;
  skipJump(): void;
  teleport(x: number, depthMetres: number): void;
  /** Holds a virtual finger at a world point (screen-converted), until `release`. */
  steer(worldX: number, worldY: number): void;
  release(): void;
  swap(): void;
  pause(): void;
  resume(): void;
  toDock(wet?: boolean): void;
  freeze(on: boolean): void;
  setTimeScale(s: number): void;
  emote(id: CharacterId, e: Expression): void;
  sit(): void;
}

const VIRTUAL_POINTER = 77;

export function installTestApi(sea: SeaScene): void {
  const api: OceanTestApi = {
    ready: true,
    scene: sea,
    phase: () => sea.phaseName,
    lead: () => sea.lead.id,
    state: () => {
      const s = (w: typeof sea.lead): object => ({ id: w.id, x: w.x, y: w.y, vx: w.vx, vy: w.vy, mode: w.mode, angle: w.angle, facing: w.facing });
      return {
        phase: sea.phaseName,
        lead: s(sea.lead),
        follower: s(sea.follower),
        view: { ...sea.view },
        awake: sea.spawner.awake,
        creatures: sea.spawner.total,
        tier: sea.ctx.quality.tier.name,
        paused: sea.ctx.state.paused,
      };
    },
    jump: () => sea.ctx.events.emit(GameEvents.JUMP),
    skipJump: () => sea.jump.requestSkip(),
    teleport: (x, depth) => {
      sea.placeAt(x, depth * 90);
      sea.startSwimming(true);
    },
    steer: (wx, wy) => {
      const v = sea.view;
      const sx = (wx - v.left) * v.zoom;
      const sy = (wy - v.top) * v.zoom;
      const t = sea.swimInput.tracker;
      t.cancel(VIRTUAL_POINTER);
      t.down(VIRTUAL_POINTER, sx, sy, performance.now() - 1000);
      t.move(VIRTUAL_POINTER, sx + 100, sy);
      t.move(VIRTUAL_POINTER, sx, sy);
    },
    release: () => sea.swimInput.tracker.cancel(VIRTUAL_POINTER),
    swap: () => sea.ctx.events.emit(GameEvents.SWAP),
    pause: () => sea.ctx.events.emit(GameEvents.PAUSE),
    resume: () => sea.ctx.events.emit(GameEvents.RESUME),
    toDock: (wet = true) => {
      sea.ctx.state.menuOpen = false;
      sea.goToDock(wet);
      sea.refreshPause();
    },
    freeze: (on) => sea.setFrozen(on),
    setTimeScale: (s) => {
      sea.timeScale = s;
    },
    emote: (id, e) => sea.sisters[id].setEmote(e),
    sit: () => {
      for (const s of sea.both) s.sitAt(s.x, sea.world.dock.deckY, false);
    },
  };
  (window as unknown as { __ocean: OceanTestApi }).__ocean = api;
}
