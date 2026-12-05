// FantasyUI: boot, simulation loop, multi-window sync, rendering and controls.
import { THEMES, themeById } from './themes.js';
import { createState, step, system } from './sim/ship.js';
import { direct, command } from './sim/director.js';
import { Telemetry } from './sim/telemetry.js';
import { Sync } from './sync.js';
import { Post } from './gfx/post.js';
import { G, frame } from './gfx/draw.js';
import { STATIONS, STATION_KEYS, LAYOUTS, pickLayout } from './stations.js';
import { header, LOG } from './widgets/systems.js';
import { Sound } from './audio.js';
import { rgba, hash, clamp, wrapDeg } from './util.js';

const $ = s => document.querySelector(s);
const store = { get(k, d) { try { const v = localStorage.getItem('fui.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('fui.' + k, JSON.stringify(v)); } catch (e) {} } };

/* ---------- state ---------- */
let st = createState();
const tel = new Telemetry();
const sound = new Sound();
let station = 'bridge', TH = themeById(store.get('theme', 'phosphor'));
let quality = store.get('quality', 2), shipName = store.get('ship', 'ISV Kestrel'), layout = 'standard';
G.quality = quality;

// warm-up: run the ship for two minutes so charts and the log open mid-flight
{
  const end = Date.now(), dt = 0.1;
  for (let t = end - 300000; t < end; t += dt * 1000) { direct(st, dt); step(st, dt); tel.update(st, t); }
  LOG.push(...st.out.slice(-14)); st.out = [];
  const now = Date.now(); LOG.forEach((e, i, a) => (e.ts = now - (a.length - i) * 2300));
}
st.name = shipName;

/* ---------- sync ---------- */
const sync = new Sync({
  getState: () => st,
  setState: (s, full) => { const keepOut = st.out; st = s; st.out = keepOut; },
  getHistory: () => tel.dump(), setHistory: h => tel.load(h),
  getLog: () => LOG.slice(-60), setLog: l => { LOG.length = 0; LOG.push(...l); },
  onLog: e => { LOG.push(...e); if (LOG.length > 200) LOG.splice(0, LOG.length - 200); },
  onCmd: c => { if (c.startsWith('name:')) { st.name = c.slice(5); return; } command(st, c); },
  onPrefs: p => { if (p.theme && store.get('syncTheme', true)) setTheme(p.theme, true); },
  onRole: () => updateMenu(),
});

let last = performance.now();
setInterval(() => {
  const now = performance.now(); let dt = Math.min(5, (now - last) / 1000); last = now;
  if (sync.runsSim()) {
    while (dt > 0) { const h = Math.min(0.1, dt); direct(st, h); step(st, h); dt -= h; }
    if (st.out.length) { LOG.push(...st.out); if (LOG.length > 200) LOG.splice(0, LOG.length - 200); sync.broadcastLog(st.out); st.out = []; }
    sync.broadcastState(st);
  } else {
    // dead-reckon attitude between state packets so the HUD stays smooth
    const a = st.att; a.hdg = wrapDeg(a.hdg + a.rh * dt); a.pitch += a.rp * dt; a.roll += a.rr * dt;
  }
}, 50);

/* ---------- canvas + post ---------- */
const glc = $('#gl'), scene = document.createElement('canvas');
G.C = scene.getContext('2d');
let post = null;
function initPost() {
  if (post) return;
  try { post = new Post(glc); } catch (e) { post = null; console.warn('WebGL unavailable, rendering without CRT pass', e); }
}
initPost();
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2), cw = innerWidth, ch = innerHeight;
  layout = pickLayout(cw, ch);
  // pixel budget: big layouts (4K, ultrawide) get more so their smaller text stays sharp
  const big = layout === 'large' || layout === 'wide' || layout === 'ultra';
  const budget = quality >= 2 ? (big ? 6e6 : 4.2e6) : 2.2e6, sc = Math.min(dpr, Math.sqrt(budget / (cw * ch)));
  G.W = scene.width = glc.width = Math.round(cw * sc); G.H = scene.height = glc.height = Math.round(ch * sc);
  // unit size from the layout's design grid, but never below 8 CSS px so text stays readable on phones
  const [uw, uh] = LAYOUTS[layout].u;
  G.U = Math.max(7, 8 * sc, Math.min(G.W / uw, G.H / uh));
  if (post) post.resize(G.W, G.H);
  const raw = !post || quality === 0;
  glc.style.display = raw ? 'none' : 'block';
  if (raw && !scene.isConnected) { scene.id = 'raw'; document.body.prepend(scene); } else if (!raw && scene.isConnected) scene.remove();
}

/* ---------- render ---------- */
let fps = 60, frameCount = 0, fpsT = performance.now(), lastFrame = performance.now(), errOnce = new Set();
function render(ms) {
  const dt = Math.min(0.1, (ms - lastFrame) / 1000); lastFrame = ms;
  frameCount++; if (ms - fpsT > 1000) { fps = (frameCount * 1000) / (ms - fpsT); frameCount = 0; fpsT = ms; }
  tel.update(st, Date.now());
  Object.assign(G, { TH, st, tel, sys: system(st), now: (Date.now() / 1000) % 86400, dt, quality });
  const { C, W, H, U } = G, c = TH.c;
  C.setTransform(1, 0, 0, 1, 0, 0); C.globalAlpha = 1;
  C.fillStyle = rgba(c.bg); C.fillRect(0, 0, W, H);
  if (TH.rain) backdropNoir();
  const m = U * (1.1 + TH.fx.curve * 15), hh = U * 3.4, gap = U * 0.7;
  header(m, m * 0.55, W - m * 2, hh, STATIONS[station].name, `${sync.role === 'follower' ? 'LINKED' : sync.role === 'leader' ? 'SHIP COMPUTER' : 'STANDALONE'} · ${sync.windows} WIN · ${Math.round(fps)} FPS`);
  const L = LAYOUTS[layout], gx = m, gy = m * 0.55 + hh + gap, gw = W - m * 2, gh = H - gy - m * 0.75, cw = (gw + gap) / L.cols, rh = (gh + gap) / L.rows;
  for (const [fn, x, y, w, h, title, arg] of STATIONS[station].layouts[layout]) {
    const r = frame(gx + x * cw, gy + y * rh, w * cw - gap, h * rh - gap, title);
    try { C.save(); fn(r, arg); C.restore(); } catch (e) { C.restore(); if (!errOnce.has(fn.name)) { errOnce.add(fn.name); console.error(fn.name, e); } }
  }
  if (TH.rain) rain();
  if (post && quality > 0) {
    const fx = st.fx, sh = fx.shake * U * 0.0006;
    post.render(scene, TH.fx, { flash: fx.flash, glitch: Math.max(fx.glitch, st.rad.storm * 0.08), warp: fx.warp, sx: (Math.random() - 0.5) * sh, sy: (Math.random() - 0.5) * sh, alert: st.cond === 'red' ? 0.18 : 0, tint: c.danger.map(v => v / 255) }, dt, ms / 1000, quality);
  }
  sound.update(st, G.now, LOG.length);
  requestAnimationFrame(render);
}
function backdropNoir() {
  const { C, W, H } = G, c = TH.c;
  const g = C.createLinearGradient(0, H * 0.4, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, rgba(c.warn, 0.1)); C.fillStyle = g; C.fillRect(0, 0, W, H);
  const g2 = C.createRadialGradient(W * 0.85, -H * 0.1, 0, W * 0.85, -H * 0.1, H * 0.9); g2.addColorStop(0, rgba(c.danger, 0.13)); g2.addColorStop(1, 'rgba(0,0,0,0)'); C.fillStyle = g2; C.fillRect(0, 0, W, H);
}
function rain() {
  const { C, W, H, U, now } = G;
  C.strokeStyle = rgba(TH.c.hi, 0.05); C.lineWidth = Math.max(1, U * 0.06); C.beginPath();
  for (let i = 0; i < 240; i++) { const sp = 0.6 + hash(i + 900) * 0.8, x = (hash(i) * W + now * W * 0.02) % W, y = ((hash(i + 500) + now * sp * 1.4) % 1.2 - 0.1) * H; C.moveTo(x, y); C.lineTo(x - U * 0.5, y + U * 3); }
  C.stroke();
  // droplets clinging to the glass
  C.fillStyle = rgba(TH.c.hi, 0.07);
  for (let i = 0; i < 70; i++) { const life = (now * 0.05 + hash(i + 77)) % 1, x = hash(i * 3 + Math.floor(now * 0.05 + hash(i + 77))) * W, y = hash(i * 5 + 1) * H + life * U * 6; C.beginPath(); C.arc(x, y, U * (0.15 + hash(i) * 0.25), 0, Math.PI * 2); C.fill(); }
}

/* ---------- prefs + controls ---------- */
function setTheme(id, fromPeer) {
  TH = themeById(id); store.set('theme', TH.id); document.documentElement.dataset.theme = TH.id;
  const c = TH.c, s = document.documentElement.style;
  s.setProperty('--bg', rgba(c.bg)); s.setProperty('--panel', rgba(c.panel)); s.setProperty('--ink', rgba(c.ink)); s.setProperty('--dim', rgba(c.dim)); s.setProperty('--hi', rgba(c.hi)); s.setProperty('--warn', rgba(c.warn)); s.setProperty('--font', `"${TH.font}"`); s.setProperty('--title', `"${TH.title}"`);
  if (!fromPeer && store.get('syncTheme', true)) sync.prefs({ theme: TH.id });
  syncHash(); updateMenu();
}
function setStation(s) { station = STATIONS[s] ? s : 'bridge'; syncHash(); updateMenu(); }
function syncHash() { const h = `#${station}-${TH.id}`; if (location.hash === h) return; try { history.replaceState(null, '', h); } catch (e) { location.hash = h; } }
function parseHash() {
  const [s, t] = location.hash.slice(1).split('-');
  if (STATIONS[s]) station = s;
  if (t && THEMES.some(x => x.id === t)) TH = themeById(t);
  return !!STATIONS[s];
}
function setQuality(q) {
  quality = q; G.quality = q; store.set('quality', q);
  resize(); updateMenu();
}
const full = () => { const d = document; (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}); };
function toggleSound() { if (sound.on) sound.disable(); else sound.enable(); store.set('sound', sound.on); updateMenu(); }

const menu = $('#menu');
function openMenu(v = true) { menu.hidden = !v; document.body.classList.toggle('menu-open', v); if (v) updateMenu(); }
function updateMenu() {
  if (!menu) return;
  $('#stations').innerHTML = STATION_KEYS.map((k, i) => `<button class="st ${k === station ? 'on' : ''}" data-st="${k}"><b>${i + 1}</b><span>${STATIONS[k].name}</span><small>${STATIONS[k].blurb}</small></button>`).join('');
  $('#themes').innerHTML = THEMES.map(t => `<button class="th ${t === TH ? 'on' : ''}" data-th="${t.id}" title="${t.blurb}"><i style="background:${rgba(t.c.bg)};border-color:${rgba(t.c.dim)}"><em style="background:${rgba(t.c.ink)}"></em><em style="background:${rgba(t.c.warn)}"></em><em style="background:${rgba(t.c.danger)}"></em></i><span style="font-family:'${t.title}'">${t.name}</span></button>`).join('');
  $('#themeBlurb').textContent = TH.blurb;
  $('#q').innerHTML = ['Off', 'Lite', 'Full'].map((n, i) => `<button data-q="${i}" class="${i === quality ? 'on' : ''}">${n}</button>`).join('');
  $('#snd').textContent = sound.on ? 'On' : 'Off'; $('#snd').classList.toggle('on', sound.on);
  $('#sync').textContent = store.get('syncTheme', true) ? 'On' : 'Off'; $('#sync').classList.toggle('on', store.get('syncTheme', true));
  $('#role').textContent = sync.role === 'leader' ? `This window is running the ship. ${sync.windows - 1} other window${sync.windows === 2 ? '' : 's'} linked.` : sync.role === 'follower' ? `Linked to the ship running in another window (${sync.windows} windows).` : 'Running standalone.';
  $('#shipName').value = shipName;
}
menu.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.st) setStation(b.dataset.st);
  else if (b.dataset.th) setTheme(b.dataset.th);
  else if (b.dataset.q) setQuality(+b.dataset.q);
  else if (b.dataset.cmd) { sync.command(b.dataset.cmd); openMenu(false); }
  else if (b.id === 'snd') toggleSound();
  else if (b.id === 'sync') { store.set('syncTheme', !store.get('syncTheme', true)); updateMenu(); }
  else if (b.id === 'go') openMenu(false);
  else if (b.id === 'goFull') { openMenu(false); full(); }
  else if (b.id === 'newWin') { const next = STATION_KEYS[(STATION_KEYS.indexOf(station) + 1) % STATION_KEYS.length]; window.open(`${location.pathname}#${next}-${TH.id}`, '_blank', 'popup,width=1280,height=720'); }
});
$('#shipName').addEventListener('change', e => { shipName = e.target.value.trim().slice(0, 28) || 'ISV Kestrel'; store.set('ship', shipName); sync.command('name:' + shipName); });

addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key;
  if (k === 'Escape' || k === '?' || k === 'Enter' && !menu.hidden) { openMenu(menu.hidden); e.preventDefault(); }
  else if (k.toLowerCase() === 't') setTheme(THEMES[(THEMES.indexOf(TH) + (e.shiftKey ? THEMES.length - 1 : 1)) % THEMES.length].id);
  else if (k.toLowerCase() === 's') setStation(STATION_KEYS[(STATION_KEYS.indexOf(station) + (e.shiftKey ? STATION_KEYS.length - 1 : 1)) % STATION_KEYS.length]);
  else if (/^[1-8]$/.test(k)) setStation(STATION_KEYS[+k - 1]);
  else if (k.toLowerCase() === 'f') full();
  else if (k.toLowerCase() === 'a') sync.command('alert');
  else if (k.toLowerCase() === 'j') sync.command('jump');
  else if (k.toLowerCase() === 'm') toggleSound();
  else if (k.toLowerCase() === 'q') setQuality((quality + 2) % 3);
  else return;
  wake();
});
let idle;
function wake() { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 3500); }
addEventListener('mousemove', wake); addEventListener('pointerdown', wake);
// touch screens have no keys: a tap while the hint is showing opens the menu (when idle, the first tap just shows the hint)
document.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || !menu.hidden || document.body.classList.contains('idle') || e.target.closest('#menu,#hint')) return;
  openMenu(true);
});
addEventListener('resize', resize);
addEventListener('hashchange', () => { parseHash(); setTheme(TH.id, true); });
$('#hint').addEventListener('click', () => openMenu(true));

/* ---------- boot ---------- */
const hadStation = parseHash();
setTheme(TH.id, true);
resize(); wake();
if (!hadStation) openMenu(true); else updateMenu();
if (store.get('sound', false)) addEventListener('pointerdown', () => { if (!sound.on) { sound.enable(); updateMenu(); } }, { once: true });
document.fonts.ready.then(() => { $('#boot')?.remove(); requestAnimationFrame(render); });
window.__fui = { get st() { return st; }, tel, sync, command: c => sync.command(c), ff: sec => { for (let t = 0; t < sec; t += 0.1) { direct(st, 0.1); step(st, 0.1); } LOG.push(...st.out.slice(-12)); st.out = []; } };
