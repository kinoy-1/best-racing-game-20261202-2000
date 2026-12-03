// Lagoon Rush — sound: everything is synthesised with WebAudio, no audio
// files. Engine hum follows speed, skids hiss, checkpoints beep, and the
// finish plays a little fanfare. Starts only after a user gesture.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.skidGain = null;
    this.skidSrc = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    // Engine: two detuned saws through a low-pass filter.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 60;
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = 90;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    this.engineOsc.connect(filter);
    osc2.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
    osc2.start();
    this.engineOsc2 = osc2;
    // Skid: looped filtered noise.
    const len = this.ctx.sampleRate * 0.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.skidSrc = this.ctx.createBufferSource();
    this.skidSrc.buffer = buf;
    this.skidSrc.loop = true;
    const skidFilter = this.ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1400;
    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0;
    this.skidSrc.connect(skidFilter);
    skidFilter.connect(this.skidGain);
    this.skidGain.connect(this.ctx.destination);
    this.skidSrc.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) this.ctx.destination.gain ? null : null;
    if (this.engineGain) this.engineGain.gain.value = muted ? 0 : this._engineLevel;
  }

  update(speed, topSpeed, drifting, racing) {
    if (!this.ctx || this.muted) return;
    const f = Math.max(0, Math.min(1, Math.abs(speed) / Math.max(1, topSpeed)));
    this._engineLevel = racing ? 0.05 + f * 0.06 : 0;
    if (this.engineGain) this.engineGain.gain.setTargetAtTime(this._engineLevel, this.ctx.currentTime, 0.08);
    if (this.engineOsc) this.engineOsc.frequency.setTargetAtTime(55 + f * 165, this.ctx.currentTime, 0.08);
    if (this.engineOsc2) this.engineOsc2.frequency.setTargetAtTime(82 + f * 240, this.ctx.currentTime, 0.08);
    if (this.skidGain) this.skidGain.gain.setTargetAtTime(drifting && racing ? 0.05 : 0, this.ctx.currentTime, 0.05);
  }

  blip(freq, dur, type = 'sine', vol = 0.12) {
    if (!this.ctx || this.muted) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start();
    o.stop(this.ctx.currentTime + dur);
  }

  countdown(final) {
    this.blip(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.1);
  }

  checkpoint() { this.blip(660, 0.12, 'sine', 0.1); this.blip(990, 0.14, 'sine', 0.08); }

  finish(win) {
    if (!this.ctx || this.muted) return;
    const notes = win ? [523, 659, 784, 1046] : [392, 523, 659, 784];
    notes.forEach((n, i) => setTimeout(() => this.blip(n, 0.35, 'triangle', 0.14), i * 130));
  }
}
