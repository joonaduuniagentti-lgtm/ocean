/**
 * The settings panel (dock and pause menu) and the first-launch names panel (DESIGN §4, §13).
 * Player-typed names are only ever put into the page as input values and text, never as HTML.
 */
import { cleanTypedName, displayName, type SaveData } from '../core/save.ts';
import { CHARACTERS, type CharacterId } from '../data/characters.ts';
import { t } from '../data/strings.fi.ts';
import { ICON_CHECK, ICON_CLOSE, ICON_FIN, ICON_MUSIC, ICON_MUSIC_OFF, ICON_NO_FIN, ICON_RESET, ICON_SOUND, ICON_SOUND_OFF, faceIcon } from './icons.ts';

export interface SettingsHandlers {
  close(): void;
  setSound(on: boolean): void;
  setMusic(on: boolean): void;
  setCalm(on: boolean): void;
  setNames(big: string, little: string): void;
  resetBook(): void;
}

const IDS: readonly CharacterId[] = ['big', 'little'];

function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  parent.appendChild(e);
  return e;
}

function iconButton(parent: HTMLElement, cls: string, icon: string, label: string): HTMLButtonElement {
  const b = make('button', `menu-btn ${cls}`, parent);
  b.type = 'button';
  const disc = make('span', 'disc', b);
  disc.innerHTML = icon;
  const l = make('span', 'label', b);
  l.textContent = label;
  return b;
}

/** Two text inputs with the sisters' faces; values are the names shown (defaults prefilled). */
class NameFields {
  readonly inputs: Record<CharacterId, HTMLInputElement>;

  constructor(parent: HTMLElement, onInput: () => void) {
    const row = make('div', 'names', parent);
    const inputs = {} as Record<CharacterId, HTMLInputElement>;
    for (const id of IDS) {
      const field = make('label', `name-field name-${id}`, row);
      const face = make('span', 'face', field);
      face.innerHTML = faceIcon(CHARACTERS[id]);
      const input = make('input', 'name-input', field);
      input.type = 'text';
      input.maxLength = 24;
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.enterKeyHint = 'done';
      input.setAttribute('aria-label', `${t('nameOf')}: ${t(CHARACTERS[id].defaultName)}`);
      input.addEventListener('input', onInput);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') input.blur();
      });
      inputs[id] = input;
    }
    this.inputs = inputs;
  }

  fill(save: SaveData): void {
    for (const id of IDS) this.inputs[id].value = displayName(save.names[id], t(CHARACTERS[id].defaultName));
  }

  /** The names to store ('' = the default). */
  read(): Record<CharacterId, string> {
    return {
      big: cleanTypedName(this.inputs.big.value, t(CHARACTERS.big.defaultName)),
      little: cleanTypedName(this.inputs.little.value, t(CHARACTERS.little.defaultName)),
    };
  }
}

export class SettingsPanel {
  readonly root: HTMLElement;
  private readonly sound: HTMLButtonElement;
  private readonly music: HTMLButtonElement;
  private readonly calm: HTMLButtonElement;
  private readonly names: NameFields;
  private readonly reset: HTMLButtonElement;
  private readonly confirm: HTMLElement;
  private save: SaveData | null = null;

