// Instruments: charts, readouts, gauges, attitude, annunciators, comms scopes, sequencer.
import { G, col, lw, text, clip, measure, bigNum, numWidth, spark, trendArrow, blink, statusCol, fitText, dash, phase } from '../gfx/draw.js';
import { TAU, DEG, clamp, lerp, f1, f2, n1, hash, fmtNum, rgba, sm, wrapDeg, angDiff } from '../util.js';
import { getPlanet, planetLabel } from '../sim/galaxy.js';
import { MAX_THRUST } from '../sim/ship.js';

const T = () => G.tel;

/* ---------- strip chart ---------- */
const ranges = new Map();
export function chart(r, keys) {
  keys = [].concat(keys);
  const { C, U } = G, tel = T(), c0 = tel.ch[keys[0]];
  // header value(s)
  keys.forEach((k, i) => {
    const c = tel.ch[k], x = r.x + r.w - i * U * 9, ck = i ? 'alt' : statusCol(tel.status(k)) === 'ink' ? 'hi' : statusCol(tel.status(k));
    bigNum('ch' + k, tel.str(k), x - U * 2.6, r.y + U * 1.5, U * 1.7, ck, 'right');
    text(c.unit, x, r.y + U * 1.5, U * 0.62, col('ink', 0.6), 'right');
    if (keys.length > 1) text(c.label, x, r.y + U * 2.5, U * 0.55, col(i ? 'alt' : 'ink', 0.7), 'right');
  });
  const g = { x: r.x, y: r.y + U * 3, w: r.w - U * 0.2, h: r.h - U * 4.3 };
  if (g.h < U * 2) return;
  let lo = Infinity, hi = -Infinity;
  for (const k of keys) { const h = tel.ch[k].hist; lo = Math.min(lo, h.min()); hi = Math.max(hi, h.max()); }
  const minSpan = Math.max(c0.sd * 24, (c0.res || 0) * 12, Math.abs(hi) * 0.004, 1e-3);
  if (hi - lo < minSpan) { const m = (hi + lo) / 2; lo = m - minSpan / 2; hi = m + minSpan / 2; }
  const pad = (hi - lo) * 0.15;
  const id = keys.join(); let rg = ranges.get(id); if (!rg) { rg = [lo - pad, hi + pad]; ranges.set(id, rg); }
  rg[0] = lerp(rg[0], lo - pad, 0.06); rg[1] = lerp(rg[1], hi + pad, 0.06); [lo, hi] = rg;
  C.strokeStyle = col('dim', 0.9); C.lineWidth = 1; dash([1, U * 0.3]); C.beginPath();
  for (let i = 0; i <= 4; i++) { const y = g.y + (g.h * i) / 4; C.moveTo(g.x, y); C.lineTo(g.x + g.w, y); }
  for (let i = 0; i <= 6; i++) { const x = g.x + (g.w * i) / 6; C.moveTo(x, g.y); C.lineTo(x, g.y + g.h); }
  C.stroke(); dash();
  for (let i = 0; i < 4; i++) text(fmtNum(hi - ((hi - lo) * i) / 4, c0.d > 2 ? 2 : c0.d ? 1 : 0, { group: false }), g.x + U * 0.25, g.y + (g.h * i) / 4 + U * 0.2, U * 0.58, col('ink', 0.5), 'left', 'top');
  for (let i = 1; i <= 6; i++) text(`-${(300 - i * 50)}S`.replace('-0S', 'NOW'), g.x + (g.w * i) / 6 - U * 0.2, g.y + g.h + U * 0.25, U * 0.52, col('ink', 0.45), 'right', 'top');
  // limit lines
  if (c0.lim) c0.lim.forEach((v, i) => { if (v === null || v < lo || v > hi) return; const y = g.y + g.h * (1 - (v - lo) / (hi - lo)); C.strokeStyle = col(i === 0 || i === 3 ? 'danger' : 'warn', 0.7); dash([U * 0.5, U * 0.3]); C.beginPath(); C.moveTo(g.x, y); C.lineTo(g.x + g.w, y); C.stroke(); dash(); });
  const N = 600, frac = (G.now * 2) % 1, dx = g.w / (N - 1);
  C.save(); C.beginPath(); C.rect(g.x, g.y - 2, g.w, g.h + 4); C.clip();
  keys.forEach((k, ki) => {
    const h = tel.ch[k].hist, n = h.len, X = i => g.x + g.w - (n - 1 - i + frac) * dx, Y = v => g.y + g.h * (1 - (v - lo) / (hi - lo));
    if (n < 2) return;
    C.beginPath(); for (let i = 0; i < n; i++) { const v = h.get(i); i ? C.lineTo(X(i), Y(v)) : C.moveTo(X(i), Y(v)); }
    C.strokeStyle = col(ki ? 'alt' : 'ink'); C.lineWidth = lw(0.12); C.stroke();
    if (!ki) { C.lineTo(X(n - 1), g.y + g.h); C.lineTo(X(0), g.y + g.h); C.closePath(); const gr = C.createLinearGradient(0, g.y, 0, g.y + g.h); gr.addColorStop(0, col('ink', 0.16)); gr.addColorStop(1, col('ink', 0)); C.fillStyle = gr; C.fill(); }
    C.fillStyle = col('hi'); C.beginPath(); C.arc(X(n - 1), Y(h.get(n - 1)), U * 0.25, 0, TAU); C.fill();
  });
  C.restore();
  text(c0.label, r.x, r.y + U * 0.5, U * 0.68, col('ink', 0.65), 'left', 'top');
  const rt = c0.rate; text(`${rt >= 0 ? '+' : ''}${fmtNum(rt, c0.d + 1, { group: false })}/S`, r.x, r.y + U * 1.5, U * 0.6, col('ink', 0.45), 'left', 'top');
}

