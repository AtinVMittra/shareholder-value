import { store } from './store.js';

// All sound is synthesized, so the game ships with no audio files.
//
// The music is hold music. It starts out thin and tinny, as if down a phone line, and gets fuller, faster and
// angrier as Synergy builds. Levels: 0 on hold, 1 working, 2 on a roll, 3 completely unhinged.

const hz = (n) => 440 * 2 ** ((n - 69) / 12);
// A four-bar bossa nova, one entry per bar: bass notes and the chord above them.
const BARS = [
  { bass: [38, 45], chord: [60, 65, 69, 76] }, // Dm9
  { bass: [43, 38], chord: [59, 65, 69, 76] }, // G13
  { bass: [36, 43], chord: [59, 64, 67, 74] }, // Cmaj9
  { bass: [45, 40], chord: [61, 67, 70, 76] }, // A7b9
];
// The melody, in eighth notes. 0 is a rest.
const TUNE = [
  [81, 0, 79, 77, 0, 76, 0, 77], [79, 0, 0, 77, 76, 0, 74, 0], [76, 0, 74, 71, 0, 72, 0, 67], [0, 0, 73, 76, 0, 79, 78, 77],
  [81, 0, 84, 81, 0, 79, 0, 77], [79, 0, 0, 83, 81, 0, 79, 0], [76, 0, 79, 83, 0, 84, 0, 83], [82, 0, 79, 0, 76, 0, 73, 0],
];
const STABS = [1, 0, 0, 1, 0, 1, 0, 0]; // where the chords land

export class Sfx {
  constructor() {
    this.ctx = null;
    const p = store.get('sv-sound', {});
    this.soundOn = p.sound !== false;
    this.musicOn = p.music !== false;
    this.lastHit = 0;
    this.step = 0;
    this.nextT = 0;
    this.level = 0;
  }

