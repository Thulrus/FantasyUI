// The ship model. Plain JSON state so it can be broadcast to other windows; physics in step().
// Every displayed number traces back to a small physical relationship rather than a free-running noise generator.
import { R, TAU, DEG, clamp, ease, approach, angDiff, wrapDeg, poisson, sat } from '../util.js';
import { makeSystem, getPlanet } from './galaxy.js';

export const G0 = 9.80665, C_KMS = 299792.458, AU = 1.495978707e8, RADAR_KM = 4000;
export const MAX_THRUST = 2400; // kN, fusion torch
const CREW = [['R. Okafor', 'CMDR', 'Bridge'], ['L. Varga', 'XO', 'Bridge'], ['S. Imai', 'HELM', 'Bridge'], ['D. Mbeki', 'ENG', 'Engineering'],
  ['A. Lindqvist', 'SCI', 'Lab 2'], ['T. Reyes', 'MED', 'Med bay'], ['K. Sato', 'COMMS', 'Comms']];
const CLS = [['DEBRIS', 0.1], ['ROCK', 0.15], ['BEACON', 0.05], ['PROBE', 0.2], ['TUG', 0.3], ['FREIGHTER', 0.35]];
const LETTERS = 'ABCDEFHJKLMNPRSTUVXZ';
export const tag = () => LETTERS[R.int(0, 19)] + LETTERS[R.int(0, 19)] + '-' + R.int(10, 99);

let sysCache = null;
export function system(st) { if (!sysCache || sysCache.seed !== st.sysSeed) sysCache = makeSystem(st.sysSeed); return sysCache; }

export function newContact(kind, edge = false) {
  const a = R() * TAU, r = edge ? R.range(0.85, 0.98) : R.range(0.2, 0.95);
  const [cls, thr] = kind ? [kind, kind === 'UNKNOWN' ? 0.8 : 0.2] : R.pick(CLS);
  const sp = cls === 'DEBRIS' || cls === 'ROCK' ? 0.002 : 0.006;
  return { id: tag(), x: Math.cos(a) * r, y: Math.sin(a) * r, vx: R.range(-1, 1) * sp, vy: R.range(-1, 1) * sp, cls, thr: thr + R.range(-0.1, 0.1), mass: Math.round(R.range(2, 900) * (cls === 'FREIGHTER' ? 40 : 1)) };
}

export function createState(seed = R.int(1, 999999)) {
  const sys = makeSystem(seed);
  const st = {
    v: 2, t: 0, met: 62 * 86400 + R.range(0, 86400), name: 'ISV Kestrel', reg: 'NCV-0417',
    sysSeed: seed, visited: [], jumps: 3,
    cond: 'green', why: null, mode: 'CRUISE', scn: { id: 'cruise', i: 0, t: 0, d: 40, data: {} }, next: null,
    nav: { mode: 'cruise', speed: 47.8 + R.range(-6, 6), accel: 0, distKm: R.range(1.2, 3.4) * AU, target: sys.target, propKg: 184200, massKg: 820000, isp: 31200, alt: 0, vInf: 0,
      orb: { a: 0, e: 0, inc: 0.9, M: 0, lon0: 0, lon: 0, lat: 0 }, burnDir: 1, refStarAU: R.range(0.8, 2.4) },
    att: { hdg: 41, pitch: 2.1, roll: 0, rh: 0.004, rp: -0.003, rr: 0.002, cmdH: 41, cmdP: 2.1, cmdR: 0, slew: false, pulses: 182344, rcsKg: 1840.5 },
    eng: { thrust: 0, cmd: 0, chamberP: 0, nozzleT: 310, gx: 0, gy: 0 },
    rx: { thermal: 118, demand: 118, eff: 0.42, wallT: 930, plasmaT: 142, field: 12.4, he3Kg: 41.27, excursion: 0, setback: false, scram: false },
    cool: { pumpA: 0.62, pumpB: 0.62, tripB: false, i: 0, flow: 2976, inT: 610, outT: 660, radT: 620 },
    bus: { elec: 49.6, load: 15, volts: 4131, battMWh: 21.4, battCap: 30, loads: { life: 1.8, sens: 2.4, comms: 0.9, comp: 1.3, shld: 8, prop: 2.1, ftl: 0.4 } },
    shld: { str: 20, set: 20, emitT: 390, freq: 5.112, hits: 0 },
    ls: { press: 101.31, o2: 21.18, co2: 2900, temp: 21.4, hum: 43.2, bed: 0, bedT: R.range(0, 300), bedEff: 0.85, heat: 1, o2v: 0, n2v: 0, cyc: 412 },
    rad: { rate: 17, true: 17, cps: 37, dose: 27.41, storm: 0, acc: 0 },
    hull: { integ: 99.62, tSun: 112, tShade: -148, impacts: 41 },
    comms: { relayKm: R.range(3.2, 5.4) * 1e9, snr: 30, dbm: -90, noise: -124, rate: 8e6, doppler: 0, frames: 18412234, crc: 1204, queue: 412, lock: 1, degrade: 0, tx: 0 },
    ftl: { cap: 0, coh: 0, state: 'idle', coilT: 4.2 },
    contacts: Array.from({ length: 8 }, () => newContact()),
    crew: CREW.map(([n, role, loc], i) => ({ n, role, loc, hr: 62 + R.range(-6, 8), base: 58 + R.range(0, 14), sleep: i === 4 || i === 6, spo2: 97.5 + R.range(0, 1.4), temp: 36.6 + R.range(0, 0.4), ph: R() * 10 })),
    env: { nebula: 0, planet: 0, storm: 0 },
    fx: { flash: 0, shake: 0, glitch: 0, warp: 0, hit: 0 },
    survey: { cov: 0, active: false, sector: 14, swath: [] },
    countdown: null, // { label, at }
    out: [], // log entries produced this tick (drained by main)
  };
  return st;
}

