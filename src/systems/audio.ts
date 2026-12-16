/**
 * Audio hooks (DESIGN §11). Sound arrives in stage 6; the game already calls these hooks at the
 * right moments, so the audio system only has to implement them.
 */
export type AudioCue = 'splash' | 'play' | 'newSpecies' | 'friend' | 'found' | 'sharkWarning' | 'caught' | 'bookComplete' | 'lampOn' | 'lampOff';

export interface AudioHooks {
  /** The shark tension layer: 0 (calm) .. 1 (chase). Called every frame while swimming. */
  setTension(level: number): void;
  /** A one-off sound. */
  cue(name: AudioCue): void;
  /** A musical note (a jellyfish's own note): semitones above the base note. */
  note(semitone: number): void;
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

  note(semitone: number): void {
    if (this.notes.length > 32) this.notes.shift();
    this.notes.push(semitone);
  }
}