  constructor(parent: HTMLElement, private readonly h: SettingsHandlers) {
    this.root = make('div', 'sheet settings', parent);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', t('settings'));
    const page = make('div', 'sheet-page', this.root);
    page.dataset.scroll = '1';
    const head = make('header', 'sheet-head', page);
    const title = make('h2', '', head);
    title.textContent = t('settings');
    const close = make('button', 'round sheet-close', head);
    close.type = 'button';
    close.setAttribute('aria-label', t('close'));
    close.innerHTML = `<span class="disc">${ICON_CLOSE}</span>`;
    close.addEventListener('click', (e) => {
      e.preventDefault();
      this.commitNames();
      h.close();
    });
    const toggles = make('div', 'toggles', page);
    this.sound = iconButton(toggles, 'sound', ICON_SOUND, t('sound'));
    this.music = iconButton(toggles, 'music', ICON_MUSIC, t('music'));
    this.calm = iconButton(toggles, 'calm', ICON_FIN, t('calmMode'));
    this.sound.addEventListener('click', () => this.save && h.setSound(!this.save.settings.sound));
    this.music.addEventListener('click', () => this.save && h.setMusic(!this.save.settings.music));
    this.calm.addEventListener('click', () => this.save && h.setCalm(!this.save.settings.calmMode));
    const namesTitle = make('h3', '', page);
    namesTitle.textContent = t('names');
    this.names = new NameFields(page, () => undefined);
    for (const id of IDS) this.names.inputs[id].addEventListener('change', () => this.commitNames());
    const foot = make('div', 'sheet-foot', page);
    this.reset = make('button', 'pill-btn reset', foot);
    this.reset.type = 'button';
    this.reset.innerHTML = `<span class="icon">${ICON_RESET}</span>`;
    make('span', '', this.reset).textContent = t('resetBook');
    this.confirm = make('div', 'confirm', foot);
    make('span', 'confirm-text', this.confirm).textContent = t('resetAsk');
    const yes = make('button', 'pill-btn yes', this.confirm);
    yes.type = 'button';
    yes.textContent = t('yes');
    const no = make('button', 'pill-btn no', this.confirm);
    no.type = 'button';
    no.textContent = t('no');
    this.reset.addEventListener('click', () => this.setConfirm(true));
    no.addEventListener('click', () => this.setConfirm(false));
    yes.addEventListener('click', () => {
      h.resetBook();
      this.setConfirm(false);
    });
    this.setConfirm(false);
  }

  get isOpen(): boolean {
    return this.root.classList.contains('open');
  }

  open(save: SaveData): void {
    this.save = save;
    this.names.fill(save);
    this.setConfirm(false);
    this.refresh(save);
    this.root.classList.add('open');
  }

  close(): void {
    if (this.isOpen) this.commitNames();
    this.root.classList.remove('open');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }

  refresh(save: SaveData): void {
    const st = save.settings;
    const set = (b: HTMLButtonElement, on: boolean, iconOn: string, iconOff: string): void => {
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.classList.toggle('on', on);
      (b.querySelector('.disc') as HTMLElement).innerHTML = on ? iconOn : iconOff;
    };
    set(this.sound, st.sound, ICON_SOUND, ICON_SOUND_OFF);
    set(this.music, st.music, ICON_MUSIC, ICON_MUSIC_OFF);
    set(this.calm, st.calmMode, ICON_NO_FIN, ICON_FIN);
  }

  private commitNames(): void {
    const n = this.names.read();
    if (this.save && (n.big !== this.save.names.big || n.little !== this.save.names.little)) this.h.setNames(n.big, n.little);
  }

  private setConfirm(on: boolean): void {
    this.reset.hidden = on;
    this.confirm.hidden = !on;
  }
}

/** First launch on the dock: who is swimming? Prefilled with the default names; skippable. */
export class NamesPanel {
  readonly root: HTMLElement;
  private readonly names: NameFields;

  constructor(parent: HTMLElement, onDone: (big: string, little: string) => void) {
    this.root = make('div', 'sheet names-panel', parent);
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', t('namesTitle'));
    const page = make('div', 'sheet-page', this.root);
    page.dataset.scroll = '1';
    const head = make('header', 'sheet-head', page);
    make('h2', '', head).textContent = t('namesTitle');
    const close = make('button', 'round sheet-close', head);
    close.type = 'button';
    close.setAttribute('aria-label', t('close'));
    close.innerHTML = `<span class="disc">${ICON_CLOSE}</span>`;
    this.names = new NameFields(page, () => undefined);
    const ok = make('button', 'pill-btn primary names-ok', page);
    ok.type = 'button';
    ok.innerHTML = `<span class="icon">${ICON_CHECK}</span>`;
    make('span', '', ok).textContent = t('done');
    const finish = (keep: boolean): void => {
      const n = keep ? this.names.read() : { big: '', little: '' };
      this.close();
      onDone(n.big, n.little);
    };
    ok.addEventListener('click', (e) => {
      e.preventDefault();
      finish(true);
    });
    close.addEventListener('click', (e) => {
      e.preventDefault();
      finish(false);
    });
  }

  get isOpen(): boolean {
    return this.root.classList.contains('open');
  }

  open(save: SaveData): void {
    this.names.fill(save);
    this.root.classList.add('open');
  }

  close(): void {
    this.root.classList.remove('open');
    (document.activeElement as HTMLElement | null)?.blur?.();
  }
}
