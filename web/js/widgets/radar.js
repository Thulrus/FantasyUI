// Proximity radar: sweep reveals tracks, fading blips with ghost trails, threat-coloured tags,
// and a contour field underneath (particle density in space, real terrain in orbit).
import { G, col, lw, text, measure } from '../gfx/draw.js';
import { TAU, DEG, clamp, f2, fmtNum, wrapDeg } from '../util.js';
import { RADAR_KM } from '../sim/ship.js';
import { getPlanet } from '../sim/galaxy.js';
import { planetMap, heightAt } from './view.js';

const SW = 1.25; // rad/s
const seen = new Map(); // id -> {t, trail:[[x,y]]}

export function radar(r, opt = {}) {
  const { C, st, U } = G, c = G.TH.c, now = G.now;
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2, R = Math.min(r.w, r.h) * 0.47;
  C.save(); C.beginPath(); C.arc(cx, cy, R, 0, TAU); C.clip();
  // contour field
  const N = G.quality > 1 ? 36 : 24, g = new Float32Array((N + 1) * (N + 1)), n = st.nav;
  const orbit = n.mode === 'orbit', pl = orbit ? getPlanet(G.sys, n.target) : null, map = pl ? planetMap(pl) : null;
  const off = (st.t * 0.002) % 1000;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = i / N * 2 - 1, y = j / N * 2 - 1;
    g[j * (N + 1) + i] = orbit ? heightAt(map, n.orb.lon + x * 0.25, n.orb.lat - y * 0.25) : f2(x * 1.4 + 40 + st.att.hdg / 40, (y - off * 6) * 1.4, 7);
  }
  const cs = (2 * R) / N, levels = orbit ? [-0.4, -0.2, 0, 0.2, 0.4, 0.6] : [-0.36, -0.16, 0.04, 0.24, 0.44];
  levels.forEach((lv, li) => {
    C.beginPath();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = g[j * (N + 1) + i], b = g[j * (N + 1) + i + 1], cc = g[(j + 1) * (N + 1) + i + 1], d = g[(j + 1) * (N + 1) + i];
      const pts = [], x0 = cx - R + i * cs, y0 = cy - R + j * cs;
      if ((a < lv) !== (b < lv)) pts.push([x0 + ((lv - a) / (b - a)) * cs, y0]);
      if ((b < lv) !== (cc < lv)) pts.push([x0 + cs, y0 + ((lv - b) / (cc - b)) * cs]);
      if ((d < lv) !== (cc < lv)) pts.push([x0 + ((lv - d) / (cc - d)) * cs, y0 + cs]);
      if ((a < lv) !== (d < lv)) pts.push([x0, y0 + ((lv - a) / (d - a)) * cs]);
      for (let k = 0; k + 1 < pts.length; k += 2) { C.moveTo(pts[k][0], pts[k][1]); C.lineTo(pts[k + 1][0], pts[k + 1][1]); }
    }
    C.strokeStyle = col('dim', li % 2 ? 0.95 : 0.55); C.lineWidth = lw(0.07); C.stroke();
  });
  // sweep
  const a = (now * SW) % TAU;
  for (let k = 0; k < 30; k++) { C.fillStyle = col('ink', 0.12 * (1 - k / 30)); C.beginPath(); C.moveTo(cx, cy); C.arc(cx, cy, R, a - (k + 1) * 0.024, a - k * 0.024); C.closePath(); C.fill(); }
  C.strokeStyle = col('ink', 0.95); C.lineWidth = lw(0.1); C.beginPath(); C.moveTo(cx, cy); C.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); C.stroke();
  // tracks
  const per = TAU / SW;
  for (const k of st.contacts) {
    const d = Math.hypot(k.x, k.y); if (d > 1) continue;
    const ang = Math.atan2(k.y, k.x), since = (((a - ang) % TAU) + TAU) % TAU / SW;
    let s = seen.get(k.id); if (!s) { s = { t: -99, trail: [] }; seen.set(k.id, s); }
    if (since < 0.08 && now - s.t > per * 0.5) { s.t = now; s.trail.push([k.x, k.y]); if (s.trail.length > 6) s.trail.shift(); }
    const al = clamp(1 - since / (per * 0.95), 0, 1);
    const ck = k.thr > 0.9 ? 'danger' : k.thr > 0.55 || k.cls === 'UNKNOWN' ? 'warn' : 'ink';
    s.trail.forEach(([tx, ty], i) => { C.fillStyle = col(ck, 0.08 + 0.3 * (i / s.trail.length)); C.fillRect(cx + tx * R - 1.5, cy + ty * R - 1.5, 3, 3); });
    if (s.t < 0) continue;
    const sx = cx + k.x * R, sy = cy + k.y * R;
    C.fillStyle = col(ck, al); C.beginPath(); C.arc(sx, sy, U * (0.22 + 0.15 * al), 0, TAU); C.fill();
    if (opt.vectors !== false) { C.strokeStyle = col(ck, 0.5); C.lineWidth = lw(0.06); C.beginPath(); C.moveTo(sx, sy); C.lineTo(sx + k.vx * R * 40, sy + k.vy * R * 40); C.stroke(); }
    const lbl = k.id, tw = measure(lbl, U * 0.66) + U * 0.5;
    C.fillStyle = col(ck, 0.3 + 0.6 * al); C.fillRect(sx + U * 0.5, sy - U * 1.4, tw, U * 1.05);
    text(lbl, sx + U * 0.75, sy - U * 0.87, U * 0.66, col('bg'), 'left', 'middle');
  }
  if (seen.size > 80) for (const id of seen.keys()) if (!st.contacts.find(k => k.id === id)) seen.delete(id);
  C.restore();
  // rings and bearing scale
  C.strokeStyle = col('ink', 0.28); C.lineWidth = lw(0.07); C.beginPath();
  for (const k of [0.25, 0.5, 0.75]) { C.moveTo(cx + R * k, cy); C.arc(cx, cy, R * k, 0, TAU); }
  C.moveTo(cx - R, cy); C.lineTo(cx + R, cy); C.moveTo(cx, cy - R); C.lineTo(cx, cy + R); C.stroke();
  C.strokeStyle = col('ink', 0.85); C.lineWidth = lw(0.12); C.beginPath(); C.arc(cx, cy, R, 0, TAU);
  for (let d = 0; d < 360; d += 5) { const q = d * DEG - Math.PI / 2, l = d % 30 ? (d % 10 ? 0.015 : 0.03) : 0.06; C.moveTo(cx + Math.cos(q) * R, cy + Math.sin(q) * R); C.lineTo(cx + Math.cos(q) * R * (1 - l), cy + Math.sin(q) * R * (1 - l)); }
  C.stroke();
  // own ship chevron
  C.fillStyle = col('hi'); C.beginPath(); C.moveTo(cx, cy - U * 0.6); C.lineTo(cx + U * 0.4, cy + U * 0.4); C.lineTo(cx, cy + U * 0.15); C.lineTo(cx - U * 0.4, cy + U * 0.4); C.fill();
  if (R > U * 7) {
    for (let d = 0; d < 360; d += 30) { const q = d * DEG - Math.PI / 2; text(String(wrapDeg(d + Math.round(st.att.hdg / 30) * 0)).padStart(3, '0'), cx + Math.cos(q) * R * 0.88, cy + Math.sin(q) * R * 0.88, U * 0.62, col('ink', 0.6), 'center', 'middle'); }
    for (const k of [0.25, 0.5, 0.75]) text(fmtNum(RADAR_KM * k, 0), cx + U * 0.3, cy - R * k + U * 0.1, U * 0.55, col('ink', 0.5), 'left', 'top');
  }
  text(`RNG ${fmtNum(RADAR_KM, 0)} KM`, r.x, r.y + r.h, U * 0.66, col('ink', 0.6), 'left', 'bottom');
  text(`${st.contacts.length} TRACKS · ${orbit ? 'TERRAIN' : 'DENSITY'}`, r.x + r.w, r.y + r.h, U * 0.66, col('ink', 0.6), 'right', 'bottom');
}
