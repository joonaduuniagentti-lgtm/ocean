/**
 * Keeps the canvas matched to the screen model (DESIGN §3): measures the window, sizes the
 * backing store (capped DPR, capped long side, quality scale), tells listeners, and exposes the
 * logical-unit size to CSS as `--u` so the DOM UI scales with the game.
 */
import type Phaser from 'phaser';
import { computeScreen, type ScreenModel } from '../core/screen.ts';
import { SCREEN } from '../config/tuning.ts';

type Listener = (m: ScreenModel) => void;

export class ScreenManager {
  model: ScreenModel;
  private resolutionScale = 1;
  private game: Phaser.Game | null = null;
  private readonly listeners: Listener[] = [];
  private pending = false;

  constructor() {
    this.model = this.measure();
    this.publishCss();
    const schedule = (): void => this.schedule();
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    document.addEventListener('fullscreenchange', schedule);
  }

  attach(game: Phaser.Game): void {
    this.game = game;
    this.apply(true);
  }

  onChange(l: Listener): void {
    this.listeners.push(l);
  }

  setResolutionScale(s: number): void {
    if (s === this.resolutionScale) return;
    this.resolutionScale = s;
    this.apply(true);
  }

  private measure(): ScreenModel {
    const w = Math.round(window.visualViewport?.width ?? window.innerWidth);
    const h = Math.round(window.visualViewport?.height ?? window.innerHeight);
    return computeScreen(w || window.innerWidth, h || window.innerHeight, window.devicePixelRatio || 1, this.resolutionScale ?? 1, SCREEN);
  }

  private schedule(): void {
    if (this.pending) return;
    this.pending = true;
    requestAnimationFrame(() => {
      this.pending = false;
      this.apply(false);
    });
  }

  private publishCss(): void {
    const root = document.documentElement.style;
    root.setProperty('--u', `${this.model.cssPerUnit}px`);
    document.documentElement.classList.toggle('portrait', this.model.portrait);
  }

  private apply(force: boolean): void {
    const prev = this.model;
    this.model = this.measure();
    this.publishCss();
    const m = this.model;
    const changed = force || m.backingWidth !== prev.backingWidth || m.backingHeight !== prev.backingHeight || m.portrait !== prev.portrait;
    if (!changed) return;
    if (this.game && (this.game.scale.width !== m.backingWidth || this.game.scale.height !== m.backingHeight)) {
      this.game.scale.setGameSize(m.backingWidth, m.backingHeight);
    }
    for (const l of this.listeners) l(m);
  }
}
