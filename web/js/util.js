// Math, noise, randomness and number formatting shared by the sim and the renderer.

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const sat = v => clamp(v, 0, 1);
export const sm = t => t * t * (3 - 2 * t);
export const smoothstep = (a, b, x) => sm(sat((x - a) / (b - a)));
export const wrap = (v, m) => ((v % m) + m) % m;
export const wrapDeg = v => wrap(v, 360);
export const angDiff = (a, b) => wrap(b - a + 180, 360) - 180; // degrees, shortest signed
export const ease = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));
export const approach = (v, target, maxStep) => (v < target ? Math.min(target, v + maxStep) : Math.max(target, v - maxStep));

/* ---------- integer hash + value noise (deterministic, cheap) ---------- */
export function hash(i) {
  i |= 0;
  i = Math.imul(i ^ (i >>> 16), 0x45d9f3b);
  i = Math.imul(i ^ (i >>> 16), 0x45d9f3b);
  i ^= i >>> 16;
  return (i >>> 0) / 4294967296;
}
export const hash2 = (x, y, s = 0) => hash(Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653));
export function n1(x, s = 0) {
  const i = Math.floor(x), f = x - i;
  return lerp(hash(i * 7 + s * 131071), hash((i + 1) * 7 + s * 131071), sm(f)) * 2 - 1;
}
export const f1 = (x, s = 0) => n1(x, s) * 0.62 + n1(x * 2.7, s + 1) * 0.28 + n1(x * 6.1, s + 2) * 0.1;
export function n2(x, y, s = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy);
  return lerp(lerp(hash2(ix, iy, s), hash2(ix + 1, iy, s), fx), lerp(hash2(ix, iy + 1, s), hash2(ix + 1, iy + 1, s), fx), fy) * 2 - 1;
}
export const f2 = (x, y, s = 0) => n2(x, y, s) * 0.6 + n2(x * 2.1, y * 2.1, s + 9) * 0.3 + n2(x * 4.3, y * 4.3, s + 17) * 0.1;
// Noise on a sphere / torus helper for seamless planet maps: sample 3D-ish by mixing two 2D fields.
export const f3 = (x, y, z, s = 0) => (f2(x + z * 0.71, y - z * 0.33, s) + f2(y + z * 0.5, x * 0.9 - z, s + 31)) * 0.5;

/* ---------- seeded RNG ---------- */
export function rng(seed) {
  let a = seed >>> 0 || 1;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + r() * (hi - lo);
  r.int = (lo, hi) => Math.floor(lo + r() * (hi - lo + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.chance = p => r() < p;
  r.gauss = () => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
  return r;
}
export const R = rng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
export const gauss = () => R.gauss();
// Poisson sample (Knuth for small lambda, normal approx for large)
export function poisson(lambda) {
  if (lambda > 30) return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * gauss()));
  const L = Math.exp(-lambda); let k = 0, p = 1;
  do { k++; p *= R(); } while (p > L);
  return k - 1;
}

/* ---------- formatting ---------- */
// Fixed-width numeric strings so digits don't jump around: thin-space grouping, padded.
export function fmtNum(v, d = 1, { group = true, sign = false, width = 0 } = {}) {
  if (v === null || v === undefined || Number.isNaN(v)) return '-'.repeat(Math.max(3, width));
  const neg = v < 0 || Object.is(v, -0) && false;
  let s = Math.abs(v).toFixed(d);
  if (group) {
    const [i, f] = s.split('.');
    s = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (f !== undefined ? '.' + f : '');
  }
  s = (neg ? '-' : sign ? '+' : '') + s;
  return width ? s.padStart(width, ' ') : s;
}
export const pad2 = n => String(Math.floor(n)).padStart(2, '0');
export function fmtDur(sec, { days = true } = {}) {
  sec = Math.max(0, sec);
  const d = Math.floor(sec / 86400), h = Math.floor(sec / 3600) % 24, m = Math.floor(sec / 60) % 60, s = Math.floor(sec % 60);
  if (days && d > 0) return `${d}d ${pad2(h)}:${pad2(m)}:${pad2(s)}`;
  return `${pad2(h + d * 24)}:${pad2(m)}:${pad2(s)}`;
}
export function fmtShortDur(sec) {
  sec = Math.max(0, sec);
  if (sec < 90) return sec.toFixed(0) + ' s';
  if (sec < 5400) return (sec / 60).toFixed(1) + ' min';
  if (sec < 172800) return (sec / 3600).toFixed(1) + ' h';
  return (sec / 86400).toFixed(1) + ' d';
}
export const clockStr = (d = new Date()) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
// Engineering prefixes for big ranges (W, Hz, bps ...)
export function si(v, unit, d = 2) {
  const P = [[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ']];
  const a = Math.abs(v);
  for (const [f, p] of P) if (a >= f * 0.9995 || f === 1e-6) return (v / f).toFixed(d) + ' ' + p + unit;
  return v.toFixed(d) + ' ' + unit;
}

/* ---------- colour ---------- */
export const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/* ---------- ring buffer for histories ---------- */
export class Ring {
  constructor(n) { this.n = n; this.a = new Float32Array(n); this.len = 0; this.head = 0; }
  push(v) { this.a[this.head] = v; this.head = (this.head + 1) % this.n; if (this.len < this.n) this.len++; }
  get(i) { return this.a[(this.head - this.len + i + this.n * 2) % this.n]; } // 0 = oldest
  last() { return this.len ? this.get(this.len - 1) : 0; }
  min() { let m = Infinity; for (let i = 0; i < this.len; i++) m = Math.min(m, this.get(i)); return m; }
  max() { let m = -Infinity; for (let i = 0; i < this.len; i++) m = Math.max(m, this.get(i)); return m; }
  toArray() { const o = []; for (let i = 0; i < this.len; i++) o.push(this.get(i)); return o; }
  load(arr) { this.len = 0; this.head = 0; for (const v of arr.slice(-this.n)) this.push(v); }
}
