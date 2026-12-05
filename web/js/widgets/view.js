// Forward viewscreen.
import { G, col, lw, text, clip, corners, blink, measure, bigNum } from '../gfx/draw.js';
import { TAU, DEG, clamp, hash, R, wrapDeg, angDiff, f2, sm, rgba, fmtNum } from '../util.js';
import { getPlanet, surface, planetLabel } from '../sim/galaxy.js';

/* ---------- planet height maps (cached per planet) ---------- */
const MAPW = 256, MAPH = 128, maps = new Map();
export function planetMap(p) {
  let m = maps.get(p.seed);
  if (!m) {
    m = new Float32Array(MAPW * MAPH);
    for (let j = 0; j < MAPH; j++) { const lat = (0.5 - (j + 0.5) / MAPH) * Math.PI; for (let i = 0; i < MAPW; i++) m[j * MAPW + i] = surface(p, (i / MAPW) * TAU, lat); }
    maps.set(p.seed, m); if (maps.size > 12) maps.delete(maps.keys().next().value);
  }
  return m;
}
export function heightAt(m, lon, lat) {
  const i = Math.floor((((lon / TAU) % 1) + 1) % 1 * MAPW) % MAPW, j = clamp(Math.floor((0.5 - lat / Math.PI) * MAPH), 0, MAPH - 1);
  return m[j * MAPW + i];
}

/* ---------- star catalogue: fixed directions in the system frame ---------- */
const CAT = Array.from({ length: 1400 }, (_, i) => {
  const az = hash(i * 3 + 11) * 360, el = Math.asin(hash(i * 3 + 12) * 2 - 1) / DEG, m = Math.pow(hash(i * 3 + 13), 3.2);
  return { az, el, m, tw: hash(i * 7 + 5) * TAU };
});
const dust = Array.from({ length: 160 }, () => ({ x: R.range(-1, 1), y: R.range(-1, 1), z: R.range(0.05, 1) }));
let neb = null, nebT = -1, nebSeed = 0;