export function say(st, src, msg, lvl = 0) { st.out.push({ ts: Date.now(), src, msg, lvl }); }

/* ---------- physics ---------- */
export function step(st, dt) {
  st.t += dt; st.met += dt;
  const sys = system(st);
  flight(st, sys, dt);
  attitude(st, dt);
  power(st, dt);
  cooling(st, dt);
  lifeSupport(st, dt);
  radiation(st, dt);
  hull(st, sys, dt);
  comms(st, dt);
  shields(st, dt);
  contacts(st, dt);
  crew(st, dt);
  for (const k of ['flash', 'shake', 'glitch', 'hit']) st.fx[k] = ease(st.fx[k], 0, k === 'flash' ? 0.9 : 2.2, dt);
}

function flight(st, sys, dt) {
  const n = st.nav, e = st.eng, pl = getPlanet(sys, n.target);
  e.thrust = approach(e.thrust, e.cmd, MAX_THRUST * 0.35 * dt);
  const on = e.thrust > 1;
  e.chamberP = ease(e.chamberP, (e.thrust / MAX_THRUST) * 18.4, 3, dt);
  e.nozzleT = ease(e.nozzleT, 300 + (e.thrust / MAX_THRUST) * 2450, on ? 0.8 : 0.08, dt);
  e.gx = on ? ease(e.gx, Math.sin(st.t * 1.3) * 0.35, 2, dt) : ease(e.gx, 0, 1, dt);
  e.gy = on ? ease(e.gy, Math.cos(st.t * 0.9) * 0.28, 2, dt) : ease(e.gy, 0, 1, dt);
  const mdot = (e.thrust * 1000) / (n.isp * G0);
  n.propKg = Math.max(0, n.propKg - mdot * dt); n.massKg = Math.max(600000, n.massKg - mdot * dt);
  n.accel = (e.thrust * 1000) / n.massKg; // m/s^2
  const dv = (n.accel * dt) / 1000 * n.burnDir; // km/s
  if (n.mode === 'cruise' || n.mode === 'jump') {
    n.speed = Math.max(0.5, n.speed + dv - 2e-7 * dt);
    n.distKm = Math.max(2e4, n.distKm - n.speed * dt);
    n.refStarAU = Math.max(0.05, n.refStarAU + n.speed * dt / AU * 0.3);
  } else if (n.mode === 'approach') {
    const r = pl.radius + n.alt; n.speed = Math.sqrt(n.vInf * n.vInf + (2 * pl.GM) / r) + dv;
    n.distKm = n.alt;
  } else if (n.mode === 'insert') {
    // burning retrograde at periapsis: speed falls toward circular
    n.speed = Math.max(Math.sqrt(pl.GM / (pl.radius + n.alt)), n.speed + dv);
    n.distKm = n.alt;
  } else if (n.mode === 'orbit') {
    const o = n.orb, mm = Math.sqrt(pl.GM / (o.a ** 3));
    o.M = (o.M + mm * dt * 8) % TAU; // display time compression x8 for the ground track
    const E = o.M + o.e * Math.sin(o.M), r = o.a * (1 - o.e * Math.cos(E));
    n.alt = r - pl.radius; n.speed = Math.sqrt(pl.GM * (2 / r - 1 / o.a)) + dv;
    const u = o.M + 0.3;
    o.lat = Math.asin(Math.sin(o.inc) * Math.sin(u));
    o.lon = ((Math.atan2(Math.cos(o.inc) * Math.sin(u), Math.cos(u)) + o.lon0 - st.t * 0.004) % TAU + TAU) % TAU - Math.PI;
    n.distKm = n.alt;
  } else if (n.mode === 'depart') {
    n.speed += dv; n.alt += n.speed * dt * 0.35; n.distKm = n.alt;
  }
}

