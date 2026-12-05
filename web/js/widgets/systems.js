// Ship systems: schematic with power flow, crew vitals, target analysis, ship's log, comms decoder, header.
import { G, col, lw, text, clip, measure, bigNum, blink, fitText, statusCol, corners, dash, phase } from '../gfx/draw.js';
import { TAU, DEG, clamp, lerp, hash, fmtNum, clockStr, pad2, mix, rgba, n1 } from '../util.js';
import { MAX_THRUST, RADAR_KM } from '../sim/ship.js';
import { planetLabel, getPlanet } from '../sim/galaxy.js';

/* ---------- schematic + power distribution ---------- */
export function schematic(r) {
  const { C, U, st } = G, tel = G.tel, sh = r.h * 0.56, X = f => r.x + f * r.w, Y = f => r.y + sh / 2 + f * sh;
  const wall = tel.status('wallT'), rad = clamp((st.cool.radT - 560) / 300, 0, 1);
  C.lineWidth = lw(0.08);
  // radiators
  for (const s of [-1, 1]) {
    C.fillStyle = rgba(mix(G.TH.c.dim, G.TH.c.warn, rad), 0.35 + rad * 0.4); C.strokeStyle = col('ink', 0.7);
    C.beginPath(); C.moveTo(X(0.36), Y(s * 0.06)); C.lineTo(X(0.42), Y(s * 0.46)); C.lineTo(X(0.6), Y(s * 0.46)); C.lineTo(X(0.62), Y(s * 0.06)); C.closePath(); C.fill(); C.stroke();
    C.beginPath(); for (let i = 1; i < 6; i++) { const f = i / 6; C.moveTo(X(lerp(0.37, 0.61, f)), Y(s * 0.07)); C.lineTo(X(lerp(0.43, 0.59, f)), Y(s * 0.45)); } C.strokeStyle = col('ink', 0.25); C.stroke();
  }
  // spine + tanks
  C.strokeStyle = col('ink', 0.85); C.fillStyle = col('panel'); C.beginPath(); C.rect(X(0.12), Y(-0.035), r.w * 0.72, sh * 0.07); C.fill(); C.stroke();
  for (let i = 0; i < 3; i++) { C.beginPath(); C.rect(X(0.44 + i * 0.055), Y(-0.11), r.w * 0.045, sh * 0.22); C.fill(); C.stroke(); const fill = st.nav.propKg / 200000; C.fillStyle = col('ink', 0.3); C.fillRect(X(0.44 + i * 0.055), Y(0.11) - sh * 0.22 * fill, r.w * 0.045, sh * 0.22 * fill); C.fillStyle = col('panel'); }
  // hab ring (spins)
  const ringX = X(0.73), ringR = sh * 0.36;
  C.beginPath(); C.ellipse(ringX, Y(0), r.w * 0.025, ringR, 0, 0, TAU); C.stroke();
  for (let i = 0; i < 6; i++) { const a = G.now * 0.4 + (i * TAU) / 6, y = Y(0) + Math.sin(a) * ringR; C.fillStyle = col('ink', 0.3 + 0.5 * (Math.cos(a) > 0)); C.fillRect(ringX - U * 0.3, y - U * 0.2, U * 0.6, U * 0.4); }
  // bridge
  C.fillStyle = col('panel'); C.beginPath(); C.moveTo(X(0.84), Y(-0.08)); C.lineTo(X(0.96), Y(-0.03)); C.lineTo(X(0.98), Y(0)); C.lineTo(X(0.96), Y(0.03)); C.lineTo(X(0.84), Y(0.08)); C.closePath(); C.fill(); C.stroke();
  // reactor
  const rk = wall ? statusCol(wall) : 'ink', pulse = 0.5 + 0.5 * Math.sin(phase('reactor', 2 + st.rx.thermal / 60));
  C.beginPath(); C.arc(X(0.2), Y(0), sh * 0.13, 0, TAU); C.fillStyle = col(rk, 0.15 + pulse * 0.25); C.fill(); C.strokeStyle = col(rk); C.stroke();
  C.beginPath(); C.arc(X(0.2), Y(0), sh * 0.07, 0, TAU); C.strokeStyle = col(rk, 0.7); C.stroke();
  // drive bell + plume
  C.strokeStyle = col('ink', 0.85); C.fillStyle = col('panel'); C.beginPath(); C.moveTo(X(0.12), Y(-0.04)); C.lineTo(X(0.04), Y(-0.12)); C.lineTo(X(0.04), Y(0.12)); C.lineTo(X(0.12), Y(0.04)); C.closePath(); C.fill(); C.stroke();
  const th = st.eng.thrust / MAX_THRUST;
  if (th > 0.01) { const g = C.createLinearGradient(X(0.04), 0, r.x, 0); g.addColorStop(0, col('hi', 0.9 * th)); g.addColorStop(1, col('alt', 0)); C.fillStyle = g; C.beginPath(); C.moveTo(X(0.04), Y(-0.1)); C.lineTo(r.x, Y(-0.18 - 0.05 * Math.sin(G.now * 30))); C.lineTo(r.x, Y(0.18)); C.lineTo(X(0.04), Y(0.1)); C.fill(); }
  // shield bubble
  const sa = st.shld.str / 100;
  if (sa > 0.05) { C.strokeStyle = col('alt', 0.15 + sa * 0.45 + st.fx.hit * 0.4); dash([U * 0.3, U * 0.25]); C.beginPath(); C.ellipse(X(0.5), Y(0), r.w * 0.5, sh * 0.5, 0, 0, TAU); C.stroke(); dash(); }
  // FTL coils along spine
  for (let i = 0; i < 5; i++) { const on = st.ftl.state === 'spool' && st.ftl.cap / 20 > i; C.strokeStyle = col(on ? 'warn' : 'dim', on ? 0.6 + 0.4 * blink(4) : 0.8); C.beginPath(); C.ellipse(X(0.26 + i * 0.03), Y(0), U * 0.25, sh * 0.06, 0, 0, TAU); C.stroke(); }
  // damage markers
  if (st.hull.integ < 98) { C.strokeStyle = col('danger', blink(2) ? 1 : 0.3); const n = Math.min(4, Math.ceil((99 - st.hull.integ) / 1.5)); for (let i = 0; i < n; i++) { const x = X(0.3 + hash(i * 9) * 0.5), y = Y((hash(i * 9 + 1) - 0.5) * 0.15); C.beginPath(); C.moveTo(x - U * 0.4, y - U * 0.4); C.lineTo(x + U * 0.4, y + U * 0.4); C.moveTo(x + U * 0.4, y - U * 0.4); C.lineTo(x - U * 0.4, y + U * 0.4); C.stroke(); } }
  // labels
  text('REACTOR', X(0.2), Y(0.2), U * 0.55, col(rk, 0.8), 'center', 'top');
  text(`RAD ${tel.str('radT')} K`, X(0.51), Y(0.48), U * 0.55, col('ink', 0.7), 'center', 'top');
  text('HAB', ringX, Y(0.4), U * 0.55, col('ink', 0.7), 'center', 'top');
  // power bus
  const by = r.y + sh + U * 1.8, L = st.bus.loads, nodes = [['LIFE', L.life], ['SENS', L.sens], ['SHLD', L.shld], ['PROP', L.prop], ['COMMS', L.comms], ['COMP', L.comp], ['FTL', L.ftl]];
  const bx0 = r.x + r.w * 0.16, bx1 = r.x + r.w, nw = (bx1 - bx0) / nodes.length;
  C.strokeStyle = col('ink', 0.85); C.lineWidth = lw(0.1); C.beginPath(); C.moveTo(r.x + r.w * 0.13, by); C.lineTo(bx1 - nw / 2, by); C.stroke();
  C.strokeRect(r.x, by - U * 1.1, r.w * 0.13, U * 2.2);
  text('GEN', r.x + r.w * 0.065, by - U * 0.35, U * 0.55, col('ink', 0.7), 'center', 'middle');
  text(tel.str('rxEl', 1), r.x + r.w * 0.065, by + U * 0.55, U * 0.75, col('hi'), 'center', 'middle', 'num');
  const ny = r.y + r.h - U * 1.6;
  nodes.forEach(([n, mw], i) => {
    const x = bx0 + nw * (i + 0.5), hot = mw > 10;
    C.strokeStyle = col(hot ? 'warn' : 'ink', 0.6); C.lineWidth = lw(0.07); C.beginPath(); C.moveTo(x, by); C.lineTo(x, ny - U * 1.1); C.stroke();
    // flowing packets: speed and density scale with draw
    const k = clamp(mw / 30, 0.05, 1);
    for (let j = 0; j < 3; j++) { const f = ((phase('bus' + i, 0.4 + k * 1.6) + j / 3 + i * 0.13) % 1); C.fillStyle = col(hot ? 'warn' : 'hi', 0.9); C.fillRect(x - U * 0.15, lerp(by, ny - U * 1.1, f) - U * 0.15, U * 0.3, U * 0.3); }
    C.strokeStyle = col(hot ? 'warn' : 'ink', 0.8); C.strokeRect(x - nw * 0.42, ny - U * 1.1, nw * 0.84, U * 2.2);
    fitText(n, x, ny - U * 0.45, U * 0.52, nw * 0.8, col('ink', 0.7), 'center', 'middle');
    fitText(mw.toFixed(1), x, ny + U * 0.5, U * 0.72, nw * 0.8, col(hot ? 'warn' : 'hi'), 'center', 'middle', 'num');
  });
  // flow along main bus
  C.fillStyle = col('hi', 0.8); for (let j = 0; j < 10; j++) { const f = (G.now * 0.5 + j / 10) % 1; C.fillRect(lerp(r.x + r.w * 0.13, bx1 - nw / 2, f) - 2, by - 2, 4, 4); }
  text(`BUS ${tel.str('volts')} V · LOAD ${tel.str('load')} MW · BATT ${tel.str('batt')}%`, r.x + r.w, r.y, U * 0.6, col('ink', 0.65), 'right', 'top');
}

