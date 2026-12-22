/**
 * The DOM layer over the canvas (render layer 8): crisp text in the bundled rounded font, real
 * buttons, and safe-area aware placement via CSS. It only shows UI that works in this stage.
 */
import type { SpeciesDef } from '../core/content/schema.ts';
import { displayName, type SaveData } from '../core/save.ts';
import { CHARACTERS, type CharacterId } from '../data/characters.ts';
import { DEV_PLACES } from '../data/devPlaces.ts';
import { t } from '../data/strings.fi.ts';
import { DEV_MENU } from '../config/tuning.ts';
import type { PhaseName } from '../app/context.ts';
import { BookView } from './Book.ts';
import { ICON_BOOK, ICON_DOCK, ICON_FIN, ICON_GEAR, ICON_HAND, ICON_MOON, ICON_PAUSE, ICON_PLAY, ICON_ROTATE, ICON_SIGN_AWAY, ICON_SIGN_COME, ICON_SIGN_PLAY, ICON_SUN, starIcon, swapIcon } from './icons.ts';
import { NamesPanel, SettingsPanel } from './Settings.ts';

export interface OverlayHandlers {
  jump(): void;
  pause(): void;
  resume(): void;
  toDock(): void;
  swap(): void;
  openBook(): void;
  closeBook(): void;
  /** The day/night button. */
  toggleNight(): void;
  /** A hand-signal button. */
  signal(name: 'come' | 'away' | 'play'): void;
  openSettings(): void;
  closeSettings(): void;
  setSound(on: boolean): void;
  setMusic(on: boolean): void;
  setCalm(on: boolean): void;
  setNames(big: string, little: string): void;
  resetBook(): void;
  /** The first-launch names panel was closed (with names, or skipped: empty strings). */
  namesDone(big: string, little: string): void;
  /** The developer menu (a long press on the pause button). */
  openDev(): void;
  closeDev(): void;
  devGo(id: string): void;
}

