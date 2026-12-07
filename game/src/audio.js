// audio.js — synthesized WebAudio only: no audio files, no network.
// Crowd bed (looped filtered noise), whistle, kick thump, goal roar, wind rush.
// The context is created on the first user gesture; everything is guarded so
// the game still runs (and screenshots still render) with audio unavailable.
export const audio = {
  ctx: null,
  master: null,
  muted: false,
  crowdGain: null,
  crowdOn: false,

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  },

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  },

  noiseBuffer(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  },

  // Low crowd bed that swells with excitement; call once per match start.
  startCrowd() {
    if (!this.ensure() || this.crowdOn) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(3);
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.6;
      this.crowdGain = this.ctx.createGain();
      this.crowdGain.gain.value = 0.045;
      src.connect(filter).connect(this.crowdGain).connect(this.master);
      src.start();
      this.crowdOn = true;
    } catch { /* silent without audio */ }
  },

  swellCrowd(level) {
    if (this.crowdGain) {
      this.crowdGain.gain.setTargetAtTime(0.04 + level * 0.09, this.ctx.currentTime, 0.4);
    }
  },

  // A short filtered-noise burst for a kick.
  thump(power = 1) {
    if (!this.ensure()) return;
    try {
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(0.12);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.5 * power, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      src.connect(filter).connect(g).connect(this.master);
      src.start(t);
      src.stop(t + 0.15);
    } catch { /* silent */ }
  },

  // Two-tone pea whistle: short blast, or long blast for full time.
  whistle(long = false) {
    if (!this.ensure()) return;
    try {
      const t = this.ctx.currentTime;
      const dur = long ? 1.4 : 0.35;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t);
      osc.frequency.setValueAtTime(2100, t + dur * 0.5);
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 28;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 220;
      lfo.connect(lfoGain).connect(osc.frequency);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
      g.gain.setValueAtTime(0.12, t + dur - 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(this.master);
      osc.start(t);
      lfo.start(t);
      osc.stop(t + dur + 0.05);
      lfo.stop(t + dur + 0.05);
    } catch { /* silent */ }
  },

  // Goal roar: crowd bed surges plus a rising noise swell.
  goalRoar() {
    if (!this.ensure()) return;
    try {
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(2.2);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(500, t);
      filter.frequency.linearRampToValueAtTime(900, t + 0.5);
      filter.frequency.linearRampToValueAtTime(520, t + 2.0);
      filter.Q.value = 0.7;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.55, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
      src.connect(filter).connect(g).connect(this.master);
      src.start(t);
      src.stop(t + 2.3);
      this.swellCrowd(1);
      setTimeout(() => this.swellCrowd(0.2), 2600);
    } catch { /* silent */ }
  },

  // Wind rush that follows the current wind strength.
  windRush(strength) {
    if (!this.ensure() || strength < 0.08) return;
    try {
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(1.6);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 700 + strength * 500;
      filter.Q.value = 0.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05 + strength * 0.08, t + 0.5);
      g.gain.linearRampToValueAtTime(0.0001, t + 1.6);
      src.connect(filter).connect(g).connect(this.master);
      src.start(t);
      src.stop(t + 1.7);
    } catch { /* silent */ }
  },
};