/* ---------- hero readout: big number, scrolling tape, trend, secondaries ---------- */
export function hero(r, arg) {
  const [key, extras = []] = [].concat(arg);
  const { C, U, st } = G, tel = T(), c = tel.ch[key];
  const tapeW = Math.min(r.w * 0.28, U * 6), tx = r.x, ty = r.y, th = r.h - extras.length * U * 1.5 - U * 0.5;
  // tape
  const v = c.v ?? 0, span = Math.max(1, Math.pow(10, Math.floor(Math.log10(Math.max(1, Math.abs(v))))) / 2), px = th / (span * 4);
  clip({ x: tx, y: ty, w: tapeW, h: th });
  C.strokeStyle = col('ink', 0.7); C.lineWidth = lw(0.07); C.beginPath();
  const step = span / 5, first = Math.floor((v - span * 2) / step) * step;
  for (let s = first; s <= v + span * 2; s += step) {
    const y = ty + th / 2 - (s - v) * px, big = Math.abs(s / span - Math.round(s / span)) < 1e-6;
    C.moveTo(tx + tapeW, y); C.lineTo(tx + tapeW - U * (big ? 0.9 : 0.45), y);
    if (big) text(fmtNum(s, s % 1 ? 1 : 0, { group: false }), tx + tapeW - U * 1.2, y, U * 0.6, col('ink', 0.65), 'right', 'middle');
  }
  C.moveTo(tx + tapeW, ty); C.lineTo(tx + tapeW, ty + th); C.stroke();
  // rate-of-change trend bar on the tape
  const tr = clamp(c.rate * 10 * px, -th / 2, th / 2); C.fillStyle = col('alt', 0.8); C.fillRect(tx + tapeW - U * 0.25, ty + th / 2 - Math.max(0, tr), U * 0.25, Math.abs(tr));
  C.restore();
  // pointer box
  C.fillStyle = col('hi'); C.beginPath(); const py = ty + th / 2; C.moveTo(tx + tapeW + U * 0.1, py); C.lineTo(tx + tapeW + U * 0.7, py - U * 0.5); C.lineTo(tx + tapeW + U * 0.7, py + U * 0.5); C.fill();
  const vx = tx + tapeW + U * 1.2, vw = r.x + r.w - vx;
  text(c.label, vx, ty + U * 0.2, U * 0.7, col('ink', 0.7), 'left', 'top');
  const s = tel.str(key); let sz = Math.min(th * 0.32, U * 3.4); const nw = numWidth(s, sz); if (nw > vw * 0.95) sz *= (vw * 0.95) / nw;
  const ck = statusCol(tel.status(key));
  bigNum('hero' + key, s, vx, py + sz * 0.35, sz, ck === 'ink' ? 'hi' : ck, 'left');
  text(c.unit, vx, py + sz * 0.35 + U * 1.1, U * 0.75, col('ink', 0.7));
  trendArrow(c.rate, vx + U * 4.5, py + sz * 0.35 + U * 0.85, U * 0.6, 'alt');
  text(`${c.rate >= 0 ? '+' : ''}${fmtNum(c.rate, c.d, { group: false })}/S`, vx + U * 5.2, py + sz * 0.35 + U * 1.1, U * 0.62, col('alt', 0.85));
  spark(c.hist, vx, ty + U * 1.4, vw, th * 0.14, 'ink', 0.5, 240);
  extras.forEach((k, i) => {
    const y = r.y + th + U * 0.9 + i * U * 1.5, e = tel.ch[k];
    C.fillStyle = col('dim', 0.7); C.fillRect(r.x, y - U * 1.05, r.w, 1);
    text(e.label, r.x, y, U * 0.66, col('ink', 0.6));
    text(`${tel.str(k)} ${e.fmt ? '' : e.unit}`, r.x + r.w, y, U * 0.8, col(statusCol(tel.status(k)) === 'ink' ? 'hi' : statusCol(tel.status(k))), 'right');
  });
}

/* ---------- readout table ---------- */
export function readouts(r, keys) {
  const { C, U } = G, tel = T(), rh = r.h / keys.length, big = rh > U * 2.6;
  keys.forEach((k, i) => {
    const c = tel.ch[k], y = r.y + i * rh, s = tel.status(k), ck = statusCol(s);
    if (i) { C.fillStyle = col('dim', 0.6); C.fillRect(r.x, y, r.w, 1); }
    const flash = s === 2 && blink(2);
    if (s) { C.fillStyle = col(ck, flash ? 0.25 : 0.1); C.fillRect(r.x, y + 1, r.w, rh - 1); }
    if (big) {
      text(c.label, r.x, y + U * 0.35, U * 0.66, col('ink', 0.65), 'left', 'top');
      const str = tel.str(k), sz = Math.min(rh * 0.5, U * 2.1);
      bigNum('ro' + k, str, r.x + r.w - U * 2.8, y + rh * 0.5 + sz * 0.45, sz, ck === 'ink' ? 'hi' : ck, 'right');
      text(c.fmt ? '' : c.unit, r.x + r.w, y + rh * 0.5 + sz * 0.45, U * 0.62, col('ink', 0.6), 'right');
      spark(c.hist, r.x, y + rh * 0.45, Math.min(r.w * 0.3, r.w - numWidth(str, sz) - U * 4), rh * 0.35, ck === 'ink' ? 'ink' : ck, 0.55, 160);
      if (s) text(s === 2 ? 'WARN' : 'CAUT', r.x + r.w, y + U * 0.35, U * 0.6, col(ck), 'right', 'top');
      else trendArrow(c.rate, r.x + r.w - U * 0.4, y + U * 0.75, U * 0.45, 'ink');
    } else {
      const mid = y + rh / 2;
      text(c.label, r.x, mid, U * 0.66, col('ink', 0.65), 'left', 'middle');
      const str = `${tel.str(k)}`, sz = Math.min(rh * 0.62, U * 1.1);
      text(c.fmt ? '' : c.unit, r.x + r.w, mid, U * 0.55, col('ink', 0.55), 'right', 'middle');
      text(str, r.x + r.w - U * 2.4, mid, sz, col(ck === 'ink' ? 'hi' : ck, flash ? 0.4 : 1), 'right', 'middle', 'num');
      trendArrow(c.rate, r.x + r.w - U * 2.4 - measure(str, sz, 'num') - U * 0.6, mid, U * 0.4, 'ink');
    }
  });
}