function attitude(st, dt) {
  const a = st.att, db = 0.08;
  if (a.slew) {
    const dh = angDiff(a.hdg, a.cmdH), dp = a.cmdP - a.pitch, acc = 0.3, max = 1.6;
    const want = d => Math.sign(d) * Math.min(max, Math.sqrt(2 * acc * Math.abs(d)) * 0.95);
    const nh = approach(a.rh, want(dh), acc * dt), np = approach(a.rp, want(dp), acc * dt);
    if (Math.abs(nh - a.rh) > 1e-4 || Math.abs(np - a.rp) > 1e-4) if (R() < dt * 6) a.pulses++, a.rcsKg -= 0.004;
    a.rh = nh; a.rp = np;
    if (Math.abs(dh) < 0.06 && Math.abs(dp) < 0.06 && Math.abs(a.rh) < 0.02 && Math.abs(a.rp) < 0.02) { a.slew = false; a.rh = 0.003; a.rp = -0.002; }
  } else {
    // deadband limit cycle: drift under a small disturbance torque, a thruster pulse kicks the rate back
    const axes = [['rh', angDiff(a.cmdH, a.hdg)], ['rp', a.pitch - a.cmdP], ['rr', a.roll - a.cmdR]];
    for (const [k, err] of axes) {
      a[k] += Math.sin(st.t * 0.07 + k.length) * 2e-5 * dt;
      if ((err > db && a[k] > 0) || (err < -db && a[k] < 0)) { a[k] = -Math.sign(err) * R.range(0.002, 0.007); a.pulses++; a.rcsKg -= 0.0035; }
    }
  }
  a.hdg = wrapDeg(a.hdg + a.rh * dt); a.pitch = clamp(a.pitch + a.rp * dt, -89, 89); a.roll += a.rr * dt;
}

function power(st, dt) {
  const b = st.bus, L = b.loads, rx = st.rx, e = st.eng;
  L.shld = 3 + st.shld.str * 0.26;
  L.prop = 2.1 + (e.thrust / MAX_THRUST) * 14;
  L.ftl = st.ftl.state === 'spool' ? 38 : st.ftl.state === 'jump' ? 62 : 0.4;
  L.sens = 2.4 + (st.survey.active ? 3.1 : 0) + (st.cond === 'red' ? 1.4 : 0);
  L.life = 1.6 + 0.25 * st.ls.heat;
  L.comms = 0.7 + 0.5 * st.comms.tx;
  L.comp = 1.25 + 0.15 * Math.sin(st.t * 0.13);
  b.load = Object.values(L).reduce((s, v) => s + v, 0);
  const pct = b.battMWh / b.battCap, need = pct < 0.94 ? 3.5 : 0;
  let dem = ((b.load + need) / rx.eff) * 1.06 + (e.thrust / MAX_THRUST) * 180;
  rx.setback = rx.wallT > 1075 || (rx.setback && rx.wallT > 1010);
  if (rx.setback) dem *= 0.72;
  rx.demand = rx.scram ? 0 : clamp(dem, 45, 420);
  rx.thermal = approach(rx.thermal, rx.demand, 5.5 * dt);
  b.elec = rx.thermal * rx.eff;
  b.battMWh = clamp(b.battMWh + ((b.elec - b.load) * dt) / 3600, 0, b.battCap);
  b.volts = 4160 - 1.85 * b.load - (b.battMWh < 3 ? 120 : 0);
  rx.plasmaT = 138 + 0.034 * (rx.thermal - 118) + Math.sin(st.t * 0.21) * 0.4;
  rx.field = 12.4 + 0.0022 * (rx.thermal - 118);
  rx.he3Kg = Math.max(0, rx.he3Kg - rx.thermal * 0.00286e-6 * dt);
}