/* ---------- crew vitals ---------- */
const ecg = p => { p = ((p % 1) + 1) % 1; return 0.12 * Math.exp(-((p - 0.18) ** 2) / 0.0012) - 0.15 * Math.exp(-((p - 0.285) ** 2) / 0.00015) + 1.0 * Math.exp(-((p - 0.31) ** 2) / 0.00025) - 0.25 * Math.exp(-((p - 0.335) ** 2) / 0.0002) + 0.25 * Math.exp(-((p - 0.55) ** 2) / 0.004); };
export function crew(r) {
  const { C, U, st } = G, list = st.crew, rh = r.h / list.length;
  list.forEach((c, i) => {
    const y = r.y + i * rh, mid = y + rh / 2, hi = c.hr > 100;
    if (i) { C.fillStyle = col('dim', 0.6); C.fillRect(r.x, y, r.w, 1); }
    const nameW = Math.min(r.w * 0.3, U * 11);
    fitText(c.n, r.x, mid - U * 0.35, U * 0.75, nameW, col('hi'), 'left', 'middle');
    fitText(`${c.role} · ${c.sleep ? 'SLEEP' : c.loc}`, r.x, mid + U * 0.6, U * 0.55, nameW, col('ink', c.sleep ? 0.4 : 0.6), 'left', 'middle');
    const tx = r.x + nameW + U, tw = r.w - nameW - U * 9;
    // beat phase is integrated so a drifting heart rate never makes the trace jump
    const rate = c.hr / 60, bp = phase('ecg' + i, rate) + c.ph;
    if (tw > U * 3) {
      // a 4 s sweep sampled on a fixed time grid, so each sample keeps its value as the trace scrolls
      const sec = 4, N = 320, dts = sec / N, t0 = Math.floor(G.now / dts) * dts, yOf = v => mid - v * rh * 0.32 + rh * 0.08;
      C.beginPath();
      for (let k = 0; k <= N; k++) {
        const ago = G.now - (t0 - k * dts), v = ecg(bp - ago * rate) + n1((t0 - k * dts) * 2.5, i) * 0.025;
        const px = Math.max(tx, tx + tw * (1 - ago / sec)); k ? C.lineTo(px, yOf(v)) : C.moveTo(px, yOf(v));
      }
      C.strokeStyle = col(hi ? 'warn' : 'ink', 0.9); C.lineWidth = lw(0.09); C.stroke();
      C.fillStyle = col('hi'); C.fillRect(tx + tw - 2, yOf(ecg(bp)) - 2, 4, 4);
    }
    const beat = (((bp - 0.27) % 1) + 1) % 1 < 0.12;
    text(Math.round(c.hr), r.x + r.w - U * 3.2, mid + U * 0.1, U * 1.4, col(hi ? 'warn' : 'hi'), 'right', 'middle', 'num');
    C.fillStyle = col('danger', beat ? 1 : 0.25); C.beginPath(); C.arc(r.x + r.w - U * 2.4, mid - U * 0.35, U * 0.28, 0, TAU); C.fill();
    text('BPM', r.x + r.w - U * 2.4, mid + U * 0.45, U * 0.5, col('ink', 0.55), 'center', 'middle');
    text(`${c.spo2.toFixed(0)}%`, r.x + r.w, mid - U * 0.3, U * 0.6, col('ink', 0.75), 'right', 'middle');
    text('SPO₂', r.x + r.w, mid + U * 0.45, U * 0.45, col('ink', 0.45), 'right', 'middle');
  });
}

