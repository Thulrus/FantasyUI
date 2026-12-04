// Telemetry: the sensor layer between ship physics and the displays.
// Each channel samples at its own rate, quantises to its sensor resolution and adds sensor noise.
// Noise and sample instants are keyed to the wall clock, so every window shows identical readings.
import { hash, Ring, fmtNum, si, fmtShortDur, clamp } from '../util.js';
import { deltaV, C_KMS, AU, system } from './ship.js';
import { getPlanet } from './galaxy.js';

const sci = (v, d = 2) => { if (!v) return '0'; const e = Math.floor(Math.log10(Math.abs(v))); return (v / 10 ** e).toFixed(d) + 'e' + e; };
// approx gaussian from three hashes
const gn = (k, i) => (hash(k * 7919 + i) + hash(k * 104729 + i * 3) + hash(k * 1299709 + i * 7) - 1.5) * 2;

// key: [label, unit, decimals, getter, opts]
// opts: hz (sample rate), res (quantisation), sd (sensor noise), lim: [warnLo, cautLo, cautHi, warnHi], rng: [min,max] for gauges, fmt
const DEFS = {
  speed: ['Velocity', 'km/s', 3, s => s.nav.speed, { hz: 10, sd: 0.0003, rng: [0, 80] }],
  accel: ['Acceleration', 'm/s²', 3, s => s.nav.accel * (s.eng.thrust > 1 ? 1 : 0) + Math.abs(s.att.rh) * 0.002, { hz: 10, sd: 0.0004 }],
  gload: ['Load', 'g', 3, s => s.nav.accel / 9.80665, { hz: 10, sd: 0.0002 }],
  dist: ['Range to target', 'km', 0, s => s.nav.distKm, { hz: 5 }],
  eta: ['ETA', 's', 0, s => s.nav.distKm / Math.max(0.001, s.nav.speed), { hz: 1, fmt: v => fmtShortDur(v) }],
  dv: ['Δv remaining', 'm/s', 0, s => deltaV(s.nav), { hz: 2 }],
  prop: ['Propellant', 't', 2, s => s.nav.propKg / 1000, { hz: 2, lim: [20, 40, null, null], rng: [0, 200] }],
  mass: ['Ship mass', 't', 1, s => s.nav.massKg / 1000, { hz: 1 }],
  alt: ['Altitude', 'km', 2, s => s.nav.alt, { hz: 10, sd: 0.004 }],
  hdg: ['Heading', '°', 2, s => s.att.hdg, { hz: 20, sd: 0.002 }],
  pitch: ['Pitch', '°', 2, s => s.att.pitch, { hz: 20, sd: 0.002 }],
  roll: ['Roll', '°', 3, s => s.att.roll, { hz: 20, sd: 0.001 }],
  rateH: ['Yaw rate', '°/s', 4, s => s.att.rh, { hz: 20, sd: 0.0002 }],
  rcs: ['RCS propellant', 'kg', 1, s => s.att.rcsKg, { hz: 1 }],
  pulses: ['RCS pulses', '', 0, s => s.att.pulses, { hz: 4 }],
  thrust: ['Thrust', 'kN', 1, s => s.eng.thrust, { hz: 10, sd: 0.4, rng: [0, 2400] }],
  chamber: ['Chamber', 'MPa', 2, s => s.eng.chamberP, { hz: 10, sd: 0.02, rng: [0, 20] }],
  nozzle: ['Nozzle', 'K', 0, s => s.eng.nozzleT, { hz: 4, sd: 1.5, res: 1 }],
  isp: ['Specific impulse', 's', 0, s => (s.eng.thrust > 1 ? s.nav.isp - 120 + (s.eng.chamberP - 18) * 30 : s.nav.isp), { hz: 2, sd: 8 }],
  rxTh: ['Reactor thermal', 'MW', 1, s => s.rx.thermal, { hz: 5, sd: 0.25, rng: [0, 420] }],
  rxEl: ['Electrical out', 'MW', 2, s => s.bus.elec, { hz: 5, sd: 0.05 }],
  plasmaT: ['Plasma temp', 'MK', 1, s => s.rx.plasmaT, { hz: 4, sd: 0.15 }],
  field: ['Confinement', 'T', 3, s => s.rx.field, { hz: 8, sd: 0.0015 }],
  flux: ['Neutron flux', 'n/cm²s', 2, s => 2.31e13 * (s.rx.thermal / 118), { hz: 2, sd: 3e10, fmt: v => sci(v) }],
  fuel: ['He-3 flow', 'mg/s', 4, s => s.rx.thermal * 0.00286, { hz: 4, sd: 0.0006 }],
  he3: ['He-3 reserve', 'kg', 4, s => s.rx.he3Kg, { hz: 1 }],
  wallT: ['First wall', 'K', 0, s => s.rx.wallT, { hz: 4, sd: 1.1, res: 1, lim: [null, null, 1000, 1075], rng: [600, 1200] }],
  coolIn: ['Coolant in', 'K', 1, s => s.cool.inT, { hz: 4, sd: 0.3 }],
  coolOut: ['Coolant out', 'K', 1, s => s.cool.outT, { hz: 4, sd: 0.3, lim: [null, null, 800, 860] }],
  flow: ['Coolant flow', 'kg/s', 0, s => s.cool.flow, { hz: 4, sd: 6, res: 1, lim: [1800, 2300, null, null], rng: [0, 4800] }],
  pumpA: ['Pump A', '%', 1, s => s.cool.pumpA * 100, { hz: 4, sd: 0.2, rng: [0, 100] }],
  pumpB: ['Pump B', '%', 1, s => s.cool.pumpB * 100, { hz: 4, sd: 0.2, lim: [5, 20, null, null], rng: [0, 100] }],
  radT: ['Radiator', 'K', 0, s => s.cool.radT, { hz: 2, sd: 0.8, res: 1 }],
  volts: ['Main bus', 'V', 0, s => s.bus.volts, { hz: 10, sd: 2.2, res: 1, lim: [3900, 4000, null, null] }],
  load: ['Bus load', 'MW', 2, s => s.bus.load, { hz: 5, sd: 0.04, rng: [0, 120] }],
  batt: ['Battery', '%', 1, s => (s.bus.battMWh / s.bus.battCap) * 100, { hz: 1, lim: [10, 25, null, null], rng: [0, 100] }],
  battMWh: ['Battery', 'MWh', 2, s => s.bus.battMWh, { hz: 1 }],
  shield: ['Shields', '%', 1, s => s.shld.str, { hz: 4, sd: 0.04, lim: [10, 17, null, null], rng: [0, 100] }],
  emitT: ['Emitter', 'K', 0, s => s.shld.emitT, { hz: 4, sd: 0.8, res: 1, lim: [null, null, 780, 840] }],
  shFreq: ['Field freq', 'GHz', 3, s => s.shld.freq, { hz: 5, sd: 0.0006 }],
  press: ['Cabin pressure', 'kPa', 2, s => s.ls.press, { hz: 2, sd: 0.006, res: 0.01, lim: [98, 100.5, 102.5, 104] }],
  o2: ['O₂ partial', 'kPa', 2, s => s.ls.o2, { hz: 2, sd: 0.005, res: 0.01, lim: [19.5, 20.5, 23, 24], rng: [18, 24] }],
  co2: ['CO₂', 'ppm', 0, s => s.ls.co2, { hz: 1, sd: 9, res: 5, lim: [null, null, 4000, 5300], rng: [0, 6000] }],
  cabT: ['Cabin temp', '°C', 1, s => s.ls.temp, { hz: 1, sd: 0.02, res: 0.1 }],
  hum: ['Humidity', '%', 1, s => s.ls.hum, { hz: 1, sd: 0.1, res: 0.1, rng: [0, 100] }],
  rad: ['Dose rate', 'µSv/h', 1, s => s.rad.rate, { hz: 2, lim: [null, null, 120, 300], rng: [0, 500] }],
  cps: ['Counts', 'cps', 0, s => s.rad.cps, { hz: 2 }],
  dose: ['Mission dose', 'mSv', 3, s => s.rad.dose, { hz: 1 }],
  hull: ['Hull integrity', '%', 2, s => s.hull.integ, { hz: 1, lim: [80, 95, null, null], rng: [0, 100] }],
  tSun: ['Hull, sun side', '°C', 1, s => s.hull.tSun, { hz: 1, sd: 0.15 }],
  tShade: ['Hull, shade', '°C', 1, s => s.hull.tShade, { hz: 1, sd: 0.15 }],
  impacts: ['Impacts', '', 0, s => s.hull.impacts, { hz: 1 }],
  lt: ['Light time', 's', 0, s => s.comms.relayKm / C_KMS, { hz: 1, fmt: v => `${Math.floor(v / 3600)}h ${String(Math.floor(v / 60) % 60).padStart(2, '0')}m ${String(Math.floor(v % 60)).padStart(2, '0')}s` }],
  dbm: ['Carrier', 'dBm', 1, s => s.comms.dbm, { hz: 5, sd: 0.25 }],
  snr: ['SNR', 'dB', 1, s => s.comms.snr, { hz: 5, sd: 0.3, lim: [3, 10, null, null], rng: [0, 40] }],
  rate: ['Data rate', 'bps', 0, s => s.comms.rate, { hz: 1, fmt: v => si(v, 'bps', 1) }],
  doppler: ['Doppler', 'Hz', 0, s => s.comms.doppler, { hz: 5, sd: 3, fmt: v => si(v, 'Hz', 3) }],
  frames: ['Frames', '', 0, s => s.comms.frames, { hz: 2 }],
  crc: ['CRC errors', '', 0, s => s.comms.crc, { hz: 2 }],
  queue: ['Queue', 'MB', 1, s => s.comms.queue, { hz: 1 }],
  ftlCap: ['Capacitors', '%', 1, s => s.ftl.cap, { hz: 10, rng: [0, 100] }],
  coh: ['Field coherence', '%', 2, s => s.ftl.coh, { hz: 10, rng: [0, 100] }],
  coilT: ['Coil temp', 'K', 2, s => s.ftl.coilT, { hz: 2, sd: 0.01 }],
  cov: ['Coverage', '%', 1, s => s.survey.cov, { hz: 2, rng: [0, 100] }],
  starAU: ['Star distance', 'AU', 3, s => s.nav.refStarAU, { hz: 1 }],
};

