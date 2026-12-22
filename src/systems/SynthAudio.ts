/**
 * Sound generated in code with Web Audio (DESIGN §11); no audio files.
 *
 * - Music bus: the sea (looped noise through a low-pass filter, swelling like waves), a bright
 *   pad for the lit water and a dark one for the deep (crossfaded by depth), the shark's pulse.
 * - Sound bus: short effects built from oscillators and noise bursts, each with a tiny envelope.
 *
 * Nothing starts before the first tap (browsers require it). Separate sound and music toggles;
 * everything fades out and the context is suspended while the page is hidden or the game paused.
 * Per-frame calls (`setTension`, `setDepth`) only touch audio parameters when values change.
 */
import { mixFor, noteHz, type Mix } from '../core/audioMix.ts';
import { AUDIO } from '../config/tuning.ts';
import type { AudioCue, AudioHooks } from './audio.ts';

type Ctx = AudioContext;

interface Voice {
  osc: OscillatorNode;
  gain: GainNode;
}

export class SynthAudio implements AudioHooks {
  private ctx: Ctx | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private echoGain!: GainNode;
  private echoOn = false;
  private seaGain!: GainNode;
  private seaFilter!: BiquadFilterNode;
  private shallowGain!: GainNode;
  private deepGain!: GainNode;
  private tensionGain!: GainNode;
  private pulseLfo!: OscillatorNode;
  private noise!: AudioBuffer;
  private readonly mix: Mix = { sea: 0, seaCutoff: 800, shallow: 0, deep: 0, tension: 0, pulseRate: 1 };
  private readonly applied: Mix = { sea: -1, seaCutoff: -1, shallow: -1, deep: -1, tension: -1, pulseRate: -1 };
  private depth = 0;
  private dock = true;
  private tension = 0;
  private paused = false;
  private hidden = false;
  private readonly last: Partial<Record<AudioCue | 'note' | 'chime', number>> = {};
  private plinkIn = 3;
  private readonly mixIn = { depth: 0, tension: 0, dock: true };
  private readonly unlock = (): void => this.start();
  /** For tests and the debug overlay: how many cues and notes actually played. */
  played = 0;

