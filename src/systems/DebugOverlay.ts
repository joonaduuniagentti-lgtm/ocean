/**
 * `?debug=1` overlay (DESIGN §12): frame rate, update time, awake entities, live particles,
 * draw calls and the quality tier, refreshed a few times per second. Draw calls are counted by
 * wrapping the WebGL draw functions (only when the overlay is on).
 */
import { DEBUG_OVERLAY_HZ } from '../config/tuning.ts';

export interface DebugStats {
  fps: number;
  updateMs: number;
  awake: number;
  particles: number;
  tier: string;
  phase: string;
  leadX: number;
  leadY: number;
  /** Follower position on screen in CSS pixels (for automated tests). */
  followerCssX: number;
  followerCssY: number;
  /** Lights drawn into the light map this frame (0 when the darkness pass is off). */
  lights: number;
  /** Audio state: none (before the first tap), running or suspended. */
  audio: string;
}

export class DrawCallCounter {
  calls = 0;
  lastFrame = 0;

  constructor(gl: WebGLRenderingContext | WebGL2RenderingContext) {
    const g = gl as WebGL2RenderingContext;
    const wrap = <K extends 'drawArrays' | 'drawElements' | 'drawArraysInstanced' | 'drawElementsInstanced'>(name: K): void => {
      const fn = g[name] as unknown as ((...args: unknown[]) => void) | undefined;
      if (typeof fn !== 'function') return;
      const bound = fn.bind(g);
      (g as unknown as Record<string, unknown>)[name] = (...args: unknown[]): void => {
        this.calls++;
        bound(...args);
      };
    };
    wrap('drawArrays');
    wrap('drawElements');
    wrap('drawArraysInstanced');
    wrap('drawElementsInstanced');
  }

  /** Call at the start of each frame. */
  endFrame(): void {
    this.lastFrame = this.calls;
    this.calls = 0;
  }
}

export class DebugOverlay {
  readonly el: HTMLElement;
  private next = 0;
  private updateAvg = 0;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'debug';
    this.el.setAttribute('aria-hidden', 'true');
    parent.appendChild(this.el);
  }

  sampleUpdate(ms: number): void {
    this.updateAvg += (ms - this.updateAvg) * 0.1;
  }

  render(now: number, s: DebugStats, drawCalls: number): void {
    if (now < this.next) return;
    this.next = now + 1000 / DEBUG_OVERLAY_HZ;
    this.el.textContent =
      `fps ${s.fps.toFixed(0)}  update ${this.updateAvg.toFixed(2)} ms  draw calls ${drawCalls}\n` +
      `awake ${s.awake}  particles ${s.particles}  lights ${s.lights}  quality ${s.tier}  ${s.phase}  audio ${s.audio}\n` +
      `lead x ${s.leadX.toFixed(0)}  depth ${(s.leadY / 90).toFixed(1)} m`;
    this.el.dataset.leadX = s.leadX.toFixed(1);
    this.el.dataset.leadY = s.leadY.toFixed(1);
    this.el.dataset.followerX = s.followerCssX.toFixed(1);
    this.el.dataset.followerY = s.followerCssY.toFixed(1);
    this.el.dataset.drawCalls = String(drawCalls);
    this.el.dataset.updateMs = this.updateAvg.toFixed(3);
    this.el.dataset.awake = String(s.awake);
    this.el.dataset.audio = s.audio;
  }
}
