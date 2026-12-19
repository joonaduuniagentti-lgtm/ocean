/** Things shared by the scenes: screen, options, save, quality, events and the UI state. */
import type Phaser from 'phaser';
import type { SaveData } from '../core/save.ts';
import type { AudioHooks } from '../systems/audio.ts';
import type { CharacterId } from '../data/characters.ts';
import type { DebugOverlay } from '../systems/DebugOverlay.ts';
import type { LaunchParams } from '../systems/params.ts';
import type { Quality } from '../systems/Quality.ts';
import type { ScreenManager } from '../systems/ScreenManager.ts';
import type { Overlay } from '../ui/Overlay.ts';

export type PhaseName = 'boot' | 'dock' | 'jump' | 'swim' | 'caught';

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
  BOOK_OPEN: 'request-book-open',
  BOOK_CLOSE: 'request-book-close',
  CALM: 'request-calm-toggle',
  SETTINGS_OPEN: 'request-settings-open',
  SETTINGS_CLOSE: 'request-settings-close',
  RESET_BOOK: 'request-reset-book',
  /** The first-launch names panel closed (payload: big, little; '' = default). */
  NAMES_DONE: 'names-done',
  /** The day/night button. */
  NIGHT: 'request-night-toggle',
  /** A hand-signal button (payload: 'come' | 'away' | 'play'). */
  SIGNAL: 'request-signal',
  /** The developer menu (a long press on the pause button): open, close, and go to a place (payload: place id). */
  DEV_OPEN: 'request-dev-open',
  DEV_CLOSE: 'request-dev-close',
  DEV_GO: 'request-dev-go',
  /** The fish book changed (payload: species id, and whether it is something new). */
  BOOK_CHANGED: 'book-changed',
} as const;

export interface GameContext {
  screen: ScreenManager;
  params: LaunchParams;
  save: SaveData;
  quality: Quality;
  events: Phaser.Events.EventEmitter;
  overlay: Overlay;
  debug: DebugOverlay | null;
  audio: AudioHooks;
  /** Writes the save to local storage (returns false when storage is unavailable). */
  persist(): boolean;
  state: {
    phase: PhaseName;
    lead: CharacterId;
    paused: boolean;
    menuOpen: boolean;
    bookOpen: boolean;
    settingsOpen: boolean;
    namesOpen: boolean;
    /** The developer menu is open. */
    devOpen: boolean;
  };
}

const KEY = 'ocean.context';

export function setContext(game: Phaser.Game, ctx: GameContext): void {
  game.registry.set(KEY, ctx);
}

export function getContext(scene: Phaser.Scene): GameContext {
  return scene.registry.get(KEY) as GameContext;
}