const WIPE_BUBBLES = 26;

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
  private readonly bookBtn: HTMLButtonElement;
  private readonly settingsBtn: HTMLButtonElement;
  private readonly nightBtn: HTMLButtonElement;
  /** The hand-signal buttons at the top centre (while swimming). */
  private readonly signs: HTMLElement;
  private readonly menu: HTMLElement;
  private readonly dev: HTMLElement;
  private readonly hintSwim: HTMLElement;
  private readonly hintTap: HTMLElement;
  private settings: SettingsPanel | null = null;
  private namesPanel: NamesPanel | null = null;
  private readonly rotate: HTMLElement;
  private readonly loading: HTMLElement;
  private readonly bar: HTMLElement;
  private readonly sharkAlert: HTMLElement;
  private readonly wipeEl: HTMLElement;
  private readonly cheer: HTMLElement;
  private book: BookView | null = null;
  private handlers: OverlayHandlers | null = null;
  private wipeTimer = 0;
  private readonly fadeEl: HTMLElement;
  private fadeTimer = 0;
  private pulseTimer = 0;

  constructor(parent: HTMLElement) {
    this.root = el('div', 'ui', parent);
    this.title = el('h1', 'title', this.root, t('title'));
    this.jump = el('button', 'jump', this.root, `<span>${t('jump')}</span>`);
    this.jump.type = 'button';
    this.pauseBtn = el('button', 'round pause', this.root, `<span class="disc">${ICON_PAUSE}</span>`);
    this.pauseBtn.type = 'button';
    this.pauseBtn.setAttribute('aria-label', t('pause'));
    const corner = el('div', 'corner', this.root);
    this.swapBtn = el('button', 'swap', corner, '<span class="pill"></span>');
    this.swapBtn.type = 'button';
    this.swapBtn.setAttribute('aria-label', t('swap'));
    this.settingsBtn = el('button', 'round settings-btn', corner, `<span class="disc">${ICON_GEAR}</span>`);
    this.settingsBtn.type = 'button';
    this.settingsBtn.setAttribute('aria-label', t('settings'));
    this.nightBtn = el('button', 'round night-btn', corner, `<span class="disc">${ICON_MOON}</span>`);
    this.nightBtn.type = 'button';
    this.nightBtn.setAttribute('aria-label', t('night'));
    this.bookBtn = el('button', 'round book-btn', corner, `<span class="disc">${ICON_BOOK}</span><span class="badge"></span>`);
    this.bookBtn.type = 'button';
    this.bookBtn.setAttribute('aria-label', t('book'));
    this.signs = el('div', 'signs', this.root);
    const signBtns = (
      [
        ['come', ICON_SIGN_COME],
        ['away', ICON_SIGN_AWAY],
        ['play', ICON_SIGN_PLAY],
      ] as const
    ).map(([name, icon]) => {
      const b = el('button', `round sign-btn sign-${name}`, this.signs, `<span class="disc">${icon}</span>`);
      b.type = 'button';
      b.setAttribute('aria-label', t(name === 'come' ? 'signCome' : name === 'away' ? 'signAway' : 'signPlay'));
      return [name, b] as const;
    });
    this.sharkAlert = el('div', 'shark-alert', this.root, `<span class="disc">${ICON_FIN}</span><span class="arrow"></span>`);
    this.sharkAlert.setAttribute('role', 'img');
    this.sharkAlert.setAttribute('aria-label', t('sharkNear'));
    this.menu = el('div', 'menu', this.root);
    this.menu.setAttribute('role', 'dialog');
    this.menu.setAttribute('aria-label', t('pause'));
    const panel = el('div', 'panel', this.menu);
    const resume = el('button', 'menu-btn resume', panel, `<span class="disc">${ICON_PLAY}</span><span class="label">${t('resume')}</span>`);
    const book = el('button', 'menu-btn to-book', panel, `<span class="disc">${ICON_BOOK}</span><span class="label">${t('book')}</span>`);
    const settings = el('button', 'menu-btn to-settings', panel, `<span class="disc">${ICON_GEAR}</span><span class="label">${t('settings')}</span>`);
    const dock = el('button', 'menu-btn dock', panel, `<span class="disc">${ICON_DOCK}</span><span class="label">${t('toDock')}</span>`);
    for (const b of [resume, book, settings, dock]) b.type = 'button';
    // The developer menu: places to jump straight to (opened by holding the pause button).
    this.dev = el('div', 'dev-menu', this.root);
    this.dev.setAttribute('role', 'dialog');
    this.dev.setAttribute('aria-label', t('devTitle'));
    const devPanel = el('div', 'dev-panel', this.dev);
    el('h2', 'dev-title', devPanel, t('devTitle'));
    const devClose = el('button', 'dev-close', devPanel, '×');
    devClose.type = 'button';
    devClose.setAttribute('aria-label', t('close'));
    const devPlaces = el('div', 'dev-places', devPanel);
    const placeBtns = DEV_PLACES.map((p) => {
      const b = el('button', 'dev-place', devPlaces);
      b.type = 'button';
      b.textContent = t(p.label);
      b.dataset.place = p.id;
      return [p.id, b] as const;
    });
    this.hintSwim = el('div', 'hint hint-swim', this.root, `<span class="hint-ring"></span><span class="hint-hand">${ICON_HAND}</span>`);
    this.hintSwim.setAttribute('role', 'img');
    this.hintSwim.setAttribute('aria-label', t('hintSwim'));
    this.hintTap = el('div', 'hint hint-tap', this.root, `<span class="hint-ring"></span><span class="hint-hand">${ICON_HAND}</span>`);
    this.hintTap.setAttribute('role', 'img');
    this.hintTap.setAttribute('aria-label', t('hintTap'));
    this.cheer = el('div', 'cheer', this.root, `<div class="cheer-book">${ICON_BOOK}</div><div class="cheer-stars">${starIcon()}${starIcon()}${starIcon()}</div>`);
    this.cheer.setAttribute('aria-label', t('bookDone'));
    this.wipeEl = el('div', 'wipe', this.root);
    this.wipeEl.setAttribute('aria-hidden', 'true');
    el('div', 'wipe-fill', this.wipeEl);
    for (let i = 0; i < WIPE_BUBBLES; i++) {
      const b = el('span', 'wipe-bubble', this.wipeEl);
      // Fixed pseudo-random layout so the wipe looks the same every time.
      const r = (n: number): number => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
      b.style.setProperty('--x', `${(i / WIPE_BUBBLES) * 100 + r(1) * 6 - 3}%`);
      b.style.setProperty('--s', `${0.6 + r(2) * 1.1}`);
      b.style.setProperty('--d', `${r(3) * 0.22}s`);
    }
    this.fadeEl = el('div', 'fade', this.root);
    this.fadeEl.setAttribute('aria-hidden', 'true');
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
    // A tap pauses; holding the button for a long while opens the developer menu instead.
    let holdTimer = 0;
    let held = false;
    const endHold = (): void => {
      window.clearTimeout(holdTimer);
      this.pauseBtn.classList.remove('holding');
    };
    this.pauseBtn.style.setProperty('--hold', `${DEV_MENU.holdSeconds - DEV_MENU.showAfter}s`);
    this.pauseBtn.style.setProperty('--hold-delay', `${DEV_MENU.showAfter}s`);
    this.pauseBtn.addEventListener('pointerdown', () => {
      held = false;
      endHold();
      this.pauseBtn.classList.add('holding');
      holdTimer = window.setTimeout(() => {
        held = true;
        endHold();
        this.handlers?.openDev();
      }, DEV_MENU.holdSeconds * 1000);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) this.pauseBtn.addEventListener(type, endHold);
    this.pauseBtn.addEventListener('contextmenu', (e) => e.preventDefault());
    on(this.pauseBtn, () => {
      // The click that ends a long hold does not pause as well.
      if (held) {
        held = false;
        return;
      }
      this.handlers?.pause();
    });
    on(devClose, () => this.handlers?.closeDev());
    for (const [id, b] of placeBtns) on(b, () => this.handlers?.devGo(id));
    this.dev.addEventListener('click', (e) => {
      if (e.target === this.dev) this.handlers?.closeDev();
    });
    on(resume, () => this.handlers?.resume());
    on(dock, () => this.handlers?.toDock());
    on(this.swapBtn, () => this.handlers?.swap());
    on(this.bookBtn, () => this.handlers?.openBook());
    on(this.nightBtn, () => this.handlers?.toggleNight());
    for (const [name, b] of signBtns) on(b, () => this.handlers?.signal(name));
    on(book, () => this.handlers?.openBook());
    on(settings, () => this.handlers?.openSettings());
    on(this.settingsBtn, () => this.handlers?.openSettings());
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

  /** Creates the fish book page (needs the species list). */
  attachBook(species: readonly SpeciesDef[]): void {
    this.book = new BookView(this.root, species, () => this.handlers?.closeBook());
    this.settings = new SettingsPanel(this.root, {
      close: () => this.handlers?.closeSettings(),
      setSound: (on) => this.handlers?.setSound(on),
      setMusic: (on) => this.handlers?.setMusic(on),
      setCalm: (on) => this.handlers?.setCalm(on),
      setNames: (b, l) => this.handlers?.setNames(b, l),
      resetBook: () => this.handlers?.resetBook(),
    });
    this.namesPanel = new NamesPanel(this.root, (b, l) => this.handlers?.namesDone(b, l));
    // Keep the loading screen and the rotate overlay above the book.
    this.root.appendChild(this.wipeEl);
    this.root.appendChild(this.rotate);
    this.root.appendChild(this.loading);
  }

  setProgress(p: number): void {
    this.bar.style.width = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
  }

  /** Which controls are visible in each phase. */
  show(phase: PhaseName): void {
    this.root.dataset.phase = phase;
    this.loading.hidden = phase !== 'boot';
    this.title.hidden = phase !== 'dock';
    this.jump.hidden = phase !== 'dock';
    this.pauseBtn.hidden = phase !== 'swim';
    this.swapBtn.hidden = phase !== 'swim';
    this.bookBtn.hidden = phase !== 'dock' && phase !== 'swim';
    this.settingsBtn.hidden = phase !== 'dock';
    this.nightBtn.hidden = phase !== 'dock' && phase !== 'swim';
    this.signs.hidden = phase !== 'swim';
    if (phase !== 'swim') {
      this.setSharkAlert(false, 0, 0.5);
      this.hideHints();
    }
  }

  /** The signal buttons rest (dimmed, not pressable) while the sisters' hands are busy riding. */
  setSignals(on: boolean): void {
    if (on) delete this.signs.dataset.off;
    else this.signs.dataset.off = '';
  }

  /** The swap button rests while the player steers the fox. */
  setSwap(on: boolean): void {
    if (on) delete this.swapBtn.dataset.off;
    else this.swapBtn.dataset.off = '';
  }

  /** Day or night: the button shows what a tap switches to (the moon by day, the sun at night). */
  setNight(on: boolean): void {
    this.root.dataset.night = on ? 'on' : 'off';
    (this.nightBtn.querySelector('.disc') as HTMLElement).innerHTML = on ? ICON_SUN : ICON_MOON;
    this.nightBtn.setAttribute('aria-label', t(on ? 'day' : 'night'));
  }

  setLead(lead: CharacterId): void {
    const follow: CharacterId = lead === 'big' ? 'little' : 'big';
    this.root.dataset.lead = lead;
    (this.swapBtn.querySelector('.pill') as HTMLElement).innerHTML = swapIcon(CHARACTERS[lead], CHARACTERS[follow]);
  }

  setDev(open: boolean): void {
    this.dev.classList.toggle('open', open);
    this.root.dataset.dev = open ? 'open' : 'closed';
  }

  setMenu(open: boolean): void {
    this.menu.classList.toggle('open', open);
    this.root.dataset.menu = open ? 'open' : 'closed';
    if (open) (this.menu.querySelector('.resume') as HTMLElement).focus({ preventScroll: true });
  }

  /** Opens or closes the fish book, filled from the save. */
  setBook(open: boolean, save: SaveData): void {
    if (!this.book) return;
    if (open) {
      this.book.open(save);
      this.bookBtn.classList.remove('new');
    } else this.book.close();
    this.root.dataset.book = open ? 'open' : 'closed';
  }

  refreshBook(save: SaveData): void {
    if (this.book?.isOpen) this.book.refresh(save);
  }

  /** Something new in the book: the button bounces and shows a dot until the book is opened. */
  notifyBook(): void {
    this.bookBtn.classList.add('new');
    this.bookBtn.classList.remove('pulse');
    // Restart the bounce animation.
    void this.bookBtn.offsetWidth;
    this.bookBtn.classList.add('pulse');
    window.clearTimeout(this.pulseTimer);
    this.pulseTimer = window.setTimeout(() => this.bookBtn.classList.remove('pulse'), 1200);
  }

  /** Settings changed: the open panel shows them. */
  refreshSettings(save: SaveData): void {
    if (this.settings?.isOpen) this.settings.refresh(save);
  }

  setSettings(open: boolean, save: SaveData): void {
    if (!this.settings) return;
    this.root.dataset.settings = open ? 'open' : 'closed';
    if (open === this.settings.isOpen) return;
    if (open) this.settings.open(save);
    else this.settings.close();
  }

  setNamesPanel(open: boolean, save: SaveData): void {
    if (!this.namesPanel) return;
    // The panel closes itself on its buttons, so the attribute is kept in step either way.
    this.root.dataset.names = open ? 'open' : 'closed';
    if (open === this.namesPanel.isOpen) return;
    if (open) this.namesPanel.open(save);
    else this.namesPanel.close();
  }

  /** Shows the players' names where they fit: the swap button's label and the fish book. */
  setNames(save: SaveData): void {
    const big = displayName(save.names.big, t('bigDefaultName'));
    const little = displayName(save.names.little, t('littleDefaultName'));
    this.names = { big, little };
    this.swapBtn.setAttribute('aria-label', `${t('swap')}: ${big}, ${little}`);
    this.swapBtn.title = `${big} ⇄ ${little}`;
    this.book?.setNames(`${big} & ${little}`);
  }

  private names = { big: '', little: '' };

  /** Where the hand shows "touch and hold to swim" (CSS px), or hidden. */
  showSwimHint(x: number, y: number): void {
    this.hintTap.classList.remove('open');
    this.place(this.hintSwim, x, y);
  }

  /** Where the hand taps a creature (CSS px). */
  showTapHint(x: number, y: number): void {
    this.hintSwim.classList.remove('open');
    this.place(this.hintTap, x, y);
  }

  hideHints(): void {
    this.hintSwim.classList.remove('open');
    this.hintTap.classList.remove('open');
  }

  private place(e: HTMLElement, x: number, y: number): void {
    e.classList.add('open');
    e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  /** The fin at the screen edge where the shark is coming from. */
  setSharkAlert(on: boolean, side: number, yFraction: number): void {
    this.sharkAlert.classList.toggle('open', on);
    this.sharkAlert.classList.toggle('left', side < 0);
    this.sharkAlert.classList.toggle('right', side >= 0);
    this.sharkAlert.style.top = `${(yFraction * 100).toFixed(1)}%`;
  }

  /** The bubble wipe after a catch; `onCovered` runs once the screen is full of bubbles. */
  wipe(onCovered: () => void, coverMs: number, totalMs: number): void {
    this.wipeEl.classList.remove('run');
    void this.wipeEl.offsetWidth;
    this.wipeEl.style.setProperty('--wipe', `${totalMs}ms`);
    this.wipeEl.classList.add('run');
    window.clearTimeout(this.wipeTimer);
    window.setTimeout(onCovered, coverMs);
    this.wipeTimer = window.setTimeout(() => this.wipeEl.classList.remove('run'), totalMs + 50);
  }

  /** Fades quickly to black, runs `onCovered` in the dark, and fades back in. */
  fade(onCovered: () => void, coverMs: number, holdMs: number, revealMs: number): void {
    const el = this.fadeEl;
    el.style.transitionDuration = `${coverMs}ms`;
    el.classList.add('open');
    window.clearTimeout(this.fadeTimer);
    this.fadeTimer = window.setTimeout(() => {
      onCovered();
      this.fadeTimer = window.setTimeout(() => {
        el.style.transitionDuration = `${revealMs}ms`;
        el.classList.remove('open');
      }, holdMs);
    }, coverMs + 30);
  }

  /** The book is complete: a golden book with stars over the dock and a glowing book button. */
  setCelebration(on: boolean): void {
    this.cheer.classList.toggle('open', on);
    this.bookBtn.classList.toggle('glow', on);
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
