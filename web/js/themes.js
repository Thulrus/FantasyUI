// Visual themes. Each one sets palette, lettering, panel chrome, how numbers are drawn and the CRT pass.
import { hex } from './util.js';

const T = [
  {
    id: 'phosphor', name: 'Phosphor', blurb: '1970s P1 green monochrome tube. Heavy curvature, long afterglow.',
    font: 'VT323', num: 'VT323', title: 'VT323', fs: 1.3, nfs: 1.3, tracking: 0.04,
    chrome: 'box', digits: 'roll', panelA: 1,
    c: { bg: '#010603', panel: '#03100a', ink: '#5cff93', dim: '#1b5c35', hi: '#d2ffe0', warn: '#d4ff5c', danger: '#f2fff5', alt: '#2fd6a0' },
    fx: { curve: 0.11, scan: 0.6, bloom: 1.15, thresh: 0.12, persist: 0.84, aberr: 0.4, grain: 0.07, flick: 0.035, vig: 0.85, mask: 0.25, glass: 0.06 },
  },
  {
    id: 'amber', name: 'Amber', blurb: 'Warm P3 amber terminal with vacuum-fluorescent seven-segment readouts.',
    font: 'IBM Plex Mono', num: 'IBM Plex Mono', title: 'IBM Plex Mono', fs: 1, nfs: 1, tracking: 0.02,
    chrome: 'bracket', digits: 'seg', panelA: 1,
    c: { bg: '#080400', panel: '#140a02', ink: '#ffb13d', dim: '#6b3f0b', hi: '#ffe6bf', warn: '#ffd66b', danger: '#fff3dc', alt: '#ff7a2e' },
    fx: { curve: 0.07, scan: 0.45, bloom: 1.0, thresh: 0.14, persist: 0.74, aberr: 0.35, grain: 0.06, flick: 0.025, vig: 0.8, mask: 0.2, glass: 0.05 },
  },
  {
    id: 'noir', name: 'Neon noir', blurb: 'Rain on the glass, sodium haze and hot magenta. A city that never switches off.',
    font: 'Chakra Petch', num: 'Chakra Petch', title: 'Chakra Petch', fs: 1, nfs: 1.05, tracking: 0.06, titleWeight: 600,
    chrome: 'notch', digits: 'roll', panelA: 0.8, rain: true,
    c: { bg: '#03050c', panel: '#0a1020', ink: '#62e4ff', dim: '#1d3a58', hi: '#eef9ff', warn: '#ffaa45', danger: '#ff2f82', alt: '#b46bff' },
    fx: { curve: 0, scan: 0.14, bloom: 1.45, thresh: 0.1, persist: 0.5, aberr: 1.5, grain: 0.085, flick: 0.008, vig: 0.6, mask: 0, glass: 0 },
  },
  {
    id: 'vector', name: 'Vector', blurb: '1980s vector monitor. Thin bright beams on pure black, LED segment digits.',
    font: 'Share Tech Mono', num: 'Share Tech Mono', title: 'Share Tech Mono', fs: 1.05, nfs: 1.05, tracking: 0.08,
    chrome: 'line', digits: 'segline', panelA: 1,
    c: { bg: '#000000', panel: '#000000', ink: '#d9e6ff', dim: '#2b3756', hi: '#ffffff', warn: '#8af3ff', danger: '#ff5b5b', alt: '#ff9df0' },
    fx: { curve: 0.02, scan: 0, bloom: 1.25, thresh: 0.16, persist: 0.88, aberr: 0.25, grain: 0.03, flick: 0, vig: 0.55, mask: 0, glass: 0.03 },
  },
  {
    id: 'origin', name: 'Origin', blurb: 'The original FantasyUI palette: deep teal panels and cream ink.',
    font: 'Space Mono', num: 'Space Mono', title: 'Space Mono', fs: 0.92, nfs: 0.95, tracking: 0.02, titleWeight: 700,
    chrome: 'flat', digits: 'roll', panelA: 1,
    c: { bg: '#0c1618', panel: '#00463f', ink: '#f4f1bb', dim: '#0f736a', hi: '#ffffff', warn: '#9bc1bc', danger: '#ed6a5a', alt: '#5fd3c4' },
    fx: { curve: 0, scan: 0.1, bloom: 0.4, thresh: 0.3, persist: 0.25, aberr: 0, grain: 0.025, flick: 0, vig: 0.45, mask: 0, glass: 0 },
  },
  {
    id: 'monolith', name: 'Monolith', blurb: 'Late-sixties mission control: wide lettering, white on black, one red eye.',
    font: 'IBM Plex Mono', num: 'IBM Plex Mono', title: 'Michroma', fs: 0.95, nfs: 1, tracking: 0.12, titleScale: 0.78,
    chrome: 'rule', digits: 'plain', panelA: 1,
    c: { bg: '#060708', panel: '#0d0f12', ink: '#e6eaee', dim: '#353b43', hi: '#ffffff', warn: '#ffb000', danger: '#ff2a1a', alt: '#5aa9ff' },
    fx: { curve: 0, scan: 0, bloom: 0.55, thresh: 0.35, persist: 0.3, aberr: 0.15, grain: 0.035, flick: 0, vig: 0.5, mask: 0, glass: 0 },
  },
];
for (const t of T) for (const k in t.c) t.c[k] = hex(t.c[k]);
export const THEMES = T;
export const themeById = id => T.find(t => t.id === id) || T[0];
export const FONT_URL = 'https://fonts.googleapis.com/css2?family=VT323&family=IBM+Plex+Mono:wght@400;600&family=Chakra+Petch:wght@400;600&family=Share+Tech+Mono&family=Space+Mono:wght@400;700&family=Michroma&display=block';
