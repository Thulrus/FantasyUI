// Synthesised ambience. Nothing is loaded: everything is built from oscillators and filtered noise.
import { TAU } from './util.js';

export class Sound {
  constructor() { this.on = false; this.ctx = null; this.lastSweep = 0; this.lastLog = 0; this.prev = { hit: 0, warp: 0, flash: 0, red: false }; this.klaxT = 0; }
  enable() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      const c = (this.ctx = new AC());
      this.master = c.createGain(); this.master.gain.value = 0.55; this.master.connect(c.destination);
      // reactor hum: detuned saws through a lowpass, slowly breathing
      this.humG = c.createGain(); this.humG.gain.value = 0.0;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; lp.Q.value = 3;
      this.hum = [55, 55.4, 110.2].map((f, i) => { const o = c.createOscillator(); o.type = i === 2 ? 'sine' : 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); return o; });
      lp.connect(this.humG); this.humG.connect(this.master); this.lp = lp;
      // air handling: filtered noise
      const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb;
      const ns = c.createBufferSource(); ns.buffer = nb; ns.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.6;
      this.airG = c.createGain(); this.airG.gain.value = 0; ns.connect(bp); bp.connect(this.airG); this.airG.connect(this.master); ns.start();
    }
    this.ctx.resume?.(); this.on = true;
    const t = this.ctx.currentTime; this.humG.gain.setTargetAtTime(0.05, t, 1.5); this.airG.gain.setTargetAtTime(0.018, t, 1.5);
    return true;
  }
  disable() { this.on = false; if (this.ctx) { const t = this.ctx.currentTime; this.humG.gain.setTargetAtTime(0, t, 0.3); this.airG.gain.setTargetAtTime(0, t, 0.3); } }
  blip(freq, dur = 0.08, vol = 0.05, type = 'sine', glide = 0) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * glide), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, vol, f0, f1) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 0.05);
  }
  update(st, now, logCount) {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    this.lp.frequency.setTargetAtTime(140 + st.rx.thermal * 0.6 + st.eng.thrust * 0.12, t, 0.5);
    this.hum[0].frequency.setTargetAtTime(55 + st.rx.thermal * 0.02, t, 1);
    // radar: soft ping as the sweep crosses tracks
    const a = (now * 1.25) % TAU, pa = (this.lastSweep * 1.25) % TAU;
    for (const k of st.contacts) {
      const ang = (Math.atan2(k.y, k.x) + TAU) % TAU;
      if (Math.hypot(k.x, k.y) < 1 && ((pa < ang && a >= ang) || (pa > a && (ang > pa || ang <= a)))) this.blip(k.thr > 0.9 ? 1320 : k.cls === 'UNKNOWN' ? 1100 : 880, 0.35, 0.025, 'sine', 0.98);
    }
    this.lastSweep = now;
    if (logCount !== this.lastLog) { if (this.lastLog) this.blip(1800 + Math.random() * 600, 0.03, 0.02, 'square'); this.lastLog = logCount; }
    const red = st.cond === 'red';
    if (red && now - this.klaxT > 1.6) { this.klaxT = now; this.blip(620, 0.5, 0.035, 'square', 0.75); setTimeout(() => this.on && this.blip(520, 0.5, 0.035, 'square', 0.75), 550); }
    if (st.fx.hit > this.prev.hit + 0.3) this.noise(0.9, 0.35, 900, 40);
    if (st.fx.warp > 0.1 && this.prev.warp <= 0.1) this.noise(3.5, 0.2, 200, 6000);
    if (st.fx.flash > this.prev.flash + 0.5) this.noise(2.5, 0.4, 4000, 60);
    this.prev = { hit: st.fx.hit, warp: st.fx.warp, flash: st.fx.flash };
  }
}