/* ---------- target analysis ---------- */
const lastRange = new Map();
export function target(r) {
  const { C, U, st } = G;
  const list = [...st.contacts].sort((a, b) => b.thr - a.thr || Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  const k = list[0];
  const mh = Math.min(r.h * 0.55, r.w * 0.5), mx = r.x, my = r.y;
  C.strokeStyle = col('dim'); C.lineWidth = 1; C.strokeRect(mx, my, mh, mh);
  corners(mx + U * 0.4, my + U * 0.4, mh - U * 0.8, mh - U * 0.8, U * 0.8, 'ink', 0.7);
  if (!k) { text('NO TRACKS', r.x + r.w / 2, r.y + r.h / 2, U, col('ink', 0.5), 'center', 'middle'); return; }
  const hostile = k.thr > 0.9, ck = hostile ? 'danger' : k.cls === 'UNKNOWN' ? 'warn' : 'ink';
  model(mx + mh / 2, my + mh / 2, mh * 0.32, k.cls, ck);
  // scan line
  const sy = my + ((G.now * 0.4) % 1) * mh; C.fillStyle = col(ck, 0.25); C.fillRect(mx, sy, mh, 2);
  const rng = Math.hypot(k.x, k.y) * RADAR_KM, prev = lastRange.get(k.id);
  let close = 0; if (prev) close = (prev.r - rng) / Math.max(0.05, G.now - prev.t); if (!prev || G.now - prev.t > 0.5) lastRange.set(k.id, { r: rng, t: G.now, c: close }); else close = prev.c;
  const brg = ((Math.atan2(k.x, -k.y) / DEG + st.att.hdg) % 360 + 360) % 360;
  const fx = mx + mh + U, rows = [['TRACK', k.id], ['CLASS', k.cls], ['IFF', hostile ? 'HOSTILE' : k.cls === 'UNKNOWN' ? 'NO RESPONSE' : 'FRIENDLY'], ['RANGE', fmtNum(rng, 1) + ' KM'], ['BEARING', brg.toFixed(1).padStart(5, '0') + '°'], ['CLOSING', (close >= 0 ? '+' : '') + close.toFixed(2) + ' KM/S'], ['MASS EST', fmtNum(k.mass, 0) + ' T']];
  const two = r.x + r.w - fx > U * 22, per = two ? Math.ceil(rows.length / 2) : rows.length, colW = (r.x + r.w - fx) / (two ? 2 : 1), rh = Math.min(U * 2.6, mh / per);
  rows.forEach(([l, v], i) => { const x = fx + (two ? Math.floor(i / per) * colW : 0), y = r.y + (i % per) * rh; text(l, x, y + rh * 0.3, U * 0.58, col('ink', 0.55), 'left', 'middle'); fitText(v, x, y + rh * 0.72, U * (two ? 1.15 : 0.85), colW - U, col(i === 2 ? ck : 'hi'), 'left', 'middle', 'num'); });
  // threat bar
  const ty = my + mh + U * 0.8; text('THREAT', r.x, ty, U * 0.55, col('ink', 0.55), 'left', 'top');
  const n = 20; for (let i = 0; i < n; i++) { const on = i / n < k.thr; C.fillStyle = col(i > 15 ? 'danger' : i > 10 ? 'warn' : 'ink', on ? 0.9 : 0.1); C.fillRect(r.x + U * 4 + i * ((r.w - U * 4) / n), ty, (r.w - U * 4) / n - 2, U * 0.8); }
  // other tracks
  const ly = ty + U * 1.8, lh = U * 1.15, maxRows = Math.floor((r.y + r.h - ly) / lh);
  list.slice(1, 1 + maxRows).forEach((t, i) => {
    const y = ly + i * lh, c2 = t.thr > 0.9 ? 'danger' : t.cls === 'UNKNOWN' ? 'warn' : 'ink';
    text(t.id, r.x, y, U * 0.62, col(c2, 0.9), 'left', 'top', 'num'); text(t.cls, r.x + r.w * 0.28, y, U * 0.62, col('ink', 0.6), 'left', 'top');
    text(fmtNum(Math.hypot(t.x, t.y) * RADAR_KM, 0) + ' KM', r.x + r.w, y, U * 0.62, col('ink', 0.8), 'right', 'top', 'num');
  });
}
function model(cx, cy, s, cls, ck) {
  const C = G.C, t = G.now * 0.5;
  const shapes = {
    FREIGHTER: { v: [[1, 0, 0], [0.6, 0.2, 0.2], [0.6, -0.2, 0.2], [0.6, 0.2, -0.2], [0.6, -0.2, -0.2], [-1, 0.25, 0.25], [-1, -0.25, 0.25], [-1, 0.25, -0.25], [-1, -0.25, -0.25]], e: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [2, 4], [4, 3], [3, 1], [1, 5], [2, 6], [3, 7], [4, 8], [5, 6], [6, 8], [8, 7], [7, 5]] },
    UNKNOWN: { v: [[1.1, 0, 0], [-0.5, 0.7, 0], [-0.5, -0.7, 0], [-0.3, 0, 0.35], [-0.3, 0, -0.35], [-0.9, 0, 0]], e: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 3], [3, 2], [2, 4], [4, 1], [5, 1], [5, 2], [5, 3], [5, 4]] },
  };
  const m = shapes[cls] || { v: [[0.8, 0.1, 0.3], [-0.5, 0.6, -0.2], [-0.3, -0.7, 0.4], [0.2, -0.2, -0.8], [0.1, 0.8, 0.5], [-0.7, -0.1, -0.5]], e: [[0, 1], [1, 2], [2, 0], [0, 3], [3, 1], [3, 2], [4, 0], [4, 1], [5, 1], [5, 2], [5, 3]] };
  const ca = Math.cos(t), sa = Math.sin(t), cb = Math.cos(0.4), sb = Math.sin(0.4);
  const P = m.v.map(([x, y, z]) => { const X = x * ca - z * sa, Z = x * sa + z * ca, Y = y * cb - Z * sb; return [cx + X * s, cy + Y * s]; });
  C.strokeStyle = col(ck, 0.95); C.lineWidth = lw(0.09); C.beginPath();
  for (const [i, j] of m.e) { C.moveTo(P[i][0], P[i][1]); C.lineTo(P[j][0], P[j][1]); }
  C.stroke();
  C.fillStyle = col(ck); for (const [x, y] of P) C.fillRect(x - 1.5, y - 1.5, 3, 3);
}

