// All sound is made in the browser: sea, wind, and a slow tune that gains a voice for each boat at its mooring.
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.voices = 0; }

  /** Browsers allow sound only after a tap or key press. */
  wake() {
    if (this.ctx) { if (this.on && this.ctx.state === "suspended") this.ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    this.build(new A()); this.beat = this.ctx.currentTime + 0.3; this.n = 0;
    this.timer = setInterval(() => { while (this.ctx.state === "running" && this.beat < this.ctx.currentTime + 0.6) { this.phrase(this.beat, this.n++); this.beat += 0.75; } }, 200);
  }

  build(ctx) {
    this.ctx = ctx; this.out = ctx.createGain(); this.out.gain.value = this.on ? 0.8 : 0; const soft = ctx.createDynamicsCompressor(); this.out.connect(soft).connect(ctx.destination);
    // A simple echo stands in for open water.
    this.wet = ctx.createGain(); this.wet.gain.value = 0.32; const d1 = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter(); d1.delayTime.value = 0.39; fb.gain.value = 0.46; lp.type = "lowpass"; lp.frequency.value = 1800;
    this.wet.connect(d1).connect(lp).connect(fb).connect(d1); lp.connect(this.out);
    const len = ctx.sampleRate * 4; this.noise = ctx.createBuffer(1, len, ctx.sampleRate); const data = this.noise.getChannelData(0); let b = 0, seed = 7; for (let i = 0; i < len; i++) { seed = (seed * 48271) % 2147483647; b = 0.97 * b + 0.03 * (seed / 1073741823 - 1); data[i] = b * 3.2; }
    const sea = ctx.createBufferSource(); sea.buffer = this.noise; sea.loop = true; this.seaTone = ctx.createBiquadFilter(); this.seaTone.type = "lowpass"; this.seaTone.frequency.value = 420; const g = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain(); g.gain.value = 0.2; lfo.frequency.value = 0.11; depth.gain.value = 0.08; lfo.connect(depth).connect(g.gain); lfo.start(); sea.connect(this.seaTone).connect(g).connect(this.out); sea.start();
  }

  note(freq, t, length, level, type = "triangle") {
    const { ctx } = this, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = type; o.frequency.value = freq; f.type = "lowpass"; f.frequency.setValueAtTime(freq * 6, t); f.frequency.exponentialRampToValueAtTime(freq * 1.5, t + length);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0004, t + length); o.connect(f).connect(g); g.connect(this.out); g.connect(this.wet); o.start(t); o.stop(t + length + 0.05);
  }

  phrase(t, n) {
    const bar = Math.floor(n / 8) % 4, k = n % 8, roots = [146.83, 116.54, 174.61, 130.81][bar], chord = [[1, 1.5, 2, 2.4], [1, 1.5, 2, 2.5], [1, 1.5, 2, 2.5], [1, 1.5, 2, 2.25]][bar];
    if (k === 0) { this.note(roots / 2, t, 5.5, 0.16, "sine"); this.note(roots * chord[1], t, 5, 0.035, "sine"); }
    const line = [0, null, 2, 1, null, 3, null, 2][k]; if (line !== null && (n * 7 + bar) % 5) this.note(roots * 2 * chord[line], t, 2.2, 0.042);
    for (let v = 0; v < this.voices; v++) if ((k + v * 3) % 4 === 1) this.note(roots * 4 * chord[(v + n) % 4], t + 0.375, 1.6, 0.022, "sine");
  }

  gust(length, pan, t = this.ctx?.currentTime) {
    if (!this.ctx) return; const { ctx } = this, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = this.noise; f.type = "bandpass"; f.Q.value = 0.9; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(1150, t + length * 0.5); f.frequency.linearRampToValueAtTime(380, t + length + 0.35);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.6, t + length * 0.4); g.gain.linearRampToValueAtTime(0, t + length + 0.35); p.pan.setValueAtTime(-pan * 0.7, t); p.pan.linearRampToValueAtTime(pan * 0.7, t + length + 0.3); s.connect(f).connect(g).connect(p).connect(this.out); s.start(t, 0.3); s.stop(t + length + 0.5);
  }

  tide(up, t = this.ctx?.currentTime) {
    if (!this.ctx) return; const { ctx } = this, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = this.noise; f.type = "lowpass"; f.frequency.setValueAtTime(up ? 250 : 900, t); f.frequency.exponentialRampToValueAtTime(up ? 1100 : 200, t + 0.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.7, t + 0.2); g.gain.linearRampToValueAtTime(0, t + 0.9); s.connect(f).connect(g).connect(this.out); s.start(t, 1); s.stop(t + 1); this.note(up ? 220 : 146.83, t, 0.9, 0.05, "sine"); this.note(up ? 293.66 : 110, t + 0.12, 0.9, 0.05, "sine");
  }

  knock(t = this.ctx?.currentTime) { if (this.ctx) this.note(98, t, 0.16, 0.12, "sine"); }
  moor(i, t = this.ctx?.currentTime) { if (this.ctx) [587.33, 698.46, 880][i] && [1, 1.5].forEach((m, j) => this.note([587.33, 698.46, 880][i] * m, t + j * 0.09, 1.6, 0.07)); }
  home(t = this.ctx?.currentTime) { if (this.ctx) [293.66, 440, 587.33, 698.46, 880, 1174.66].forEach((f, i) => this.note(f, t + i * 0.11, 2.8, 0.075)); }
  toggle() { this.on = !this.on; this.wake(); if (this.ctx) this.out.gain.setTargetAtTime(this.on ? 0.8 : 0, this.ctx.currentTime, 0.05); return this.on; }
}
