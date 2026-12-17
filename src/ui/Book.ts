/**
 * The fish book (DESIGN §8): a full-screen page with one card per species, listed straight from
 * the species data. Unmet species are dark silhouettes with a hint where to find them; met ones
 * show their portrait and name. Three stars: met, played, friend.
 */
import { bookComplete, bookProgress, starsOf } from '../core/book.ts';
import type { SpeciesDef } from '../core/content/schema.ts';
import type { SaveData } from '../core/save.ts';
import { CREATURES } from '../config/tuning.ts';
import { t, tData } from '../data/strings.fi.ts';
import { ICON_CLOSE, ICON_HEART, ICON_MOON, starIcon } from './icons.ts';
import { drawPortrait } from './portrait.ts';

interface Card {
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  title: HTMLElement;
  hint: HTMLElement;
  stars: HTMLElement[];
  /** What the portrait currently shows ('' = not drawn yet). */
  drawn: '' | 'silhouette' | 'colour';
}

const SILHOUETTE = '#0B3A5B';
const PORTRAIT_W = 132;
const PORTRAIT_H = 84;

export class BookView {
  readonly root: HTMLElement;
  private readonly cards: Card[] = [];
  private readonly count: HTMLElement;
  private readonly done: HTMLElement;
  private readonly grid: HTMLElement;
  private opened = false;
  private readonly namesEl: HTMLElement;

  constructor(
    parent: HTMLElement,
    private readonly species: readonly SpeciesDef[],
    onClose: () => void,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'book';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', t('book'));
    const page = document.createElement('div');
    page.className = 'book-page';
    this.root.appendChild(page);
    const head = document.createElement('header');
    head.className = 'book-head';
    page.appendChild(head);
    const title = document.createElement('h2');
    title.textContent = t('book');
    head.appendChild(title);
    this.namesEl = document.createElement('span');
    this.namesEl.className = 'book-names';
    head.appendChild(this.namesEl);
    this.count = document.createElement('span');
    this.count.className = 'book-count';
    head.appendChild(this.count);
    this.done = document.createElement('span');
    this.done.className = 'book-done';
    this.done.textContent = t('bookDone');
    head.appendChild(this.done);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'round book-close';
    close.setAttribute('aria-label', t('close'));
    close.innerHTML = `<span class="disc">${ICON_CLOSE}</span>`;
    close.addEventListener('click', (e) => {
      e.preventDefault();
      onClose();
    });
    head.appendChild(close);
    this.grid = document.createElement('div');
    this.grid.className = 'book-grid';
    this.grid.dataset.scroll = '1';
    page.appendChild(this.grid);
    for (const sp of species) {
      const el = document.createElement('div');
      el.className = 'card';
      el.dataset.species = sp.id;
      const canvas = document.createElement('canvas');
      canvas.className = 'portrait';
      canvas.setAttribute('aria-hidden', 'true');
      el.appendChild(canvas);
      const titleEl = document.createElement('div');
      titleEl.className = 'card-name';
      el.appendChild(titleEl);
      const hint = document.createElement('div');
      hint.className = 'card-hint';
      el.appendChild(hint);
      const row = document.createElement('div');
      row.className = 'stars';
      const stars: HTMLElement[] = [];
      for (const key of ['starMet', 'starPlayed', 'starFriend'] as const) {
        const s = document.createElement('span');
        s.className = 'star';
        s.setAttribute('aria-label', t(key));
        s.innerHTML = starIcon();
        row.appendChild(s);
        stars.push(s);
      }
      el.appendChild(row);
      const heart = document.createElement('span');
      heart.className = 'friend-badge';
      heart.innerHTML = ICON_HEART;
      heart.setAttribute('aria-hidden', 'true');
      el.appendChild(heart);
      if (sp.time === 'night') {
        // Only out at night: a little moon in the corner.
        const moon = document.createElement('span');
        moon.className = 'night-badge';
        moon.innerHTML = ICON_MOON;
        moon.setAttribute('aria-label', t('night'));
        el.appendChild(moon);
      }
      this.grid.appendChild(el);
      this.cards.push({ el, canvas, title: titleEl, hint, stars, drawn: '' });
    }
    parent.appendChild(this.root);
  }

  /** The players' names under the title (plain text). */
  setNames(text: string): void {
    this.namesEl.textContent = text;
  }

  get isOpen(): boolean {
    return this.opened;
  }

  open(save: SaveData): void {
    this.opened = true;
    this.root.classList.add('open');
    this.refresh(save);
    this.grid.scrollTop = 0;
  }

  close(): void {
    this.opened = false;
    this.root.classList.remove('open');
  }

  /** Updates every card from the save. */
  refresh(save: SaveData): void {
    const fp = CREATURES.friendPlays;
    this.species.forEach((sp, i) => {
      const card = this.cards[i] as Card;
      const st = starsOf(save.book[sp.id], fp);
      card.el.dataset.met = st.met ? 'yes' : 'no';
      card.el.dataset.stars = String((st.met ? 1 : 0) + (st.played ? 1 : 0) + (st.friend ? 1 : 0));
      card.el.classList.toggle('friend', st.friend);
      card.title.textContent = st.met ? tData(sp.name) : t('unknownSpecies');
      card.hint.textContent = tData(sp.hint);
      card.stars.forEach((s, k) => s.classList.toggle('on', k === 0 ? st.met : k === 1 ? st.played : st.friend));
      const want = st.met ? 'colour' : 'silhouette';
      if (card.drawn !== want) {
        drawPortrait(card.canvas, sp, PORTRAIT_W, PORTRAIT_H, st.met ? null : SILHOUETTE);
        card.drawn = want;
      }
    });
    const ids = this.species.map((s) => s.id);
    const p = bookProgress(save, ids, fp);
    this.count.innerHTML = `${starIcon()}<span>${p.stars} / ${p.max}</span>`;
    this.root.classList.toggle('complete', bookComplete(save, ids, fp));
  }
}