/* ---------- ship's log ---------- */
export const LOG = [];
export function log(r) {
  const { C, U } = G, lh = U * 1.32, max = Math.max(1, Math.floor(r.h / lh)), rows = LOG.slice(-max), fs = U * 0.78;
  clip(r);
  const srcW = Math.min(r.w * 0.3, Math.max(...rows.map(e => measure(e.src.slice(0, 9) + '  ', fs)), measure('REACTOR  ', fs)));
  rows.forEach((e, i) => {
    const age = (Date.now() - e.ts) / 1000, y = r.y + (i + 0.82) * lh;
    const ck = e.lvl === 2 ? 'danger' : e.lvl === 1 ? 'warn' : 'ink', a = i === rows.length - 1 ? 1 : 0.5 + (0.45 * i) / rows.length;
    const ts = clockStr(new Date(e.ts));
    const full = e.msg; let shown = full.slice(0, Math.max(0, Math.floor(age * 80)));
    text(ts, r.x, y, fs, col('ink', a * 0.55));
    const x1 = r.x + measure('00:00:00  ', fs);
    text(e.src.slice(0, 9), x1, y, fs, col(ck === 'ink' ? 'alt' : ck, a));
    const room = r.x + r.w - x1 - srcW - U * 0.8;
    if (measure(shown, fs) > room) { let lo = 0, hi = shown.length; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (measure(shown.slice(0, m) + '…', fs) <= room) lo = m; else hi = m - 1; } shown = shown.slice(0, lo) + '…'; }
    text(shown, x1 + srcW, y, fs, col(ck, a));
    if (i === rows.length - 1 && blink(1.6)) { C.fillStyle = col('ink'); C.fillRect(x1 + srcW + measure(shown, fs) + U * 0.2, y - lh * 0.72, U * 0.5, lh * 0.8); }
  });
  C.restore();
}