/* ---------- arc gauge ---------- */
export function arc(r, key) {
  const { C, U } = G, tel = T(), c = tel.ch[key], v = tel.norm(key), s = tel.status(key);
  const cx = r.x + r.w / 2, cy = r.y + r.h * 0.55, R = Math.min(r.w * 0.48, r.h * 0.55);
  const a0 = Math.PI * 0.75, span = Math.PI * 1.5, n = 48, lit = Math.round(v * n), [mn, mx] = c.rng;
  const limN = c.lim ? c.lim.map(l => (l === null ? null : (l - mn) / (mx - mn))) : [null, null, null, null];
  C.lineCap = 'butt'; C.lineWidth = Math.max(2, R * 0.075);
  for (let i = 0; i < n; i++) {
    const a = a0 + (span * (i + 0.5)) / n, f = i / n;
    const zone = (limN[3] !== null && f >= limN[3]) || (limN[0] !== null && f <= limN[0]) ? 'danger' : (limN[2] !== null && f >= limN[2]) || (limN[1] !== null && f <= limN[1]) ? 'warn' : 'ink';
    C.strokeStyle = col(i === lit - 1 ? 'hi' : zone, i < lit ? 0.95 : zone === 'ink' ? 0.1 : 0.28);
    C.beginPath(); C.moveTo(cx + Math.cos(a) * R * 0.8, cy + Math.sin(a) * R * 0.8); C.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); C.stroke();
  }
  // needle-ish inner tick ring
  C.strokeStyle = col('ink', 0.35); C.lineWidth = lw(0.05); C.beginPath(); C.arc(cx, cy, R * 0.72, a0, a0 + span); C.stroke();
  const na = a0 + span * v; C.strokeStyle = col('hi'); C.lineWidth = lw(0.12); C.beginPath(); C.moveTo(cx + Math.cos(na) * R * 0.62, cy + Math.sin(na) * R * 0.62); C.lineTo(cx + Math.cos(na) * R * 0.76, cy + Math.sin(na) * R * 0.76); C.stroke();
  const str = tel.str(key); let sz = R * 0.36; const w = numWidth(str, sz); if (w > R * 1.2) sz *= (R * 1.2) / w;
  bigNum('arc' + key, str, cx, cy + sz * 0.3, sz, s ? statusCol(s) : 'hi', 'center');
  text(c.unit, cx, cy + R * 0.42, R * 0.14, col('ink', 0.7), 'center', 'middle');
  text(fmtNum(mn, 0), cx + Math.cos(a0) * R * 0.62, cy + Math.sin(a0) * R * 0.62, U * 0.55, col('ink', 0.5), 'center', 'middle');
  text(fmtNum(mx, 0), cx + Math.cos(a0 + span) * R * 0.62, cy + Math.sin(a0 + span) * R * 0.62, U * 0.55, col('ink', 0.5), 'center', 'middle');
  text(c.label, cx, r.y + r.h - U * 0.2, U * 0.66, col('ink', 0.7), 'center', 'bottom');
}

/* ---------- segmented bars ---------- */
export function bars(r, keys) {
  const { C, U } = G, tel = T(), n = keys.length, cw = r.w / n, segs = Math.max(8, Math.min(24, Math.floor((r.h - U * 3.4) / (U * 0.55))));
  const top = r.y + U * 1.9, bot = r.y + r.h - U * 1.4, sh = (bot - top) / segs;
  keys.forEach((k, i) => {
    const c = tel.ch[k], v = tel.norm(k), lit = Math.round(v * segs), x = r.x + i * cw + cw * 0.2, w = cw * 0.6, s = tel.status(k);
    for (let q = 0; q < segs; q++) {
      const f = (q + 0.5) / segs, [wl, cl, ch, wh] = (c.lim || [null, null, null, null]).map(l => (l === null ? null : (l - c.rng[0]) / (c.rng[1] - c.rng[0])));
      const zone = (wl !== null && f <= wl) || (wh !== null && f >= wh) ? 'danger' : (cl !== null && f <= cl) || (ch !== null && f >= ch) ? 'warn' : 'ink';
      C.fillStyle = col(q === lit - 1 ? 'hi' : zone, q < lit ? 0.9 : 0.08); C.fillRect(x, bot - (q + 1) * sh + 1, w, sh - 2);
    }
    fitText(tel.str(k, 0), x + w / 2, r.y + U * 1.1, U * 1.05, cw * 0.95, col(s ? statusCol(s) : 'hi'), 'center', 'middle', 'num');
    fitText(c.label, x + w / 2, r.y + r.h - U * 0.45, U * 0.6, cw * 0.95, col('ink', 0.7), 'center', 'middle');
  });
}

