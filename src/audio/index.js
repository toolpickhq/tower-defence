/**
 * audio/index.js — small WebAudio layer.
 *
 * Sounds are synthesised, so there are no assets to load: a shot is a short
 * noise burst, an explosion is filtered noise with a pitch drop, a UI click
 * is a sine blip. Everything is gated by a settings flag and a user gesture.
 */

export class AudioBus {
  constructor({ enabled = true, volume = 0.35 } = {}) {
    this.enabled = enabled;
    this.volume = volume;
    this.ctx = null;
    this.master = null;
    this._lastPlay = new Map();
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, Number(value) || 0));
    if (this.master) this.master.gain.value = this.enabled ? this.volume : 0;
    return this.volume;
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (this.master) this.master.gain.value = this.enabled ? this.volume : 0;
  }

  /** simple rate limiter so a machine gun does not melt the audio thread */
  _allow(key, minGapMs = 45) {
    const now = performance.now();
    const last = this._lastPlay.get(key) || 0;
    if (now - last < minGapMs) return false;
    this._lastPlay.set(key, now);
    return true;
  }

  _noise(duration, { gain = 0.5, filter = 1200, type = 'lowpass', sweep = 0 } = {}) {
    const ctx = this.ensure();
    if (!ctx || !this.enabled) return;
    const len = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const biquad = ctx.createBiquadFilter();
    biquad.type = type;
    biquad.frequency.value = filter;
    if (sweep) biquad.frequency.exponentialRampToValueAtTime(Math.max(80, filter + sweep), ctx.currentTime + duration);
    const g = ctx.createGain();
    g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    src.connect(biquad).connect(g).connect(this.master);
    src.start();
  }

  _tone(freq, duration, { gain = 0.2, type = 'sine' } = {}) {
    const ctx = this.ensure();
    if (!ctx || !this.enabled) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(g).connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  shot(kind = 'bullet') {
    if (!this._allow('shot:' + kind, kind === 'bullet' ? 55 : 90)) return;
    if (kind === 'bullet') this._noise(0.07, { gain: 0.28, filter: 2400, sweep: -1400 });
    else if (kind === 'shell') this._noise(0.22, { gain: 0.4, filter: 700, sweep: -400 });
    else this._tone(220, 0.12, { gain: 0.16, type: 'sawtooth' });
  }

  explosion() {
    if (!this._allow('boom', 90)) return;
    this._noise(0.5, { gain: 0.55, filter: 420, sweep: -260 });
    this._tone(70, 0.4, { gain: 0.25, type: 'sine' });
  }

  click() { this._tone(660, 0.05, { gain: 0.1, type: 'square' }); }

  deny() { this._tone(160, 0.12, { gain: 0.14, type: 'square' }); }

  waveStart() {
    this._tone(320, 0.18, { gain: 0.16, type: 'triangle' });
    setTimeout(() => this._tone(480, 0.22, { gain: 0.16, type: 'triangle' }), 140);
  }
}

export default AudioBus;
