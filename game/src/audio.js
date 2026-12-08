// Rooftop Strikers — sound: everything synthesised with WebAudio, no files.
// One job: kick thump, whistle, crowd cheer and the goal jingle.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cheerGain = null;
  }

  /** Must be called from a user gesture at least once. */
  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  tone(freq, seconds, type, volume, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  noise(seconds, volume, filterFreq, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + seconds);
  }

  kick() {
    this.tone(140, 0.09, 'sine', 0.5, 0, 55);
    this.noise(0.05, 0.25, 900);
  }

  pass() {
    this.tone(220, 0.06, 'triangle', 0.22, 0, 330);
  }

  tackle() {
    this.noise(0.08, 0.3, 500);
  }

  whistle(count = 1) {
    for (let i = 0; i < count; i++) {
      this.tone(2350, 0.28, 'square', 0.12, i * 0.34);
      this.tone(2480, 0.28, 'square', 0.08, i * 0.34);
    }
  }

  goalCheer() {
    this.noise(1.6, 0.5, 1100);
    this.noise(1.2, 0.35, 2200, 0.15);
    this.tone(523, 0.16, 'triangle', 0.25, 0.05);
    this.tone(659, 0.16, 'triangle', 0.25, 0.2);
    this.tone(784, 0.3, 'triangle', 0.3, 0.35);
  }

  click() {
    this.tone(660, 0.05, 'triangle', 0.15);
  }
}
