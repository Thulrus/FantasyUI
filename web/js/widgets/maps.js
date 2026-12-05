// System map, orbital ground track and the wireframe terrain scanner.
import { G, col, lw, text, clip, measure, bigNum } from '../gfx/draw.js';
import { TAU, DEG, clamp, lerp, sm, fmtNum, hash, R, f2 } from '../util.js';
import { getPlanet, planetLabel } from '../sim/galaxy.js';
import { AU } from '../sim/ship.js';
import { planetMap, heightAt } from './view.js';

/* ---------- system map: log-scaled orbits, our track, the target boxed ---------- */
export function sysmap(r) {
  const { C, st, U, sys } = G, cx = r.x + r.w * 0.5, cy = r.y + r.h * 0.52;
  const Rm = Math.min(r.w / 2, r.h / 1.24) * 0.95, sq = 0.62, t = G.now;
  const maxA = sys.planets[sys.planets.length - 1].a;
  const sc = a => (Math.log(1 + a * 4) / Math.log(1 + maxA * 4)) * Rm;
  // grid
  C.strokeStyle = col('dim', 0.45); C.lineWidth = 1; C.beginPath();
  for (let i = -8; i <= 8; i++) { C.moveTo(cx + (i * Rm) / 8, r.y); C.lineTo(cx + (i * Rm) / 8, r.y + r.h); }
  for (let i = -5; i <= 5; i++) { C.moveTo(r.x, cy + (i * Rm * sq) / 5); C.lineTo(r.x + r.w, cy + (i * Rm * sq) / 5); }
  C.stroke();
  // star
  const g = C.createRadialGradient(cx, cy, 0, cx, cy, U * 3); g.addColorStop(0, col('hi', 0.9)); g.addColorStop(1, col('ink', 0));
  C.fillStyle = g; C.beginPath(); C.arc(cx, cy, U * 3, 0, TAU); C.fill();
  C.fillStyle = col('hi'); C.beginPath(); C.arc(cx, cy, U * 0.55, 0, TAU); C.fill();
  if (sys.belt) { C.fillStyle = col('ink', 0.35); for (let i = 0; i < 160; i++) { const a = hash(i) * TAU + t * 0.004, rr = sc(sys.belt * (0.95 + hash(i + 99) * 0.1)); C.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * sq, 1.5, 1.5); } }
  C.setLineDash([2, U * 0.35]); C.strokeStyle = col('ink', 0.4); C.lineWidth = lw(0.06); C.beginPath();
  for (const p of sys.planets) { const rr = sc(p.a); C.moveTo(cx + rr, cy); C.ellipse(cx, cy, rr, rr * sq, 0, 0, TAU); }
  C.stroke(); C.setLineDash([]);
  // slow, stately orbits: inner worlds used to lap the star every few seconds and drag our track around with them
  const pos = p => { const a = p.phase + t * Math.min(0.006, 0.004 / Math.sqrt(p.period)); return [cx + Math.cos(a) * sc(p.a), cy + Math.sin(a) * sc(p.a) * sq]; };
  for (const p of sys.planets) {
    const [x, y] = pos(p), rad = U * (p.type === 'gas' ? 0.55 : 0.35), vis = st.visited.includes(p.id);
    C.fillStyle = col(vis ? 'dim' : 'ink'); C.beginPath(); C.arc(x, y, rad, 0, TAU); C.fill();
    if (p.rings) { C.strokeStyle = col('ink', 0.7); C.beginPath(); C.ellipse(x, y, rad * 2, rad * 0.6, -0.3, 0, TAU); C.stroke(); }
    text(planetLabel(sys, p), x + U * 0.7, y - U * 0.45, U * 0.62, col('ink', 0.8));
    text(`${p.a.toFixed(2)} AU`, x + U * 0.7, y + U * 0.55, U * 0.55, col('ink', 0.45));
  }
  // our transfer: from a start point to the target planet; progress from distance remaining
  const tp = getPlanet(sys, st.nav.target), [tx, ty] = pos(tp), n = st.nav;
  const near = ['approach', 'insert', 'orbit', 'depart'].includes(n.mode);
  const st0 = st.scn.data.start || (st.scn.data.start = { a: Math.atan2((ty - cy) / sq, tx - cx) + 2.2, d: n.distKm });
  const prog = near ? 1 : clamp(1 - n.distKm / Math.max(n.distKm, 4 * AU), 0, 1) ** 0.6;
  const ta = Math.atan2((ty - cy) / sq, tx - cx), ra = sc(tp.a), r0 = Math.max(sc(0.2), ra * 0.55);
  const path = [];
  for (let i = 0; i <= 60; i++) { const k = i / 60, rr = lerp(r0, ra, sm(k)), aa = lerp(ta - 1.6, ta, k); path.push([cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr * sq]); }
  const cut = Math.round(prog * 60);
  C.lineWidth = lw(0.1); C.strokeStyle = col('warn', 0.9); C.beginPath(); path.slice(0, cut + 1).forEach(([x, y], i) => (i ? C.lineTo(x, y) : C.moveTo(x, y))); C.stroke();
  C.setLineDash([U * 0.4, U * 0.4]); C.strokeStyle = col('warn', 0.45); C.beginPath(); path.slice(cut).forEach(([x, y], i) => (i ? C.lineTo(x, y) : C.moveTo(x, y))); C.stroke(); C.setLineDash([]);
  const [sx, sy] = path[Math.min(cut, 60)], dir = Math.atan2(path[Math.min(cut + 1, 60)][1] - path[Math.max(cut - 1, 0)][1], path[Math.min(cut + 1, 60)][0] - path[Math.max(cut - 1, 0)][0]);
  C.save(); C.translate(sx, sy); C.rotate(dir + Math.PI / 2); C.fillStyle = col('warn'); C.beginPath(); C.moveTo(0, -U * 0.7); C.lineTo(U * 0.45, U * 0.45); C.lineTo(-U * 0.45, U * 0.45); C.fill(); C.restore();
  const b = U * 1.3 + Math.sin(t * 3) * U * 0.15; C.strokeStyle = col('warn', 0.9); C.lineWidth = lw(0.1); C.strokeRect(tx - b, ty - b, b * 2, b * 2);
  text(st.name, sx + U * 0.8, sy + U * 1.2, U * 0.66, col('warn'));
  text(`${sys.full} · ${sys.cls} · ${fmtNum(sys.temp, 0)} K`, r.x, r.y + U * 0.2, U * 0.7, col('ink', 0.75), 'left', 'top');
  text(`${sys.planets.length} BODIES · ${st.visited.length} SURVEYED`, r.x, r.y + U * 1.3, U * 0.6, col('ink', 0.5), 'left', 'top');
  text(`TARGET ${planetLabel(sys, tp)}`, r.x, r.y + r.h, U * 0.68, col('warn', 0.85), 'left', 'bottom');
  text(near ? n.mode.toUpperCase() : `${(n.distKm / AU).toFixed(4)} AU · ETA ${G.tel.str('eta')}`, r.x + r.w, r.y + r.h, U * 0.68, col('ink', 0.75), 'right', 'bottom');
}

