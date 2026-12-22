/**
 * Audio hooks (DESIGN §11): what the game tells the sound system. `SynthAudio` generates the
 * sound; `SilentAudio` records the calls (unit tests, browsers without Web Audio).
 */
export type AudioCue =
  | 'jump'
  | 'bell'
  | 'bellSmall'
  | 'splash'
  | 'bubbles'
  | 'swap'
  | 'tap'
  | 'play'
  | 'newSpecies'
  | 'friend'
  | 'found'
  | 'bookChime'
  | 'sharkWarning'
  | 'caught'
  | 'bookComplete'
  | 'lampOn'
  | 'lampOff'
  | 'signCome'
  | 'signAway'
  | 'signPlay'
  | 'giggle'
  | 'magicOn'
  | 'magicOff'
  | 'gate'
  | 'keyTaken'
  | 'keyTurn'
  | 'doorOpen'
  | 'coins'
  | 'seedTaken'
  | 'seedGrows'
  | 'treasure'
  | 'allTreasure'
  | 'plantWakes';

export interface AudioHooks {
  /** The shark tension layer: 0 (calm) .. 1 (chase). Called every frame while swimming. */
  setTension(level: number): void;
  /** A one-off sound. */
  cue(name: AudioCue): void;
  /** A musical note (a jellyfish's own note): semitones above the base note. */
  note(semitone: number): void;
  /** A crystal's chime, like a glockenspiel bar: semitones above the base note. */
  chime(semitone: number): void;
  /** Where the lead is (the ambient bed follows the depth); `onDock` above the water. */
  setDepth(metres: number, onDock: boolean): void;
  /** A soft echo on every sound effect (in the caves). */
  setEcho(on: boolean): void;
  setSound(on: boolean): void;
  setMusic(on: boolean): void;
  /** Paused (menu, book, phone upright) and page hidden: silent. */
  setPaused(paused: boolean): void;
  setHidden(hidden: boolean): void;
  /** Once per frame. */
  update(dt: number): void;
  /** 'none' before the first tap, else the audio context's state. */
  readonly state: string;
}

/** No sound yet; remembers the last tension level so tests can read it. */
export class SilentAudio implements AudioHooks {
  tension = 0;
  readonly cues: AudioCue[] = [];

  setTension(level: number): void {
    this.tension = level;
  }

  cue(name: AudioCue): void {
    if (this.cues.length > 32) this.cues.shift();
    this.cues.push(name);
  }

  readonly notes: number[] = [];
  readonly state = 'none';

  note(semitone: number): void {
    if (this.notes.length > 32) this.notes.shift();
    this.notes.push(semitone);
  }

  readonly chimes: number[] = [];

  chime(semitone: number): void {
    if (this.chimes.length > 32) this.chimes.shift();
    this.chimes.push(semitone);
  }

  setDepth(): void {}
  setEcho(): void {}
  setSound(): void {}
  setMusic(): void {}
  setPaused(): void {}
  setHidden(): void {}
  update(): void {}
}
