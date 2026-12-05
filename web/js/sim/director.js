// Scenario director: a state machine that strings together what the ship is doing.
// Scenarios are lists of steps; each step sets set-points on the ship model and the physics does the rest.
import { R, wrapDeg, clamp, fmtNum, TAU } from '../util.js';
import { say, system, newContact, hit, circularise, AU, MAX_THRUST } from './ship.js';
import { getPlanet, planetLabel, makeSystem } from './galaxy.js';

// why: what raised the condition ({ k: kind, id?: contact }), so every station's header can say it
const setCond = (st, c, why = null) => { st.cond = c; st.why = c === 'green' ? null : why || st.why || { k: 'manual' }; };
const count = (st, label, sec) => { st.countdown = { label, at: st.t + sec }; };
const slewTo = (st, h, p = st.att.cmdP) => { st.att.cmdH = wrapDeg(h); st.att.cmdP = p; st.att.slew = true; };
const slewDone = st => !st.att.slew;
// Cruise can be entered mid-scenario ("Return to cruise", red-alert stand-down): undo whatever the
// interrupted scenario left set, or the ship stays in orbit / in the jump tunnel with nothing to end it.
function settle(st) {
  const n = st.nav, f = st.ftl;
  if (n.mode !== 'cruise') {
    const aborted = n.mode;
    if (aborted !== 'jump') st.visited.includes(n.target) || st.visited.push(n.target); // don't re-approach an aborted survey target at once
    n.mode = 'cruise'; n.burnDir = 1; n.speed = Math.max(n.speed, R.range(38, 62)); n.distKm = Math.max(n.distKm, R.range(0.6, 2.2) * AU);
    st.eng.cmd = 0;
    say(st, 'NAV', aborted === 'jump' ? 'jump aborted, field collapsed, holding in system' : `${aborted} aborted, resuming cruise`, 1);
    if (aborted !== 'jump' && !st.env.planet) retarget(st);
  }
  if (f.state === 'spool') say(st, 'ENG', 'jump spool aborted, capacitors venting', 1);
  if (f.state !== 'idle') { f.state = 'idle'; f.cap = Math.min(f.cap, 4); f.coh = 0; }
  st.fx.warp = 0;
}
// next unsurveyed rocky world, or plot a jump out once the system is done
function retarget(st) {
  const left = system(st).planets.filter(p => !st.visited.includes(p.id) && p.type !== 'gas');
  if (left.length) { st.nav.target = R.pick(left).id; st.nav.distKm = R.range(0.6, 2.2) * AU; say(st, 'NAV', `course set for ${pname(st)}`); }
  else if (st.scn.id === 'cruise') { st.next = 'jump'; say(st, 'NAV', 'system survey complete, plotting jump'); }
}
const pname = st => planetLabel(system(st), getPlanet(system(st), st.nav.target));

const AMBIENT = ['INIT_SEQ -> handshake complete', 'SYS_PWR -> nominal', 'VECTOR_LOCK -> engaged', 'SHLD_GRID -> phase alignment ok', 'DRONE_LNK -> sync in 22ms',
  'NAV_DATA -> refreshing ephemeris', 'ANTENNA_02 -> retarget success', 'CARGO_BAY_3 -> pressure stable', 'REACTOR_CTRL -> neutron flux nominal',
  'SHIELD_EMITTER -> field harmonics synced', 'BIO_SCAN -> no anomalies detected', 'CRYO_POD_12 -> occupant stable', 'GRAV_GEN -> output at 1.02g',
  'DATA_CORE -> checksum verified', 'ENGINEERING -> maintenance drone deployed', 'CIC -> command uplink stable', 'ASTROGATION -> star chart updated',
  'MAGNETIC_CLAMP -> cargo secured', 'INTERNAL_DIAG -> all systems green', 'POWER_GRID -> reroute complete', 'AI_CORE -> logic cycle 0x1A2B',
  'LIFEBOAT -> beacon ping acknowledged', 'MED_BAY -> auto-suture kit restocked', 'HYDROPONICS -> bay 2 lights cycling', 'FAB_SHOP -> print job 0x7F1 complete'];