export function viewscreen(r) {
  const { C, st, U, sys } = G, c = G.TH.c, a = st.att, n = st.nav;
  clip(r);
  const fov = 70, cx = r.x + r.w / 2, cy = r.y + r.h / 2, pxDeg = r.w / fov;
  const proj = (az, el) => {
    // relative to heading/pitch, small-angle gnomonic-ish projection
    const dx = angDiff(a.hdg, az), dy = el - a.pitch;
    const rr = a.roll * DEG, x = dx * pxDeg, y = -dy * pxDeg;
    return [cx + x * Math.cos(rr) - y * Math.sin(rr), cy + x * Math.sin(rr) + y * Math.cos(rr), dx, dy];
  };
  // nebula / ion storm clouds
  const nebA = st.env.nebula;
  if (nebA > 0.02 && G.quality > 0) {
    if (!neb) { neb = document.createElement('canvas'); neb.width = 160; neb.height = 90; }
    if (G.now - nebT > 0.2) {
      nebT = G.now; const nc = neb.getContext('2d'), img = nc.createImageData(160, 90), ink = c.alt, ink2 = c.ink;
      const ox = a.hdg / 30, oy = a.pitch / 30, t = G.now * 0.03;
      for (let j = 0; j < 90; j++) for (let i = 0; i < 160; i++) {
        const v = f2(i / 40 + ox + t, j / 40 - oy, 5), w = f2(i / 22 - t, j / 22 + ox, 9);
        const k = clamp((v + 0.15) * 1.6, 0, 1) ** 2, q = (j * 160 + i) * 4, m = clamp(w * 0.5 + 0.5, 0, 1);
        img.data[q] = ink[0] * (1 - m) + ink2[0] * m; img.data[q + 1] = ink[1] * (1 - m) + ink2[1] * m; img.data[q + 2] = ink[2] * (1 - m) + ink2[2] * m; img.data[q + 3] = k * 255;
      }
      nc.putImageData(img, 0, 0);
    }
    C.globalAlpha = nebA * 0.32; C.imageSmoothingEnabled = true; C.drawImage(neb, r.x, r.y, r.w, r.h); C.globalAlpha = 1;
    if (st.env.storm > 0.5 && hash(Math.floor(G.now * 3) + nebSeed) > 0.93) bolt(r);
  }
  // catalogue stars
  const warp = st.fx.warp, inJump = st.ftl.state === 'jump';
  for (const s of CAT) {
    const [x, y, dx, dy] = proj(s.az, s.el);
    if (Math.abs(dx) > fov / 2 + 2 || x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) continue;
    const br = 0.25 + s.m * 0.75 + Math.sin(G.now * 3 + s.tw) * 0.08 * s.m;
    const sz = Math.max(1, U * (0.06 + s.m * 0.18));
    if (warp > 0.02) {
      const ex = (x - cx) * warp * 0.6, ey = (y - cy) * warp * 0.6;
      C.strokeStyle = col(s.m > 0.6 ? 'hi' : 'ink', br); C.lineWidth = sz; C.beginPath(); C.moveTo(x - ex * 0.2, y - ey * 0.2); C.lineTo(x + ex, y + ey); C.stroke();
    } else { C.fillStyle = col(s.m > 0.7 ? 'hi' : 'ink', br); C.fillRect(x - sz / 2, y - sz / 2, sz, sz); }
  }
  // system star
  if (!inJump) {
    const [sx, sy, sdx] = proj(140, 4);
    if (Math.abs(sdx) < fov / 2 + 10) {
      const rad = U * (0.5 + Math.min(2.5, Math.sqrt(sys.lum) / Math.max(0.3, n.refStarAU)) * 0.6);
      const g = C.createRadialGradient(sx, sy, 0, sx, sy, rad * 6); g.addColorStop(0, col('hi', 0.9)); g.addColorStop(0.15, col('ink', 0.35)); g.addColorStop(1, col('ink', 0));
      C.fillStyle = g; C.beginPath(); C.arc(sx, sy, rad * 6, 0, TAU); C.fill();
      C.fillStyle = col('hi'); C.beginPath(); C.arc(sx, sy, rad, 0, TAU); C.fill();
      C.strokeStyle = col('hi', 0.35); C.lineWidth = lw(0.06); C.beginPath();
      for (let i = 0; i < 4; i++) { const q = i * Math.PI / 4 + 0.3; C.moveTo(sx - Math.cos(q) * rad * 9, sy - Math.sin(q) * rad * 9); C.lineTo(sx + Math.cos(q) * rad * 9, sy + Math.sin(q) * rad * 9); }
      C.stroke();
    }
  }
  // dust: local streaks for a sense of speed
  // Near a planet (approach, insertion, orbit, departure, or one receding after an aborted survey) the
  // view should hold almost still: the dust slows to a slow drift and thins out, so nothing zooms past.
  const nearP = inJump ? 0 : ['approach', 'insert', 'orbit', 'depart'].includes(n.mode) ? 1 : clamp(st.env.planet * 1.5, 0, 1);
  const spFree = inJump ? 3 : 0.08 + Math.min(0.5, n.speed / 250), spNear = n.mode === 'orbit' ? 0.006 : 0.015;
  const sp = spFree + (spNear - spFree) * nearP, dustA = 1 - 0.7 * nearP;
  C.lineCap = 'round';
  for (const d of dust) {
    d.z -= sp * G.dt;
    d.x -= a.rh * DEG * G.dt * 1.5; d.y += a.rp * DEG * G.dt * 1.5;
    if (d.z < 0.04 || Math.abs(d.x) > 1.2 || Math.abs(d.y) > 1.2) { d.x = R.range(-1, 1); d.y = R.range(-1, 1); d.z = 1; }
    const f = r.w * 0.18, x1 = cx + (d.x / d.z) * f, y1 = cy + (d.y / d.z) * f, z0 = Math.min(1, d.z + sp * 0.06), x0 = cx + (d.x / z0) * f, y0 = cy + (d.y / z0) * f;
    if (x1 < r.x || x1 > r.x + r.w || y1 < r.y || y1 > r.y + r.h) { d.z = 0; continue; }
    C.strokeStyle = col('ink', clamp((1 - d.z) * 0.9, 0, 0.8) * dustA); C.lineWidth = Math.max(1, U * 0.1 * (1.1 - d.z));
    C.beginPath(); C.moveTo(x0, y0); C.lineTo(x1 + 0.01, y1); C.stroke();
  }
  // jump tunnel
  if (warp > 0.05) {
    C.strokeStyle = col('alt', 0.5 * warp); C.lineWidth = lw(0.1);
    for (let i = 0; i < 9; i++) { const k = ((G.now * 1.8 + i / 9) % 1), rr = Math.pow(k, 2.2) * r.w * 0.8; C.beginPath(); C.ellipse(cx, cy, rr, rr * 0.62, 0, 0, TAU); C.stroke(); }
  }
  // planet
  const pl = getPlanet(sys, n.target);
  const pv = ['approach', 'insert', 'orbit', 'depart'].includes(n.mode) || st.env.planet > 0.01;
  if (pv && !inJump) planet(r, pl, cx, cy);
  // contacts of interest in the forward cone
  for (const k of st.contacts) {
    if (k.cls !== 'UNKNOWN' && k.cls !== 'FREIGHTER') continue;
    const az = Math.atan2(k.x, -k.y) / DEG, rng = Math.hypot(k.x, k.y) * 4000;
    if (Math.abs(az) > fov / 2 - 3) continue;
    const kx = cx + az * pxDeg, ky = cy - (8 + 6 * Math.sin(G.now * 0.2)) * pxDeg * (1 - rng / 6000);
    const hostile = k.thr > 0.9, ck = hostile ? 'danger' : k.cls === 'UNKNOWN' ? 'warn' : 'ink', on = !hostile || blink(3);
    const b = U * (1.1 + 1.4 * (1 - rng / 4000));
    C.lineWidth = lw(0.12); corners(kx - b, ky - b, b * 2, b * 2, b * 0.5, ck, on ? 1 : 0.35);
    glyph(kx, ky, b * 0.55, ck, hostile);
    text(`${k.id}  ${k.cls}`, kx + b + U * 0.5, ky - U * 0.3, U * 0.78, col(ck, on ? 1 : 0.5));
    text(`RNG ${fmtNum(rng, 0)} KM`, kx + b + U * 0.5, ky + U * 0.8, U * 0.66, col(ck, 0.75));
    if (hostile) { C.strokeStyle = col('danger', 0.6); C.setLineDash([U * 0.3, U * 0.3]); C.beginPath(); C.arc(kx, ky, b * 1.8 + Math.sin(G.now * 6) * U * 0.2, 0, TAU); C.stroke(); C.setLineDash([]); }
  }
  // shield hex flash
  if (st.fx.hit > 0.05) hexes(r, st.fx.hit);
  hud(r, cx, cy, pxDeg, fov);
  C.restore();
}