export class Telemetry {
  constructor() {
    this.ch = {};
    let i = 0;
    for (const [k, [label, unit, d, get, o]] of Object.entries(DEFS)) {
      this.ch[k] = { k, i: i++, label, unit, d, get, hz: o.hz || 2, res: o.res || 0, sd: o.sd || 0, lim: o.lim, rng: o.rng, fmt: o.fmt, v: null, prev: null, slot: -1, rate: 0, hist: new Ring(600), stale: 0 };
    }
    this.histSlot = -1;
  }
  // sample all channels against the current ship state, keyed to the wall clock
  update(st, nowMs) {
    const now = nowMs / 1000;
    for (const c of Object.values(this.ch)) {
      const slot = Math.floor(now * c.hz);
      if (slot === c.slot) continue;
      c.slot = slot;
      let v = c.get(st);
      if (c.sd) v += gn(c.i + 1, slot) * c.sd;
      if (c.res) v = Math.round(v / c.res) * c.res;
      if (c.rng && c.rng[0] >= 0 && v < 0) v = 0;
      if (c.v !== null) c.rate = (v - c.v) * c.hz * 0.3 + c.rate * 0.7;
      c.prev = c.v; c.v = v;
    }
    const hs = Math.floor(now * 2);
    if (hs !== this.histSlot) { this.histSlot = hs; for (const c of Object.values(this.ch)) c.hist.push(c.v); }
  }
  v(k) { return this.ch[k].v; }
  // status: 0 nominal, 1 caution, 2 warning
  status(k) {
    const c = this.ch[k]; if (!c.lim || c.v === null) return 0;
    const [wl, cl, ch, wh] = c.lim, v = c.v;
    if ((wl !== null && v <= wl) || (wh !== null && v >= wh)) return 2;
    if ((cl !== null && v <= cl) || (ch !== null && v >= ch)) return 1;
    return 0;
  }
  str(k, d) { const c = this.ch[k]; if (c.v === null) return '---'; return c.fmt ? c.fmt(c.v) : fmtNum(c.v, d ?? c.d); }
  norm(k) { const c = this.ch[k]; const [a, b] = c.rng || [0, 100]; return clamp((c.v - a) / (b - a), 0, 1); }
  dump() { const o = {}; for (const [k, c] of Object.entries(this.ch)) o[k] = c.hist.toArray(); return o; }
  load(h) { for (const [k, a] of Object.entries(h || {})) if (this.ch[k]) this.ch[k].hist.load(a); }
  // seed history by sampling a warm-up run
}
export { DEFS };
