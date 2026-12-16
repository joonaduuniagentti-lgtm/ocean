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
    });
    const onPhase = (p: PhaseName): void => overlay.show(p);
    const onLead = (id: CharacterId): void => overlay.setLead(id);
    const onPaused = (paused: boolean): void => {
      overlay.setMenu(ctx.state.menuOpen);
      overlay.setPaused(paused);
      overlay.setPortrait(ctx.screen.model.portrait);
    };
    events.on(GameEvents.PHASE, onPhase);
    events.on(GameEvents.LEAD, onLead);
    events.on(GameEvents.PAUSED, onPaused);
    overlay.show(ctx.state.phase);
    overlay.setLead(ctx.state.lead);
    overlay.setPortrait(ctx.screen.model.portrait);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      events.off(GameEvents.PHASE, onPhase);
      events.off(GameEvents.LEAD, onLead);
      events.off(GameEvents.PAUSED, onPaused);
    });
  }
}
