/** Entry point: page setup, shared context and the Phaser game. */
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import './ui/ui.css';
import Phaser from 'phaser';
import { setContext, type GameContext } from './app/context.ts';
import { browserStorage, loadSave, writeSave } from './core/save.ts';
import { FRAME } from './config/tuning.ts';
import { FIRST_LEAD } from './data/characters.ts';
import { SPECIES } from './data/species/index.ts';
import { t } from './data/strings.fi.ts';
import { BootScene } from './scenes/BootScene.ts';
import { SeaScene } from './scenes/sea/SeaScene.ts';
import { UiScene } from './scenes/UiScene.ts';
import { DebugOverlay } from './systems/DebugOverlay.ts';
import { blockBrowserGestures } from './systems/lifecycle.ts';
import { readParams } from './systems/params.ts';
import { Quality } from './systems/Quality.ts';
import { SynthAudio } from './systems/SynthAudio.ts';
import { ScreenManager } from './systems/ScreenManager.ts';
import { Overlay } from './ui/Overlay.ts';

const QUALITY_SETTING: Record<string, number | null> = { auto: null, high: 0, medium: 1, low: 2 };

function start(): void {
  blockBrowserGestures();
  const params = readParams(window.location.search);
  const save = loadSave(browserStorage());
  const screen = new ScreenManager();
  const overlay = new Overlay(document.body);
  overlay.attachBook(SPECIES);
  overlay.setNames(save);
  const quality = new Quality(params.quality ?? QUALITY_SETTING[save.settings.quality] ?? null);
  const ctx: GameContext = {
    screen,
    params,
    save,
    quality,
    events: new Phaser.Events.EventEmitter(),
    overlay,
    debug: params.debug ? new DebugOverlay(overlay.root) : null,
    audio: new SynthAudio(save.settings.sound, save.settings.music),
    persist: () => writeSave(browserStorage(), save),
    state: { phase: 'boot', lead: FIRST_LEAD, paused: false, menuOpen: false, bookOpen: false, settingsOpen: false, namesOpen: false, devOpen: false },
  };
  const m = screen.model;
  let game: Phaser.Game;
  try {
    game = new Phaser.Game({
    type: Phaser.WEBGL,
    parent: 'game',
    width: m.backingWidth,
    height: m.backingHeight,
    backgroundColor: '#58CFE2',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.NO_CENTER, width: m.backingWidth, height: m.backingHeight },
    render: { antialias: true, roundPixels: false, powerPreference: 'high-performance' },
    input: { activePointers: 3, mouse: { preventDefaultWheel: true } },
    audio: { noAudio: true },
    banner: false,
    disableContextMenu: true,
    // No startup cap on frame steps: a slow phone must not crawl in slow motion after launch.
    fps: { target: FRAME.targetFps, panicMax: FRAME.startupCapFrames },
    scene: [BootScene, SeaScene, UiScene],
    });
  } catch (e) {
    // No WebGL: say so instead of leaving the loading bar up.
    console.error(e);
    overlay.showError(t('noWebgl'));
    return;
  }
  setContext(game, ctx);
}

/**
 * Offline play (PWA): the service worker written at build time precaches the game. Registered
 * relative to the page, so it works under any sub-path; not in the dev server.
 */
function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || location.protocol === 'file:') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => undefined);
  });
}

start();
registerServiceWorker();
