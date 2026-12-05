// Canvas drawing toolkit shared by all widgets: theme-aware text, panel chrome, digit renderers.
import { rgba, mix, clamp, TAU, sm } from '../util.js';

// G holds per-frame context: canvas, theme, unit size, ship state, telemetry, system, times.
export const G = { C: null, TH: null, U: 16, W: 0, H: 0, st: null, tel: null, sys: null, now: 0, dt: 0.016, t: 0, quality: 2 };
export const col = (k, a = 1) => rgba(G.TH.c[k], a);
export const lw = (m = 0.08) => Math.max(1, G.U * m);

export function font(sz, kind = 'ui', wt) {
  const T = G.TH;
  const fam = kind === 'num' ? T.num : kind === 'title' ? T.title : T.font;
  const scale = kind === 'num' ? T.nfs : kind === 'title' ? (T.titleScale || 1) * T.fs : T.fs;
  G.C.font = `${wt || (kind === 'title' ? T.titleWeight || 400 : 400)} ${Math.max(6, Math.round(sz * scale))}px "${fam}", ui-monospace, monospace`;
}
export function text(s, x, y, sz, color, align = 'left', base = 'alphabetic', kind = 'ui', wt) {
  const C = G.C; font(sz, kind, wt);
  C.fillStyle = color; C.textAlign = align; C.textBaseline = base;
  if ('letterSpacing' in C) C.letterSpacing = kind === 'title' ? `${(G.TH.tracking * sz).toFixed(1)}px` : '0px';
  C.fillText(String(s).toUpperCase(), x, y);
  if ('letterSpacing' in C) C.letterSpacing = '0px';
}
export function measure(s, sz, kind = 'ui', wt) {
  font(sz, kind, wt);
  const C = G.C; if ('letterSpacing' in C) C.letterSpacing = kind === 'title' ? `${(G.TH.tracking * sz).toFixed(1)}px` : '0px';
  const w = C.measureText(String(s).toUpperCase()).width;
  if ('letterSpacing' in C) C.letterSpacing = '0px';
  return w;
}
// Fit text into a width by shrinking
export function fitText(s, x, y, sz, maxW, color, align, base, kind, wt) {
  const w = measure(s, sz, kind, wt); const k = w > maxW ? maxW / w : 1;
  text(s, x, y, sz * k, color, align, base, kind, wt);
}
export function clip(r) { const C = G.C; C.save(); C.beginPath(); C.rect(r.x, r.y, r.w, r.h); C.clip(); }
export function line(x1, y1, x2, y2) { G.C.moveTo(x1, y1); G.C.lineTo(x2, y2); }
export function dash(on) { G.C.setLineDash(on ? on : []); }
export const condCol = () => (G.st.cond === 'red' ? G.TH.c.danger : G.st.cond === 'yellow' ? G.TH.c.warn : G.TH.c.ink);
export const blink = (hz = 2) => Math.sin(G.now * TAU * hz / 2) > 0;
// Integrated phase for animations whose speed varies. Writing G.now * rate makes the phase jump
// whenever rate changes (G.now is large), so accumulate rate * elapsed time per key instead.
const PH = new Map();
export function phase(key, rate) {
  let s = PH.get(key);
  if (!s) PH.set(key, (s = { p: 0, t: G.now }));
  let d = G.now - s.t; if (d < 0 || d > 0.25) d = 0; // first frame back, or the clock wrapped
  s.p += d * rate; s.t = G.now;
  return s.p;
}
export const statusCol = s => (s === 2 ? 'danger' : s === 1 ? 'warn' : 'ink');