/* ---------- attitude director indicator ---------- */
export function adi(r) {
  const { C, U, st } = G, a = st.att, tel = T();
  const R = Math.min(r.w * 0.36, r.h * 0.42), cx = r.x + r.w * 0.5, cy = r.y + R + U * 0.6;
  C.save(); C.beginPath(); C.arc(cx, cy, R, 0, TAU); C.clip();
  C.translate(cx, cy); C.rotate(-a.roll * DEG);
  const ppd = R / 30, hy = a.pitch * ppd;
  C.fillStyle = col('dim', 0.55); C.fillRect(-R * 1.5, hy, R * 3, R * 3);
  C.fillStyle = col('ink', 0.05); C.fillRect(-R * 1.5, hy - R * 3, R * 3, R * 3);
  C.strokeStyle = col('hi'); C.lineWidth = lw(0.12); C.beginPath(); C.moveTo(-R * 1.5, hy); C.lineTo(R * 1.5, hy); C.stroke();
  C.strokeStyle = col('ink', 0.8); C.lineWidth = lw(0.07); C.beginPath();
  for (let p = -60; p <= 60; p += 5) { if (!p) continue; const y = hy - p * ppd, w = p % 10 ? R * 0.12 : R * 0.26; C.moveTo(-w, y); C.lineTo(w, y); if (!(p % 10)) text(String(Math.abs(p)), w + U * 0.3, y, U * 0.55, col('ink', 0.75), 'left', 'middle'); }
  C.stroke();
  // ground perspective lines
  C.strokeStyle = col('ink', 0.2); C.beginPath(); for (let i = -4; i <= 4; i++) { C.moveTo(i * R * 0.12, hy); C.lineTo(i * R * 0.6, hy + R * 2); } C.stroke();
  C.restore();
  // fixed aircraft symbol
  C.strokeStyle = col('warn'); C.lineWidth = lw(0.2); C.beginPath(); C.moveTo(cx - R * 0.5, cy); C.lineTo(cx - R * 0.18, cy); C.lineTo(cx - R * 0.1, cy + R * 0.08); C.moveTo(cx + R * 0.5, cy); C.lineTo(cx + R * 0.18, cy); C.lineTo(cx + R * 0.1, cy + R * 0.08); C.stroke();
  C.fillStyle = col('warn'); C.fillRect(cx - 2, cy - 2, 4, 4);
  C.strokeStyle = col('ink', 0.9); C.lineWidth = lw(0.1); C.beginPath(); C.arc(cx, cy, R, 0, TAU);
  for (const d of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) { const q = (d - 90) * DEG; C.moveTo(cx + Math.cos(q) * R, cy + Math.sin(q) * R); C.lineTo(cx + Math.cos(q) * R * (d % 30 ? 1.05 : 1.09), cy + Math.sin(q) * R * (d % 30 ? 1.05 : 1.09)); }
  C.stroke();
  const q = (-a.roll - 90) * DEG; C.fillStyle = col('hi'); C.beginPath(); C.moveTo(cx + Math.cos(q) * R * 0.98, cy + Math.sin(q) * R * 0.98); C.lineTo(cx + Math.cos(q - 0.06) * R * 0.86, cy + Math.sin(q - 0.06) * R * 0.86); C.lineTo(cx + Math.cos(q + 0.06) * R * 0.86, cy + Math.sin(q + 0.06) * R * 0.86); C.fill();
  // heading strip
  const hy2 = cy + R + U * 1.1, hw = R * 2;
  C.strokeStyle = col('ink', 0.7); C.lineWidth = lw(0.07); C.beginPath();
  for (let d = Math.ceil((a.hdg - 40) / 5) * 5; d <= a.hdg + 40; d += 5) { const x = cx + ((d - a.hdg) / 40) * hw / 2; C.moveTo(x, hy2); C.lineTo(x, hy2 + U * (d % 10 ? 0.3 : 0.6)); if (!(d % 20)) text(String(wrapDeg(d)).padStart(3, '0'), x, hy2 + U * 1.4, U * 0.55, col('ink', 0.65), 'center'); }
  if (a.slew) { const x = cx + clamp(angDiff(a.hdg, a.cmdH) / 40, -1, 1) * hw / 2; C.moveTo(x, hy2 - U * 0.5); C.lineTo(x, hy2 + U * 0.9); }
  C.stroke();
  C.fillStyle = col('hi'); C.beginPath(); C.moveTo(cx, hy2); C.lineTo(cx - U * 0.35, hy2 - U * 0.5); C.lineTo(cx + U * 0.35, hy2 - U * 0.5); C.fill();
  const ry = r.y + r.h - U * 0.2, cw = r.w / 3;
  [['HDG', 'hdg'], ['PIT', 'pitch'], ['ROL', 'roll']].forEach(([l, k], i) => { text(l, r.x + i * cw, ry - U * 1.1, U * 0.55, col('ink', 0.55)); text(tel.str(k), r.x + i * cw, ry, U * 0.85, col('hi'), 'left', 'alphabetic', 'num'); });
  text(a.slew ? 'SLEW' : 'HOLD ±0.08°', r.x + r.w, r.y + U * 0.1, U * 0.6, col(a.slew ? 'warn' : 'ink', 0.8), 'right', 'top');
  text(`RCS ${fmtNum(a.pulses, 0)}`, r.x, r.y + U * 0.1, U * 0.6, col('ink', 0.6), 'left', 'top');
}