function glyph(x, y, s, ck, hostile) {
  const C = G.C, t = G.now * 0.6; C.strokeStyle = col(ck, 0.9); C.lineWidth = lw(0.07); C.beginPath();
  // spinning wireframe tetra/hull silhouette
  const P = hostile ? [[1, 0, 0], [-0.6, 0.5, 0.3], [-0.6, -0.5, 0.3], [-0.4, 0, -0.5]] : [[1, 0.2, 0], [1, -0.2, 0], [-1, 0.3, 0.2], [-1, -0.3, 0.2], [-1, 0, -0.3]];
  const E = hostile ? [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3], [3, 1]] : [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 4], [0, 4], [1, 4]];
  const pr = ([px, py, pz]) => { const ca = Math.cos(t), sa = Math.sin(t), X = px * ca - pz * sa, Z = px * sa + pz * ca; return [x + X * s, y + (py * 0.9 + Z * 0.35) * s]; };
  for (const [i, j] of E) { const a = pr(P[i]), b = pr(P[j]); C.moveTo(a[0], a[1]); C.lineTo(b[0], b[1]); }
  C.stroke();
}

function bolt(r) {
  const C = G.C; let x = r.x + hash(Math.floor(G.now * 3)) * r.w, y = r.y;
  C.strokeStyle = col('hi', 0.6); C.lineWidth = lw(0.1); C.beginPath(); C.moveTo(x, y);
  for (let i = 0; i < 9; i++) { x += (R() - 0.5) * G.U * 4; y += r.h / 14; C.lineTo(x, y); }
  C.stroke();
}

function hexes(r, k) {
  const C = G.C, s = G.U * 2.2, h = s * Math.sqrt(3) / 2;
  C.strokeStyle = col('alt', 0.35 * k); C.lineWidth = lw(0.07); C.beginPath();
  for (let j = 0; j * h < r.h + h; j++) for (let i = 0; i * s * 1.5 < r.w + s; i++) {
    const x = r.x + i * s * 1.5, y = r.y + j * h * 2 + (i % 2) * h;
    for (let q = 0; q < 6; q++) { const a0 = q * Math.PI / 3, a1 = a0 + Math.PI / 3; C.moveTo(x + Math.cos(a0) * s * 0.95, y + Math.sin(a0) * s * 0.95); C.lineTo(x + Math.cos(a1) * s * 0.95, y + Math.sin(a1) * s * 0.95); }
  }
  C.stroke();
}

