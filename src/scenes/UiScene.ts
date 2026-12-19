/**
 * UI overlay scene (render layer 8). Owns the DOM overlay's wiring: buttons send requests to the
 * sea scene through the shared events; phase, leader, pause and orientation changes update it.
 */
import Phaser from 'phaser';
import { GameEvents, getContext, type PhaseName } from '../app/context.ts';
import type { CharacterId } from '../data/characters.ts';
import { requestFullscreenLandscape } from '../systems/lifecycle.ts';

export class UiScene extends Phaser.Scene {
  constructor() {
    super('Ui');
  }

  create(): void {
    const ctx = getContext(this);
    const { overlay, events } = ctx;
    overlay.bind({
      jump: () => {
        requestFullscreenLandscape();
        events.emit(GameEvents.JUMP);
      },
      pause: () => events.emit(GameEvents.PAUSE),
      resume: () => events.emit(GameEvents.RESUME),
      toDock: () => events.emit(GameEvents.TO_DOCK),
      swap: () => events.emit(GameEvents.SWAP),
      openBook: () => events.emit(GameEvents.BOOK_OPEN),
      closeBook: () => events.emit(GameEvents.BOOK_CLOSE),
      toggleNight: () => events.emit(GameEvents.NIGHT),
      signal: (name) => events.emit(GameEvents.SIGNAL, name),
      openSettings: () => events.emit(GameEvents.SETTINGS_OPEN),
      closeSettings: () => events.emit(GameEvents.SETTINGS_CLOSE),
      setSound: (on) => {
        ctx.save.settings.sound = on;
        ctx.persist();
        ctx.audio.setSound(on);
        overlay.refreshSettings(ctx.save);
      },
      setMusic: (on) => {
        ctx.save.settings.music = on;
        ctx.persist();
        ctx.audio.setMusic(on);
        overlay.refreshSettings(ctx.save);
      },
      setCalm: (on) => {
        if (ctx.save.settings.calmMode !== on) events.emit(GameEvents.CALM);
      },
      setNames: (big, little) => {
        ctx.save.names.big = big;
        ctx.save.names.little = little;
        ctx.persist();
        overlay.setNames(ctx.save);
      },
      resetBook: () => events.emit(GameEvents.RESET_BOOK),
      namesDone: (big, little) => events.emit(GameEvents.NAMES_DONE, big, little),
      openDev: () => events.emit(GameEvents.DEV_OPEN),
      closeDev: () => events.emit(GameEvents.DEV_CLOSE),
      devGo: (id) => events.emit(GameEvents.DEV_GO, id),
    });
    const onPhase = (p: PhaseName): void => overlay.show(p);
    const onLead = (id: CharacterId): void => overlay.setLead(id);
    const onPaused = (paused: boolean): void => {
      overlay.setMenu(ctx.state.menuOpen);
      overlay.setDev(ctx.state.devOpen);
      overlay.setBook(ctx.state.bookOpen, ctx.save);
      overlay.setSettings(ctx.state.settingsOpen, ctx.save);
      overlay.setNamesPanel(ctx.state.namesOpen, ctx.save);
      // Hints would show through the menus.
      if (ctx.state.menuOpen || ctx.state.bookOpen || ctx.state.settingsOpen || ctx.state.devOpen) overlay.hideHints();
      overlay.setPaused(paused);
      overlay.setPortrait(ctx.screen.model.portrait);
    };
    const onBook = (_id: string, isNew: boolean): void => {
      if (isNew) {
        overlay.notifyBook();
        ctx.audio.cue('bookChime');
      }
      overlay.refreshBook(ctx.save);
    };
    events.on(GameEvents.PHASE, onPhase);
    events.on(GameEvents.LEAD, onLead);
    events.on(GameEvents.PAUSED, onPaused);
    events.on(GameEvents.BOOK_CHANGED, onBook);
    overlay.show(ctx.state.phase);
    overlay.setLead(ctx.state.lead);
    // The sea scene may have opened something (the names panel) before this scene existed.
    onPaused(ctx.state.paused);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      events.off(GameEvents.PHASE, onPhase);
      events.off(GameEvents.LEAD, onLead);
      events.off(GameEvents.PAUSED, onPaused);
      events.off(GameEvents.BOOK_CHANGED, onBook);
    });
  }
}