/* ---------- caution & warning annunciator ---------- */
const LAMPS = [
  ['MASTER\nALARM', st => (st.cond === 'red' ? 2 : 0)],
  ['MASTER\nCAUTION', (st, t) => (st.cond === 'yellow' || LAMPS.slice(2).some(([, f]) => f(st, t) === 1) ? 1 : 0)],
  ['FIRST\nWALL', (st, t) => t.status('wallT')],
  ['COOLANT\nPUMP B', st => (st.cool.tripB ? 2 : 0)],
  ['REACTOR\nSETBACK', st => (st.rx.setback ? 1 : 0)],
  ['BUS\nVOLTS', (st, t) => t.status('volts')],
  ['BATT\nLOW', (st, t) => t.status('batt')],
  ['SHIELD\nLOW', (st, t) => t.status('shield')],
  ['HULL', (st, t) => t.status('hull')],
  ['RAD', (st, t) => t.status('rad')],
  ['CO₂', (st, t) => t.status('co2')],
  ['CABIN\nPRESS', (st, t) => t.status('press')],
  ['COMMS\nLOCK', st => (st.comms.lock ? 0 : 2)],
  ['LINK\nDEGRADED', st => (st.comms.snr < 18 ? 1 : 0)],
  ['PROX\nUNKNOWN', st => (st.contacts.some(k => k.cls === 'UNKNOWN') ? (st.contacts.some(k => k.thr > 0.9) ? 2 : 1) : 0)],
  ['DRIVE\nON', st => (st.eng.thrust > 1 ? 3 : 0)],
  ['FTL\nARMED', st => (st.ftl.state === 'spool' ? (st.ftl.cap > 99 ? 1 : 3) : 0)],
  ['RCS\nSLEW', st => (st.att.slew ? 3 : 0)],
  ['SURVEY\nACTIVE', st => (st.survey.active ? 3 : 0)],
  ['ECLIPSE', st => (st.nav.mode === 'orbit' && Math.cos(st.nav.orb.M) < -0.55 ? 3 : 0)],
];
export function annun(r) {
  const { C, U, st } = G, tel = T();
  const cols = Math.max(3, Math.round(r.w / (U * 6.2))), rows = Math.ceil(LAMPS.length / cols), cw = r.w / cols, ch = Math.min(r.h / rows, U * 3.2);
  LAMPS.forEach(([label, f], i) => {
    const s = f(st, tel), x = r.x + (i % cols) * cw, y = r.y + Math.floor(i / cols) * ch, g = U * 0.18;
    const ck = s === 2 ? 'danger' : s === 1 ? 'warn' : s === 3 ? 'ink' : 'dim';
    const on = s && (s !== 2 || blink(1.6));
    C.fillStyle = col(ck, on ? (s === 2 ? 0.85 : 0.24) : 0.05); C.fillRect(x + g, y + g, cw - g * 2, ch - g * 2);
    C.strokeStyle = col(ck, s ? 0.9 : 0.5); C.lineWidth = lw(0.06); C.strokeRect(x + g, y + g, cw - g * 2, ch - g * 2);
    const lines = label.split('\n'), fs = Math.min(U * 0.62, (ch - g * 2) / (lines.length * 1.5));
    lines.forEach((l, j) => fitText(l, x + cw / 2, y + ch / 2 + (j - (lines.length - 1) / 2) * fs * 1.25, fs, cw - g * 4, on ? col(s === 2 ? 'bg' : ck === 'ink' ? 'hi' : ck) : col('ink', s ? 0.7 : 0.4), 'center', 'middle', 'ui', 600));
  });
}

/* ---------- bus matrix lights ---------- */
export function lights(r) {
  const { C, U, st } = G, cell = U * 1.3, cols = Math.max(1, Math.floor(r.w / cell)), rows = Math.max(1, Math.floor(r.h / cell));
  const ox = r.x + (r.w - cols * cell) / 2, oy = r.y + (r.h - rows * cell) / 2, load = st.bus.load / 60, al = st.cond === 'red' ? 0.08 : 0;
  const ph = phase('lights', 0.25 + load * 0.3);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const v = (f2(i * 0.33, j * 0.33 + ph, 3) + 1) / 2 + al;
    const [ck, a] = v < 0.55 ? ['dim', 0.35] : v < 0.66 ? ['ink', 0.75] : v < 0.77 ? ['warn', 0.9] : ['danger', 1];
    C.fillStyle = col(ck, a); C.fillRect(ox + i * cell + 2, oy + j * cell + 2, cell - 4, cell - 4);
  }
}