/* ---------- ground track: equirectangular dot map, sinusoidal track, swath coverage ---------- */
const trackMem = { seed: 0, pts: [] };
export function groundtrack(r) {
  const { C, st, U, sys } = G, n = st.nav, pl = getPlanet(sys, n.target), map = planetMap(pl);
  const mh = Math.min(r.h - U * 1.6, r.w / 2), mw = mh * 2, mx = r.x + (r.w - mw) / 2, my = r.y;
  const step = Math.max(3, mw / 120);
  for (let y = my + step / 2; y < my + mh; y += step) for (let x = mx + step / 2; x < mx + mw; x += step) {
    const lon = ((x - mx) / mw) * TAU - Math.PI, lat = (0.5 - (y - my) / mh) * Math.PI, h = heightAt(map, lon, lat);
    if (h > pl.sea) { const k = clamp(0.3 + (h - pl.sea) * 1.1, 0, 1), s = step * 0.5; C.fillStyle = col(h > 0.55 ? 'hi' : 'ink', k * 0.8); C.fillRect(x - s / 2, y - s / 2, s, s); }
    else if ((Math.floor(x / step) + Math.floor(y / step)) % 3 === 0) { C.fillStyle = col('alt', 0.2); C.fillRect(x - 0.75, y - 0.75, 1.5, 1.5); }
  }
  C.strokeStyle = col('dim', 0.8); C.lineWidth = 1; C.beginPath();
  for (let i = 0; i <= 12; i++) { const x = mx + (i * mw) / 12; C.moveTo(x, my); C.lineTo(x, my + mh); }
  for (let i = 0; i <= 6; i++) { const y = my + (i * mh) / 6; C.moveTo(mx, y); C.lineTo(mx + mw, y); }
  C.stroke();
  const P = (lon, lat) => [mx + ((lon + Math.PI) / TAU) * mw, my + (0.5 - lat / Math.PI) * mh];
  if (n.mode === 'orbit') {
    if (trackMem.seed !== pl.seed) { trackMem.seed = pl.seed; trackMem.pts = []; }
    const o = n.orb;
    if (!trackMem.pts.length || Math.abs(trackMem.pts[trackMem.pts.length - 1][0] - o.lon) > 0.01) { trackMem.pts.push([o.lon, o.lat]); if (trackMem.pts.length > 900) trackMem.pts.shift(); }
    // past track + swath
    C.strokeStyle = col('alt', 0.18); C.lineWidth = Math.max(2, mh * 0.06); C.beginPath();
    let pv = null; for (const [lo, la] of trackMem.pts) { const p = P(lo, la); if (pv && Math.abs(p[0] - pv[0]) < mw / 2) C.lineTo(p[0], p[1]); else C.moveTo(p[0], p[1]); pv = p; }
    C.stroke(); C.strokeStyle = col('warn', 0.9); C.lineWidth = lw(0.1); C.stroke();
    // predicted track: one revolution ahead
    C.setLineDash([U * 0.25, U * 0.3]); C.strokeStyle = col('warn', 0.45); C.beginPath(); pv = null;
    for (let i = 0; i < 200; i++) { const u = o.M + 0.3 + (i / 200) * TAU, la = Math.asin(Math.sin(o.inc) * Math.sin(u)), lo = ((Math.atan2(Math.cos(o.inc) * Math.sin(u), Math.cos(u)) + o.lon0 - st.t * 0.004 - (i / 200) * 0.05) % TAU + TAU) % TAU - Math.PI; const p = P(lo, la); if (pv && Math.abs(p[0] - pv[0]) < mw / 2) C.lineTo(p[0], p[1]); else C.moveTo(p[0], p[1]); pv = p; }
    C.stroke(); C.setLineDash([]);
    const [sx, sy] = P(o.lon, o.lat);
    C.strokeStyle = col('hi'); C.beginPath(); C.arc(sx, sy, U * 0.5 + Math.sin(G.now * 4) * U * 0.15, 0, TAU); C.stroke();
    C.fillStyle = col('hi'); C.fillRect(sx - 2, sy - 2, 4, 4);
    text(`${(o.lat / DEG).toFixed(2)}° ${(o.lon / DEG).toFixed(2)}°`, sx + U * 0.8, sy - U * 0.5, U * 0.6, col('hi'));
  } else text('NO ORBIT · REFERENCE MAP', mx + mw / 2, my + mh / 2, U * 0.9, col('ink', 0.6), 'center', 'middle');
  const by = r.y + r.h;
  text(planetLabel(sys, pl), r.x, by, U * 0.68, col('ink', 0.85), 'left', 'bottom');
  text(n.mode === 'orbit' ? `ALT ${G.tel.str('alt')} KM · INC ${(n.orb.inc / DEG).toFixed(1)}° · COV ${G.tel.str('cov')}%` : `${pl.type} · ${pl.atm}`, r.x + r.w, by, U * 0.62, col('ink', 0.6), 'right', 'bottom');
}

