/** Things shared by the scenes: screen, options, save, quality, events and the UI state. */
import type Phaser from 'phaser';
import type { SaveData } from '../core/save.ts';
import type { CharacterId } from '../data/characters.ts';
import type { DebugOverlay } from '../systems/DebugOverlay.ts';
import type { LaunchParams } from '../systems/params.ts';
import type { Quality } from '../systems/Quality.ts';
import type { ScreenManager } from '../systems/ScreenManager.ts';
import type { Overlay } from '../ui/Overlay.ts';

export type PhaseName = 'boot' | 'dock' | 'jump' | 'swim';

/** Events between the scenes and the DOM UI. */
export const GameEvents = {
  PHASE: 'phase',
  LEAD: 'lead',
  PAUSED: 'paused',
  JUMP: 'request-jump',
  PAUSE: 'request-pause',
  RESUME: 'request-resume',
  TO_DOCK: 'request-dock',
  SWAP: 'request-swap',
} as const;

export interface GameContext {
  screen: ScreenManager;
  params: LaunchParams;
  save: SaveData;
  quality: Quality;
  events: Phaser.Events.EventEmitter;
  overlay: Overlay;
  debug: DebugOverlay | null;
  state: {
    phase: PhaseName;
    lead: CharacterId;
    paused: boolean;
    menuOpen: boolean;
  };
}

const KEY = 'ocean.context';

export function setContext(game: Phaser.Game, ctx: GameContext): void {
  game.registry.set(KEY, ctx);
}

export function getContext(scene: Phaser.Scene): GameContext {
  return scene.registry.get(KEY) as GameContext;
}