/* ---------- demodulator: QPSK baseband stream, constellation, carrier spectrum ---------- */
// symbol k of channel ch is ±1; noise is keyed to sample/symbol index so it scrolls with the data instead of shimmering
const sym = (k, ch) => (hash(k * 2 + ch + 7777) < 0.5 ? -1 : 1);
const gauss = k => (hash(k * 3.1 + 11) + hash(k * 5.7 + 23) + hash(k * 9.3 + 41) - 1.5) * 2;
export function scope(r) {
  const { C, U, st } = G, c = st.comms, lock = c.lock && c.snr > 0, wh = r.h * 0.6;
  // noise grows as SNR falls: crisp at 30 dB, smeared near 10, barely readable at 3
  const sig = clamp(1.4 / Math.sqrt(10 ** (Math.max(0, c.snr) / 10)), 0.06, 0.9), amp = lock ? 1 : 0, nz = lock ? sig : 0.9;
  const cs = Math.min(wh, r.w * 0.3), tw = r.w - cs - U * 0.8, mid = r.y + wh / 2, yk = wh * 0.3;
  // grid
  C.strokeStyle = col('dim', 0.9); C.lineWidth = 1; dash([1, U * 0.35]); C.beginPath();
  for (let i = 0; i <= 8; i++) { const x = r.x + (tw * i) / 8; C.moveTo(x, r.y); C.lineTo(x, r.y + wh); }
  for (let i = 0; i <= 4; i++) { const y = r.y + (wh * i) / 4; C.moveTo(r.x, y); C.lineTo(r.x + tw, y); }
  C.stroke(); dash();
  // baseband: I (bright) and Q (ghost) rails, scrolling right to left at a steady symbol rate
  const SR = 5, win = 3.2, N = 240, dts = win / N, t0 = Math.floor(G.now / dts) * dts;
  const level = (tau, ch) => { const k = Math.floor(tau), f = tau - k, a0 = sym(k, ch), a1 = sym(k + 1, ch); return a0 + (a1 - a0) * sm(clamp((f - 0.72) / 0.28, 0, 1)); };
  for (const [ch, a, w] of [[1, 0.3, lw(0.07)], [0, 0.95, lw(0.12)]]) {
    C.beginPath();
    for (let k = 0; k <= N; k++) {
      const ts = t0 - k * dts, gi = Math.round(ts / dts), x = Math.max(r.x, r.x + tw * (1 - (G.now - ts) / win));
      const v = level(ts * SR, ch) * amp + gauss(gi * 2 + ch) * nz * 0.5, y = mid - clamp(v, -1.6, 1.6) * yk;
      k ? C.lineTo(x, y) : C.moveTo(x, y);
    }
    C.strokeStyle = col('ink', a); C.lineWidth = w; C.stroke();
  }
  // decision thresholds
  C.strokeStyle = col('alt', 0.35); dash([U * 0.3, U * 0.3]); C.beginPath(); C.moveTo(r.x, mid - yk); C.lineTo(r.x + tw, mid - yk); C.moveTo(r.x, mid + yk); C.lineTo(r.x + tw, mid + yk); C.stroke(); dash();
  // constellation: the last few dozen symbols as I/Q points, newest brightest
  const qx = r.x + r.w - cs / 2, qy = r.y + wh / 2, qs = cs * 0.27;
  C.strokeStyle = col('dim', 0.9); C.lineWidth = 1; C.strokeRect(qx - cs / 2, qy - cs / 2, cs, cs);
  C.beginPath(); C.moveTo(qx - cs / 2, qy); C.lineTo(qx + cs / 2, qy); C.moveTo(qx, qy - cs / 2); C.lineTo(qx, qy + cs / 2); C.stroke();
  const kNow = Math.floor(G.now * SR), M = 64, dot = Math.max(1.5, U * 0.14);
  for (let j = 0; j < M; j++) {
    const k = kNow - j, I = sym(k, 0) * amp + gauss(k * 4 + 1) * nz * 0.6, Q = sym(k, 1) * amp + gauss(k * 4 + 3) * nz * 0.6;
    C.fillStyle = col(j === 0 ? 'hi' : 'ink', j === 0 ? 1 : 0.85 * (1 - j / M) + 0.1);
    C.fillRect(qx + clamp(I, -1.8, 1.8) * qs - dot, qy - clamp(Q, -1.8, 1.8) * qs - dot, dot * 2, dot * 2);
  }
  text(lock ? 'QPSK' : 'NO LOCK', qx - cs / 2 + U * 0.25, qy - cs / 2 + U * 0.2, U * 0.5, col(lock ? 'ink' : 'warn', lock ? 0.6 : 0.6 + 0.4 * blink(2)), 'left', 'top');
  // spectrum: carrier centred, occupied bandwidth follows the data rate, noise floor rises with SNR loss
  const bins = 32, by = r.y + wh + U * 0.5, bh = r.h - wh - U * 1.8, bw = r.w / bins, half = 1.5 + (c.rate / 22e6) * 4, floorN = 0.08 + 0.25 * (1 - clamp(c.snr / 36, 0, 1));
  for (let i = 0; i < bins; i++) {
    const d = (i - (bins - 1) / 2) / half, shape = lock ? clamp(c.snr / 36, 0.1, 1) * 0.62 / (1 + d ** 6) : 0;
    const v = clamp(floorN + 0.18 * Math.abs(f1(i * 0.37 + G.now * 1.5, 5)) * (1 + st.rad.storm) + shape, 0, 1);
    const segs = 8, lit = Math.round(v * segs);
    for (let s = 0; s < segs; s++) { C.fillStyle = col(s >= 6 ? 'warn' : 'ink', s < lit ? 0.9 : 0.08); C.fillRect(r.x + i * bw + 1, by + bh - ((s + 1) * bh) / segs + 1, bw - 2, bh / segs - 2); }
  }
  text(`KA 32.000 GHZ · ${G.tel.str('rate')}`, r.x, r.y + r.h, U * 0.62, col('ink', 0.65), 'left', 'bottom');
  text(`SNR ${G.tel.str('snr')} DB`, r.x + r.w, r.y + r.h, U * 0.62, col(G.tel.status('snr') ? 'warn' : 'ink', 0.75), 'right', 'bottom');
}