/* ---------- panel chrome ---------- */
export function frame(x, y, w, h, title, sub) {
  const C = G.C, T = G.TH, c = T.c, U = G.U, st = G.st;
  const red = st.cond === 'red', flash = red && blink(1.2);
  const edge = flash ? mix(c.dim, c.danger, 0.85) : c.dim;
  const th = U * 2, L = lw(0.09);
  C.lineWidth = L;
  if (T.chrome !== 'line') { C.fillStyle = rgba(c.panel, T.panelA); C.fillRect(x, y, w, h); }
  C.strokeStyle = rgba(edge); C.fillStyle = rgba(edge);
  const tsz = U * 0.88;
  if (T.chrome === 'box') {
    C.strokeRect(x + L / 2, y + L / 2, w - L, h - L);
    const tw = measure(title, tsz, 'title') + U * 1.2;
    C.fillRect(x, y, tw, th * 0.78);
    text(title, x + U * 0.6, y + th * 0.39, tsz, rgba(c.bg), 'left', 'middle', 'title');
  } else if (T.chrome === 'bracket') {
    const k = Math.min(w, h) * 0.07;
    C.beginPath();
    for (const [px, py, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { C.moveTo(px + dx * k, py); C.lineTo(px, py); C.lineTo(px, py + dy * k); }
    C.stroke();
    C.fillRect(x + U * 0.7, y + th * 0.5 - U * 0.25, U * 0.5, U * 0.5);
    text(title, x + U * 1.6, y + th * 0.5, tsz, col('ink', 0.85), 'left', 'middle', 'title');
  } else if (T.chrome === 'notch') {
    const n = U * 1.2;
    C.beginPath(); C.moveTo(x, y); C.lineTo(x + w - n, y); C.lineTo(x + w, y + n); C.lineTo(x + w, y + h); C.lineTo(x + n, y + h); C.lineTo(x, y + h - n); C.closePath(); C.stroke();
    C.fillStyle = rgba(flash ? c.danger : c.ink); C.fillRect(x, y, U * 3, L * 3);
    C.fillStyle = rgba(c.alt, 0.7); C.fillRect(x + w - n * 0.5 - U * 2.2, y + h - L * 2, U * 2.2, L * 2);
    text(title, x + U * 0.8, y + th * 0.55, tsz, col('ink', 0.9), 'left', 'middle', 'title');
  } else if (T.chrome === 'line') {
    const tw = measure(title, tsz, 'title');
    C.beginPath(); C.moveTo(x + U * 0.5, y); C.lineTo(x, y); C.lineTo(x, y + h); C.lineTo(x + w, y + h); C.lineTo(x + w, y); C.lineTo(x + U * 1.5 + tw, y); C.stroke();
    text(title, x + U, y, tsz, col('ink', 0.8), 'left', 'middle', 'title');
  } else if (T.chrome === 'rule') {
    C.fillStyle = rgba(flash ? c.danger : c.dim); C.fillRect(x, y, w, L);
    C.fillStyle = rgba(red ? c.danger : c.hi); C.fillRect(x, y, U * 0.6, U * 0.6 + L);
    text(title, x + U * 1.1, y + th * 0.5, tsz * 0.82, col('ink', 0.85), 'left', 'middle', 'title');
  } else {
    if (flash) C.strokeRect(x, y, w, h);
    text(title, x + U * 0.8, y + th * 0.55, tsz, col('ink', 0.88), 'left', 'middle', 'title');
  }
  if (sub) text(sub, x + w - U * (T.chrome === 'notch' ? 1.6 : 0.8), y + th * 0.52, U * 0.68, col('ink', 0.5), 'right', 'middle');
  const p = U * 0.8;
  return { x: x + p, y: y + th, w: w - p * 2, h: h - th - p };
}

/* ---------- digits ---------- */
const SEG = { '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '', 'E': 'afged', 'r': 'eg', 'o': 'cdeg', 'L': 'fed', 'H': 'fbgec', 'P': 'abfge', 'A': 'abcefg', 'F': 'afge', 'C': 'afed', 'n': 'ceg', 'h': 'fecg', 'U': 'fedcb', 'S': 'afgcd' };
function segPath(ch, x, y, w, h, t) {
  // returns list of [segment, polygon] with slant
  const sl = w * 0.12, g = t * 0.45, mid = y + h / 2;
  const P = (px, py) => [px + sl * (1 - (py - y) / h) - sl * 0.5, py];
  const H = (y0) => [P(x + g + t * 0.5, y0), P(x + t, y0 - t / 2), P(x + w - t, y0 - t / 2), P(x + w - g - t * 0.5, y0), P(x + w - t, y0 + t / 2), P(x + t, y0 + t / 2)];
  const V = (x0, y0, y1) => [P(x0, y0 + g), P(x0 + t / 2, y0 + g + t / 2), P(x0 + t / 2, y1 - g - t / 2), P(x0, y1 - g), P(x0 - t / 2, y1 - g - t / 2), P(x0 - t / 2, y0 + g + t / 2)];
  return { a: H(y + t / 2), g: H(mid), d: H(y + h - t / 2), f: V(x + t / 2, y + t / 2, mid), b: V(x + w - t / 2, y + t / 2, mid), e: V(x + t / 2, mid, y + h - t / 2), c: V(x + w - t / 2, mid, y + h - t / 2) };
}
function segDraw(str, x, y, h, color, align, stroke) {
  const C = G.C, w = h * 0.52, gap = h * 0.16, t = h * (stroke ? 0.06 : 0.12);
  const cells = []; let tw = 0;
  for (const ch of str) { const cw = ch === '.' || ch === ':' || ch === ',' ? w * 0.35 : w + gap; cells.push([ch, cw]); tw += cw; }
  let cx = align === 'right' ? x - tw : align === 'center' ? x - tw / 2 : x;
  const ghost = rgba(G.TH.c[color] ? G.TH.c[color] : G.TH.c.ink, 0.07), lit = rgba(G.TH.c[color] || G.TH.c.ink);
  C.lineWidth = Math.max(1, t); C.lineJoin = 'round';
  for (const [ch, cw] of cells) {
    if (ch === '.' || ch === ',') { C.fillStyle = lit; C.fillRect(cx + cw * 0.1, y + h - t * 1.2, t * 1.2, t * 1.2); }
    else if (ch === ':') { C.fillStyle = lit; C.fillRect(cx + cw * 0.1, y + h * 0.28, t, t); C.fillRect(cx + cw * 0.1, y + h * 0.68, t, t); }
    else {
      const segs = segPath(ch, cx, y, w, h, t), on = SEG[ch] ?? SEG[ch.toUpperCase()] ?? '';
      for (const [k, poly] of Object.entries(segs)) {
        C.beginPath(); poly.forEach(([px, py], i) => (i ? C.lineTo(px, py) : C.moveTo(px, py))); C.closePath();
        if (stroke) { if (on.includes(k)) { C.strokeStyle = lit; C.stroke(); } }
        else { C.fillStyle = on.includes(k) ? lit : ghost; C.fill(); }
      }
    }
    cx += cw;
  }
  return tw;
}
const rolls = new Map();
function rollDraw(id, str, x, y, sz, color, align) {
  const C = G.C; font(sz, 'num', 600);
  const cw = C.measureText('0').width, nw = cw * 0.55;
  let st = rolls.get(id);
  if (!st || st.len !== str.length) { st = { len: str.length, cur: [...str], from: [...str], t: [...str].map(() => 1), dir: [...str].map(() => 1), ch: [] }; rolls.set(id, st); }
  const chars = [...str];
  let tw = 0; for (const ch of chars) tw += ch === '.' || ch === ',' ? nw : cw;
  let cx = align === 'right' ? x - tw : align === 'center' ? x - tw / 2 : x;
  C.textAlign = 'center'; C.textBaseline = 'alphabetic'; C.fillStyle = color;
  const top = y - sz * 0.82, hgt = sz * 1.02;
  C.save(); C.beginPath(); C.rect(cx - 2, top, tw + 4, hgt); C.clip();
  chars.forEach((ch, i) => {
    if (ch !== st.cur[i]) {
      // roll only digits that change slowly enough to read; fast-flickering digits just switch
      const calm = G.TH.digits === 'roll' && G.now - (st.ch[i] || 0) > 0.35;
      st.from[i] = st.cur[i]; st.dir[i] = ch > st.cur[i] ? 1 : -1; st.cur[i] = ch; st.t[i] = calm ? 0 : 1; st.ch[i] = G.now;
    }
    st.t[i] = Math.min(1, st.t[i] + G.dt / 0.14);
    const w = ch === '.' || ch === ',' ? nw : cw, k = sm(st.t[i]), mx = cx + w / 2;
    if (k < 1) { C.fillText(st.from[i], mx, y - st.dir[i] * k * hgt); C.fillText(ch, mx, y + st.dir[i] * (1 - k) * hgt); }
    else C.fillText(ch, mx, y);
    cx += w;
  });
  C.restore();
  return tw;
}
// Big number in the theme's digit style. y is the baseline.
export function bigNum(id, str, x, y, sz, ck = 'hi', align = 'left') {
  const d = G.TH.digits;
  str = String(str);
  if (d === 'seg' || d === 'segline') {
    str = str.replace(/(\d)e([-+]?\d)/, '$1E$2'); // segment displays only have a capital E
    const ok = /^[-0-9 .,:EHLPArUSCFnho]*$/.test(str);
    if (ok) return segDraw(str.replace(/,/g, ''), x, y - sz * 0.8, sz * 0.8, ck, align, d === 'segline');
  }
  return rollDraw(id, str, x, y, sz, col(ck), align);
}
export function numWidth(str, sz) {
  const d = G.TH.digits; str = String(str);
  if (d === 'seg' || d === 'segline') str = str.replace(/(\d)e([-+]?\d)/, '$1E$2');
  if ((d === 'seg' || d === 'segline') && /^[-0-9 .,:EHLPArUSCFnho]*$/.test(str)) { const h = sz * 0.8, w = h * 0.52, gap = h * 0.16; let tw = 0; for (const ch of str.replace(/,/g, '')) tw += ch === '.' || ch === ':' ? w * 0.35 : w + gap; return tw; }
  font(sz, 'num', 600); const cw = G.C.measureText('0').width; let tw = 0; for (const ch of str) tw += ch === '.' || ch === ',' ? cw * 0.55 : cw; return tw;
}

/* ---------- small graphics ---------- */
export function spark(ring, x, y, w, h, ck = 'ink', a = 0.8, n = 120) {
  const C = G.C, len = Math.min(n, ring.len); if (len < 2) return;
  let lo = Infinity, hi = -Infinity;
  for (let i = ring.len - len; i < ring.len; i++) { const v = ring.get(i); if (v < lo) lo = v; if (v > hi) hi = v; }
  if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
  C.beginPath();
  for (let i = 0; i < len; i++) { const v = ring.get(ring.len - len + i), px = x + (i / (len - 1)) * w, py = y + h - ((v - lo) / (hi - lo)) * h; i ? C.lineTo(px, py) : C.moveTo(px, py); }
  C.strokeStyle = col(ck, a); C.lineWidth = lw(0.08); C.stroke();
}
export function trendArrow(rate, x, y, s, ck = 'ink') {
  const C = G.C; if (Math.abs(rate) < 1e-6) { C.fillStyle = col(ck, 0.4); C.fillRect(x - s * 0.5, y - s * 0.08, s, s * 0.16); return; }
  const up = rate > 0; C.fillStyle = col(ck, 0.85); C.beginPath();
  C.moveTo(x, y + (up ? -s * 0.5 : s * 0.5)); C.lineTo(x + s * 0.45, y + (up ? s * 0.3 : -s * 0.3)); C.lineTo(x - s * 0.45, y + (up ? s * 0.3 : -s * 0.3)); C.fill();
}
export function corners(x, y, w, h, k, ck = 'ink', a = 1) {
  const C = G.C; C.strokeStyle = col(ck, a); C.beginPath();
  for (const [px, py, dx, dy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { C.moveTo(px + dx * k, py); C.lineTo(px, py); C.lineTo(px, py + dy * k); }
  C.stroke();
}
export { clamp };