function cooling(st, dt) {
  const c = st.cool, rx = st.rx;
  const waste = rx.thermal * (1 - rx.eff) + rx.excursion + (st.eng.thrust / MAX_THRUST) * 42;
  const err = rx.wallT - 935;
  c.i = clamp(c.i + err * dt * 0.0005, -0.3, 0.6);
  const spd = clamp(0.55 + err * 0.004 + c.i, 0.25, 1);
  c.pumpA = approach(c.pumpA, spd, 0.12 * dt);
  c.pumpB = c.tripB ? approach(c.pumpB, 0, 0.5 * dt) : approach(c.pumpB, spd, 0.12 * dt);
  c.flow = (c.pumpA + c.pumpB) * 2400;
  c.inT = ease(c.inT, 540 + waste * 1.05, 0.05, dt);
  c.outT = c.inT + (waste * 1e6) / (Math.max(c.flow, 150) * 190);
  rx.wallT = ease(rx.wallT, c.outT + 2.3 * rx.thermal, 0.12, dt);
  c.radT = (c.inT + c.outT) / 2 - 14;
}

function lifeSupport(st, dt) {
  const l = st.ls, awake = st.crew.filter(c => !c.sleep).length, stress = st.cond === 'red' ? 1.4 : st.cond === 'yellow' ? 1.15 : 1;
  // CO2: generation vs. a swing-bed scrubber whose efficiency decays as the bed saturates
  l.bedT += dt;
  if (l.bedT > 300) { l.bedT = 0; l.bed ^= 1; l.cyc++; }
  l.bedEff = 0.98 - (l.bedT / 300) * 0.42;
  const gen = (0.55 + 0.11 * awake) * stress * 9;
  l.co2 = Math.max(300, l.co2 + (gen - l.bedEff * l.co2 * 4.7e-3) * dt);
  // O2: metabolic draw, bang-bang makeup valve
  l.o2 -= 0.00009 * (awake + 1.5) * stress * dt;
  if (l.o2 < 21.0) l.o2v = 1; if (l.o2 > 21.36) l.o2v = 0;
  l.o2 += l.o2v * 0.004 * dt;
  // total pressure: slow leak, N2 makeup at 101.1
  l.press += (-0.00004 + l.o2v * 0.004 + l.n2v * 0.006) * dt;
  if (l.press < 101.1) l.n2v = 1; if (l.press > 101.38) l.n2v = 0;
  // thermostat with hysteresis
  l.temp += (l.heat ? 0.0032 : -0.0026) * dt + 0.0002 * awake * dt;
  if (l.temp > 21.9) l.heat = 0; if (l.temp < 21.1) l.heat = 1;
  l.hum = clamp(l.hum + (0.0012 * awake - (l.hum > 45 ? 0.012 : 0.002)) * dt, 30, 60);
}

function radiation(st, dt) {
  const r = st.rad;
  r.storm = ease(r.storm, st.env.storm, 0.15, dt);
  r.true = (16 + 3 * Math.sin(st.t / 700)) * (1 + r.storm * 26) * (1 - (st.shld.str / 100) * 0.55);
  r.acc += dt;
  if (r.acc >= 0.5) { r.cps = poisson(r.true * 2.2 * r.acc) / r.acc; r.acc = 0; r.rate = ease(r.rate, r.cps / 2.2, 0.35, 0.5) ; }
  r.dose += (r.true / 3.6e6) * dt;
}

function hull(st, sys, dt) {
  const h = st.hull, n = st.nav;
  let flux = Math.pow(sys.lum / (n.refStarAU * n.refStarAU), 0.25);
  if (n.mode === 'orbit' && Math.cos(n.orb.M) < -0.55) flux *= 0.15; // eclipse
  h.tSun = ease(h.tSun, 394 * flux - 273 + st.fx.hit * 40, 0.02, dt);
  h.tShade = ease(h.tShade, -158 + 12 * flux, 0.02, dt);
  if (R() < dt / 260) { h.impacts++; say(st, 'HULL', `micrometeoroid impact, frame ${R.int(4, 62)}, ${R.range(0.1, 0.9).toFixed(1)} mm`, 0); }
}

