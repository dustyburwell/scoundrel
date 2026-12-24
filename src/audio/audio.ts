/**
 * Chiptune audio: synthesized SFX and a small step-sequenced dungeon theme.
 * Everything is generated with WebAudio oscillators and a noise buffer.
 */

type Wave = OscillatorType;

export interface AudioSettings {
  sfx: boolean;
  music: boolean;
}

const KEY = 'scoundrel.audio.v1';

export class Chiptune {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private noise!: AudioBuffer;
  private musicTimer: number | null = null;
  private nextNoteTime = 0;
  private stepIndex = 0;
  settings: AudioSettings;

  constructor() {
    let saved: Partial<AudioSettings> = {};
    try {
      saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    } catch {
      /* ignore */
    }
    this.settings = { sfx: saved.sfx ?? true, music: saved.music ?? true };
  }

  /** Must be called from a user gesture. Safe to call repeatedly. */
  unlock() {
    if (!this.ctx) {
      const ctx = new AudioContext();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(ctx.destination);
      this.sfxBus = ctx.createGain();
      this.sfxBus.connect(this.master);
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.22;
      this.musicBus.connect(this.master);
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.applySettings();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setSettings(s: Partial<AudioSettings>) {
    this.settings = { ...this.settings, ...s };
    localStorage.setItem(KEY, JSON.stringify(this.settings));
    this.applySettings();
  }

  private applySettings() {
    if (!this.ctx) return;
    this.sfxBus.gain.value = this.settings.sfx ? 1 : 0;
    if (this.settings.music) this.startMusic();
    else this.stopMusic();
  }

  /* ---------------------------------------------------------------- sfx */

  private tone(
    freq: number,
    dur: number,
    opts: { wave?: Wave; vol?: number; slide?: number; delay?: number; bus?: GainNode } = {},
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const { wave = 'square', vol = 0.3, slide, delay = 0, bus = this.sfxBus } = opts;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(dur: number, opts: { vol?: number; freq?: number; delay?: number; q?: number } = {}) {
    const ctx = this.ctx;
    if (!ctx) return;
    const { vol = 0.3, freq = 2000, delay = 0, q = 1 } = opts;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + dur);
  }

  play(name: string) {
    if (!this.ctx || !this.settings.sfx) return;
    switch (name) {
      case 'click':
        this.tone(880, 0.04, { vol: 0.12 });
        break;
      case 'hover':
        this.tone(1320, 0.025, { vol: 0.05, wave: 'triangle' });
        break;
      case 'deal':
        this.hiss(0.06, { vol: 0.25, freq: 3500, q: 0.7 });
        this.tone(330, 0.05, { vol: 0.06, wave: 'triangle', slide: 520 });
        break;
      case 'summon':
        this.tone(220, 0.25, { vol: 0.08, wave: 'triangle', slide: 660 });
        break;
      case 'lunge':
        this.hiss(0.1, { vol: 0.2, freq: 800 });
        break;
      case 'hit':
        this.tone(160, 0.18, { vol: 0.35, slide: 50 });
        this.hiss(0.15, { vol: 0.4, freq: 600 });
        break;
      case 'slash':
        this.hiss(0.12, { vol: 0.35, freq: 5000, q: 2 });
        this.tone(1200, 0.1, { vol: 0.12, slide: 300 });
        break;
      case 'heal':
        [523, 659, 784, 1047].forEach((f, i) =>
          this.tone(f, 0.12, { vol: 0.12, wave: 'triangle', delay: i * 0.06 }),
        );
        break;
      case 'equip':
        this.tone(1500, 0.06, { vol: 0.12 });
        this.tone(2000, 0.15, { vol: 0.1, delay: 0.05, wave: 'triangle' });
        this.hiss(0.08, { vol: 0.15, freq: 6000, q: 3 });
        break;
      case 'shatter':
        this.hiss(0.25, { vol: 0.3, freq: 7000, q: 1.5 });
        this.tone(1800, 0.08, { vol: 0.08, slide: 900 });
        break;
      case 'flee':
        [660, 550, 440, 330].forEach((f, i) => this.tone(f, 0.07, { vol: 0.12, delay: i * 0.05 }));
        break;
      case 'deny':
        this.tone(140, 0.12, { vol: 0.2 });
        break;
      case 'death':
        [392, 330, 262, 196, 131].forEach((f, i) =>
          this.tone(f, 0.3, { vol: 0.2, delay: i * 0.18, wave: 'square' }),
        );
        this.hiss(1, { vol: 0.15, freq: 300, delay: 0.3 });
        break;
      case 'clear':
        this.tone(784, 0.08, { vol: 0.08, wave: 'triangle' });
        this.tone(1175, 0.16, { vol: 0.08, wave: 'triangle', delay: 0.07 });
        break;
      case 'heartbeat':
        this.tone(70, 0.12, { vol: 0.5, wave: 'sine', slide: 45 });
        this.tone(65, 0.14, { vol: 0.35, wave: 'sine', slide: 40, delay: 0.2 });
        break;
      case 'victory':
        [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
          this.tone(f, 0.18, { vol: 0.15, delay: i * 0.11 }),
        );
        break;
    }
  }

  private heartTimer: number | null = null;
  /** Repeating heartbeat while the player is near death. */
  setHeartbeat(on: boolean) {
    if (on && this.heartTimer === null) {
      this.play('heartbeat');
      this.heartTimer = window.setInterval(() => this.play('heartbeat'), 1100);
    } else if (!on && this.heartTimer !== null) {
      clearInterval(this.heartTimer);
      this.heartTimer = null;
    }
  }

  /* ---------------------------------------------------------------- music */

  // A minor dungeon loop: bass (triangle), arpeggio lead (square), in 8th notes.
  private static readonly BPM = 130;
  private static readonly BASS = [
    45, 0, 45, 0, 45, 0, 52, 0, 41, 0, 41, 0, 41, 0, 48, 0,
    43, 0, 43, 0, 43, 0, 50, 0, 40, 0, 40, 0, 44, 0, 40, 0,
  ];
  private static readonly LEAD = [
    69, 72, 76, 72, 69, 72, 76, 79, 65, 69, 72, 69, 65, 69, 72, 77,
    67, 71, 74, 71, 67, 71, 74, 79, 64, 68, 71, 68, 76, 74, 71, 68,
  ];
  private static readonly MELODY = [
    81, 0, 0, 79, 0, 0, 76, 0, 77, 0, 0, 76, 0, 0, 72, 0,
    74, 0, 0, 76, 0, 0, 79, 0, 76, 0, 0, 0, 0, 0, 0, 0,
  ];

  private startMusic() {
    if (!this.ctx || this.musicTimer !== null) return;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.schedule(), 50);
  }

  private stopMusic() {
    if (this.musicTimer !== null) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  private schedule() {
    const ctx = this.ctx!;
    const stepDur = 60 / Chiptune.BPM / 2;
    while (this.nextNoteTime < ctx.currentTime + 0.2) {
      const i = this.stepIndex % 32;
      const bar = Math.floor(this.stepIndex / 32) % 4;
      const delay = this.nextNoteTime - ctx.currentTime;
      const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
      const b = Chiptune.BASS[i];
      if (b) this.tone(hz(b), stepDur * 1.8, { wave: 'triangle', vol: 0.5, delay, bus: this.musicBus });
      this.tone(hz(Chiptune.LEAD[i] - 12), stepDur * 0.9, { wave: 'square', vol: 0.09, delay, bus: this.musicBus });
      const m = Chiptune.MELODY[i];
      if (m && bar % 2 === 1)
        this.tone(hz(m - 12), stepDur * 2.6, { wave: 'square', vol: 0.12, delay, bus: this.musicBus });
      this.nextNoteTime += stepDur;
      this.stepIndex++;
    }
  }
}

export const audio = new Chiptune();