/* ---------- terrain scanner: perspective wireframe of the ground under the ship ---------- */
export function terrain(r) {
  const { C, st, U, sys } = G, n = st.nav, pl = getPlanet(sys, n.target), map = planetMap(pl);
  clip(r);
  const orbit = n.mode === 'orbit', rows = G.quality > 1 ? 34 : 22, cols = 48;
  const lon0 = orbit ? n.orb.lon : G.now * 0.01, lat0 = orbit ? n.orb.lat : 0.3;
  const scroll = orbit ? 0 : (G.now * 0.4) % 1;
  const hz = r.y + r.h * 0.22, base = r.y + r.h, cx = r.x + r.w / 2;
  // sky gradient line
  C.strokeStyle = col('dim', 0.9); C.lineWidth = lw(0.06); C.beginPath(); C.moveTo(r.x, hz); C.lineTo(r.x + r.w, hz); C.stroke();
  const amp = r.h * 0.42;
  const pt = (i, j) => {
    const z = (j + scroll) / rows, depth = 1 / (0.12 + (1 - z) * 2.2); // far rows small
    const xw = (i / cols - 0.5) * 2;
    const lon = lon0 + xw * 0.18, lat = lat0 + (1 - z) * 0.35;
    let h = heightAt(map, lon, lat) + f2(lon * 60, lat * 60, 4) * 0.07; h = Math.max(h, pl.sea);
    const sy = lerp(hz, base, Math.pow(z, 1.8)), sx = cx + xw * r.w * (0.12 + 0.9 * Math.pow(z, 1.8));
    return [sx, sy - (h - pl.sea) * amp * (0.2 + 0.8 * Math.pow(z, 1.8)), h];
  };
  const grid = [];
  for (let j = 0; j <= rows; j++) { const row = []; for (let i = 0; i <= cols; i++) row.push(pt(i, j)); grid.push(row); }
  // draw back to front with fill to hide lines behind ridges
  for (let j = 0; j <= rows; j++) {
    const row = grid[j], z = j / rows;
    C.beginPath(); row.forEach(([x, y], i) => (i ? C.lineTo(x, y) : C.moveTo(x, y)));
    C.lineTo(r.x + r.w, base); C.lineTo(r.x, base); C.closePath(); C.fillStyle = col('panel', 1); C.fill();
    C.beginPath(); row.forEach(([x, y], i) => (i ? C.lineTo(x, y) : C.moveTo(x, y)));
    C.strokeStyle = col(j % 4 === 0 ? 'hi' : 'ink', 0.2 + z * 0.75); C.lineWidth = lw(0.05 + z * 0.06); C.stroke();
    if (j > 0) { C.beginPath(); for (let i = 0; i <= cols; i += 2) { C.moveTo(grid[j - 1][i][0], grid[j - 1][i][1]); C.lineTo(row[i][0], row[i][1]); } C.strokeStyle = col('ink', 0.1 + z * 0.35); C.stroke(); }
  }
  // scan beam
  const sb = (G.now * 0.5) % 1, by = lerp(hz, base, Math.pow(sb, 1.8));
  const g = C.createLinearGradient(0, by - U * 2, 0, by + U * 0.3); g.addColorStop(0, col('alt', 0)); g.addColorStop(1, col('alt', 0.35));
  C.fillStyle = g; C.fillRect(r.x, by - U * 2, r.w, U * 2.3);
  C.restore();
  const mid = grid[Math.floor(rows * 0.8)][cols / 2][2];
  text(`ELEV ${fmtNum((mid - pl.sea) * 8400, 0)} M`, r.x + U * 0.3, r.y + U * 0.3, U * 0.75, col('hi'), 'left', 'top');
  text(orbit ? `SWATH ${fmtNum(st.nav.alt * 0.6, 0)} KM · SECTOR ${st.survey.sector}` : 'SIMULATION · NO SURFACE LOCK', r.x + r.w - U * 0.3, r.y + U * 0.3, U * 0.62, col('ink', 0.7), 'right', 'top');
  if (!orbit) text('AWAITING ORBIT', r.x + r.w / 2, r.y + r.h * 0.12, U * 0.9, col('warn', 0.7 + 0.3 * Math.sin(G.now * 3)), 'center', 'middle');
}