function microEvent(st) {
  const r = R(), l = st.ls, c = st.comms;
  if (r < 0.28) { const [src, msg] = R.pick(AMBIENT).split(' -> '); say(st, src, msg); }
  else if (r < 0.4) { const kb = R.int(40, 900); c.tx = 1; say(st, 'COMMS', `relay packet 0x${R.int(4096, 65535).toString(16).toUpperCase()} received, ${kb} kB, LT ${(c.relayKm / 299792.458 / 3600).toFixed(2)} h`); }
  else if (r < 0.5) say(st, 'LIFE', `CO2 bed ${'AB'[l.bed]} on line, cycle ${l.cyc}, ${Math.round(l.co2)} ppm`);
  else if (r < 0.58) say(st, 'NAV', `star tracker fix, residual ${(R() * 0.004).toFixed(4)}°`);
  else if (r < 0.66) say(st, 'RCS', `deadband hold, ${st.att.pulses.toLocaleString('en-US')} pulses total`);
  else if (r < 0.74) { const k = st.contacts[R.int(0, st.contacts.length - 1)]; if (k) say(st, 'SENSORS', `track ${k.id} classified ${k.cls}, ${fmtNum(k.mass, 0)} t`); }
  else if (r < 0.8) { const s = st.crew.find(c => c.sleep) || R.pick(st.crew); s.sleep = !s.sleep; say(st, 'CREW', `${s.n} ${s.sleep ? 'off watch' : 'on watch'}, ${s.loc.toLowerCase()}`); }
  else if (r < 0.86) say(st, 'ENG', `first wall ${Math.round(st.rx.wallT)} K, coolant ${Math.round(st.cool.flow)} kg/s`);
  else if (r < 0.92) say(st, 'SCI', `background ${st.rad.rate.toFixed(1)} µSv/h, mission dose ${st.rad.dose.toFixed(2)} mSv`);
  else say(st, 'DATA', `backup snapshot ${R.int(1000, 9999)} written, ${(R() * 3 + 1).toFixed(1)} TB`);
}

