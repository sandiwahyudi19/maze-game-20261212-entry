// All sound is synthesised with WebAudio: soft chimes for pickups, a low
// thud for wraith hits, and a slow pentatonic music-box loop while playing.
// No audio files, nothing loaded from anywhere.

export class SoundBoard {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.noteIndex = 0;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur = 0.18, type = 'sine', gain = 0.12, when = 0, glideTo = null) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  click() { this.tone(660, 0.07, 'triangle', 0.06); }
  step() { this.tone(180 + Math.random() * 40, 0.05, 'triangle', 0.015); }
  gem() { this.tone(1320, 0.16, 'sine', 0.09); this.tone(1980, 0.22, 'sine', 0.06, 0.06); }
  key() { [880, 1174, 1568].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.09, i * 0.08)); }
  door() { this.tone(196, 0.5, 'sawtooth', 0.05, 0, 98); this.tone(392, 0.4, 'triangle', 0.07, 0.12); }
  hurt() { this.tone(220, 0.35, 'sawtooth', 0.11, 0, 82); }
  dash() { this.tone(520, 0.16, 'sine', 0.05, 0, 1040); }
  hint() { this.tone(1046, 0.3, 'sine', 0.07); this.tone(1568, 0.36, 'sine', 0.05, 0.1); }
  flare() { this.tone(740, 0.4, 'triangle', 0.08, 0, 1480); }
  heart() { this.tone(784, 0.2, 'sine', 0.09); this.tone(1046, 0.28, 'sine', 0.09, 0.12); }
  levelClear() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.1, i * 0.11));
  }
  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.1, i * 0.22));
  }
  victory() {
    [523, 659, 784, 1046, 784, 1046, 1318, 1568].forEach((f, i) =>
      this.tone(f, 0.4, 'triangle', 0.1, i * 0.14));
  }

  // Called every frame; plays one music-box note every half second.
  updateMusic(dt, playing) {
    if (!playing || this.muted || !this.ctx) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.5;
    const scale = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
    const pattern = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 3, 2];
    const note = scale[pattern[this.noteIndex % pattern.length]];
    this.noteIndex++;
    this.tone(note, 0.55, 'sine', 0.028);
    if (this.noteIndex % 8 === 0) this.tone(note / 2, 1.4, 'triangle', 0.03);
  }
}