function planet(r, pl, cx, cy) {
  const { C, st, U } = G, n = st.nav, map = planetMap(pl);
  // apparent size from altitude; in orbit the planet fills the lower view as a horizon
  const alt = n.mode === 'cruise' ? 30000 * (1 - st.env.planet) + 2000 : Math.max(200, n.alt);
  const ang = Math.asin(clamp(pl.radius / (pl.radius + alt), 0, 0.999));
  let Rs = (Math.tan(ang) / Math.tan(35 * DEG)) * (r.w / 2);
  Rs = Math.min(Rs, r.w * 1.6);
  const vis = n.mode === 'cruise' || n.mode === 'depart' ? st.env.planet : 1;
  const orbitView = n.mode === 'orbit' || n.mode === 'insert';
  // once the disc outgrows the view it becomes a horizon below the boresight
  const big = Math.max(0, Rs - r.h * 0.38), px = cx + r.w * 0.12 * clamp(1 - big / (r.h * 0.3), 0, 1), py = cy + r.h * 0.04 + big + (orbitView ? r.h * 0.05 : 0);
  const lon0 = orbitView ? n.orb.lon : G.now * 0.03 + pl.seed, lat0 = orbitView ? n.orb.lat - 0.9 : 0.25;
  C.globalAlpha = vis;
  // atmosphere limb
  if (!/none/.test(pl.atm)) {
    const Ra = Rs + Math.min(Rs * 0.08, r.h * 0.1), g = C.createRadialGradient(px, py, Rs * 0.99, px, py, Ra); g.addColorStop(0, col('alt', 0.45)); g.addColorStop(0.35, col('alt', 0.16)); g.addColorStop(1, col('alt', 0));
    C.fillStyle = g; C.beginPath(); C.arc(px, py, Ra, 0, TAU); C.fill();
  }
  // the disc occludes the atmosphere glow behind it (a radial gradient also floods inside its inner stop)
  C.fillStyle = col('bg'); C.beginPath(); C.arc(px, py, Rs, 0, TAU); C.fill();
  // dot-matrix surface, orthographic about (lon0, lat0), lit from the system star direction
  const step = Math.max(3, U * (G.quality > 1 ? 0.62 : 0.9)), sl = Math.sin(lat0), cl = Math.cos(lat0);
  const L = [0.78, 0.42, 0.3], sea = pl.sea;
  // big bright horizons swamp heavy-bloom themes: thin the light as the disc fills the view
  const dim = clamp(1.35 - G.TH.fx.bloom * 0.3, 0.75, 1) * (1 - 0.2 * clamp(big / (r.h * 0.5), 0, 1));
  const x0 = Math.max(r.x, px - Rs), x1 = Math.min(r.x + r.w, px + Rs), y0 = Math.max(r.y, py - Rs), y1 = Math.min(r.y + r.h, py + Rs);
  for (let y = y0 + (((py - y0) % step) + step) % step; y < y1; y += step) {
    for (let x = x0 + (((px - x0) % step) + step) % step; x < x1; x += step) {
      const u = (x - px) / Rs, v = -(y - py) / Rs, q = u * u + v * v; if (q > 1) continue;
      const z = Math.sqrt(1 - q);
      const lat = Math.asin(v * cl + z * sl), lon = lon0 + Math.atan2(u, z * cl - v * sl);
      const hgt = heightAt(map, lon, lat), lit = clamp((u * L[0] + v * L[1] + z * L[2]) * 1.4 + 0.15, 0, 1);
      const land = hgt > sea, k = land ? 0.35 + (hgt - sea) * 0.9 : 0.12 + (hgt + 1) * 0.08;
      const a = lit * k * (0.5 + 0.5 * z) * 0.75 * dim;
      if (a < 0.03) continue;
      if (!land && ((x / step + y / step) | 0) % 2) continue;
      const s = Math.max(1, step * (land ? 0.42 : 0.2) * (0.6 + 0.4 * z));
      C.fillStyle = col(land ? (hgt > 0.55 ? 'hi' : 'ink') : 'alt', clamp(a * (land ? 1.4 : 0.7), 0, 1)); C.fillRect(x - s / 2, y - s / 2, s, s);
    }
  }
  // graticule
  C.strokeStyle = col('ink', 0.18); C.lineWidth = lw(0.05); C.beginPath();
  const pt = (lat, lon) => { const cL = Math.cos(lat), dl = lon - lon0, X = cL * Math.sin(dl), Y = Math.sin(lat) * cl - cL * sl * Math.cos(dl), Z = Math.sin(lat) * sl + cL * cl * Math.cos(dl); return Z > 0 ? [px + X * Rs, py - Y * Rs] : null; };
  for (let la = -60; la <= 60; la += 30) { let pv = null; for (let lo = 0; lo <= 360; lo += 6) { const p = pt(la * DEG, lo * DEG); if (p && pv) { C.moveTo(pv[0], pv[1]); C.lineTo(p[0], p[1]); } pv = p; } }
  for (let lo = 0; lo < 360; lo += 30) { let pv = null; for (let la = -90; la <= 90; la += 6) { const p = pt(la * DEG, lo * DEG); if (p && pv) { C.moveTo(pv[0], pv[1]); C.lineTo(p[0], p[1]); } pv = p; } }
  C.stroke();
  C.strokeStyle = col('ink', 0.8); C.lineWidth = lw(0.12); C.beginPath(); C.arc(px, py, Rs, 0, TAU); C.stroke();
  C.globalAlpha = 1;
  if (!orbitView) {
    const lx = Math.min(px + Rs * 0.78, r.x + r.w - U * 12), ly = Math.max(r.y + U * 4, py - Rs * 0.8);
    text(planetLabel(G.sys, pl), lx, ly, U * 0.85, col('ink', 0.9 * vis));
    text(`${pl.type} · r ${fmtNum(pl.radius, 0)} km`, lx, ly + U * 1.1, U * 0.68, col('ink', 0.6 * vis));
    text(`alt ${fmtNum(alt, 0)} km`, lx, ly + U * 2.1, U * 0.68, col('ink', 0.6 * vis));
  }
}