export const SCENARIOS = {
  cruise: { name: 'Cruise', w: 0, steps: [
    { d: () => R.range(60, 110), enter(st) { setCond(st, 'green'); st.mode = 'CRUISE'; st.countdown = null; st.shld.set = 20; st.env.storm = 0; st.env.nebula = 0; st.survey.active = false; settle(st); },
      tick(st, dt, s) { s.data.m = (s.data.m || 0) - dt; if (s.data.m <= 0) { s.data.m = R.range(2.5, 6); microEvent(st); } } },
  ] },

  burn: { name: 'Course correction', w: 3, ok: st => st.nav.mode === 'cruise', steps: [
    { d: 5, enter(st, s) { st.mode = 'MANEUVER'; s.data.dv = R.range(40, 160); s.data.h = st.att.hdg; s.data.bh = wrapDeg(st.att.hdg + R.range(-35, 35));
      say(st, 'NAV', `trajectory correction computed, Δv ${s.data.dv.toFixed(1)} m/s`); say(st, 'HELM', 'slewing to burn attitude'); } },
    { d: 40, enter(st, s) { slewTo(st, s.data.bh, R.range(-8, 8)); }, done: slewDone },
    { d: 6, enter(st) { count(st, 'IGNITION', 6); say(st, 'DRIVE', 'main drive arm, ignition T-6'); } },
    { d: 90, enter(st, s) { st.nav.burnDir = 1; st.eng.cmd = 1900; s.data.v0 = st.nav.speed; st.countdown = null; say(st, 'DRIVE', `ignition, thrust ${st.eng.cmd} kN`, 1); },
      done: (st, s) => (st.nav.speed - s.data.v0) * 1000 >= s.data.dv - 0.5 * (st.nav.accel * 3) },
    { d: 6, enter(st, s) { st.eng.cmd = 0; say(st, 'DRIVE', `MECO, Δv ${((st.nav.speed - s.data.v0) * 1000).toFixed(1)} m/s, residual ${(R() * 0.05).toFixed(3)} m/s`); } },
    { d: 40, enter(st, s) { slewTo(st, s.data.h, R.range(-3, 3)); say(st, 'HELM', 'returning to cruise attitude'); }, done: slewDone },
  ] },

  contact: { name: 'Unknown contact', w: 3, ok: st => st.nav.mode === 'cruise', steps: [
    { d: 10, enter(st, s) { const k = newContact('UNKNOWN', true); k.vx = -k.x * 0.006; k.vy = -k.y * 0.006; st.contacts.push(k); s.data.id = k.id;
      st.mode = 'CONTACT'; setCond(st, 'yellow', { k: 'contact', id: k.id }); st.shld.set = 45;
      say(st, 'SENSORS', `new contact ${k.id}, bearing ${String(Math.round(wrapDeg(Math.atan2(k.y, k.x) / TAU * 360 + 90))).padStart(3, '0')}, unidentified`, 1); } },
    { d: 14, enter(st) { say(st, 'SENSORS', 'drive signature does not match registry', 1); say(st, 'COMMS', 'hailing on all bands'); st.comms.tx = 1; } },
    { d: 1, enter(st, s) { s.data.hostile = s.data.force || R() < 0.45; } },
    { d: 1, enter(st, s) { if (!s.data.hostile) { s.skip = 4; } } },
    // hostile branch
    { d: 6, enter(st, s) { setCond(st, 'red', { k: s.data.force ? 'manual' : 'hostile', id: s.data.id }); st.mode = 'RED ALERT'; st.shld.set = 100; const k = st.contacts.find(c => c.id === s.data.id); if (k) { k.thr = 1; k.chase = 0.35; }
      say(st, 'CIC', '!! CONDITION RED !!', 2); say(st, 'DEFENSE', 'shields to full, point defence armed', 2); say(st, 'REACTOR', 'emergency output authorised', 1); } },
    { d: 34, enter(st) { slewTo(st, st.att.hdg + R.range(60, 120) * (R() < 0.5 ? -1 : 1), R.range(-15, 15)); st.eng.cmd = 2400; st.nav.burnDir = 1; say(st, 'HELM', 'evasive pattern three', 1); },
      tick(st, dt, s) { s.data.h = (s.data.h || 2) - dt; if (s.data.h <= 0) { s.data.h = R.range(2.5, 6); hit(st, 1); }
        s.data.e = (s.data.e || 8) - dt; if (s.data.e <= 0) { s.data.e = 9; slewTo(st, st.att.hdg + R.range(40, 100) * (R() < 0.5 ? -1 : 1), R.range(-15, 15)); } } },
    { d: 12, enter(st, s) { st.eng.cmd = 0; const k = st.contacts.find(c => c.id === s.data.id); if (k) { k.chase = 0; k.vx = k.x * 0.03; k.vy = k.y * 0.03; }
      setCond(st, 'yellow', { k: 'breakoff', id: s.data.id }); st.mode = 'STAND DOWN'; say(st, 'CIC', `contact ${s.data.id} breaking off`, 1); say(st, 'DAMAGE', `report: hull ${st.hull.integ.toFixed(1)}%, shields ${st.shld.str.toFixed(0)}%`, 1); } },
    { d: 1, enter(st, s) { s.skip = 2; } },
    // friendly branch
    { d: 10, enter(st, s) { const k = st.contacts.find(c => c.id === s.data.id), nm = R.pick(['Hesper Vale', 'Long Margin', 'Ostrava Queen', 'Patient Ox', 'Cassia Run', 'Iron Lantern']);
      if (k) { k.cls = 'FREIGHTER'; k.thr = 0.2; k.vx = R.range(-1, 1) * 0.004; k.vy = 0.004; k.mass = R.int(20000, 90000); }
      say(st, 'COMMS', `response: bulk freighter "${nm}", registry ${R.int(100, 999)}-${R.int(1000, 9999)}`); setCond(st, 'green'); st.mode = 'CONTACT'; st.shld.set = 20; } },
    { d: 8, enter(st) { say(st, 'CIC', 'condition green'); st.shld.set = 20; } },
  ] },

  storm: { name: 'Ion storm', w: 2, ok: st => st.nav.mode === 'cruise', steps: [
    { d: 10, enter(st) { st.mode = 'ION STORM'; say(st, 'SCI', 'charged particle flux rising, 4× background', 1); st.env.storm = 0.3; st.env.nebula = 0.4; } },
    { d: 8, enter(st) { setCond(st, 'yellow', { k: 'storm' }); st.shld.set = 70; st.env.storm = 1; st.env.nebula = 1; say(st, 'CIC', 'condition yellow, ion storm', 1); say(st, 'DEFENSE', 'shields to 70%'); } },
    { d: () => R.range(45, 70), enter(st) { st.comms.degrade = 14; say(st, 'COMMS', 'link degraded, dropping to low rate', 1); },
      tick(st, dt, s) { s.data.g = (s.data.g || 3) - dt; if (s.data.g <= 0) { s.data.g = R.range(1.5, 5); st.fx.glitch = R.range(0.4, 1); if (R() < 0.3) say(st, 'DATA', `single-event upset, bank ${R.int(0, 7)}, corrected`, 1); } } },
    { d: 12, enter(st) { st.env.storm = 0.2; st.env.nebula = 0.3; st.comms.degrade = 0; say(st, 'SCI', 'flux falling, storm front passing aft'); } },
    { d: 6, enter(st) { st.env.storm = 0; st.env.nebula = 0; setCond(st, 'green'); st.shld.set = 20; say(st, 'CIC', `condition green, dose this event ${(R() * 0.3 + 0.1).toFixed(2)} mSv`); } },
  ] },

  survey: { name: 'Planetary survey', w: 3, ok: st => st.nav.mode === 'cruise' && !st.visited.includes(st.nav.target), steps: [
    { d: 50, enter(st) { const pl = getPlanet(system(st), st.nav.target); st.mode = 'APPROACH'; st.nav.mode = 'approach'; st.nav.alt = 14000; st.nav.vInf = R.range(2.5, 4.5);
      say(st, 'NAV', `approach ${pname(st)}, periapsis target 420 km`); say(st, 'SCI', `${pl.type} world, r ${pl.radius} km, ${pl.atm} atmosphere`); },
      tick(st, dt, s) { st.nav.alt = Math.max(420, st.nav.alt - (14000 - 420) / 50 * dt * (0.4 + 1.2 * s.t / 50)); st.env.planet = Math.min(1, s.t / 40); } },
    { d: 30, enter(st) { slewTo(st, st.att.hdg + 180, 0); say(st, 'HELM', 'flip to retrograde for insertion'); }, done: slewDone },
    { d: 6, enter(st) { count(st, 'INSERTION BURN', 6); } },
    { d: 160, enter(st) { st.nav.mode = 'insert'; st.nav.burnDir = -1; st.eng.cmd = MAX_THRUST; st.countdown = null; say(st, 'DRIVE', 'orbit insertion burn, full thrust', 1); },
      done: st => st.nav.speed <= Math.sqrt(getPlanet(system(st), st.nav.target).GM / (getPlanet(system(st), st.nav.target).radius + st.nav.alt)) + 0.01 },
    { d: 6, enter(st) { st.eng.cmd = 0; const pl = getPlanet(system(st), st.nav.target); circularise(st, pl); st.nav.burnDir = 1;
      say(st, 'NAV', `orbit achieved, ${st.nav.alt.toFixed(0)} km, inclination ${(st.nav.orb.inc * 57.3).toFixed(1)}°`); } },
    { d: () => R.range(130, 170), enter(st) { st.mode = 'SURVEY'; st.survey.active = true; st.survey.cov = 0; st.survey.sector = R.int(3, 40); say(st, 'SCI', 'mapping swath open, spectrometer on'); },
      tick(st, dt, s) { st.survey.cov = Math.min(100, st.survey.cov + dt * 0.62);
        s.data.f = (s.data.f || 6) - dt; if (s.data.f <= 0) { s.data.f = R.range(6, 12); const pl = getPlanet(system(st), st.nav.target), c = R.pick(pl.comp.slice(0, 5));
          say(st, 'SCI', R.pick([`${c.el} ${c.pct.toFixed(1)}% at ${(st.nav.orb.lat * 57.3).toFixed(1)}°, ${(st.nav.orb.lon * 57.3).toFixed(1)}°`, `ridge system, relief ${R.int(800, 9000)} m`, `thermal anomaly ${R.int(4, 60)} K above mean`, `albedo ${(R() * 0.4 + 0.1).toFixed(2)}, ${pl.atm}`])); } } },
    { d: 30, enter(st) { st.survey.active = false; st.visited.push(st.nav.target); slewTo(st, st.att.hdg + 180, 0); say(st, 'SCI', `survey complete, ${st.survey.cov.toFixed(1)}% of sector ${st.survey.sector}`); say(st, 'HELM', 'prograde for departure'); }, done: slewDone },
    { d: 45, enter(st) { st.nav.mode = 'depart'; st.eng.cmd = MAX_THRUST; st.nav.burnDir = 1; say(st, 'DRIVE', 'departure burn', 1); },
      tick(st, dt, s) { st.env.planet = Math.max(0, 1 - s.t / 40); } },
    { d: 4, enter(st) { st.eng.cmd = 0; const sys = system(st), left = sys.planets.filter(p => !st.visited.includes(p.id) && p.type !== 'gas');
      st.nav.mode = 'cruise'; st.nav.speed = R.range(38, 62); st.env.planet = 0;
      if (left.length) { st.nav.target = R.pick(left).id; st.nav.distKm = R.range(0.6, 2.2) * AU; say(st, 'NAV', `course set for ${pname(st)}`); }
      else { st.next = 'jump'; say(st, 'NAV', 'system survey complete, plotting jump'); } } },
  ] },

  jump: { name: 'FTL jump', w: 1.5, ok: st => st.nav.mode === 'cruise', steps: [
    { d: 8, enter(st, s) { const ns = R.int(1, 999999); s.data.ns = ns; const sys = makeSystem(ns); st.mode = 'JUMP PREP';
      say(st, 'NAV', `jump solution computed: ${sys.full}, ${(R() * 9 + 3).toFixed(2)} ly`); say(st, 'ENG', 'capacitor bank to charge'); } },
    { d: 60, enter(st) { st.ftl.state = 'spool'; st.mode = 'FTL SPOOL'; },
      tick(st, dt, s) { const f = st.ftl; f.cap = Math.min(100, f.cap + dt * 100 / 52); f.coh = Math.min(99.97, f.coh + dt * (f.cap > 40 ? 3.1 : 0.4)); f.coilT = Math.max(1.9, f.coilT - dt * 0.05);
        if (f.cap >= 100 && !st.countdown) { count(st, 'JUMP', 10); say(st, 'ENG', 'capacitors full, field coherent', 1); } },
      done: st => st.countdown && st.t >= st.countdown.at },
    { d: 3.5, enter(st) { st.ftl.state = 'jump'; st.countdown = null; st.nav.mode = 'jump'; say(st, 'NAV', 'JUMP', 2); }, tick(st, dt, s) { st.fx.warp = Math.min(1, s.t / 2.5); } },
    { d: 9, enter(st, s) { st.sysSeed = s.data.ns; st.visited = []; st.jumps++; const sys = system(st); st.nav.target = sys.target; st.nav.mode = 'cruise'; st.nav.distKm = R.range(1, 3.5) * AU; st.env.planet = 0;
      st.nav.refStarAU = R.range(1, 4); st.nav.speed = R.range(30, 70); st.contacts = []; st.fx.flash = 1; st.fx.warp = 0; st.ftl.state = 'cool'; st.ftl.cap = 4; st.ftl.coh = 0; st.comms.relayKm = R.range(2, 5) * 1e9;
      say(st, 'NAV', `arrival ${sys.full}, class ${sys.cls}, ${sys.planets.length} bodies`, 1); say(st, 'COMMS', 'relay acquisition in progress'); },
      tick(st, dt) { st.ftl.coilT = Math.min(4.2, st.ftl.coilT + dt * 0.1); } },
    { d: 20, enter(st) { st.mode = 'CRUISE'; st.ftl.state = 'idle'; say(st, 'NAV', `position fix, target ${pname(st)}`); say(st, 'COMMS', 'relay locked'); } },
  ] },

  fault: { name: 'Coolant fault', w: 1.5, ok: st => st.nav.mode === 'cruise', steps: [
    { d: 8, enter(st) { st.cool.tripB = true; st.rx.excursion = 34; st.mode = 'ENG FAULT'; setCond(st, 'yellow', { k: 'fault' });
      say(st, 'ENG', 'MASTER CAUTION: coolant pump B trip', 1); say(st, 'ENG', 'pump A to full, monitoring first wall', 1); } },
    { d: 28, tick(st, dt, s) { if (st.rx.setback && !s.data.sb) { s.data.sb = 1; say(st, 'REACTOR', `automatic power setback, first wall ${Math.round(st.rx.wallT)} K`, 1); } } },
    { d: 16, enter(st) { say(st, 'ENG', 'pump B breaker reset, restart sequence'); st.cool.tripB = false; st.rx.excursion = 8; } },
    { d: 18, enter(st) { st.rx.excursion = 0; say(st, 'ENG', 'pump B nominal, flow restored'); } },
    { d: 6, enter(st) { setCond(st, 'green'); say(st, 'CIC', 'condition green'); } },
  ] },
};