  // Browsers only allow sound after a click or key press, so this is called from one.
  init() {
    if (!this.ctx) {
      try {
        const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
        this.wire(c);
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  wire(c) {
    this.out = c.createDynamicsCompressor();
    this.out.connect(c.destination);
    this.fx = c.createGain();
    this.fx.connect(this.out);
    this.music = c.createGain();
    this.music.gain.value = 0;
    // The phone line: cuts the lows and highs until things heat up.
    this.lows = c.createBiquadFilter();
    this.lows.type = 'highpass';
    this.highs = c.createBiquadFilter();
    this.highs.type = 'lowpass';
    this.music.connect(this.lows).connect(this.highs).connect(this.out);
    const n = (this.noise = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate)).getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    this.setLine(0, true);
    this.apply();
  }

  // M mutes everything; the pause screen has a switch for each.
  toggle(kind) {
    if (kind === 'all') {
      const on = !(this.soundOn || this.musicOn);
      this.soundOn = this.musicOn = on;
    } else this[`${kind}On`] = !this[`${kind}On`];
    store.set('sv-sound', { sound: this.soundOn, music: this.musicOn });
    this.apply();
  }

  apply() {
    if (!this.ctx) return;
    this.fx.gain.value = this.soundOn ? 1 : 0;
    this.music.gain.setTargetAtTime(this.musicOn ? 0.7 : 0, this.ctx.currentTime, 0.1);
  }

  setLine(level, now) {
    const t = this.ctx.currentTime, k = now ? 0.001 : 0.4;
    this.lows.frequency.setTargetAtTime([520, 170, 90, 50][level], t, k);
    this.highs.frequency.setTargetAtTime([1900, 3600, 6500, 11000][level], t, k);
  }

  // Called every frame. Books notes slightly ahead of time, which keeps the rhythm steady when the game stutters.
  update(level, slow) {
    const c = this.ctx;
    if (!c || c.state !== 'running' || !this.musicOn) return;
    if (level !== this.level) {
      this.level = level;
      this.setLine(level);
    }
    if (this.nextT < c.currentTime) this.nextT = c.currentTime + 0.05; // starting, or back from another tab
    while (this.nextT < c.currentTime + 0.15) {
      this.play(this.step, this.nextT, level);
      this.nextT += (60 / [104, 112, 132, 160][level] / 2) * (slow ? 2.4 : 1);
      this.step = (this.step + 1) % 64;
    }
  }

  note(n, t, dur, type, vol, drop = 0) {
    const c = this.ctx, o = c.createOscillator(), a = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(hz(n), t);
    if (drop) o.frequency.exponentialRampToValueAtTime(hz(n - drop), t + dur);
    a.gain.setValueAtTime(0.0001, t);
    a.gain.linearRampToValueAtTime(vol, t + 0.012);
    a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(a).connect(this.music);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  hiss(t, dur, vol, out = this.music) {
    const c = this.ctx, s = c.createBufferSource(), a = c.createGain();
    s.buffer = this.noise;
    a.gain.setValueAtTime(vol, t);
    a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(a).connect(out);
    s.start(t);
    s.stop(t + dur);
  }

  play(step, t, level) {
    const bar = Math.floor(step / 8), i = step % 8, b = BARS[bar % 4];
    if (i === 0 || i === 3 || i === 4 || i === 7) this.note(b.bass[i < 4 ? 0 : 1], t, 0.34, level === 3 ? 'sawtooth' : 'triangle', level === 3 ? 0.12 : 0.2);
    if (STABS[i] || (level === 3 && i % 2 === 0)) for (const n of b.chord) this.note(n, t, level === 3 ? 0.16 : 0.42, level === 3 ? 'sawtooth' : 'sine', level === 3 ? 0.028 : 0.05);
    const n = TUNE[bar][i];
    if (n) this.note(n, t, 0.4, level === 3 ? 'square' : 'triangle', level === 3 ? 0.045 : 0.07);
    this.hiss(t, 0.04, i % 2 ? 0.02 : 0.035); // shaker
    if (level >= 1 && (i === 0 || i === 4 || (level === 3 && i % 2 === 0))) this.note(36, t, 0.16, 'sine', 0.3, 14);
    if (level >= 2 && (i === 2 || i === 6)) this.hiss(t, 0.14, 0.12);
    if (level === 3 && i % 2) this.note(b.chord[(i >> 1) % 4] + 12, t, 0.1, 'square', 0.025);
  }

  // --- Effects ---
  tone(f, dur, type = 'square', vol = 0.06, slide = 0, delay = 0) {
    const c = this.ctx;
    if (!c || !this.soundOn) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(), gain = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gain).connect(this.fx);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  puff(dur, vol, delay = 0) {
    if (this.ctx && this.soundOn) this.hiss(this.ctx.currentTime + delay, dur, vol, this.fx);
  }

  sfx(name) {
    switch (name) {
      case 'stamp': this.tone(150, 0.12, 'sine', 0.3, -100); this.puff(0.06, 0.16); break;
      case 'punch': this.puff(0.03, 0.2); this.tone(1900, 0.03, 'square', 0.03); this.tone(120, 0.1, 'sine', 0.25, -70, 0.02); break;
      case 'paper': this.puff(0.12, 0.05); break;
      case 'printer': for (let i = 0; i < 14; i++) { this.tone(i % 2 ? 1250 : 1050, 0.045, 'square', 0.012, 0, i * 0.075); this.puff(0.04, 0.025, i * 0.075); } break;
      case 'unlock': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.07, 0, i * 0.08)); break;
      case 'select': this.tone(600, 0.04, 'triangle', 0.04); break;
      case 'tick': this.tone(900, 0.03, 'triangle', 0.035); break;
      case 'swing': this.puff(0.07, 0.05); this.tone(220, 0.08, 'sawtooth', 0.03, -120); break;
      case 'shoot': this.puff(0.09, 0.04); this.tone(660, 0.1, 'triangle', 0.05, 300); break;
      case 'throw': this.tone(300, 0.12, 'triangle', 0.05, -150); break;
      case 'hit': {
        const now = performance.now();
        if (now - this.lastHit < 50) return;
        this.lastHit = now;
        this.tone(160, 0.06, 'square', 0.05, -60);
        break;
      }
      case 'kill': this.puff(0.16, 0.08); this.tone(520, 0.08, 'triangle', 0.07); this.tone(780, 0.12, 'triangle', 0.07, 0, 0.07); break;
      case 'hurt': this.tone(120, 0.18, 'sawtooth', 0.07, -60); break;
      case 'ticket': this.tone(880, 0.06, 'triangle', 0.06); this.tone(1175, 0.09, 'triangle', 0.06, 0, 0.05); break;
      case 'coffee': this.tone(392, 0.1, 'sine', 0.07); this.tone(523, 0.16, 'sine', 0.07, 0, 0.09); break;
      case 'skill': this.tone(440, 0.14, 'triangle', 0.06, 440); break;
      case 'promo': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.08, 0, i * 0.1)); break;
      case 'boss': this.tone(90, 0.5, 'sawtooth', 0.08, -40); break;
      case 'over': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.07, 0, i * 0.18)); break;
    }
  }
}