function hud(r, cx, cy, pxDeg, fov) {
  const { C, st, U, tel } = G, a = st.att;
  const ink = col('ink', 0.78);
  C.strokeStyle = ink; C.lineWidth = lw(0.08); C.beginPath();
  // heading tape
  const tw = r.w * 0.5, tx = cx - tw / 2, ty = r.y + U * 1.2;
  for (let d = Math.ceil((a.hdg - 30) / 5) * 5; d <= a.hdg + 30; d += 5) {
    const x = tx + ((d - a.hdg + 30) / 60) * tw, big = d % 15 === 0;
    C.moveTo(x, ty); C.lineTo(x, ty + U * (big ? 0.7 : 0.35));
  }
  C.moveTo(cx - U * 0.45, ty - U * 0.55); C.lineTo(cx, ty - U * 0.05); C.lineTo(cx + U * 0.45, ty - U * 0.55);
  // boresight
  const rr = U * 1.1;
  C.moveTo(cx + rr, cy); C.arc(cx, cy, rr, 0, TAU);
  C.moveTo(cx - rr * 2.8, cy); C.lineTo(cx - rr * 1.4, cy); C.moveTo(cx + rr * 1.4, cy); C.lineTo(cx + rr * 2.8, cy); C.moveTo(cx, cy - rr * 1.4); C.lineTo(cx, cy - rr * 2);
  C.stroke();
  for (let d = Math.ceil((a.hdg - 30) / 15) * 15; d <= a.hdg + 30; d += 15) text(String(wrapDeg(d)).padStart(3, '0'), tx + ((d - a.hdg + 30) / 60) * tw, ty + U * 1.65, U * 0.68, ink, 'center');
  text(G.tel.str('hdg', 1), cx, ty - U * 0.75, U * 0.75, col('hi'), 'center');
  // pitch ladder, rotated by roll
  C.save(); C.translate(cx, cy); C.rotate(-a.roll * DEG); C.beginPath();
  for (let p = Math.ceil((a.pitch - 20) / 5) * 5; p <= a.pitch + 20; p += 5) {
    if (p === 0) continue;
    const y = (a.pitch - p) * pxDeg, w1 = r.w * 0.1, w0 = r.w * 0.045;
    if (Math.abs(y) > r.h * 0.38) continue;
    if (p < 0) C.setLineDash([U * 0.3, U * 0.25]); else C.setLineDash([]);
    C.moveTo(-w1, y); C.lineTo(-w0, y); C.lineTo(-w0, y + (p > 0 ? U * 0.4 : -U * 0.4)); C.moveTo(w1, y); C.lineTo(w0, y); C.lineTo(w0, y + (p > 0 ? U * 0.4 : -U * 0.4));
    C.stroke(); C.beginPath();
    text(String(Math.abs(p)), -w1 - U * 0.5, y, U * 0.62, ink, 'right', 'middle'); text(String(Math.abs(p)), w1 + U * 0.5, y, U * 0.62, ink, 'left', 'middle');
  }
  C.setLineDash([]); C.restore();
  // roll scale
  C.beginPath(); const R0 = r.h * 0.4;
  for (const d of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) { const q = (d - 90) * DEG; C.moveTo(cx + Math.cos(q) * R0, cy + Math.sin(q) * R0); C.lineTo(cx + Math.cos(q) * (R0 - U * (d % 30 ? 0.4 : 0.8)), cy + Math.sin(q) * (R0 - U * (d % 30 ? 0.4 : 0.8))); }
  const q = (-a.roll - 90) * DEG; C.moveTo(cx + Math.cos(q) * (R0 - U), cy + Math.sin(q) * (R0 - U)); C.lineTo(cx + Math.cos(q - 0.03) * (R0 - U * 1.8), cy + Math.sin(q - 0.03) * (R0 - U * 1.8)); C.lineTo(cx + Math.cos(q + 0.03) * (R0 - U * 1.8), cy + Math.sin(q + 0.03) * (R0 - U * 1.8)); C.closePath();
  C.stroke();
  // velocity vector marker (offset by slew rate)
  const vx = cx - a.rh * pxDeg * 12, vy = cy + a.rp * pxDeg * 12;
  C.strokeStyle = col('alt', 0.9); C.beginPath(); C.arc(vx, vy, U * 0.45, 0, TAU); C.moveTo(vx - U * 1.1, vy); C.lineTo(vx - U * 0.45, vy); C.moveTo(vx + U * 0.45, vy); C.lineTo(vx + U * 1.1, vy); C.moveTo(vx, vy - U * 0.45); C.lineTo(vx, vy - U * 0.9); C.stroke();
  // corner data blocks
  const n = st.nav, ref = ['approach', 'insert', 'orbit', 'depart'].includes(n.mode) ? 'REL ' + planetLabel(G.sys, getPlanet(G.sys, n.target)) : 'HELIO';
  const lx = r.x + U * 0.4, by = r.y + r.h - U * 0.6;
  text(`VEL ${tel.str('speed')} KM/S  ${ref}`, lx, by, U * 0.8, col('ink', 0.9));
  text(n.mode === 'cruise' ? `RNG ${tel.str('dist')} KM  ETA ${tel.str('eta')}` : `ALT ${tel.str('alt')} KM`, lx, by - U * 1.2, U * 0.8, col('ink', 0.75));
  text(st.mode, lx, by - U * 2.4, U * 0.8, col(st.cond === 'red' ? 'danger' : st.cond === 'yellow' ? 'warn' : 'ink', 0.9));
  const rx = r.x + r.w - U * 0.4;
  text(`THR ${tel.str('thrust', 0)} KN`, rx, by, U * 0.8, col(st.eng.thrust > 1 ? 'hi' : 'ink', 0.9), 'right');
  text(`${tel.str('gload')} G`, rx, by - U * 1.2, U * 0.8, col('ink', 0.75), 'right');
  text(`SHLD ${tel.str('shield', 0)}%`, rx, by - U * 2.4, U * 0.8, col(tel.status('shield') ? 'warn' : 'ink', 0.75), 'right');
  // countdown
  if (st.countdown) {
    const left = Math.max(0, st.countdown.at - st.t);
    text(st.countdown.label, cx, cy - r.h * 0.22, U * 1, col('warn'), 'center');
    bigNum('vc', `T-${left.toFixed(1).padStart(4, '0')}`.replace('T', '-').slice(1), cx, cy - r.h * 0.22 + U * 3.2, U * 2.6, 'warn', 'center');
  }
  if (st.cond === 'red' && blink(1.2)) { C.strokeStyle = col('danger', 0.8); C.lineWidth = lw(0.25); C.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4); }
}
