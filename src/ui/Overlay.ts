/**
 * The DOM layer over the canvas (render layer 8): crisp text in the bundled rounded font, real
 * buttons, and safe-area aware placement via CSS. It only shows UI that works in this stage.
 */
import { CHARACTERS, type CharacterId } from '../data/characters.ts';
import { t } from '../data/strings.fi.ts';
import { ICON_DOCK, ICON_PAUSE, ICON_PLAY, ICON_ROTATE, swapIcon } from './icons.ts';

export interface OverlayHandlers {
  jump(): void;
  pause(): void;
  resume(): void;
  toDock(): void;
  swap(): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement, html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (html) e.innerHTML = html;
  parent.appendChild(e);
  return e;
}

export class Overlay {
  readonly root: HTMLElement;
  private readonly title: HTMLElement;
  private readonly jump: HTMLButtonElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly swapBtn: HTMLButtonElement;
  private readonly menu: HTMLElement;
  private readonly rotate: HTMLElement;
  private readonly loading: HTMLElement;
  private readonly bar: HTMLElement;
  private handlers: OverlayHandlers | null = null;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'ui', parent);
    this.title = el('h1', 'title', this.root, t('title'));
    this.jump = el('button', 'jump', this.root, `<span>${t('jump')}</span>`);
    this.jump.type = 'button';
    this.pauseBtn = el('button', 'round pause', this.root, `<span class="disc">${ICON_PAUSE}</span>`);
    this.pauseBtn.type = 'button';
    this.pauseBtn.setAttribute('aria-label', t('pause'));
    this.swapBtn = el('button', 'swap', this.root, '<span class="pill"></span>');
    this.swapBtn.type = 'button';
    this.swapBtn.setAttribute('aria-label', t('swap'));
    this.menu = el('div', 'menu', this.root);
    this.menu.setAttribute('role', 'dialog');
    this.menu.setAttribute('aria-label', t('pause'));
    const panel = el('div', 'panel', this.menu);
    const resume = el('button', 'menu-btn resume', panel, `<span class="disc">${ICON_PLAY}</span><span class="label">${t('resume')}</span>`);
    const dock = el('button', 'menu-btn dock', panel, `<span class="disc">${ICON_DOCK}</span><span class="label">${t('toDock')}</span>`);
    resume.type = 'button';
    dock.type = 'button';
    this.rotate = el('div', 'rotate', this.root, `<div class="rotate-icon">${ICON_ROTATE}</div><p>${t('rotate')}</p>`);
    this.loading = el('div', 'loading', this.root, `<div class="track"><div class="fill"></div></div>`);
    this.loading.setAttribute('aria-label', t('loading'));
    this.bar = this.loading.querySelector('.fill') as HTMLElement;

    const on = (b: HTMLElement, fn: () => void): void => {
      b.addEventListener('click', (e) => {
        e.preventDefault();
        fn();
      });
    };
    on(this.jump, () => this.handlers?.jump());
    on(this.pauseBtn, () => this.handlers?.pause());
    on(resume, () => this.handlers?.resume());
    on(dock, () => this.handlers?.toDock());
    on(this.swapBtn, () => this.handlers?.swap());
    // A tap on the dimmed area around the menu also continues.
    this.menu.addEventListener('click', (e) => {
      if (e.target === this.menu) this.handlers?.resume();
    });
    this.setLead('big');
    this.show('boot');
  }

  bind(h: OverlayHandlers): void {
    this.handlers = h;
  }

  setProgress(p: number): void {
    this.bar.style.width = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
  }

  /** Which controls are visible in each phase. */
  show(phase: 'boot' | 'dock' | 'jump' | 'swim'): void {
    this.root.dataset.phase = phase;
    this.loading.hidden = phase !== 'boot';
    this.title.hidden = phase !== 'dock';
    this.jump.hidden = phase !== 'dock';
    this.pauseBtn.hidden = phase !== 'swim';
    this.swapBtn.hidden = phase !== 'swim';
  }

  setLead(lead: CharacterId): void {
    const follow: CharacterId = lead === 'big' ? 'little' : 'big';
    this.root.dataset.lead = lead;
    (this.swapBtn.querySelector('.pill') as HTMLElement).innerHTML = swapIcon(CHARACTERS[lead], CHARACTERS[follow]);
  }

  setMenu(open: boolean): void {
    this.menu.classList.toggle('open', open);
    this.root.dataset.menu = open ? 'open' : 'closed';
    if (open) (this.menu.querySelector('.resume') as HTMLElement).focus({ preventScroll: true });
  }

  /** Replaces the loading bar with a message (the game cannot start). */
  showError(text: string): void {
    this.loading.innerHTML = '';
    const p = document.createElement('p');
    p.className = 'error';
    p.textContent = text;
    this.loading.appendChild(p);
  }

  setPaused(paused: boolean): void {
    this.root.dataset.paused = paused ? 'yes' : 'no';
  }

  setPortrait(portrait: boolean): void {
    this.rotate.classList.toggle('open', portrait);
  }
}
