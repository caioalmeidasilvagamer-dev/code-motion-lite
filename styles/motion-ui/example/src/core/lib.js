// Motion UI engine: constants, palette, easing, deterministic helpers.
// Every component is a pure function of film time t: no CSS transitions, no animation loops.
export const W = 1080, H = 1920, FPS = 30;

// ---------- maths ----------
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (t, a, b) => clamp((t - a) / ((b - a) || 1e-6));
export const eo = (t) => 1 - Math.pow(1 - t, 3);
export const eio = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const eob = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export const eoExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const TAU = Math.PI * 2;

/** deterministic 0..1 noise from an integer seed */
export const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const hash = (x, y, seed = 0) => rnd(x * 719.3 + y * 421.7 + seed * 913.1);

/** cubic-bezier(x1,y1,x2,y2) -> function(x) 0..1. Newton-Raphson + bisection, no dependencies. */
export function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (u) => ((ax * u + bx) * u + cx) * u;
  const sy = (u) => ((ay * u + by) * u + cy) * u;
  const dx = (u) => (3 * ax * u + 2 * bx) * u + cx;
  return (x) => {
    x = clamp(x);
    if (x === 0 || x === 1) return x;
    let u = x;
    for (let i = 0; i < 7; i++) {
      const e = sx(u) - x;
      if (Math.abs(e) < 1e-6) return sy(u);
      const d = dx(u);
      if (Math.abs(d) < 1e-6) break;
      u -= e / d;
    }
    let lo = 0, hi = 1; u = x;
    for (let i = 0; i < 22; i++) {
      const v = sx(u);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = u; else hi = u;
      u = (lo + hi) / 2;
    }
    return sy(u);
  };
}

/** the house spring: cubic-bezier(0.16, 1, 0.3, 1) */
export const spring = bezier(0.16, 1, 0.3, 1);
export const springSoft = bezier(0.22, 1, 0.36, 1);

/** the entrance envelope: opacity / translateY (px at `size`) / blur */
export function entrance(t, at, dur = 0.55, size = 100) {
  const p = spring(seg(t, at, at + dur));
  return { p, opacity: Math.min(1, p * 1.15), y: (1 - p) * size * 0.38, blur: (1 - p) * 8, scale: 0.96 + 0.04 * p };
}

// ---------- the palette ----------
export const ACCENTS = {
  lime:    { name: 'neon lime',       hex: '#B8FF00', rgb: '184,255,0',   dim: '#7FB300', deep: '#203000' },
  orange:  { name: 'vibrant orange',  hex: '#FF5500', rgb: '255,85,0',    dim: '#C24100', deep: '#301400' },
  red:     { name: 'alert red',       hex: '#EF4444', rgb: '239,68,68',   dim: '#B91C1C', deep: '#2A0E0E' },
  crimson: { name: 'glossy crimson',  hex: '#DC2626', rgb: '220,38,38',   dim: '#991B1B', deep: '#450A0A' },
  blue:    { name: 'electric blue',   hex: '#38BDF8', rgb: '56,189,248',  dim: '#0284C7', deep: '#0A2430' },
};

export const C = {
  bg: '#08090A', bg2: '#0B0D0C', ink: '#F4F6F3', ink2: '#B6BCB5', ink3: '#6E756E',
  card: 'rgba(18,20,19,0.88)', cardSolid: '#121413', line: 'rgba(255,255,255,0.09)',
  lineSoft: 'rgba(255,255,255,0.055)', white: '#FFFFFF', black: '#000000',
  danger: '#EF4444', good: '#34D399', gold: '#FACC15', paper: '#EDE9DF', paperInk: '#0B0C0D',
};

export function accentOf(name = 'lime') {
  return ACCENTS[name] || ACCENTS.lime;
}

/** css custom properties the whole stage reads */
export function applyAccent(a) {
  const r = document.documentElement.style;
  r.setProperty('--accent', a.hex);
  r.setProperty('--accent-rgb', a.rgb);
  r.setProperty('--accent-dim', a.dim);
  r.setProperty('--accent-deep', a.deep);
  r.setProperty('--accent-glow', `rgba(${a.rgb},0.34)`);
  r.setProperty('--accent-faint', `rgba(${a.rgb},0.12)`);
  return a;
}

/** read a css custom property as a concrete colour (canvas and SVG attributes cannot use var()) */
export function cssVar(name, fallback = '') {
  if (typeof document === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

// ---------- formatters ----------
export const fmtInt = (v) => String(Math.round(v));
export const fmt1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
export const fmt2 = (v) => (Math.round(v * 100) / 100).toFixed(2);
export const fmt3 = (v) => (Math.round(v * 1000) / 1000).toFixed(3);

export function groupThousands(v, sep = '.') {
  const s = String(Math.abs(Math.round(v)));
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}
export const fmtPT = (v) => groupThousands(v, '.');
export const fmtEN = (v) => groupThousands(v, ',');
export const fmtPT2 = (v) => fmtPT(Math.floor(v)) + ',' + String(Math.round((v % 1) * 100)).padStart(2, '0');
export const fmtEN2 = (v) => fmtEN(Math.floor(v)) + '.' + String(Math.round((v % 1) * 100)).padStart(2, '0');

/** pick a formatter from the short names used in script/components */
export function formatter(name) {
  if (typeof name === 'function') return name;
  const f = {
    int: fmtInt, one: fmt1, two: fmt2, three: fmt3,
    pt: fmtPT, en: fmtEN, pt2: fmtPT2, en2: fmtEN2,
    pct: (v) => Math.round(v) + '%', plus: (v) => '+' + Math.round(v) + '%',
    x: (v) => '×' + (Math.round(v * 10) / 10),
  };
  return f[name] || f.int;
}

/** ISO-ish date for news cards */
export function dateLabel(lang = 'en') {
  const d = new Date();
  const months = lang === 'pt'
    ? ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ']
    : ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

// ---------- tiny DOM helpers ----------
export function elt(tag, cls = '', style = null, text = null) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (style) Object.assign(e.style, style);
  if (text != null) e.textContent = text;
  return e;
}
export function setStyle(e, s) { Object.assign(e.style, s); return e; }
export function html(e, s) { e.innerHTML = s; return e; }
export function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
