// Synthesised sound, no files: a puttering radial engine whose pitch follows
// the throttle, wind that rises with airspeed, a soft chime for each lantern
// and a little two-note homecoming when Sorrel touches down.

export class ReefAudio {
  constructor() {
    this.ctx = null;
    this.engine = null;
    this.windGain = null;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    // Engine: sawtooth + sub oscillator through a low-pass, amplitude
    // wobbling at prop rate for the putter.
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520;
    this.osc = ctx.createOscillator(); this.osc.type = 'sawtooth';
    this.sub = ctx.createOscillator(); this.sub.type = 'triangle';
    const subGain = ctx.createGain(); subGain.gain.value = 0.7;
    this.osc.connect(filter); this.sub.connect(subGain); subGain.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(ctx.destination);
    this.osc.start(); this.sub.start();
    // Wind: filtered noise, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(band); band.connect(this.windGain);
    this.windGain.connect(ctx.destination);
    noise.start();
  }

  update(f, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 46 + f.throttle * 74 : 0;
    this.osc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.sub.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(flying ? 0.045 + f.throttle * 0.05 : 0, t, 0.15);
    this.windGain.gain.setTargetAtTime(
      flying ? Math.min(0.09, Math.max(0, (f.speed - 50) / 1600)) : 0, t, 0.2);
  }

  tone(freq, at, dur, gain = 0.12, type = 'sine') {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + at;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  ring(combo) {
    const base = 660 * Math.pow(2, Math.min(combo, 8) / 12);
    this.tone(base, 0, 0.55, 0.14);
    this.tone(base * 1.5, 0.07, 0.6, 0.1);
    this.tone(base * 2, 0.14, 0.7, 0.07);
  }

  landed() {
    [523, 659, 784, 1047].forEach((n, i) => this.tone(n, i * 0.13, 0.8, 0.12));
  }

  crashed() {
    this.tone(110, 0, 0.7, 0.2, 'triangle');
    this.tone(73, 0.05, 0.9, 0.18, 'triangle');
  }
}