/* ---------- spectrogram waterfall ---------- */
let wf = null, wfRow = 0, wfTheme = null;
export function waterfall(r) {
  const { C, U, st } = G, W = 192, H = 128;
  let steps = Math.max(1, Math.round(G.dt * 30));
  if (!wf || wfTheme !== G.TH) { wf = document.createElement('canvas'); wf.width = W; wf.height = H; wfTheme = G.TH; steps = H; }
  const wc = wf.getContext('2d');
  for (let s = 0; s < steps; s++) {
    wc.drawImage(wf, 0, 1);
    const row = wc.createImageData(W, 1), d = row.data, t = G.now * 30 + s;
    const floor = 0.12 + st.rad.storm * 0.35, snr = clamp(st.comms.snr / 36, 0, 1);
    const carrier = W / 2 + (st.comms.doppler / 5e6) * 30 + Math.sin(G.now * 0.3) * 2, bw = 4 + (st.comms.rate / 22e6) * 22;
    const ink = G.TH.c.ink, hi = G.TH.c.hi, alt = G.TH.c.alt, dim = clamp(1.25 - G.TH.fx.bloom * 0.4, 0.6, 1);
    for (let i = 0; i < W; i++) {
      let v = floor * (0.5 + hash(i * 131 + Math.floor(t) * 7)) * 0.9;
      const dc = Math.abs(i - carrier);
      if (dc < bw) v += snr * 0.4 * (0.65 + 0.35 * hash(i + Math.floor(t) * 3)) * Math.min(1, (bw - dc) / (bw * 0.3)); // flat-topped data band
      if (dc < 1.5) v += 0.6 * snr + 0.2;
      for (const [f, a] of [[0.18, 0.5], [0.78, 0.35], [0.33, st.contacts.some(k => k.cls === 'UNKNOWN') ? 0.7 : 0]]) if (Math.abs(i - W * f) < 1.2) v += a * (0.6 + 0.4 * Math.sin(t * 0.05 + f * 9));
      if (hash(Math.floor(t / 40) + i * 3) > 0.995) v += 0.6;
      v = clamp(v, 0, 1); const c = v > 0.75 ? hi : v > 0.35 ? ink : alt, k = (v > 0.35 ? v : v * 1.4) * dim;
      d[i * 4] = c[0] * k; d[i * 4 + 1] = c[1] * k; d[i * 4 + 2] = c[2] * k; d[i * 4 + 3] = 255;
    }
    wc.putImageData(row, 0, 0);
  }
  const gh = r.h - U * 1.6;
  C.imageSmoothingEnabled = false; C.drawImage(wf, r.x, r.y, r.w, gh); C.imageSmoothingEnabled = true;
  C.strokeStyle = col('ink', 0.5); C.lineWidth = 1; C.beginPath();
  for (let i = 0; i <= 8; i++) { const x = r.x + (r.w * i) / 8; C.moveTo(x, r.y + gh); C.lineTo(x, r.y + gh + U * 0.4); }
  C.stroke();
  for (let i = 0; i <= 8; i += 2) text(`${(i - 4) * 2.5 >= 0 ? '+' : ''}${((i - 4) * 2.5).toFixed(1)}`, r.x + (r.w * i) / 8, r.y + gh + U * 0.5, U * 0.55, col('ink', 0.55), i === 0 ? 'left' : i === 8 ? 'right' : 'center', 'top');
  text('MHZ FROM 32 GHZ CARRIER', r.x + r.w / 2, r.y + r.h, U * 0.55, col('ink', 0.45), 'center', 'bottom');
  const cx = r.x + r.w / 2 + (st.comms.doppler / 5e6) * 30 * (r.w / W);
  text(`DOPPLER ${G.tel.str('doppler')}`, clamp(cx, r.x + U * 6, r.x + r.w - U * 6), r.y + U * 0.3, U * 0.62, col('hi'), 'center', 'top');
}

/* ---------- spectrometer: composition of the target body ---------- */
const LINES = { H: 0.08, He: 0.13, C: 0.22, N: 0.27, O: 0.33, Na: 0.42, Mg: 0.47, Al: 0.52, Si: 0.57, S: 0.64, Cl: 0.69, Ca: 0.76, Fe: 0.86 };
export function spectro(r) {
  const { C, U, st, sys } = G, pl = getPlanet(sys, st.nav.target), act = st.nav.mode === 'orbit' ? clamp(st.survey.cov / 30, 0.05, 1) : 0.05;
  const sh = r.h * 0.42, sy = r.y + U * 0.4, drift = phase('spectro', (1 - act) * 3);
  // spectrum trace with absorption lines
  C.beginPath();
  for (let i = 0; i <= 200; i++) {
    const f = i / 200, x = r.x + f * r.w; let v = 0.75 - 0.35 * (f - 0.5) ** 2 + n1(f * 40 + drift, 9) * 0.06 * (1.3 - act);
    for (const cp of pl.comp) { const p = LINES[cp.el]; if (p !== undefined) v -= (cp.pct / 100) * 1.4 * act * Math.exp(-((f - p) ** 2) / 0.00004); }
    const y = sy + sh * (1 - clamp(v, 0, 1)); i ? C.lineTo(x, y) : C.moveTo(x, y);
  }
  C.strokeStyle = col('ink'); C.lineWidth = lw(0.1); C.stroke();
  for (const cp of pl.comp) { const p = LINES[cp.el]; if (p === undefined) continue; const x = r.x + p * r.w; C.strokeStyle = col('alt', 0.4); C.beginPath(); C.moveTo(x, sy); C.lineTo(x, sy + sh); C.stroke(); text(cp.el, x, sy + sh + U * 0.2, U * 0.55, col('alt', 0.8), 'center', 'top'); }
  // composition bars
  const top = sy + sh + U * 1.6, rows = Math.min(pl.comp.length, Math.floor((r.y + r.h - top) / (U * 1.25))), rh = (r.y + r.h - top) / Math.max(1, rows);
  pl.comp.slice(0, rows).forEach((cp, i) => {
    const y = top + i * rh, v = (cp.pct * act + n1(G.now * 2 + i, i) * (1 - act) * 3) / 100;
    text(cp.el, r.x, y + rh * 0.5, U * 0.75, col('hi'), 'left', 'middle', 'num');
    const bx = r.x + U * 2.2, bw = r.w - U * 7;
    C.fillStyle = col('dim', 0.5); C.fillRect(bx, y + rh * 0.3, bw, rh * 0.4);
    C.fillStyle = col('ink', 0.9); C.fillRect(bx, y + rh * 0.3, bw * clamp(v * 2, 0, 1), rh * 0.4);
    text(`${(Math.max(0, v) * 100).toFixed(act > 0.9 ? 2 : 1)}%`, r.x + r.w, y + rh * 0.5, U * 0.7, col('ink', 0.85), 'right', 'middle', 'num');
  });
  text(act > 0.95 ? 'INTEGRATED' : act > 0.06 ? `INTEGRATING ${(act * 100).toFixed(0)}%` : 'NO TARGET IN FIELD', r.x + r.w, r.y, U * 0.6, col(act > 0.95 ? 'hi' : 'warn', 0.8), 'right', 'top');
}