function comms(st, dt) {
  const c = st.comms, n = st.nav;
  c.relayKm += n.speed * 0.6 * dt;
  const fspl = 20 * Math.log10(c.relayKm * 1000) + 20 * Math.log10(32e9) - 147.55;
  c.dbm = 40 + 74 + 80 - fspl + 30 - c.degrade - st.rad.storm * 4;
  c.noise = -228.6 + 10 * Math.log10(30 * (1 + st.rad.storm * 70)) + 60 + 30;
  c.snr = c.dbm - c.noise;
  const ladder = [[30, 22e6], [24, 11e6], [18, 4e6], [12, 1e6], [7, 256e3], [3, 64e3], [0, 8e3]];
  c.rate = (ladder.find(([s]) => c.snr >= s) || [0, 0])[1];
  c.lock = c.snr > 0 ? 1 : 0;
  c.doppler = (-32e9 * n.speed * 0.71) / C_KMS;
  const fr = (c.rate / 8192) * dt; c.frames += fr;
  c.crc += poisson(fr * Math.exp(-Math.max(0, c.snr) / 3.2) * 0.4);
  c.tx = Math.max(0, c.tx - dt * 0.3);
  c.queue = Math.max(0, c.queue + (0.6 - c.rate / 2e7) * dt * 3);
}

function shields(st, dt) {
  const s = st.shld;
  s.str = approach(s.str, s.set, 9 * dt);
  s.emitT = ease(s.emitT, 300 + s.str * 4.6 + st.fx.hit * 120, 0.1, dt);
  s.freq = 5.1 + (s.str > 50 ? 0.4 * Math.sin(st.t * 0.31) : 0.012 * Math.sin(st.t * 0.05));
}
export function hit(st, size = 1) {
  const s = st.shld;
  s.str = Math.max(0, s.str - R.range(7, 16) * size); s.hits++;
  st.fx.shake = 1; st.fx.hit = 1; st.fx.glitch = 0.8;
  if (s.str < 35) { st.hull.integ = Math.max(60, st.hull.integ - R.range(0.4, 1.6) * size); say(st, 'DAMAGE', `hull breach risk, deck ${R.int(2, 5)} frame ${R.int(10, 60)}`, 2); }
  else say(st, 'DEFENSE', `impact absorbed, shields ${s.str.toFixed(0)}%`, 1);
}

function contacts(st, dt) {
  const drift = st.nav.mode === 'cruise' ? clamp(st.nav.speed / RADAR_KM, 0, 0.03) : st.nav.mode === 'orbit' ? 0.004 : 0.01;
  for (const k of st.contacts) {
    k.x += k.vx * dt; k.y += (k.vy + (k.cls === 'UNKNOWN' ? 0 : drift)) * dt;
    if (k.chase) { const d = Math.hypot(k.x, k.y); if (d > k.chase) { k.x -= (k.x / d) * 0.02 * dt; k.y -= (k.y / d) * 0.02 * dt; } }
  }
  st.contacts = st.contacts.filter(k => Math.hypot(k.x, k.y) < 1.25 || k.cls === 'UNKNOWN');
  if (st.ftl.state === 'idle' && st.contacts.length < 7 && R() < dt / 6) {
    const k = newContact(null, true); const a = Math.atan2(-1, R.range(-1, 1)); // enter from ahead
    k.x = Math.cos(a) * 0.98 * (R() < 0.5 ? 1 : -1); k.y = -Math.abs(Math.sin(a) * 0.98); st.contacts.push(k);
  }
}

function crew(st, dt) {
  const stress = st.cond === 'red' ? 1 : st.cond === 'yellow' ? 0.35 : 0;
  for (const c of st.crew) {
    if (stress > 0.5 && c.sleep) { c.sleep = false; }
    const tgt = c.base + (c.sleep ? -9 : 0) + stress * 26 + Math.sin(st.t * 0.02 + c.ph) * 3;
    c.hr = ease(c.hr, tgt, 0.06, dt);
    c.spo2 = ease(c.spo2, 98 - stress * 0.8 + Math.sin(st.t * 0.05 + c.ph) * 0.4, 0.05, dt);
  }
}

// planet-centric orbit set-up when insertion completes
export function circularise(st, pl) {
  const n = st.nav, o = n.orb;
  o.a = pl.radius + n.alt + 15; o.e = 0.004 + R() * 0.006; o.M = 0; o.inc = R.range(0.7, 1.4); o.lon0 = R.range(0, TAU);
  n.mode = 'orbit';
}
export const deltaV = n => n.isp * G0 * Math.log(n.massKg / Math.max(1, n.massKg - n.propKg));
export { sat };