export function start(st, id, data = {}) {
  const sc = SCENARIOS[id] || SCENARIOS.cruise;
  st.scn = { id: SCENARIOS[id] ? id : 'cruise', i: -1, t: 0, d: 0, data, skip: 0 };
  if (st.eng.cmd && id !== 'contact') st.eng.cmd = 0;
  enterStep(st, sc, 0);
}
function enterStep(st, sc, i) {
  const s = st.scn; s.i = i; s.t = 0;
  const stp = sc.steps[i];
  s.d = typeof stp.d === 'function' ? stp.d() : stp.d;
  stp.enter?.(st, s);
}
function choose(st) {
  if (st.next) { const n = st.next; st.next = null; return n; }
  if (st.scn.id !== 'cruise') return 'cruise';
  const opts = Object.entries(SCENARIOS).filter(([id, sc]) => sc.w && (!sc.ok || sc.ok(st)) && id !== st.lastScn);
  let tot = opts.reduce((a, [, sc]) => a + sc.w, 0), r = R() * tot;
  for (const [id, sc] of opts) { if ((r -= sc.w) <= 0) return id; }
  return 'cruise';
}

// A planet left in view by an interrupted survey recedes astern whatever scenario runs next. This has to
// live outside any one scenario: if it only ran during cruise, a jump or burn started meanwhile would
// freeze the planet in the forward view (and carry it into the next system). A jump clears it quickly.
function recede(st, dt) {
  if (st.nav.mode !== 'cruise' || st.env.planet <= 0) return;
  st.env.planet = Math.max(0, st.env.planet - dt / (st.scn.id === 'jump' ? 6 : 25));
  if (!st.env.planet && st.scn.id !== 'jump') retarget(st);
}