/* ---------- sequencer: what the ship is doing right now ---------- */
const STEPS = {
  cruise: ['CRUISE'], burn: ['PLOT', 'SLEW', 'ARM', 'BURN', 'MECO', 'RETURN'], contact: ['DETECT', 'HAIL', 'ASSESS', '', 'ALERT', 'EVADE', 'BREAK', '', 'IDENT', 'CLEAR'],
  storm: ['FLUX', 'SHIELD', 'TRANSIT', 'EXIT', 'CLEAR'], survey: ['APPROACH', 'FLIP', 'ARM', 'INSERT', 'ORBIT', 'MAP', 'FLIP', 'DEPART', 'COAST'],
  jump: ['PLOT', 'SPOOL', 'JUMP', 'ARRIVE', 'FIX'], fault: ['TRIP', 'RESPOND', 'RESTART', 'RECOVER', 'CLEAR'],
};
export function sequence(r) {
  const { C, U, st } = G, s = st.scn, names = STEPS[s.id] || ['—'];
  const list = names.map((n, i) => [n, i]).filter(([n, i]) => n && !(s.id === 'contact' && ((s.data.hostile && i >= 8) || (!s.data.hostile && i >= 4 && i <= 6))));
  text(st.mode, r.x, r.y + U * 0.2, U * 1.3, col(st.cond === 'red' ? 'danger' : st.cond === 'yellow' ? 'warn' : 'hi'), 'left', 'top', 'title');
  const cy = r.y + U * 2.6, cw = r.w / list.length;
  list.forEach(([n, i], j) => {
    const x = r.x + j * cw, done = i < s.i, cur = i === s.i;
    C.fillStyle = col(cur ? 'ink' : 'dim', done ? 0.35 : cur ? 0.2 : 0.22); C.fillRect(x + 2, cy, cw - 4, U * 1.4);
    if (cur) { C.strokeStyle = col('ink'); C.lineWidth = lw(0.08); C.strokeRect(x + 2, cy, cw - 4, U * 1.4); C.fillStyle = col('hi'); C.fillRect(x + 2, cy + U * 1.4, (cw - 4) * clamp(s.t / s.d, 0, 1), U * 0.25); }
    fitText(n, x + cw / 2, cy + U * 0.72, U * 0.6, cw - 6, col(cur ? 'hi' : 'ink', done ? 0.85 : cur ? 1 : 0.45), 'center', 'middle', 'ui', 600);
  });
  const by = cy + U * 2.4, rest = r.y + r.h - by;
  if (rest > U * 2) {
    if (st.countdown) {
      const left = Math.max(0, st.countdown.at - st.t);
      text(st.countdown.label, r.x, by + U * 0.2, U * 0.7, col('warn'), 'left', 'top');
      bigNum('seqcd', `-${left.toFixed(1).padStart(4, '0')}`, r.x, by + Math.min(rest * 0.85, U * 3.6), Math.min(rest * 0.75, U * 3), 'warn', 'left');
    } else {
      text('STEP ELAPSED', r.x, by + U * 0.2, U * 0.6, col('ink', 0.6), 'left', 'top');
      bigNum('seqt', s.t.toFixed(1).padStart(5, '0'), r.x, by + Math.min(rest * 0.85, U * 3.3), Math.min(rest * 0.6, U * 2.4), 'hi', 'left');
    }
    text(`${G.sys.full}`, r.x + r.w, by + U * 0.2, U * 0.6, col('ink', 0.6), 'right', 'top');
    text(`JUMPS ${st.jumps} · SURVEYED ${st.visited.length}`, r.x + r.w, by + U * 1.2, U * 0.6, col('ink', 0.45), 'right', 'top');
  }
}

/* ---------- FTL drive ---------- */
export function ftl(r) {
  const { C, U, st } = G, f = st.ftl, cx = r.x + r.w * 0.32, cy = r.y + r.h / 2, R = Math.min(r.w * 0.3, r.h * 0.46);
  const n = 60, lit = Math.round((f.cap / 100) * n), spin = phase('ftl', f.state === 'spool' ? 0.5 + f.cap / 40 : f.state === 'jump' ? 8 : 0.05);
  C.lineWidth = Math.max(2, R * 0.08);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU - Math.PI / 2; C.strokeStyle = col(i < lit ? (f.cap > 99 ? 'warn' : 'ink') : 'dim', i < lit ? 0.95 : 0.3); C.beginPath(); C.arc(cx, cy, R, a + 0.01, a + TAU / n - 0.02); C.stroke(); }
  C.lineWidth = lw(0.08);
  for (let k = 0; k < 3; k++) { C.strokeStyle = col('alt', 0.3 + 0.2 * k); C.beginPath(); C.ellipse(cx, cy, R * (0.75 - k * 0.15), R * (0.75 - k * 0.15) * Math.abs(Math.cos(spin * (1 + k * 0.4))), spin * 0.3 * (k + 1), 0, TAU); C.stroke(); }
  bigNum('ftlc', G.tel.str('ftlCap', 0), cx, cy + R * 0.15, R * 0.42, f.cap > 99 ? 'warn' : 'hi', 'center');
  text('% CHARGE', cx, cy + R * 0.42, U * 0.6, col('ink', 0.6), 'center', 'middle');
  const x = r.x + r.w * 0.66, rows = [['STATE', f.state.toUpperCase()], ['COHERENCE', G.tel.str('coh') + ' %'], ['COIL', G.tel.str('coilT') + ' K'], ['DRAW', st.bus.loads.ftl.toFixed(1) + ' MW']];
  rows.forEach(([l, v], i) => { const y = r.y + r.h * (0.18 + i * 0.22); text(l, x, y, U * 0.6, col('ink', 0.55)); text(v, x, y + U * 1.1, U * 0.95, col(i === 0 && f.state !== 'idle' ? 'warn' : 'hi'), 'left', 'alphabetic', 'num'); });
}