/* ---------- comms decoder ---------- */
const MSGS = [
  'RELAY 7 BULLETIN: SOLAR WEATHER QUIET ALL SECTORS. NEXT WINDOW 0400 SHIP TIME.',
  'FLEET OPS TO KESTREL: SURVEY PRIORITY CONFIRMED. TRANSMIT MAPS AT EARLIEST WINDOW.',
  'NAV WARNING: DEBRIS FIELD REPORTED NEAR OUTER BELT. ADVISE 2 AU STANDOFF.',
  'PERSONAL: HAPPY BIRTHDAY FROM HOME, DEE. THE GARDEN CAME IN GREAT THIS YEAR.',
  'MEDICAL: RADIATION ALLOWANCE REVISED TO 250 MSV PER CREW PER MISSION.',
  'TRADE: HE-3 SPOT PRICE UP 4.2 PERCENT. DEPOT 9 RESTOCKED.',
  'EPHEMERIS UPDATE 26.338 ATTACHED. 412 OBJECTS REVISED.',
  'FLEET OPS: FREIGHTER LONG MARGIN OVERDUE AT WAYPOINT 3. REPORT ANY CONTACT.',
  'SCIENCE DIRECTORATE: SPECTRA FROM LAST SYSTEM RECEIVED. EXCELLENT WORK.',
  'MAINTENANCE: FIRMWARE 9.4.1 FOR SCRUBBER CONTROLLERS QUEUED FOR UPLINK.',
];
const GLYPH = '#%&@$*+=<>/\\|01ABCDEFX';
export function decoder(r) {
  const { C, U, st } = G, slot = Math.floor(G.now / 14), ph = (G.now % 14) / 14;
  const msg = MSGS[Math.floor(hash(slot) * MSGS.length)], prog = clamp((ph - 0.1) / 0.55, 0, 1);
  const hexH = r.h * 0.42, lh = U * 1.05, fs = U * 0.66;
  clip({ x: r.x, y: r.y, w: r.w, h: hexH });
  const lines = Math.ceil(hexH / lh) + 1, off = (G.now * 3) % 1;
  for (let i = 0; i < lines; i++) {
    const row = Math.floor(G.now * 3) + i, y = r.y + (i - off) * lh + lh * 0.8;
    let s = (row * 16).toString(16).toUpperCase().padStart(6, '0') + '  ';
    for (let j = 0; j < 12; j++) s += Math.floor(hash(row * 31 + j) * 256).toString(16).toUpperCase().padStart(2, '0') + ' ';
    fitText(s, r.x, y, fs, r.w, col('ink', 0.25 + 0.4 * (i / lines)), 'left', 'alphabetic', 'num');
  }
  C.restore();
  C.fillStyle = col('dim'); C.fillRect(r.x, r.y + hexH + U * 0.3, r.w, 1);
  text(`FRAME ${fmtNum(st.comms.frames, 0)} · CRC ${fmtNum(st.comms.crc, 0)} · ${prog < 1 ? 'DECODING' : 'VERIFIED'}`, r.x, r.y + hexH + U * 0.7, U * 0.58, col(prog < 1 ? 'warn' : 'ink', 0.8), 'left', 'top');
  // wrap + scramble
  const ty = r.y + hexH + U * 2.2, mfs = U * 0.86, maxW = r.w; const words = msg.split(' '), out = []; let cur = '';
  for (const w of words) { if (measure(cur + ' ' + w, mfs, 'num') > maxW && cur) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
  out.push(cur);
  let idx = 0; const total = msg.length;
  out.forEach((ln, li) => {
    let s = '';
    for (const ch of ln) { const k = idx / total; s += k < prog || ch === ' ' ? ch : GLYPH[Math.floor(hash(idx * 7 + Math.floor(G.now * 20)) * GLYPH.length)]; idx++; }
    idx++;
    text(s, r.x, ty + li * mfs * 1.35, mfs, col(prog >= 1 ? 'hi' : 'ink', 0.95), 'left', 'top', 'num');
  });
}

/* ---------- header ---------- */
export function header(x, y, w, h, stationName, info) {
  if (w < G.U * 64) return headerNarrow(x, y, w, h, stationName);
  const { C, U, st, tel } = G, mid = y + h / 2;
  text(st.name, x, mid - U * 0.15, U * 1.45, col('hi'), 'left', 'middle', 'title', 700);
  const nw = measure(st.name, U * 1.45, 'title', 700);
  text(`${st.reg} // ${stationName}`, x + nw + U, mid - U * 0.15, U * 0.85, col('ink', 0.7), 'left', 'middle');
  const cond = st.cond === 'red' ? 'Condition red' : st.cond === 'yellow' ? 'Condition yellow' : 'Condition green', ck = st.cond === 'red' ? 'danger' : st.cond === 'yellow' ? 'warn' : 'ink';
  // off green, the capsule gains a second line saying why, with a live figure
  const why = condReason(st), csz = why ? U * 0.85 : U * 1.0, ww = why ? Math.min(measure(why, U * 0.6), U * 26) : 0;
  const sw = Math.max(measure(cond, csz, 'ui', 600), ww) + U * 2.6, sx = x + w / 2 - sw / 2, on = st.cond !== 'red' || blink(1.2);
  const solid = st.cond === 'red' && on, tc = solid ? col('bg') : col(ck === 'ink' ? 'hi' : ck);
  C.fillStyle = col(ck, solid ? 1 : 0.16); C.fillRect(sx, mid - U * 0.95, sw, U * 1.9);
  C.strokeStyle = col(ck); C.lineWidth = Math.max(1, U * 0.1); C.strokeRect(sx, mid - U * 0.95, sw, U * 1.9);
  if (why) {
    text(cond, x + w / 2, mid - U * 0.3, csz, tc, 'center', 'middle', 'ui', 600);
    fitText(why, x + w / 2, mid + U * 0.5, U * 0.6, ww, solid ? col('bg') : col(ck, 0.85), 'center', 'middle');
  } else text(cond, x + w / 2, mid + U * 0.05, csz, tc, 'center', 'middle', 'ui', 600);
  const met = st.met, metS = `MET ${String(Math.floor(met / 86400)).padStart(3, '0')}:${pad2((met / 3600) % 24)}:${pad2((met / 60) % 60)}:${pad2(met % 60)}`;
  text(`${metS}   ${clockStr()}`, x + w, mid - U * 0.15, U * 0.95, col('ink', 0.9), 'right', 'middle', 'num');
  text(info, x + w, mid + U * 1.15, U * 0.55, col('ink', 0.45), 'right', 'middle');
  C.fillStyle = col('dim'); C.fillRect(x, y + h - 1, w, Math.max(1, U * 0.08));
  const j = jumpInfo(st);
  let jw = 0;
  if (j) {
    // jump strip in the space between the condition capsule and the clock
    const rw = Math.max(measure(`${metS}   ${clockStr()}`, U * 0.95, 'num'), measure(info, U * 0.55));
    const gx0 = sx + sw + U * 1.5, gx1 = x + w - rw - U * 1.5; jw = Math.min(gx1 - gx0, U * 26);
    if (jw >= U * 14) jumpStrip(j, gx0 + (gx1 - gx0 - jw) / 2, mid - U * 0.95, jw, U * 1.9);
    else { fitText(`FTL ${JSTEPS[j.i]} · ${j.read}`, x, mid + U * 1.15, U * 0.7, sx - x - U, col(j.hot ? 'warn' : 'hi', j.a), 'left', 'middle', 'num'); }
    jumpRule(j, x, y + h, w);
  }
  if (!j || jw >= U * 14) fitText(`${G.sys.full} · ${st.mode}`, x, mid + U * 1.15, U * 0.6, sx - x - U, col('ink', 0.5), 'left', 'middle');
}

/* ---------- condition reason: one line on what raised the alert, with a live number ---------- */
function condReason(st) {
  if (st.cond === 'green') return null;
  const w = st.why || { k: 'manual' }, k = w.id && st.contacts.find(c => c.id === w.id), km = k ? ` · ${fmtNum(Math.hypot(k.x, k.y) * RADAR_KM, 0)} KM` : '';
  switch (w.k) {
    case 'contact': return `Unidentified contact ${w.id}${km}`;
    case 'hostile': return `Hostile ${w.id} engaging${km} · shields ${Math.round(st.shld.str)}%`;
    case 'breakoff': return k ? `${w.id} breaking off${km} · hull ${st.hull.integ.toFixed(1)}%` : `Standing down · hull ${st.hull.integ.toFixed(1)}%`;
    case 'storm': return `Ion storm · ${st.comms.degrade ? 'comms degraded · ' : ''}shields ${Math.round(st.shld.str)}%`;
    case 'fault': return `${st.cool.tripB ? 'Coolant pump B trip' : 'Coolant recovery'} · first wall ${Math.round(st.rx.wallT)} K${st.rx.setback ? ' · setback' : ''}`;
    default: return st.cond === 'red' ? `Manual alert · shields ${Math.round(st.shld.str)}%` : 'Manual caution';
  }
}

/* ---------- jump indicator: shown in every station's header while the FTL sequence runs ---------- */
const JSTEPS = ['PLOT', 'SPOOL', 'JUMP', 'ARRIVE', 'FIX'];
function jumpInfo(st) {
  const s = st.scn; if (s.id !== 'jump') return null;
  const f = st.ftl, i = s.i, cd = st.countdown;
  let p = 1, read, prog = 1, hot = false, a = 1;
  if (i === 0) { p = clamp(s.t / s.d, 0, 1); prog = p * 0.08; read = 'PLOTTING'; }
  else if (i === 1) {
    if (cd) { const left = Math.max(0, cd.at - st.t); p = 0.8 + 0.2 * clamp(1 - left / 10, 0, 1); read = `T-${left.toFixed(1).padStart(4, '0')}`; hot = true; }
    else { p = clamp(f.cap / 100, 0, 1) * 0.8; read = `CHG ${String(Math.floor(f.cap)).padStart(2, '0')}%`; }
    prog = 0.08 + 0.92 * p;
  }
  else if (i === 2) { read = 'JUMPING'; hot = true; }
  else if (i === 3) read = 'ARRIVED';
  else { read = 'POSITION FIX'; a = clamp(1 - (s.t - 6) / 2, 0, 1); }
  if (a <= 0) return null;
  return { i, p, prog, read, hot, a, fresh: s.i === 0 && s.t < 2 };
}
function jumpStrip(j, x, y, w, h) {
  const { C, U } = G, k = j.hot ? 'warn' : 'ink', a = j.a, flash = (j.fresh || j.i === 2) && blink(3);
  C.fillStyle = col(k, (flash ? 0.3 : 0.1) * a); C.fillRect(x, y, w, h);
  C.strokeStyle = col(k, a); C.lineWidth = Math.max(1, U * 0.1); C.strokeRect(x, y, w, h);
  const pad = U * 0.6, ty = y + h * 0.37;
  text(`FTL ${JSTEPS[j.i]}`, x + pad, ty, U * 0.85, col(j.hot ? 'warn' : 'hi', a), 'left', 'middle', 'ui', 600);
  const blinkOff = j.hot && j.i === 1 && !blink(2);
  text(j.read, x + w - pad, ty, U * 0.95, col(j.hot ? 'warn' : 'hi', blinkOff ? a * 0.45 : a), 'right', 'middle', 'num');
  // one pip per step; the current one fills with its progress
  const py = y + h * 0.7, ph = U * 0.3, n = JSTEPS.length, pg = U * 0.25, pw = (w - pad * 2 - pg * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const px = x + pad + i * (pw + pg);
    C.fillStyle = col('dim', 0.7 * a); C.fillRect(px, py, pw, ph);
    const fill = i < j.i ? 1 : i === j.i ? j.p : 0;
    if (fill > 0) { C.fillStyle = col(i === j.i ? (j.hot ? 'warn' : 'hi') : 'ink', (i === j.i ? 1 : 0.6) * a); C.fillRect(px, py, pw * fill, ph); }
  }
}
// The header rule doubles as a progress bar toward the jump, so even a narrow screen shows it.
function jumpRule(j, x, y, w) {
  const { C, U } = G, a = j.a, th = Math.max(2, U * 0.16), fw = w * j.prog;
  const k = j.hot ? 'warn' : 'ink', on = j.i !== 2 || blink(4);
  C.fillStyle = col(k, (on ? 0.85 : 0.3) * a); C.fillRect(x, y - th, fw, th);
  if (j.i <= 1 && fw > 0) { C.fillStyle = col('hi', a); C.fillRect(x + fw - U * 0.8, y - th * 1.5, U * 0.8, th * 1.5); }
}

// Two-line header for phones and other narrow screens: ship and condition on top, station and clock below.
function headerNarrow(x, y, w, h, stationName) {
  const { C, U, st } = G, top = y + h * 0.3, bot = y + h * 0.78;
  const cond = st.cond === 'red' ? 'Cond red' : st.cond === 'yellow' ? 'Cond yellow' : 'Cond green', ck = st.cond === 'red' ? 'danger' : st.cond === 'yellow' ? 'warn' : 'ink';
  const sw = measure(cond, U * 0.85, 'ui', 600) + U * 1.6, sx = x + w - sw, on = st.cond !== 'red' || blink(1.2), solid = st.cond === 'red' && on;
  C.fillStyle = col(ck, solid ? 1 : 0.16); C.fillRect(sx, top - U * 0.8, sw, U * 1.6);
  C.strokeStyle = col(ck); C.lineWidth = Math.max(1, U * 0.1); C.strokeRect(sx, top - U * 0.8, sw, U * 1.6);
  text(cond, sx + sw / 2, top + U * 0.05, U * 0.85, solid ? col('bg') : col(ck === 'ink' ? 'hi' : ck), 'center', 'middle', 'ui', 600);
  fitText(st.name, x, top, U * 1.3, w - sw - U, col('hi'), 'left', 'middle', 'title', 700);
  const met = st.met, metS = `MET ${String(Math.floor(met / 86400)).padStart(3, '0')}:${pad2((met / 3600) % 24)}:${pad2((met / 60) % 60)}:${pad2(met % 60)}`;
  const mw = measure(metS, U * 0.75, 'num');
  text(metS, x + w, bot, U * 0.75, col('ink', 0.85), 'right', 'middle', 'num');
  const j = jumpInfo(st), why = condReason(st);
  if (why) fitText(why, x, bot, U * 0.75, w - mw - U, col(ck), 'left', 'middle');
  else if (j) fitText(`FTL ${JSTEPS[j.i]} · ${j.read}`, x, bot, U * 0.75, w - mw - U, col(j.hot ? 'warn' : 'hi', j.hot && j.i === 1 && !blink(2) ? 0.45 * j.a : j.a), 'left', 'middle', 'num');
  else fitText(`${st.reg} // ${stationName}`, x, bot, U * 0.75, w - mw - U, col('ink', 0.7), 'left', 'middle');
  C.fillStyle = col('dim'); C.fillRect(x, y + h - 1, w, Math.max(1, U * 0.08));
  if (j) jumpRule(j, x, y + h, w);
}