export function direct(st, dt) {
  recede(st, dt);
  const s = st.scn, sc = SCENARIOS[s.id], stp = sc.steps[s.i];
  s.t += dt;
  stp.tick?.(st, dt, s);
  if (s.t >= s.d || (stp.done && stp.done(st, s))) {
    let ni = s.i + 1 + (s.skip || 0); s.skip = 0;
    if (ni >= sc.steps.length) { if (s.id !== 'cruise') st.lastScn = s.id; start(st, choose(st)); }
    else enterStep(st, sc, ni);
  }
}

// commands from the keyboard / other windows
export function command(st, c) {
  if (c === 'alert') {
    if (st.cond === 'red') { start(st, 'cruise'); say(st, 'CIC', 'stand down, condition green'); return; }
    if (st.nav.mode !== 'cruise') { setCond(st, 'red', { k: 'manual' }); say(st, 'CIC', '!! CONDITION RED !! (manual)', 2); return; }
    start(st, 'contact', { force: true });
    st.scn.t = 0; enterStep(st, SCENARIOS.contact, 4);
    return;
  }
  if (SCENARIOS[c] && (!SCENARIOS[c].ok || SCENARIOS[c].ok(st) || c === 'cruise')) start(st, c);
  else if (c === 'survey' && st.nav.mode === 'cruise') { const sys = system(st), p = sys.planets.find(p => p.type !== 'gas') || sys.planets[0]; st.visited = []; st.nav.target = p.id; start(st, 'survey'); }
  else if (st.scn && st.scn.id === c) say(st, 'CIC', `${c} already in progress`);
  else say(st, 'CIC', `unable: ${c} not available during ${st.mode.toLowerCase()}`, 1);
}
