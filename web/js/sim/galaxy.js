// Procedural star systems: catalogue names, star class, planets with physical parameters and surface maps.
import { rng, f2, TAU, clamp } from '../util.js';

const SYL_A = ['Ka', 'Ve', 'Or', 'Tal', 'Mer', 'Is', 'Dra', 'Ny', 'Sel', 'Cor', 'Ash', 'Ul', 'Pra', 'Ke', 'Thes', 'Ro', 'Va', 'Ery', 'Zan', 'Hal'];
const SYL_B = ['ren', 'dis', 'tha', 'mos', 'vik', 'lune', 'karn', 'sa', 'dor', 'phae', 'rix', 'tel', 'gon', 'via', 'nesh', 'quor', 'mir', 'bel'];
const CATS = ['HD', 'GJ', 'HIP', 'TYC', 'KOI', 'LHS', 'WISE'];
const CLASSES = [
  { c: 'M', t: [2600, 3800], l: [0.002, 0.08], w: 0.38 },
  { c: 'K', t: [3900, 5200], l: [0.1, 0.6], w: 0.26 },
  { c: 'G', t: [5300, 6000], l: [0.6, 1.5], w: 0.2 },
  { c: 'F', t: [6000, 7400], l: [1.5, 5], w: 0.12 },
  { c: 'A', t: [7500, 9800], l: [5, 25], w: 0.04 },
];
const PTYPES = {
  rocky: { r: [2400, 7000], dens: 5.2, atm: ['none', 'trace CO2', 'thin N2/CO2', 'N2/O2'], comp: { Si: 28, O: 30, Fe: 18, Mg: 12, Al: 5, Ca: 4, S: 3 } },
  lava: { r: [3000, 8000], dens: 5.6, atm: ['SO2/CO2', 'silicate vapour'], comp: { Si: 24, O: 26, Fe: 22, Mg: 14, Na: 5, S: 9 } },
  ocean: { r: [5000, 9000], dens: 4.1, atm: ['N2/O2/H2O', 'H2O/N2'], comp: { O: 44, H: 12, Si: 16, Fe: 10, Mg: 8, Na: 5, Cl: 5 } },
  ice: { r: [1800, 6000], dens: 2.0, atm: ['none', 'trace N2/CH4'], comp: { O: 38, H: 22, C: 9, N: 8, Si: 13, Fe: 6, S: 4 } },
  gas: { r: [24000, 72000], dens: 1.2, atm: ['H2/He', 'H2/He/CH4'], comp: { H: 74, He: 23, C: 1.5, N: 0.8, O: 0.7 } },
};

export function properName(r) { return r.pick(SYL_A) + r.pick(SYL_B) + (r.chance(0.3) ? r.pick(SYL_B) : ''); }

export function makeSystem(seed) {
  const r = rng(seed * 9973 + 17);
  let roll = r(), cls = CLASSES[0];
  for (const c of CLASSES) { if (roll < c.w) { cls = c; break; } roll -= c.w; }
  const temp = Math.round(r.range(...cls.t) / 10) * 10, lum = r.range(...cls.l);
  const catalog = `${r.pick(CATS)} ${r.int(1000, 99999)}`;
  const name = properName(r);
  const n = r.int(3, 6);
  const planets = [];
  const hz = Math.sqrt(lum); // AU of habitable-ish zone
  let a = hz * r.range(0.25, 0.45);
  for (let i = 0; i < n; i++) {
    const tempK = Math.round(278 * Math.pow(lum, 0.25) / Math.sqrt(a));
    let type = tempK > 700 ? 'lava' : tempK > 230 && tempK < 330 && r.chance(0.5) ? 'ocean' : tempK < 160 ? (r.chance(0.55) ? 'gas' : 'ice') : r.chance(0.25) ? 'gas' : 'rocky';
    const P = PTYPES[type];
    const radius = Math.round(r.range(...P.r));
    const GM = (4 / 3) * Math.PI * Math.pow(radius * 1000, 3) * P.dens * 1000 * 6.674e-11 / 1e9; // km^3/s^2
    const comp = Object.entries(P.comp).map(([el, v]) => ({ el, pct: v * r.range(0.6, 1.4) }));
    const tot = comp.reduce((s, c) => s + c.pct, 0);
    comp.forEach(c => (c.pct = (c.pct / tot) * 100));
    comp.sort((x, y) => y.pct - x.pct);
    planets.push({
      id: String.fromCharCode(98 + i), a, type, radius, GM, tempK,
      rings: type === 'gas' && r.chance(0.5), tilt: r.range(-0.5, 0.5),
      atm: r.pick(P.atm), comp, seed: r.int(1, 1e6), phase: r.range(0, TAU),
      period: Math.pow(a, 1.5) / Math.sqrt(Math.max(0.1, lum * 0.8 + 0.2)), // years-ish, only used for animation ratios
      moons: type === 'gas' ? r.int(2, 14) : r.int(0, 2), name: r.chance(0.35) ? properName(r) : null,
      sea: type === 'ocean' ? 0.12 : type === 'rocky' ? -0.15 : type === 'ice' ? -0.4 : 0,
    });
    a *= r.range(1.5, 2.1);
  }
  // pick a survey target: prefer solid worlds
  const solid = planets.filter(p => p.type !== 'gas');
  const target = (solid.length ? r.pick(solid) : r.pick(planets)).id;
  return {
    seed, name, catalog, cls: `${cls.c}${r.int(0, 9)}V`, temp, lum, planets, target,
    hasStation: r.chance(0.5), belt: r.chance(0.5) ? hz * r.range(1.6, 2.6) : 0,
    full: `${catalog} · ${name}`,
  };
}

export const planetLabel = (sys, p) => (p.name ? p.name : `${sys.catalog} ${p.id}`);
export const getPlanet = (sys, id) => sys.planets.find(p => p.id === id) || sys.planets[0];

// Surface height in [-1,1] at lon/lat (radians). Seamless in longitude by sampling a cylinder.
export function surface(p, lon, lat) {
  const cx = Math.cos(lon) * 1.6, cy = Math.sin(lon) * 1.6, z = lat * 1.7;
  const s = p.seed % 997;
  const h = f2(cx + s, cy + z * 0.9, s) * 0.65 + f2(cx * 2.3 + z, cy * 2.3 - s, s + 3) * 0.3 + f2(cx * 6 - z * 3, cy * 6 + z * 2, s + 7) * 0.12;
  const polar = p.type === 'ice' ? 0 : Math.max(0, Math.abs(lat) - 1.15) * 1.8;
  return clamp(h + polar, -1, 1);
}