  constructor(
    private soundOn: boolean,
    private musicOn: boolean,
  ) {
    for (const ev of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(ev, this.unlock, { capture: true, passive: true });
  }

  /** 'none' before the first tap, then the context's state. */
  get state(): string {
    return this.ctx ? this.ctx.state : 'none';
  }

  /** Creates the audio graph on the first tap (or resumes it after a pause). */
  private start(): void {
    if (this.ctx) {
      if (!this.paused && !this.hidden && this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined);
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    let ctx: Ctx;
    try {
      ctx = new Ctor({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    this.ctx = ctx;
    this.build(ctx);
    this.applyToggles(0);
    this.applyRunning();
  }

  private build(ctx: Ctx): void {
    const t = ctx.currentTime;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0;
    this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0;
    this.sfxBus.connect(this.master);
    // The caves' echo: every effect comes back a few times, softer and duller.
    this.echoGain = ctx.createGain();
    this.echoGain.gain.value = 0;
    const delay = ctx.createDelay(1);
    delay.delayTime.value = AUDIO.echoTime;
    const again = ctx.createGain();
    again.gain.value = AUDIO.echoAgain;
    const dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 1700;
    this.sfxBus.connect(this.echoGain).connect(delay).connect(dull).connect(this.master);
    dull.connect(again).connect(delay);
    this.applyEcho();

    // Two seconds of noise, reused by the sea and every noisy effect.
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // The sea: filtered noise, swelling slowly like waves.
    const sea = ctx.createBufferSource();
    sea.buffer = this.noise;
    sea.loop = true;
    this.seaFilter = ctx.createBiquadFilter();
    this.seaFilter.type = 'lowpass';
    this.seaFilter.frequency.value = 800;
    this.seaGain = ctx.createGain();
    this.seaGain.gain.value = 0;
    const swell = ctx.createGain();
    swell.gain.value = 0.7;
    const waveLfo = ctx.createOscillator();
    waveLfo.frequency.value = 0.11;
    const waveDepth = ctx.createGain();
    waveDepth.gain.value = 0.3;
    waveLfo.connect(waveDepth).connect(swell.gain);
    sea.connect(this.seaFilter).connect(swell).connect(this.seaGain).connect(this.musicBus);
    sea.start(t);
    waveLfo.start(t);

    // Pads: a few soft, slowly breathing voices each, through a gentle low-pass.
    this.shallowGain = this.pad(ctx, AUDIO.shallowChord, AUDIO.shallowBase, 1500, 'triangle');
    this.deepGain = this.pad(ctx, AUDIO.deepChord, AUDIO.deepBase, 650, 'sine');

    // The shark's pulse: a low two-note hum, beating with an LFO.
    const pulseFilter = ctx.createBiquadFilter();
    pulseFilter.type = 'lowpass';
    pulseFilter.frequency.value = 240;
    this.tensionGain = ctx.createGain();
    this.tensionGain.gain.value = 0;
    const beat = ctx.createGain();
    beat.gain.value = 0.5;
    this.pulseLfo = ctx.createOscillator();
    this.pulseLfo.frequency.value = 1.2;
    const beatDepth = ctx.createGain();
    beatDepth.gain.value = 0.5;
    this.pulseLfo.connect(beatDepth).connect(beat.gain);
    for (const semis of [0, 7]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = noteHz(AUDIO.pulseBase, semis);
      o.connect(pulseFilter);
      o.start(t);
    }
    pulseFilter.connect(beat).connect(this.tensionGain).connect(this.musicBus);
    this.pulseLfo.start(t);
  }

  private pad(ctx: Ctx, chord: readonly number[], base: number, cutoff: number, type: OscillatorType): GainNode {
    const out = ctx.createGain();
    out.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    filter.connect(out).connect(this.musicBus);
    const t = ctx.currentTime;
    chord.forEach((semis, i) => {
      const v: Voice = { osc: ctx.createOscillator(), gain: ctx.createGain() };
      v.osc.type = type;
      v.osc.frequency.value = noteHz(base, semis);
      v.osc.detune.value = (i % 2 === 0 ? 1 : -1) * 4;
      v.gain.gain.value = 0.12;
      // Each voice breathes at its own slow rate, so the chord keeps shimmering.
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.023;
      const depth = ctx.createGain();
      depth.gain.value = 0.09;
      lfo.connect(depth).connect(v.gain.gain);
      v.osc.connect(v.gain).connect(filter);
      v.osc.start(t);
      lfo.start(t + i * 0.7);
    });
    return out;
  }

  // ------------------------------------------------------------------ hooks

  setTension(level: number): void {
    this.tension = level;
  }

  setDepth(metres: number, onDock: boolean): void {
    this.depth = metres;
    this.dock = onDock;
  }

  setSound(on: boolean): void {
    this.soundOn = on;
    this.applyToggles(0.15);
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    this.applyToggles(0.6);
  }

  /** The game is paused (menu, book, phone upright): fade out and stop the clock. */
  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    this.applyRunning();
  }

  /** The page is hidden: silence at once. */
  setHidden(hidden: boolean): void {
    if (hidden === this.hidden) return;
    this.hidden = hidden;
    this.applyRunning();
  }

  private applyToggles(time: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.musicOn ? AUDIO.musicVolume : 0, t, Math.max(0.01, time / 3));
    this.sfxBus.gain.setTargetAtTime(this.soundOn ? AUDIO.soundVolume : 0, t, Math.max(0.01, time / 3));
  }

  setEcho(on: boolean): void {
    this.echoOn = on;
    this.applyEcho();
  }

  private applyEcho(): void {
    if (this.ctx) this.echoGain.gain.setTargetAtTime(this.echoOn ? AUDIO.echo : 0, this.ctx.currentTime, 0.1);
  }

  private applyRunning(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const silent = this.paused || this.hidden;
    const t = ctx.currentTime;
    if (silent) {
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(0, t, this.hidden ? 0.01 : 0.06);
      // Suspend once faded, so nothing runs while hidden or paused.
      window.setTimeout(() => {
        if ((this.paused || this.hidden) && ctx.state === 'running') void ctx.suspend().catch(() => undefined);
      }, this.hidden ? 60 : 300);
    } else {
      void ctx.resume().catch(() => undefined);
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(AUDIO.masterVolume, t, 0.4);
    }
  }

  /** Follows the mix every frame (cheap: parameters change only when values move). */
  update(dt: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const mi = this.mixIn;
    mi.depth = this.depth;
    mi.tension = this.tension;
    mi.dock = this.dock;
    const m = mixFor(mi, AUDIO.mix, this.mix);
    const t = ctx.currentTime;
    this.follow(this.seaGain.gain, m.sea * AUDIO.seaLevel, 'sea', 0.01, 0.8, t);
    this.follow(this.seaFilter.frequency, m.seaCutoff, 'seaCutoff', 15, 0.8, t);
    this.follow(this.shallowGain.gain, m.shallow * AUDIO.padLevel, 'shallow', 0.01, 1.2, t);
    this.follow(this.deepGain.gain, m.deep * AUDIO.padLevel, 'deep', 0.01, 1.2, t);
    this.follow(this.tensionGain.gain, m.tension * AUDIO.pulseLevel, 'tension', 0.01, 0.5, t);
    this.follow(this.pulseLfo.frequency, m.pulseRate, 'pulseRate', 0.05, 0.5, t);
    // Now and then a soft pentatonic plink in the lit water, a lower one in the deep.
    if (!this.musicOn || this.dock) return;
    this.plinkIn -= dt;
    if (this.plinkIn <= 0) {
      this.plinkIn = AUDIO.plinkEvery[0] + Math.random() * (AUDIO.plinkEvery[1] - AUDIO.plinkEvery[0]);
      const steps = AUDIO.pentatonic;
      const semis = steps[Math.floor(Math.random() * steps.length)] as number;
      const deep = m.deep > 0.5;
      this.bell(this.musicBus, noteHz(deep ? AUDIO.deepBase * 4 : AUDIO.shallowBase * 2, semis), 0.05 * (1 - m.tension), 2.4);
    }
  }

  /** Moves a parameter toward a value when it changed by more than `eps`. */
  private follow(param: AudioParam, v: number, k: keyof Mix, eps: number, tc: number, t: number): void {
    if (Math.abs(v - this.applied[k]) < eps) return;
    param.setTargetAtTime(v, t, tc);
    this.applied[k] = v;
  }

  // ------------------------------------------------------------------ effects

  note(semitone: number): void {
    if (!this.ready('note', 0.08)) return;
    this.bell(this.sfxBus, noteHz(AUDIO.noteBase, semitone), 0.22, 1.8);
    this.bell(this.sfxBus, noteHz(AUDIO.noteBase, semitone + 12), 0.05, 0.9);
  }

  chime(semitone: number): void {
    if (!this.ready('chime', 0.05)) return;
    // A glockenspiel bar: a bright tone with a quick inharmonic shimmer over it.
    const f = noteHz(AUDIO.noteBase, semitone + 12);
    this.bell(this.sfxBus, f, 0.16, 1.3);
    this.bell(this.sfxBus, f * 2.76, 0.045, 0.35);
    this.bell(this.sfxBus, f * 5.4, 0.018, 0.14);
  }

  cue(name: AudioCue): void {
    if (!this.ready(name, name === 'bubbles' ? 0.15 : 0.06)) return;
    const s = this.sfxBus;
    const n = AUDIO.noteBase;
    switch (name) {
      case 'jump':
        this.whoosh(s, 900, 2600, 0.35, 0.12);
        break;
      case 'splash':
        this.noiseBurst(s, 'lowpass', 1400, 0.5, 0.35);
        this.tone(s, 'sine', 140, 60, 0.25, 0.3);
        this.blips(s, 5, 0.25);
        break;
      case 'bubbles':
        this.blips(s, 3, 0.18);
        break;
      case 'swap':
        this.whoosh(s, 500, 1800, 0.25, 0.1);
        this.tone(s, 'triangle', noteHz(n, 0), noteHz(n, 7), 0.16, 0.08);
        break;
      case 'tap':
        this.tone(s, 'triangle', noteHz(n, 12), noteHz(n, 16), 0.12, 0.08);
        break;
      case 'play':
        this.arp(s, [0, 4, 7], 0.08, 0.12);
        break;
      case 'giggle':
        // "Hihihi": quick little rising chirps, each a bit lower.
        [24, 22, 21, 19].forEach((k, i) => this.tone(s, 'triangle', noteHz(n, k), noteHz(n, k + 3), 0.07, 0.06, i * 0.09));
        break;
      case 'friend':
        this.arp(s, [0, 4, 7, 12], 0.09, 0.13);
        break;
      case 'newSpecies':
        this.arp(s, [7, 12, 16, 19], 0.07, 0.14);
        break;
      case 'found':
        this.arp(s, [12, 16, 19, 24, 28], 0.06, 0.12);
        break;
      case 'bookChime':
        this.bell(s, noteHz(n, 19), 0.12, 1.4);
        this.bell(s, noteHz(n, 24), 0.08, 1.6);
        break;
      case 'bookComplete':
        this.arp(s, [0, 4, 7, 12, 7, 12, 16, 19, 24], 0.11, 0.15);
        break;
      case 'lampOn':
      case 'lampOff':
        this.noiseBurst(s, 'highpass', 3000, 0.03, 0.25);
        this.tone(s, 'square', name === 'lampOn' ? 1800 : 1400, name === 'lampOn' ? 1800 : 1100, 0.025, 0.05);
        break;
      case 'signCome':
        // Two notes up, like "come here".
        this.tone(s, 'triangle', noteHz(n, 7), noteHz(n, 7), 0.12, 0.07);
        this.tone(s, 'triangle', noteHz(n, 12), noteHz(n, 12), 0.16, 0.07, 0.12);
        break;
      case 'signAway':
        // A soft swish going down.
        this.whoosh(s, 1800, 600, 0.22, 0.07);
        this.tone(s, 'triangle', noteHz(n, 12), noteHz(n, 5), 0.2, 0.06);
        break;
      case 'signPlay':
        this.arp(s, [0, 4, 7, 12, 16], 0.07, 0.12);
        break;
      case 'magicOn':
        // A glittering run up over a soft whoosh.
        this.whoosh(s, 700, 3200, 0.8, 0.06);
        [0, 4, 7, 11, 12, 16, 19, 23, 24].forEach((k, i) => this.bell(s, noteHz(n, k + 12), 0.055, 0.9, i * 0.07));
        break;
      case 'magicOff':
        this.whoosh(s, 2600, 700, 0.6, 0.05);
        [24, 19, 16, 12, 7].forEach((k, i) => this.bell(s, noteHz(n, k + 12), 0.05, 0.8, i * 0.08));
        break;
      case 'gate':
        // Down into the dark: a soft whoosh and a few bubbles.
        this.whoosh(s, 1500, 320, 0.45, 0.12);
        this.blips(s, 5, 0.14);
        break;
      case 'keyTaken':
        this.arp(s, [12, 16, 19, 24], 0.09, 0.14);
        break;
      case 'keyTurn':
        this.noiseBurst(s, 'highpass', 2600, 0.05, 0.3);
        this.tone(s, 'square', 900, 700, 0.05, 0.05);
        this.tone(s, 'square', 620, 520, 0.07, 0.06, 0.28);
        break;
      case 'doorOpen':
        // Heavy stone rolling, then a warm chord.
        this.noiseBurst(s, 'lowpass', 220, 1.9, 0.6);
        this.tone(s, 'sine', 62, 46, 1.8, 0.28);
        [0, 7, 12, 16, 19, 24].forEach((k, i) => this.bell(s, noteHz(n, k), 0.11, 2.4, 0.7 + i * 0.11));
        break;
      case 'coins':
        for (let i = 0; i < 5; i++) this.bell(s, noteHz(n, 31 + ((i * 5) % 9)), 0.045, 0.22, i * 0.045);
        break;
      case 'treasure':
        // The lid thumps open, a bright run up and a jingle of coins.
        this.tone(s, 'sine', 170, 90, 0.14, 0.2);
        this.arp(s, [12, 19, 24, 28], 0.055, 0.12);
        for (let i = 0; i < 7; i++) this.bell(s, noteHz(n, 31 + ((i * 7) % 12)), 0.04, 0.26, 0.14 + i * 0.05);
        break;
      case 'allTreasure':
        this.arp(s, [0, 4, 7, 12, 16, 19, 24, 28, 31, 36], 0.085, 0.14);
        for (let i = 0; i < 24; i++) this.bell(s, noteHz(n, 31 + ((i * 5) % 14)), 0.03, 0.3, 0.7 + i * 0.09);
        break;
      case 'seedTaken':
        this.bell(s, noteHz(n, 16), 0.13, 0.9);
        this.bell(s, noteHz(n, 23), 0.08, 1.1, 0.09);
        break;
      case 'seedGrows':
        // Something shooting up: a slide and a soft chord opening.
        this.tone(s, 'sine', noteHz(n, -5), noteHz(n, 12), 0.7, 0.13);
        [0, 7, 12, 16, 23].forEach((k, i) => this.bell(s, noteHz(n, k + 12), 0.075, 1.8, 0.35 + i * 0.09));
        break;
      case 'plantWakes':
        this.bell(s, noteHz(n, [12, 14, 16, 19, 21, 24][Math.floor(Math.random() * 6)] as number), 0.07, 1.1);
        break;
      case 'sharkWarning':
        this.tone(s, 'triangle', noteHz(AUDIO.pulseBase * 2, 0), noteHz(AUDIO.pulseBase * 2, 0), 0.35, 0.18);
        this.tone(s, 'triangle', noteHz(AUDIO.pulseBase * 2, 1), noteHz(AUDIO.pulseBase * 2, 1), 0.45, 0.18, 0.4);
        break;
      case 'bell':
        // A deep bell with a ringing overtone.
        this.bell(s, noteHz(n, -12), 0.26, 3.2);
        this.bell(s, noteHz(n, -5), 0.08, 2.2);
        this.bell(s, noteHz(n, 4), 0.05, 1.4);
        break;
      case 'bellSmall':
        this.bell(s, noteHz(n, 12), 0.16, 1.8);
        this.bell(s, noteHz(n, 19), 0.05, 1.1);
        break;
      case 'caught':
        this.blips(s, 10, 0.3);
        this.tone(s, 'sine', 600, 150, 0.7, 0.15);
        break;
    }
  }

  /** True when a cue may play now (sound on, running, and not the same cue a moment ago). */
  private ready(name: AudioCue | 'note' | 'chime', gap: number): boolean {
    const ctx = this.ctx;
    if (!ctx || !this.soundOn || this.paused || this.hidden || ctx.state !== 'running') return false;
    const t = ctx.currentTime;
    if (t - (this.last[name] ?? -1) < gap) return false;
    this.last[name] = t;
    this.played++;
    return true;
  }

  private env(bus: AudioNode, peak: number, attack: number, decay: number, start: number): GainNode {
    const ctx = this.ctx as Ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
    g.connect(bus);
    return g;
  }

  private tone(bus: AudioNode, type: OscillatorType, f0: number, f1: number, dur: number, peak: number, delay = 0): void {
    const ctx = this.ctx as Ctx;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(this.env(bus, peak, 0.01, dur, t));
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** A soft bell: a sine with a slow decay. */
  private bell(bus: AudioNode, f: number, peak: number, decay: number, delay = 0): void {
    const ctx = this.ctx as Ctx;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    o.connect(this.env(bus, peak, 0.008, decay, t));
    o.start(t);
    o.stop(t + decay + 0.05);
  }

  private arp(bus: AudioNode, semis: readonly number[], step: number, peak: number): void {
    semis.forEach((s, i) => this.bell(bus, noteHz(AUDIO.noteBase, s), peak, 0.6, i * step));
  }

  private noiseBurst(bus: AudioNode, type: BiquadFilterType, f: number, dur: number, peak: number): void {
    const ctx = this.ctx as Ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = f;
    src.connect(filter).connect(this.env(bus, peak, 0.005, dur, t));
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  private whoosh(bus: AudioNode, f0: number, f1: number, dur: number, peak: number): void {
    const ctx = this.ctx as Ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.5;
    filter.frequency.setValueAtTime(f0, t);
    filter.frequency.exponentialRampToValueAtTime(f1, t + dur);
    src.connect(filter).connect(this.env(bus, peak, dur * 0.4, dur * 0.6, t));
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  /** Little rising bubble blips. */
  private blips(bus: AudioNode, n: number, spread: number): void {
    for (let i = 0; i < n; i++) {
      const f = 500 + Math.random() * 700;
      this.tone(bus, 'sine', f, f * 1.8, 0.06, 0.05, Math.random() * spread);
    }
  }
}
