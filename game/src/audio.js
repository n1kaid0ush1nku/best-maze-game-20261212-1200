// Synthesized sound for The Gloaming Hedge — no audio files.
// Soft wingbeats and stone steps, a chime for gems, a small harp figure for
// keys, a cold sigh when a wisp brushes past, and a warm chord at the gate.

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, seconds, type = 'sine', volume = 0.16, delay = 0, slideTo = null) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  step() { this.tone(190 + Math.random() * 40, 0.07, 'triangle', 0.045); }
  bump() { this.tone(95, 0.12, 'sine', 0.1, 0, 70); }
  gem() { this.tone(1318, 0.22, 'sine', 0.12); this.tone(1975, 0.3, 'sine', 0.07, 0.05); }
  dew() { this.tone(880, 0.35, 'sine', 0.1, 0, 1320); }
  key() { [659, 880, 1108, 1318].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.12, i * 0.09)); }
  gateOpen() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.7, 'sine', 0.13, i * 0.12)); }
  wisp() { this.tone(740, 0.5, 'sine', 0.14, 0, 311); }
  flare() { this.tone(440, 0.5, 'sawtooth', 0.035, 0, 1760); }
  compass() { this.tone(1174, 0.3, 'sine', 0.09); this.tone(1568, 0.4, 'sine', 0.06, 0.08); }
  chalk() { this.tone(1500, 0.06, 'square', 0.03); }
  clear() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.8, 'triangle', 0.13, i * 0.13)); }
  over(won) {
    if (won) this.clear();
    else [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.8, 'sine', 0.12, i * 0.22));
  }
}
