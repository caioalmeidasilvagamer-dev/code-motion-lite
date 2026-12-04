// Motion UI component zoo. Every export is a pure function of film time `t` (seconds) and returns
// a DOM element; src/shots.js composes them and src/main.js redraws the scene each frame.
// No CSS transitions, no timers: the output for a given t is always identical.
import {
  W, H, clamp, lerp, seg, eo, eio, eob, eoExpo, spring, springSoft, rnd, hash,
  C, ACCENTS, accentOf, elt, setStyle, escapeHTML, formatter, dateLabel, cssVar,
} from './core/lib.js';

let UID = 0;
const uid = (p) => `${p}-${++UID}`;

// ─────────────────────────────────────────────────────────────────────────────
// base pieces
// ─────────────────────────────────────────────────────────────────────────────

/** dark glass card: the style's one panel. Returns { el, body } */
export function GlassCard(opts = {}) {
  const { w = 880, h = 520, pad = 42, radius = 28, tilt = true, glow = true, title = null, kicker = null } = opts;
  const card = elt('div', 'mui-card');
  card.style.cssText = `
    position:relative; width:${w}px; height:${h}px; padding:${pad}px; box-sizing:border-box;
    border-radius:${radius}px; border:1px solid rgba(255,255,255,.09);
    background:linear-gradient(180deg, rgba(26,29,27,.92), rgba(16,18,17,.9));
    box-shadow:0 40px 90px rgba(0,0,0,.62), 0 2px 0 rgba(255,255,255,.04) inset, 0 -1px 0 rgba(0,0,0,.5) inset;
    ${tilt ? 'transform:perspective(1200px) rotateX(1.2deg) rotateY(-1.6deg);' : ''}
    backdrop-filter:blur(18px); -webkit-backdrop-filter:blur(18px);
    overflow:hidden; font-family:Inter,'Space Grotesk',Montserrat,sans-serif;
  `;
  // inner top highlight
  const hi = elt('div');
  hi.style.cssText = 'position:absolute; left:0; right:0; top:0; height:1px; background:linear-gradient(90deg,transparent,rgba(255,255,255,.18),transparent); pointer-events:none;';
  card.appendChild(hi);
  if (glow) {
    const g = elt('div');
    g.style.cssText = 'position:absolute; right:-140px; top:-160px; width:420px; height:420px; border-radius:50%; background:radial-gradient(circle, rgba(var(--accent-rgb),.11), transparent 68%); pointer-events:none;';
    card.appendChild(g);
  }
  const inner = elt('div');
  inner.style.cssText = 'position:relative; width:100%; height:100%; display:flex; flex-direction:column;';
  card.appendChild(inner);

  if (kicker) {
    const k = elt('div');
    k.style.cssText = 'display:flex; align-items:center; gap:10px; font-size:22px; font-weight:800; letter-spacing:.14em; color:rgba(255,255,255,.42); text-transform:uppercase; margin-bottom:12px;';
    k.innerHTML = `<span style="width:7px;height:7px;border-radius:50%;background:var(--accent);box-shadow:0 0 12px var(--accent-glow);"></span>${escapeHTML(kicker)}`;
    inner.appendChild(k);
  }
  if (title) {
    const tt = elt('div');
    tt.style.cssText = 'font-size:34px; font-weight:900; letter-spacing:-.03em; color:#fff; margin-bottom:18px;';
    tt.textContent = title;
    inner.appendChild(tt);
  }
  return { el: card, body: inner };
}

/** small pill; accent = text/glow colour, solid = filled */
export function Pill(text, opts = {}) {
  const { accent = 'var(--accent)', solid = false, size = 28, icon = null, bg = null } = opts;
  const p = elt('div');
  p.style.cssText = `
    display:inline-flex; align-items:center; gap:10px; padding:${size * 0.34}px ${size * 0.9}px;
    border-radius:999px; font-family:Inter,sans-serif; font-weight:900; font-size:${size}px;
    letter-spacing:.02em; text-transform:uppercase; white-space:nowrap;
    color:${solid ? '#0A0C0B' : accent};
    background:${solid ? accent : (bg || 'rgba(255,255,255,.055)')};
    border:1px solid ${solid ? 'transparent' : 'rgba(255,255,255,.10)'};
    box-shadow:${solid ? `0 0 30px rgba(var(--accent-rgb),.22)` : 'none'};
  `;
  if (icon) {
    const i = elt('span', '', null, icon);
    i.style.cssText = 'font-size:.95em; line-height:1;';
    p.appendChild(i);
  }
  const t = elt('span', '', null, text);
  p.appendChild(t);
  return p;
}

/** kinetic headline, word by word, blur 8px -> 0 + spring rise */
export function KineticHeadline(t, text, opts = {}) {
  const {
    start = 0, stagger = 0.055, size = 112, maxW = 940, align = 'center',
    highlight = null, color = '#fff', hiColor = 'var(--accent)', kicker = null,
    sub = null, rule = true, nowrap = false, weight = 900, lineHeight = 0.96,
  } = opts;
  const words = Array.isArray(text) ? text : String(text).split(/\s+/).filter(Boolean);
  const hiSet = new Set((Array.isArray(highlight) ? highlight : highlight ? [highlight] : []).map((s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')));
  const wrap = elt('div');
  wrap.style.cssText = `
    width:${maxW}px; display:flex; flex-direction:column; align-items:${align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center'};
    font-family:Inter,'Space Grotesk',Montserrat,sans-serif; text-align:${align};
  `;
  if (kicker) {
    const k = elt('div');
    k.style.cssText = `display:flex; align-items:center; gap:12px; margin-bottom:22px; font-size:24px; font-weight:800; letter-spacing:.16em; text-transform:uppercase; color:rgba(255,255,255,.46);`;
    const p = spring(seg(t, start - 0.1, start + 0.45));
    k.style.opacity = String(p); k.style.transform = `translateY(${(1 - p) * 14}px)`;
    k.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:var(--accent);box-shadow:0 0 14px var(--accent-glow);"></span>${escapeHTML(kicker)}`;
    wrap.appendChild(k);
  }
  const row = elt('div');
  row.style.cssText = `display:flex; flex-wrap:${nowrap ? 'nowrap' : 'wrap'}; justify-content:${align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center'}; column-gap:.22em; row-gap:.04em; line-height:${lineHeight}; width:100%; font-size:${size}px;`;
  words.forEach((raw, i) => {
    const word = typeof raw === 'string' ? raw : raw.text;
    const wSize = (typeof raw === 'object' && raw.size) || size;
    const key = String(word).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    const isHi = (typeof raw === 'object' && raw.hi) || hiSet.has(key);
    const at = start + i * stagger;
    const e = springSoft(seg(t, at, at + 0.62));
    const s = elt('span', '', null, word);
    s.style.cssText = `
      display:inline-block; position:relative; font-size:${wSize}px; font-weight:${weight};
      letter-spacing:-.045em; color:${isHi ? hiColor : (typeof raw === 'object' && raw.color) || color};
      opacity:${Math.min(1, e * 1.2)}; transform:translateY(${(1 - e) * wSize * 0.42}px) scale(${0.965 + 0.035 * e});
      filter:blur(${(1 - e) * 8}px); text-shadow:${isHi ? '0 0 34px var(--accent-glow)' : '0 6px 40px rgba(0,0,0,.55)'};
      will-change:transform,filter,opacity;
    `;
    row.appendChild(s);
  });
  wrap.appendChild(row);
  if (rule) {
    const r = elt('div');
    r.style.cssText = `height:5px; width:${Math.round(maxW * 0.18)}px; border-radius:4px; background:var(--accent); margin-top:26px; box-shadow:0 0 26px var(--accent-glow); transform-origin:${align === 'left' ? 'left' : align === 'right' ? 'right' : 'center'}; transform:scaleX(${spring(seg(t, start + 0.1, start + 0.8))});`;
    wrap.appendChild(r);
  }
  if (sub) {
    const p = spring(seg(t, start + 0.3, start + 0.9));
    const s = elt('div', '', null, sub);
    s.style.cssText = `margin-top:24px; max-width:${Math.round(maxW * 0.8)}px; font-size:30px; font-weight:700; line-height:1.28; letter-spacing:-.02em; color:rgba(255,255,255,.52); opacity:${p}; transform:translateY(${(1 - p) * 18}px);`;
    wrap.appendChild(s);
  }
  return wrap;
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. AnimatedCounter — odometer numbers
// ─────────────────────────────────────────────────────────────────────────────
function odometer(str, value, suffix = '', p = 1) {
  const row = elt('div');
  row.style.cssText = 'display:flex; align-items:flex-end; justify-content:center; font-variant-numeric:tabular-nums; line-height:1;';
  const chars = [...str];
  const decIdx = chars.indexOf('.');
  const decDigits = decIdx >= 0 ? chars.slice(decIdx + 1).filter((c) => /\d/.test(c)).length : 0;
  const scaled = Math.abs(value) * Math.pow(10, decDigits);
  const frac = p >= 0.999 || p <= 0.001 ? 0 : (scaled - Math.floor(scaled));
  let lastDigitIdx = -1;
  for (let i = chars.length - 1; i >= 0; i--) { if (/\d/.test(chars[i])) { lastDigitIdx = i; break; } }

  chars.forEach((c, i) => {
    if (/\d/.test(c)) {
      const digit = parseInt(c, 10);
      const colFrac = i === lastDigitIdx ? frac : 0;
      const col = elt('span', 'od');
      col.style.cssText = `position:relative; display:inline-block; width:.62em; height:1em; overflow:hidden; vertical-align:bottom;`;
      const strip = elt('span');
      strip.style.cssText = `position:absolute; left:0; top:0; display:block; width:100%; transform:translateY(${-(digit + colFrac) * 1}em);`;
      for (let d = 0; d <= 10; d++) {
        const s = elt('span', '', null, String(d % 10));
        s.style.cssText = 'display:block; height:1em; line-height:1em; text-align:center;';
        strip.appendChild(s);
      }
      col.appendChild(strip);
      row.appendChild(col);
    } else {
      const s = elt('span', '', null, c);
      s.style.cssText = 'display:inline-block; padding:0 .015em .03em; opacity:.92;';
      row.appendChild(s);
    }
  });
  if (suffix) {
    const s = elt('span', '', null, suffix);
    s.style.cssText = 'display:inline-block; padding:0 0 .04em .06em; font-size:.58em; font-weight:900; color:var(--accent);';
    row.appendChild(s);
  }
  return row;
}

export function AnimatedCounter(t, start, end, fromVal, toVal, format = 'int', opts = {}) {
  const {
    size = 220, color = '#fff', accent = 'var(--accent)', label = null, sub = null,
    prefix = null, suffix = null, align = 'center', glow = true, decimals = null, showLabel = true,
  } = opts;
  const p = eo(seg(t, start, end));
  const value = p >= 0.999 ? toVal : p <= 0.001 ? fromVal : lerp(fromVal, toVal, p);
  const fmt = formatter(format);
  let str = fmt(value);
  if (decimals != null) str = value.toFixed(decimals);
  const wrap = elt('div');
  wrap.style.cssText = `display:flex; flex-direction:column; align-items:${align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center'}; font-family:Inter,'Space Grotesk',Montserrat,sans-serif;`;
  if (label && showLabel) {
    const l = elt('div', '', null, label);
    l.style.cssText = `font-size:26px; font-weight:900; letter-spacing:.16em; text-transform:uppercase; color:rgba(255,255,255,.42); margin-bottom:10px;`;
    wrap.appendChild(l);
  }
  const numWrap = elt('div');
  numWrap.style.cssText = `position:relative; display:flex; align-items:flex-end; gap:6px; font-size:${size}px; font-weight:900; letter-spacing:-.06em; color:${color}; line-height:1;`;
  if (glow) numWrap.style.textShadow = `0 0 46px rgba(var(--accent-rgb),.20), 0 10px 60px rgba(0,0,0,.55)`;
  if (prefix) {
    const pre = elt('span', '', null, prefix);
    pre.style.cssText = `font-size:.5em; color:${accent}; padding-bottom:.12em; font-weight:900;`;
    numWrap.appendChild(pre);
  }
  const od = odometer(str, value, suffix, p);
  od.style.fontSize = size + 'px';
  numWrap.appendChild(od);
  if (accent) numWrap.style.setProperty('--od-accent', accent);
  wrap.appendChild(numWrap);
  if (sub) {
    const s = elt('div', '', null, sub);
    s.style.cssText = `margin-top:18px; font-size:30px; font-weight:700; color:rgba(255,255,255,.46); letter-spacing:-.01em; text-align:${align};`;
    wrap.appendChild(s);
  }
  // progress hairline (reads as a loading meter without a spinner)
  const bar = elt('div');
  bar.style.cssText = `width:${Math.round(size * 2.5)}px; height:5px; border-radius:4px; background:rgba(255,255,255,.08); margin-top:22px; overflow:hidden;`;
  const fill = elt('div');
  fill.style.cssText = `height:100%; width:100%; background:${accent}; box-shadow:0 0 18px var(--accent-glow); transform-origin:left; transform:scaleX(${p});`;
  bar.appendChild(fill);
  wrap.appendChild(bar);
  return wrap;
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. NewsHighlightCard — paper clipping, marker swipe, hand-drawn red circle
// ─────────────────────────────────────────────────────────────────────────────
export function NewsHighlightCard(t, headline, source, highlightText, circleText, opts = {}) {
  const {
    start = 0, w = 880, paper = C.paper, ink = C.paperInk, accent = 'var(--accent)',
    circleColor = '#EF4444', rotate = -2.6, kicker = 'THE DAILY NUMBER', lang = 'en',
    tilt = 6, marker = true,
  } = opts;
  const p = spring(seg(t, start, start + 0.55));
  const markerP = spring(seg(t, start + 0.32, start + 0.82));
  const circleP = eio(seg(t, start + 0.68, start + 1.40));

  const card = elt('div', 'mui-news');
  card.style.cssText = `
    position:relative; width:${w}px; padding:30px 38px 40px; box-sizing:border-box;
    background:${paper}; color:${ink}; border-radius:8px;
    box-shadow:0 42px 90px rgba(0,0,0,.66), 0 2px 0 rgba(255,255,255,.35) inset;
    transform:rotate(${rotate}deg) perspective(1200px) rotateY(${tilt}deg) translateY(${(1 - p) * 42}px) scale(${0.965 + 0.035 * p});
    opacity:${Math.min(1, p * 1.4)}; font-family:Inter,'Space Grotesk',Montserrat,sans-serif;
    overflow:hidden;
  `;
  // paper grain + fold
  const grain = elt('div');
  grain.style.cssText = `position:absolute; inset:0; opacity:.20; pointer-events:none; background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.35'/%3E%3C/svg%3E"); mix-blend-mode:multiply;`;
  card.appendChild(grain);
  const fold = elt('div');
  fold.style.cssText = `position:absolute; left:0; right:0; bottom:0; height:42%; background:linear-gradient(180deg,transparent,rgba(0,0,0,.06)); pointer-events:none;`;
  card.appendChild(fold);

  // masthead
  const mast = elt('div');
  mast.style.cssText = `position:relative; display:flex; align-items:center; justify-content:space-between; border-bottom:3px solid ${ink}; padding-bottom:12px; margin-bottom:22px;`;
  mast.innerHTML = `<div style="font-size:19px;font-weight:900;letter-spacing:.16em;text-transform:uppercase;">${escapeHTML(kicker)}</div>
    <div style="font-size:16px;font-weight:800;letter-spacing:.10em;color:rgba(11,12,13,.55);">${escapeHTML(dateLabel(lang))}</div>`;
  card.appendChild(mast);

  // headline with marker highlight
  let safe = escapeHTML(headline);
  if (highlightText) {
    const h = escapeHTML(highlightText);
    const re = new RegExp(h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    safe = safe.replace(re, (m) => `<span style="position:relative;display:inline-block;white-space:nowrap;"><span style="position:absolute;left:-.05em;right:-.05em;top:.10em;bottom:.02em;background:${accent};opacity:.82;border-radius:3px;transform:scaleX(${marker ? markerP : 1});transform-origin:left;"></span><span style="position:relative;">${m}</span></span>`);
  }
  const head = elt('div');
  head.style.cssText = `position:relative; font-size:58px; font-weight:900; line-height:1.02; letter-spacing:-.045em; text-wrap:balance; margin-bottom:16px;`;
  head.innerHTML = safe;
  card.appendChild(head);

  // circle text + hand-drawn ellipse
  if (circleText) {
    const cw = elt('div');
    cw.style.cssText = 'position:relative; display:inline-block; margin:8px 0 22px;';
    const txt = elt('span', '', null, circleText);
    txt.style.cssText = `font-size:64px; font-weight:900; letter-spacing:-.02em; color:${ink};`;
    cw.appendChild(txt);
    const id = uid('circ');
    cw.insertAdjacentHTML('beforeend', `
      <svg viewBox="0 0 200 80" style="position:absolute;left:-18px;top:-14px;width:calc(100% + 36px);height:calc(100% + 28px);overflow:visible;pointer-events:none;">
        <ellipse cx="100" cy="40" rx="94" ry="32" fill="none" stroke="${circleColor}" stroke-width="5.5" stroke-linecap="round"
          pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1 - circleP}" transform="rotate(-2 100 40)" style="filter:drop-shadow(0 0 1px ${circleColor});"/>
        <ellipse cx="100" cy="40" rx="92" ry="34" fill="none" stroke="${circleColor}" stroke-width="2.4" stroke-linecap="round"
          pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1 - Math.min(1, circleP * 1.2)}" opacity=".65" transform="rotate(3 100 40)"/>
      </svg>`);
    card.appendChild(cw);
  }

  // source
  const src = elt('div');
  src.style.cssText = `display:flex; align-items:center; gap:12px; border-top:2px solid rgba(11,12,13,.18); padding-top:14px; font-size:16px; font-weight:800; letter-spacing:.09em; text-transform:uppercase; color:rgba(11,12,13,.56);`;
  src.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:${circleColor};"></span>${escapeHTML(source || (lang === 'pt' ? 'FONTE' : 'SOURCE'))}`;
  card.appendChild(src);
  return card;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. NeonLineChart — glowing SVG trend line, split in two colours
// ─────────────────────────────────────────────────────────────────────────────
function smoothPath(pts) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d;
}
function polyLength(pts) {
  let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}
function pointAt(pts, p) {
  const L = polyLength(pts); let target = L * clamp(p), acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (acc + d >= target) { const u = (target - acc) / (d || 1); return [lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)]; }
    acc += d;
  }
  return pts[pts.length - 1];
}

export function NeonLineChart(t, points, splitIndex = -1, opts = {}) {
  const {
    start = 0.1, end = 1.7, w = 900, h = 520, title = null, kicker = null,
    trend = 'up', splitLabel = null, values = null, lang = 'en', fill = true,
  } = opts;
  const p = eio(seg(t, start, end));
  const n = points.length;
  const raw = points.map((v) => (typeof v === 'number' ? v : v.v ?? v.y ?? 0));
  const min = Math.min(...raw), max = Math.max(...raw);
  const span = Math.max(1e-6, max - min);
  const cardW = w, innerW = w - 56;
  const padL = 62, padR = 40, padT = 46, padB = 48;
  const pts = raw.map((v, i) => [padL + (i / Math.max(1, n - 1)) * (innerW - padL - padR), padT + (1 - (v - min) / span) * (h - padT - padB)]);
  const line = smoothPath(pts), L = polyLength(pts) * 1.04;
  const split = splitIndex >= 0 ? clamp(splitIndex / Math.max(1, n - 1)) : -1;
  const splitP = split >= 0 ? clamp((p - split) / Math.max(1e-6, 1 - split)) : 0;
  const tip = pointAt(pts, p);
  const accentHex = cssVar('--accent', '#B8FF00'), accentRGB = cssVar('--accent-rgb', '184,255,0');
  const colorPost = trend === 'down' ? '#EF4444' : (trend === 'up' ? '#34D399' : accentHex);
  const gid = uid('grad'), fid = uid('glow');

  const card = GlassCard({ w: cardW, h: h + 150, pad: 28, kicker, title: title || null, tilt: true });
  const body = card.body;
  const chart = elt('div');
  chart.style.cssText = `position:relative; width:100%; height:${h}px; margin-top:${title ? 4 : 12}px;`;

  // floating tip badge
  const badge = elt('div');
  const bv = values ? values[Math.min(n - 1, Math.round(p * (n - 1)))] : raw[Math.min(n - 1, Math.round(p * (n - 1)))];
  badge.textContent = bv;
  badge.style.cssText = `position:absolute; left:${tip[0]}px; top:${tip[1] - 58}px; transform:translate(-50%,-100%) scale(${0.9 + 0.1 * Math.min(1, p * 3)}); padding:9px 16px; border-radius:999px; background:var(--accent); color:#090B0A; font-size:22px; font-weight:900; letter-spacing:-.01em; white-space:nowrap; box-shadow:0 0 26px var(--accent-glow); opacity:${p > 0.02 ? 1 : 0};`;
  chart.appendChild(badge);

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${innerW} ${h}`);
  svg.setAttribute('width', innerW); svg.setAttribute('height', h);
  svg.style.cssText = 'display:block; overflow:visible;';
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  defs.innerHTML = `
    <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="rgba(255,255,255,.45)"/>
      <stop offset=".55" stop-color="${accentHex}"/>
      <stop offset="1" stop-color="${accentHex}"/>
    </linearGradient>
    <linearGradient id="${gid}-area" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="rgba(${accentRGB},.24)"/>
      <stop offset="1" stop-color="rgba(${accentRGB},0)"/>
    </linearGradient>
    <filter id="${fid}" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="7" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>`;
  svg.appendChild(defs);

  // grid + axes
  const grid = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  for (let i = 1; i <= 4; i++) {
    const y = padT + (i / 5) * (h - padT - padB);
    const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    ln.setAttribute('x1', padL); ln.setAttribute('x2', innerW - padR); ln.setAttribute('y1', y); ln.setAttribute('y2', y);
    ln.setAttribute('stroke', 'rgba(255,255,255,.055)'); ln.setAttribute('stroke-width', '1');
    grid.appendChild(ln);
  }
  const base = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  base.setAttribute('x1', padL); base.setAttribute('x2', innerW - padR); base.setAttribute('y1', h - padB + 4); base.setAttribute('y2', h - padB + 4);
  base.setAttribute('stroke', 'rgba(255,255,255,.14)'); base.setAttribute('stroke-width', '2');
  grid.appendChild(base);
  svg.appendChild(grid);

  // area
  if (fill) {
    const area = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const last = pts[pts.length - 1], first = pts[0];
    area.setAttribute('d', `${line} L${last[0]},${h - padB} L${first[0]},${h - padB} Z`);
    area.setAttribute('fill', `url(#${gid}-area)`);
    area.setAttribute('opacity', String(p));
    svg.appendChild(area);
  }

  // main line
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', line); path.setAttribute('fill', 'none');
  path.setAttribute('stroke', `url(#${gid})`); path.setAttribute('stroke-width', '7');
  path.setAttribute('stroke-linecap', 'round'); path.setAttribute('stroke-linejoin', 'round');
  path.setAttribute('filter', `url(#${fid})`);
  path.setAttribute('pathLength', '1'); path.setAttribute('stroke-dasharray', '1'); path.setAttribute('stroke-dashoffset', String(1 - p));
  svg.appendChild(path);

  // post-split coloured segment
  if (split >= 0 && splitIndex < n - 1) {
    const sub = pts.slice(Math.max(0, splitIndex));
    const sp = smoothPath(sub);
    const post = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    post.setAttribute('d', sp); post.setAttribute('fill', 'none');
    post.setAttribute('stroke', colorPost); post.setAttribute('stroke-width', '7');
    post.setAttribute('stroke-linecap', 'round');
    post.setAttribute('filter', `url(#${fid})`);
    post.setAttribute('pathLength', '1'); post.setAttribute('stroke-dasharray', '1'); post.setAttribute('stroke-dashoffset', String(1 - splitP));
    post.setAttribute('opacity', String(splitP > 0 ? 1 : 0));
    svg.appendChild(post);
  }

  // split marker
  if (split >= 0 && splitIndex < n - 1) {
    const sx = pts[Math.min(n - 1, splitIndex)][0];
    const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    ln.setAttribute('x1', sx); ln.setAttribute('x2', sx); ln.setAttribute('y1', padT - 8); ln.setAttribute('y2', h - padB);
    ln.setAttribute('stroke', colorPost); ln.setAttribute('stroke-width', '2'); ln.setAttribute('stroke-dasharray', '7 9'); ln.setAttribute('opacity', .6);
    svg.appendChild(ln);
    if (splitLabel) {
      const tx = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      tx.setAttribute('x', sx + 10); tx.setAttribute('y', padT + 16);
      tx.setAttribute('fill', colorPost); tx.setAttribute('font-size', '20'); tx.setAttribute('font-weight', '900'); tx.setAttribute('font-family', 'Inter,sans-serif');
      tx.textContent = splitLabel;
      svg.appendChild(tx);
    }
  }

  // tip glow + dot
  const glow = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  glow.setAttribute('cx', tip[0]); glow.setAttribute('cy', tip[1]); glow.setAttribute('r', String(18 + 7 * Math.sin(t * 6)));
  glow.setAttribute('fill', accentHex); glow.setAttribute('opacity', '.18');
  svg.appendChild(glow);
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('cx', tip[0]); dot.setAttribute('cy', tip[1]); dot.setAttribute('r', '7.5');
  dot.setAttribute('fill', '#fff'); dot.setAttribute('stroke', accentHex); dot.setAttribute('stroke-width', '4');
  svg.appendChild(dot);

  chart.appendChild(svg);
  body.appendChild(chart);
  return card.el;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. BarCompare — glossy 3D bars + delta badges
// ─────────────────────────────────────────────────────────────────────────────
export function BarCompare(t, bars, opts = {}) {
  const {
    start = 0.15, stagger = 0.16, w = 900, h = 680, title = null, kicker = null,
    lang = 'en', showDelta = true, unit = '', minBarH = 14,
  } = opts;
  const card = GlassCard({ w, h, pad: 36, kicker, title, tilt: true });
  const body = card.body;
  const chartH = Math.min(340, h - 320), padX = 60, baseY = chartH;
  const maxV = Math.max(...bars.map((b) => Math.abs(b.value))) * 1.18 || 1;
  const chart = elt('div');
  chart.style.cssText = `position:relative; flex:1; margin-top:8px; padding-bottom:68px; transform:perspective(1200px) rotateY(-5deg) rotateX(3deg); transform-style:preserve-3d;`;
  const stage = elt('div');
  stage.style.cssText = `position:relative; width:100%; height:${chartH}px; margin-top:20px;`;

  // grid
  for (let i = 1; i <= 4; i++) {
    const y = baseY - (i / 4) * (chartH - 40);
    const ln = elt('div');
    ln.style.cssText = `position:absolute; left:${padX}px; right:${padX}px; top:${y}px; height:1px; background:rgba(255,255,255,.05);`;
    stage.appendChild(ln);
  }
  const baseline = elt('div');
  baseline.style.cssText = `position:absolute; left:${padX}px; right:${padX}px; top:${baseY}px; height:2px; background:rgba(255,255,255,.16);`;
  stage.appendChild(baseline);

  const n = bars.length;
  const slot = (w - 72 - padX * 2) / n;
  const bw = Math.min(164, slot * 0.56);
  bars.forEach((b, i) => {
    const at = start + i * stagger;
    const k = eob(seg(t, at, at + 0.72));
    const rawH = (Math.abs(b.value) / maxV) * (chartH - 48);
    const hh = Math.max(minBarH * clamp(k, 0, 1), rawH * k);
    const cx = padX + slot * (i + 0.5);
    const accent = b.accent !== false && (b.accent || i > 0);
    const track = elt('div');
    track.style.cssText = `position:absolute; left:${cx - bw / 2}px; top:0px; width:${bw}px; height:${chartH - 36}px; border-radius:18px 18px 8px 8px; background:rgba(255,255,255,.025); border:1px solid rgba(255,255,255,.045);`;
    stage.appendChild(track);
    const bar = elt('div');
    bar.style.cssText = `position:absolute; left:${cx - bw / 2}px; top:${baseY - hh}px; width:${bw}px; height:${hh}px; border-radius:18px 18px 8px 8px; background:${accent ? `linear-gradient(180deg, var(--accent), ${b.dim || 'var(--accent-dim)'})` : 'linear-gradient(180deg, rgba(255,255,255,.30), rgba(255,255,255,.10))'}; box-shadow:${accent ? '0 0 46px rgba(var(--accent-rgb),.28), 0 12px 30px rgba(0,0,0,.5)' : '0 12px 30px rgba(0,0,0,.35)'}; overflow:hidden; transform-origin:bottom;`;
    const gloss = elt('div');
    gloss.style.cssText = 'position:absolute; left:6%; right:6%; top:2%; height:16%; border-radius:16px 16px 40% 40%; background:linear-gradient(180deg,rgba(255,255,255,.45),rgba(255,255,255,0)); opacity:.55;';
    bar.appendChild(gloss);
    const edge = elt('div');
    edge.style.cssText = 'position:absolute; left:0; right:0; bottom:0; height:3px; background:rgba(255,255,255,.35);';
    bar.appendChild(edge);
    stage.appendChild(bar);

    // value
    const val = elt('div');
    val.textContent = b.display ?? (b.value + unit);
    val.style.cssText = `position:absolute; left:${cx}px; top:${baseY - hh - 52}px; transform:translateX(-50%) scale(${0.94 + 0.06 * k}); font-size:36px; font-weight:900; color:${accent ? 'var(--accent)' : '#fff'}; letter-spacing:-.03em; white-space:nowrap; opacity:${Math.min(1, k * 1.5)}; text-shadow:0 2px 18px rgba(0,0,0,.75);`;
    stage.appendChild(val);

    // label (kept strictly inside generous bottom padding)
    const lab = elt('div');
    lab.innerHTML = `<div style="font-size:26px;font-weight:900;color:#fff;letter-spacing:-.02em;">${escapeHTML(b.label || '')}</div>${b.sub ? `<div style="font-size:16px;font-weight:800;color:rgba(255,255,255,.46);letter-spacing:.08em;text-transform:uppercase;margin-top:6px;">${escapeHTML(b.sub)}</div>` : ''}`;
    lab.style.cssText = `position:absolute; left:${cx}px; top:${baseY + 20}px; transform:translateX(-50%); text-align:center; white-space:nowrap; opacity:${Math.min(1, k * 1.5)};`;
    stage.appendChild(lab);

    // delta badge
    if (showDelta && i > 0 && bars[0] && bars[0].value) {
      const delta = b.delta != null ? b.delta : ((b.value / bars[0].value - 1) * 100);
      const dk = spring(seg(t, at + 0.45, at + 0.92));
      const badge = elt('div');
      const sign = delta >= 0 ? '+' : '';
      const dCol = b.deltaColor || (delta >= 0 ? 'var(--accent)' : '#EF4444');
      badge.textContent = b.deltaText || `${sign}${Math.round(delta)}%`;
      badge.style.cssText = `position:absolute; left:${cx}px; top:${baseY - hh - 104}px; transform:translate(-50%,0) scale(${0.5 + 0.5 * dk}); opacity:${Math.min(1, dk * 1.5)}; padding:8px 16px; border-radius:999px; background:#121413; border:1.5px solid ${dCol}; color:${dCol}; font-size:20px; font-weight:900; white-space:nowrap; box-shadow:0 0 24px rgba(0,0,0,.6);`;
      stage.appendChild(badge);
    }
  });
  chart.appendChild(stage);
  body.appendChild(chart);
  return card.el;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. DataGrid3D — up to 50x50 glowing cells, 3D tilt, wave fill, pin
// ─────────────────────────────────────────────────────────────────────────────
export function DataGrid3D(t, cols = 40, rows = 40, segments = [], opts = {}) {
  const {
    w = 900, h = 720, title = null, kicker = null, canvasSize = 520,
    pinText = 'you', pinColor = 'var(--accent)', lang = 'en', showPct = true,
  } = opts;
  const card = GlassCard({ w, h, pad: 30, kicker, title, tilt: true });
  const body = card.body;
  const total = cols * rows;

  // deterministic wave order: bottom-left -> top-right
  const order = Array.from({ length: total }, (_, i) => i);
  const score = (i) => {
    const c = i % cols, r = Math.floor(i / cols);
    return (1 - r / rows) * 0.58 + (c / cols) * 0.42 + (rnd(i + 7) - 0.5) * 0.035;
  };
  order.sort((a, b) => score(a) - score(b));
  const rank = new Int32Array(total);
  order.forEach((idx, k) => { rank[idx] = k; });

  const cv = document.createElement('canvas');
  cv.width = canvasSize; cv.height = canvasSize;
  cv.style.cssText = 'display:block; width:100%; height:100%;';
  const g = cv.getContext('2d');
  const accentRGB = cssVar('--accent-rgb', '184,255,0');
  const gap = Math.max(1.2, canvasSize / cols * 0.16);
  const cell = (canvasSize - gap * (cols - 1)) / cols;
  const rr = Math.max(2, cell * 0.26);
  const roundRect = (x, y, ww, hh, rad) => { g.beginPath(); g.roundRect(x, y, ww, hh, rad); };

  // resolve segment fills
  const segs = (Array.isArray(segments) ? segments : [{ pct: segments }]).map((s, i) => ({
    pct: clamp(Number(s.pct ?? s) / 100, 0, 1),
    at: Number(s.at ?? (0.25 + i * 0.72)),
    dur: Number(s.dur ?? 0.75),
    color: s.color || 'var(--accent)',
    alpha: s.alpha ?? (0.30 + i * 0.22),
  }));
  const litCounts = segs.map((s) => Math.round(s.pct * total * eio(seg(t, s.at, s.at + s.dur))));
  const maxLit = Math.max(0, ...litCounts);
  const maxPct = Math.round((maxLit / total) * 100);

  // draw grid
  g.clearRect(0, 0, canvasSize, canvasSize);
  for (let i = 0; i < total; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const x = c * (cell + gap), y = r * (cell + gap);
    let level = -1;
    for (let s = 0; s < litCounts.length; s++) if (rank[i] < litCounts[s]) level = s;
    if (level >= 0) {
      const s = segs[level];
      const a = clamp(0.22 + s.alpha * (0.55 + 0.45 * (rank[i] / Math.max(1, total))));
      g.fillStyle = `rgba(${accentRGB},${a.toFixed(3)})`;
      roundRect(x, y, cell, cell, rr); g.fill();
      g.strokeStyle = `rgba(${accentRGB},.95)`; g.lineWidth = 1.1; roundRect(x, y, cell, cell, rr); g.stroke();
    } else {
      g.fillStyle = 'rgba(255,255,255,.055)';
      roundRect(x, y, cell, cell, rr); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.11)'; g.lineWidth = 1; roundRect(x, y, cell, cell, rr); g.stroke();
    }
  }
  // frontier glow
  if (maxLit > 0 && maxLit < total) {
    const fi = order[Math.min(total - 1, maxLit)];
    const fx = (fi % cols) * (cell + gap) + cell / 2, fy = Math.floor(fi / cols) * (cell + gap) + cell / 2;
    const rad = g.createRadialGradient(fx, fy, 0, fx, fy, cell * 4.2);
    rad.addColorStop(0, `rgba(${accentRGB},.42)`); rad.addColorStop(1, `rgba(${accentRGB},0)`);
    g.fillStyle = rad; g.fillRect(fx - cell * 5, fy - cell * 5, cell * 10, cell * 10);
  }

  const tilt = elt('div');
  tilt.style.cssText = `position:relative; flex:1; min-height:0; margin-top:8px; overflow:hidden; transform-style:preserve-3d;`;
  const plane = elt('div');
  plane.style.cssText = `position:absolute; left:50%; top:47%; width:${canvasSize}px; height:${canvasSize}px; transform:translate(-50%,-50%) perspective(1200px) rotateX(52deg) rotateZ(-32deg) scale(.96); transform-style:preserve-3d; filter:drop-shadow(0 40px 70px rgba(0,0,0,.65));`;
  plane.appendChild(cv);
  tilt.appendChild(plane);
  body.appendChild(tilt);

  // big percentage, bottom-left of the grid (inside the card, clear of the caption)
  if (showPct) {
    const pct = elt('div');
    pct.style.cssText = `position:absolute; left:0; bottom:2px; display:flex; align-items:baseline; gap:5px; font-family:Inter,sans-serif;`;
    pct.innerHTML = `<span style="font-size:58px;font-weight:900;letter-spacing:-.05em;color:#fff;">${maxPct}</span><span style="font-size:27px;font-weight:900;color:var(--accent);">%</span><span style="margin-left:10px;font-size:15px;font-weight:800;letter-spacing:.14em;color:rgba(255,255,255,.34);text-transform:uppercase;">LIT</span>`;
    body.appendChild(pct);
  }
  // pointer pin, bottom-right, with a little stem into the grid
  const pin = elt('div');
  pin.style.cssText = `position:absolute; right:0; bottom:2px; display:flex; flex-direction:column; align-items:center; gap:6px; opacity:${clamp(maxLit / Math.max(1, total * 0.04))};`;
  const stem = elt('div');
  stem.style.cssText = `width:2px; height:30px; background:linear-gradient(0deg,var(--accent),transparent); opacity:.7;`;
  pin.appendChild(stem);
  const pill = elt('div');
  pill.style.cssText = `display:flex; align-items:center; gap:9px; padding:10px 16px; border-radius:999px; background:#0C0E0D; border:1px solid var(--accent); color:var(--accent); font-size:21px; font-weight:900; letter-spacing:.02em; box-shadow:0 0 26px rgba(var(--accent-rgb),.20);`;
  pill.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:var(--accent);box-shadow:0 0 12px var(--accent);"></span>${escapeHTML(pinText)}`;
  pin.appendChild(pill);
  body.appendChild(pin);
  return card.el;
}

// ─────────────────────────────────────────────────────────────────────────────
// 6a. FlipClock — mechanical split-flap digits
// ─────────────────────────────────────────────────────────────────────────────
function flipDigit(digit, prev, flipP, size = 150) {
  const card = elt('div');
  card.style.cssText = `position:relative; width:${size}px; height:${size * 1.38}px; perspective:900px; border-radius:18px; background:#0C0E0D; box-shadow:0 26px 50px rgba(0,0,0,.55), 0 1px 0 rgba(255,255,255,.06) inset;`;
  const topBg = 'linear-gradient(180deg,#202321,#171918)';
  const botBg = 'linear-gradient(180deg,#141615,#0B0D0C)';
  const hh = size * 0.69;
  const font = `font-family:Inter,sans-serif;font-size:${Math.round(size * 0.82)}px;font-weight:900;line-height:${Math.round(size * 1.38)}px;text-align:center;letter-spacing:-.06em;color:#fff;`;
  const half = (top, txt, extra = '') => {
    const d = elt('div');
    d.style.cssText = `position:absolute; left:0; right:0; ${top ? 'top:0' : `top:${hh}px`}; height:${hh}px; overflow:hidden; border-radius:${top ? '18px 18px 0 0' : '0 0 18px 18px'}; background:${top ? topBg : botBg}; ${extra}`;
    const inner = elt('div', '', null, txt);
    inner.style.cssText = `${font} ${top ? '' : `position:absolute;left:0;right:0;top:-${hh}px;`}`;
    d.appendChild(inner);
    return d;
  };
  if (prev != null && prev !== digit && flipP < 0.62) {
    const p = flipP / 0.62;
    // the static card underneath: new top, old bottom
    card.appendChild(half(true, String(digit)));
    card.appendChild(half(false, String(prev)));
    // top flap (old top) folds down
    if (p < 0.5) {
      const f = half(true, String(prev), `transform-origin:bottom; transform:rotateX(${-90 * (p / 0.5)}deg); backface-visibility:hidden; z-index:3; box-shadow:0 10px 24px rgba(0,0,0,.5);`);
      card.appendChild(f);
    }
    // bottom flap (new bottom) folds down from vertical
    if (p >= 0.5) {
      const f = half(false, String(digit), `transform-origin:top; transform:rotateX(${90 * (1 - (p - 0.5) / 0.5)}deg); backface-visibility:hidden; z-index:4; box-shadow:0 -10px 24px rgba(0,0,0,.4);`);
      card.appendChild(f);
    }
  } else {
    // static: one full digit, perfectly centred; the seam is only a printed line
    const full = elt('div', '', null, String(digit));
    full.style.cssText = `position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-family:Inter,sans-serif; font-size:${Math.round(size * 0.82)}px; font-weight:900; line-height:1; letter-spacing:-.06em; color:#fff; background:linear-gradient(180deg,#1D201E,#0E100F); border-radius:18px;`;
    card.appendChild(full);
  }
  // seam
  const seam = elt('div');
  seam.style.cssText = `position:absolute; left:0; right:0; top:${hh - 1}px; height:2px; background:rgba(0,0,0,.75); box-shadow:0 1px 0 rgba(255,255,255,.05); z-index:6;`;
  card.appendChild(seam);
  // side pins
  const pin = elt('div');
  pin.style.cssText = `position:absolute; left:-4px; right:-4px; top:${hh - 5}px; height:10px; display:flex; justify-content:space-between; z-index:7;`;
  pin.innerHTML = '<span style="width:8px;height:10px;border-radius:3px;background:#313633;"></span><span style="width:8px;height:10px;border-radius:3px;background:#313633;"></span>';
  card.appendChild(pin);
  return card;
}

function timeParts(base, step, ticks, len) {
  const total = base + step * ticks;
  let s = String(((total % Math.pow(10, len)) + Math.pow(10, len)) % Math.pow(10, len)).padStart(len, '0');
  return s;
}

export function FlipClock(t, timeStr, opts = {}) {
  const {
    start = 0, period = 1.05, step = 0, size = 150, label = null, sub = null,
    card: useCard = true, color = '#fff', lang = 'en', tickLabel = null, header = null,
  } = opts;
  const isTime = timeStr.includes(':');
  const base = parseInt(timeStr.replace(/[^0-9]/g, ''), 10) || 0;
  const len = timeStr.replace(/[^0-9]/g, '').length;
  const rawTicks = step ? Math.max(0, Math.floor((t - start) / period)) : 0;
  const maxTicks = opts.maxTicks != null ? opts.maxTicks : (opts.once ? 1 : Infinity);
  const ticks = Math.min(rawTicks, maxTicks);
  // the first interval holds the base number; the flip happens in the next interval
  const flipP = step && rawTicks >= 1 && rawTicks <= maxTicks ? ((t - start) % period) / period : 1;
  const cur = timeParts(base, step, ticks, len);
  const prev = timeParts(base, step, Math.max(0, ticks - 1), len);

  const wrap = elt('div');
  wrap.style.cssText = 'display:flex; flex-direction:column; align-items:center; font-family:Inter,sans-serif;';
  if (header) {
    const hd = elt('div');
    hd.style.cssText = 'display:inline-flex; align-items:center; gap:10px; padding:8px 22px; border-radius:999px; background:rgba(255,255,255,.06); border:1px solid rgba(255,255,255,.12); font-size:22px; font-weight:900; letter-spacing:.20em; text-transform:uppercase; color:var(--accent); margin-bottom:22px;';
    hd.innerHTML = `<span style="width:8px;height:8px;border-radius:50%;background:var(--accent);box-shadow:0 0 12px var(--accent);"></span>${escapeHTML(header)}`;
    wrap.appendChild(hd);
  }
  const row = elt('div');
  row.style.cssText = `display:flex; align-items:center; gap:${isTime ? 16 : 22}px;`;

  let pos = 0;
  const chars = timeStr.split('');
  chars.forEach((ch) => {
    if (ch === ':') {
      const colon = elt('div');
      const on = (Math.floor(t * 2) % 2 === 0) ? 1 : 0.35;
      colon.innerHTML = `<div style="width:18px;height:18px;border-radius:50%;background:${color};opacity:${on};margin-bottom:26px;box-shadow:0 0 20px rgba(var(--accent-rgb),.4);"></div><div style="width:18px;height:18px;border-radius:50%;background:${color};opacity:${on};"></div>`;
      colon.style.cssText = 'display:flex; flex-direction:column; justify-content:center; align-items:center; height:' + (size * 1.38) + 'px;';
      row.appendChild(colon);
    } else {
      const d = parseInt(ch, 10) || 0;
      const c = cur[pos] || '0', p = prev[pos] || c;
      row.appendChild(flipDigit(parseInt(c, 10), parseInt(p, 10), ticks > 0 ? flipP : 1, size));
      pos++;
    }
  });
  wrap.appendChild(row);
  if (label) {
    const l = elt('div', '', null, label);
    l.style.cssText = `margin-top:28px; font-size:26px; font-weight:900; letter-spacing:.18em; text-transform:uppercase; color:var(--accent);`;
    wrap.appendChild(l);
  }
  if (sub) {
    const s = elt('div', '', null, sub);
    s.style.cssText = `margin-top:10px; font-size:22px; font-weight:700; letter-spacing:.06em; color:rgba(255,255,255,.42);`;
    wrap.appendChild(s);
  }
  if (useCard) {
    const card = elt('div');
    card.style.cssText = `padding:46px 54px; border-radius:34px; background:linear-gradient(180deg,rgba(24,27,25,.88),rgba(14,16,15,.9)); border:1px solid rgba(255,255,255,.09); box-shadow:0 40px 90px rgba(0,0,0,.6); backdrop-filter:blur(18px); transform:perspective(1200px) rotateX(2deg);`;
    card.appendChild(wrap);
    return card;
  }
  return wrap;
}

// ─────────────────────────────────────────────────────────────────────────────
// 6b. AudioWaveformCut — waveform + pause-cut scissors
// ─────────────────────────────────────────────────────────────────────────────
export function AudioWaveformCut(t, opts = {}) {
  const {
    start = 0.1, dur = 1.6, cutAt = null, w = 900, h = 370, title = null, kicker = null,
    label = null, sub = null, bars = 58, lang = 'en', cutLabel = null,
  } = opts;
  const card = GlassCard({ w, h, pad: 34, kicker, title: title || null, tilt: true });
  const body = card.body;
  const p = eio(seg(t, start, start + dur));
  const cutT = cutAt == null ? start + dur * 0.62 : cutAt;
  const cutP = spring(seg(t, cutT, cutT + 0.22));
  const chartW = w - 68, chartH = 160;
  const stage = elt('div');
  stage.style.cssText = `position:relative; flex:1; margin-top:10px; display:flex; align-items:center; justify-content:center;`;
  const wave = elt('div');
  wave.style.cssText = `position:relative; width:${chartW}px; height:${chartH}px; display:flex; align-items:center; gap:${Math.max(3, chartW / bars * 0.28)}px;`;
  const vals = Array.from({ length: bars }, (_, i) => {
    const v = Math.abs(Math.sin(i * 0.71 + 1.2) * 0.62 + Math.sin(i * 1.93 + 0.4) * 0.28 + Math.cos(i * 0.33) * 0.10);
    return 0.14 + clamp(v, 0, 1) * 0.86;
  });
  const cutIdx = Math.round(clamp((cutT - start) / dur) * bars);
  vals.forEach((v, i) => {
    const bw = Math.max(4, chartW / bars * 0.56);
    const bh = Math.max(8, v * chartH);
    const played = i < p * bars;
    const afterCut = i >= cutIdx;
    const b = elt('div');
    b.style.cssText = `width:${bw}px; height:${bh}px; border-radius:${bw / 2}px; background:${played ? 'var(--accent)' : 'rgba(255,255,255,.13)'}; box-shadow:${played ? '0 0 16px rgba(var(--accent-rgb),.30)' : 'none'}; opacity:${afterCut ? 0.28 : 1}; transform:translateX(${afterCut ? cutP * 18 : 0}px) scaleY(${afterCut ? 0.72 : 1}); transform-origin:center;`;
    wave.appendChild(b);
  });
  stage.appendChild(wave);

  // playhead
  const px = ((p * bars) / bars) * chartW;
  const head = elt('div');
  head.style.cssText = `position:absolute; left:${px}px; top:14px; width:3px; height:${chartH + 28}px; background:#fff; opacity:.9; box-shadow:0 0 18px rgba(255,255,255,.6);`;
  stage.appendChild(head);

  // cut line + scissors
  const cutX = (cutIdx / bars) * chartW;
  if (cutP > 0) {
    const line = elt('div');
    line.style.cssText = `position:absolute; left:${cutX}px; top:0; width:2px; height:${chartH + 44}px; background:#EF4444; opacity:${cutP * 0.9}; box-shadow:0 0 18px rgba(239,68,68,.45);`;
    stage.appendChild(line);
    const sc = elt('div');
    sc.style.cssText = `position:absolute; left:${cutX - 34}px; top:${-28}px; width:68px; height:68px; transform:rotate(${lerp(-24, 0, cutP)}deg) scale(${0.7 + 0.3 * cutP});`;
    sc.innerHTML = `<svg viewBox="0 0 100 100" width="100%" height="100%"><g fill="none" stroke="#EF4444" stroke-width="5" stroke-linecap="round"><path d="M24 78 L72 26"/><path d="M24 22 L72 74"/><circle cx="89" cy="18" r="9"/><circle cx="89" cy="82" r="9"/></g></svg>`;
    stage.appendChild(sc);
    const cl = elt('div', '', null, cutLabel || (lang === 'pt' ? 'CORTE' : 'CUT'));
    cl.style.cssText = `position:absolute; left:${cutX + 12}px; top:${-38}px; padding:6px 13px; border-radius:999px; background:#EF4444; color:#fff; font-size:15px; font-weight:900; letter-spacing:.12em; opacity:${cutP};`;
    stage.appendChild(cl);
  }
  body.appendChild(stage);

  const foot = elt('div');
  foot.style.cssText = 'display:flex; align-items:center; justify-content:space-between; margin-top:6px;';
  foot.innerHTML = `<div style="font-size:18px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.34);">${escapeHTML(label || 'AUDIO')}</div><div style="font-size:18px;font-weight:800;letter-spacing:.08em;color:rgba(255,255,255,.34);">${escapeHTML(sub || '')}</div>`;
  body.appendChild(foot);
  return card.el;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. CommentCTA — comment pill that types the keyword
// ─────────────────────────────────────────────────────────────────────────────
export function CommentCTA(t, keyword, subtext, opts = {}) {
  const {
    start = 0.1, w = 900, h = 440, lang = 'en', label = null,
    placeholder = null, sub = null, accent = 'var(--accent)', platform = 'comment',
  } = opts;
  const card = GlassCard({ w, h, pad: 40, tilt: true, glow: true });
  const body = card.body;
  const ts = opts.typeAt ?? (start + 0.28);
  const te = opts.typeEnd ?? (ts + Math.min(1.25, keyword.length * 0.085));
  const typed = clamp(Math.floor(keyword.length * eio(seg(t, ts, te))), 0, keyword.length);
  const done = typed >= keyword.length && t > te;
  const caretOn = Math.floor(t * 4.2) % 2 === 0;

  const head = elt('div');
  head.style.cssText = 'display:flex; align-items:center; gap:16px; margin-bottom:30px;';
  head.innerHTML = `
    <div style="position:relative;width:58px;height:58px;border-radius:50%;background:conic-gradient(from 210deg,var(--accent),#34D399,#38BDF8,var(--accent));padding:3px;box-sizing:border-box;">
      <div style="width:100%;height:100%;border-radius:50%;background:#0E100F;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:900;color:#fff;">M</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:3px;">
      <div style="font-size:24px;font-weight:900;color:#fff;letter-spacing:-.02em;">@yourhandle</div>
      <div style="display:flex;align-items:center;gap:8px;font-size:16px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.38);"><span style="width:7px;height:7px;border-radius:50%;background:var(--accent);box-shadow:0 0 10px var(--accent);"></span>${escapeHTML(label || (lang === 'pt' ? 'COMENTE' : 'COMMENT'))}</div>
    </div>`;
  body.appendChild(head);

  const pill = elt('div');
  pill.style.cssText = `position:relative; display:flex; align-items:center; gap:18px; width:100%; height:116px; padding:0 18px 0 32px; box-sizing:border-box; border-radius:999px; background:#0A0C0B; border:1px solid rgba(255,255,255,.12); box-shadow:0 10px 30px rgba(0,0,0,.35), 0 1px 0 rgba(255,255,255,.04) inset;`;
  const txt = elt('div');
  const shown = keyword.slice(0, typed);
  const rest = keyword.slice(typed);
  if (done) {
    txt.innerHTML = `<span style="background:var(--accent);color:#090B0A;border-radius:8px;padding:4px 10px;margin:-4px -10px;">${escapeHTML(keyword)}</span>`;
  } else {
    txt.innerHTML = `<span style="color:#fff;">${escapeHTML(shown)}</span><span style="color:${typed ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.28)'};">${escapeHTML(rest || (placeholder || (lang === 'pt' ? 'Escreva um comentário…' : 'Add a comment…')))}</span>`;
  }
  txt.style.cssText = 'flex:1; font-size:34px; font-weight:800; letter-spacing:-.02em; white-space:nowrap; overflow:hidden;';
  pill.appendChild(txt);
  const caret = elt('div');
  caret.style.cssText = `width:3px; height:42px; border-radius:2px; background:var(--accent); opacity:${done ? 0 : (caretOn ? 1 : 0)}; box-shadow:0 0 12px var(--accent-glow);`;
  pill.appendChild(caret);
  const send = elt('div');
  send.style.cssText = `width:76px; height:76px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:${done ? accent : 'rgba(255,255,255,.06)'}; color:${done ? '#090B0A' : 'rgba(255,255,255,.28)'}; transform:scale(${done ? 1 : 0.9}); box-shadow:${done ? '0 0 30px var(--accent-glow)' : 'none'};`;
  send.innerHTML = `<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>`;
  pill.appendChild(send);
  body.appendChild(pill);

  if (subtext) {
    const s = elt('div');
    const sp = spring(seg(t, te + 0.05, te + 0.55));
    s.textContent = subtext;
    s.style.cssText = `margin-top:26px; font-size:30px; font-weight:800; letter-spacing:-.02em; line-height:1.24; color:rgba(255,255,255,.58); opacity:${sp}; transform:translateY(${(1 - sp) * 14}px);`;
    body.appendChild(s);
  }
  return card.el;
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. StampBadge — heavy rubber stamp + splatter
// ─────────────────────────────────────────────────────────────────────────────
export function StampBadge(t, text, color = 'var(--accent)', opts = {}) {
  const {
    at = 0, size = 108, sub = null, rotate = -6, rough = true, label = null,
    border = 8, outline = 5,
  } = opts;
  const p = seg(t, at, at + 0.16);
  const k = eob(p);
  const scale = lerp(2.25, 1, k);
  const opacity = clamp(p * 3, 0, 1);
  const roughId = uid('rough');
  const wrap = elt('div');
  wrap.style.cssText = `position:relative; display:inline-flex; flex-direction:column; align-items:center; transform:rotate(${rotate}deg) scale(${scale}); opacity:${opacity}; filter:${rough ? `url(#${roughId})` : 'none'};`;

  // rough edge filter
  if (rough) {
    wrap.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute"><filter id="${roughId}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
  }
  const box = elt('div');
  box.style.cssText = `position:relative; padding:24px ${Math.round(size * 0.46)}px 22px; border:${border}px solid ${color}; outline:${outline}px solid ${color}; outline-offset:7px; border-radius:18px; background:rgba(8,9,10,.66); box-shadow:0 0 0 1px rgba(0,0,0,.6), 0 0 46px rgba(0,0,0,.5); text-align:center;`;
  const txt = elt('div', '', null, text);
  txt.style.cssText = `font-family:Inter,sans-serif; font-size:${size}px; font-weight:900; letter-spacing:.025em; line-height:.98; color:${color}; text-shadow:0 0 34px ${color}55; text-transform:uppercase;`;
  box.appendChild(txt);
  if (sub) {
    const s = elt('div', '', null, sub);
    s.style.cssText = `margin-top:12px; font-family:Inter,sans-serif; font-size:${Math.round(size * 0.24)}px; font-weight:900; letter-spacing:.16em; color:${color}; opacity:.82; text-transform:uppercase;`;
    box.appendChild(s);
  }
  wrap.appendChild(box);

  // impact ring
  if (p > 0 && p < 1) {
    const ring = elt('div');
    ring.style.cssText = `position:absolute; inset:-26px; border:4px solid ${color}; border-radius:28px; opacity:${(1 - p) * 0.7}; transform:scale(${1 + p * 0.35}); pointer-events:none;`;
    wrap.appendChild(ring);
  }
  // splatter dots
  for (let i = 0; i < 14; i++) {
    const a = rnd(i * 9.1) * Math.PI * 2, r = 140 + rnd(i * 3.7) * 190;
    const d = elt('div');
    const ds = 3 + rnd(i * 5.3) * 9;
    d.style.cssText = `position:absolute; left:50%; top:50%; width:${ds}px; height:${ds}px; border-radius:50%; background:${color}; opacity:${(0.20 + rnd(i * 2.2) * 0.4) * opacity}; transform:translate(${Math.cos(a) * r}px,${Math.sin(a) * r * 0.55}px);`;
    wrap.appendChild(d);
  }
  if (label) {
    const l = elt('div', '', null, label);
    l.style.cssText = `margin-top:22px; font-family:Inter,sans-serif; font-size:22px; font-weight:900; letter-spacing:.16em; color:rgba(255,255,255,.40); text-transform:uppercase;`;
    wrap.appendChild(l);
  }
  return wrap;
}

// ─────────────────────────────────────────────────────────────────────────────
// extras that make composing shots fast
// ─────────────────────────────────────────────────────────────────────────────

/** a thin full-width rule that draws itself */
export function AccentRule(t, at = 0, opts = {}) {
  const { w = 900, color = 'var(--accent)', h = 4, align = 'center' } = opts;
  const p = spring(seg(t, at, at + 0.55));
  const r = elt('div');
  r.style.cssText = `width:${w}px; height:${h}px; border-radius:${h}px; background:${color}; transform:scaleX(${p}); transform-origin:${align === 'left' ? 'left' : align === 'right' ? 'right' : 'center'}; box-shadow:0 0 22px var(--accent-glow);`;
  return r;
}

/** a floating fact chip with a leader line; x/y are component-local, tx/ty the target in the same box */
export function Callout(text, opts = {}) {
  const { x = 0, y = 0, tx = 0, ty = 0, color = 'var(--accent)', size = 24, showLine = true } = opts;
  const wrap = elt('div');
  wrap.style.cssText = `position:relative; width:1px; height:1px;`;
  if (showLine) {
    const a = Math.atan2(ty - y, tx - x), len = Math.hypot(tx - x, ty - y);
    const ln = elt('div');
    ln.style.cssText = `position:absolute; left:${x}px; top:${y}px; width:${len}px; height:2px; background:${color}; transform-origin:left; transform:rotate(${a}rad); opacity:.55;`;
    wrap.appendChild(ln);
  }
  const pill = elt('div', '', null, text);
  pill.style.cssText = `position:absolute; left:${x}px; top:${y}px; transform:translate(-50%,-50%); padding:10px 16px; border-radius:999px; background:#0C0E0D; border:1px solid ${color}; color:${color}; font-size:${size}px; font-weight:900; letter-spacing:.02em; white-space:nowrap; box-shadow:0 0 24px rgba(0,0,0,.5);`;
  wrap.appendChild(pill);
  return wrap;
}

/** browser/OS chrome bar, useful for "the app did this" shots */
export function WindowBar(opts = {}) {
  const { w = 900, title = '', accent = 'var(--accent)' } = opts;
  const bar = elt('div');
  bar.style.cssText = `width:${w}px; height:64px; border-radius:22px 22px 0 0; background:#151817; border:1px solid rgba(255,255,255,.08); border-bottom:0; display:flex; align-items:center; padding:0 24px; gap:10px; box-sizing:border-box;`;
  bar.innerHTML = `<span style="width:12px;height:12px;border-radius:50%;background:#FF5F57;"></span><span style="width:12px;height:12px;border-radius:50%;background:#FEBC2E;"></span><span style="width:12px;height:12px;border-radius:50%;background:#28C840;"></span><span style="flex:1;text-align:center;font-size:16px;font-weight:800;letter-spacing:.06em;color:rgba(255,255,255,.38);">${escapeHTML(title)}</span><span style="width:46px;"></span>`;
  return bar;
}

/** 9. SplitChoiceCards — side-by-side 3D dark glass comparison cards */
export function SplitChoiceCards(t, left = {}, right = {}, opts = {}) {
  const {
    start = -0.22, stagger = 0.08, w = 956, cardW = 452, cardH = 650,
    dimLeft = 1, dimRight = 1, highlightLeft = false, highlightRight = true,
  } = opts;
  const wrap = elt('div');
  wrap.style.cssText = `position:relative; width:${w}px; height:${cardH}px; display:flex; align-items:center; justify-content:space-between; font-family:Inter,'Space Grotesk',Montserrat,sans-serif;`;

  const makeCard = (cfg, isRight, idx) => {
    const p = spring(seg(t, start + idx * stagger, start + idx * stagger + 0.52));
    const hi = isRight ? highlightRight : highlightLeft;
    const accentCol = cfg.accentColor || (hi ? '#B8FF00' : 'rgba(255,255,255,.22)');
    const dim = isRight ? dimRight : dimLeft;
    const rotY = isRight ? -6.5 : 6.5;
    const card = elt('div');
    card.style.cssText = `
      position:relative; width:${cardW}px; height:${cardH}px; padding:34px 28px; box-sizing:border-box;
      border-radius:28px; border:${hi ? '1.5px' : '1px'} solid ${hi ? 'rgba(184,255,0,.42)' : 'rgba(255,255,255,.11)'};
      background:linear-gradient(180deg, rgba(26,30,28,.95), rgba(14,16,15,.93));
      box-shadow:${hi ? '0 36px 85px rgba(0,0,0,.68), 0 0 46px rgba(184,255,0,.12)' : '0 36px 85px rgba(0,0,0,.65)'}, 0 2px 0 rgba(255,255,255,.06) inset;
      transform:perspective(1200px) rotateY(${rotY}deg) rotateX(2.2deg) translateY(${(1 - p) * 28}px) scale(${(0.95 + 0.05 * p) * (cfg.scale || 1)});
      opacity:${Math.min(1, p * 1.35) * dim}; display:flex; flex-direction:column; justify-content:space-between; overflow:hidden;
    `;
    // top inner highlight + radial glow
    const topHi = elt('div');
    topHi.style.cssText = `position:absolute; left:0; right:0; top:0; height:2px; background:linear-gradient(90deg,transparent,${hi ? 'rgba(184,255,0,.55)' : 'rgba(255,255,255,.22)'},transparent);`;
    card.appendChild(topHi);
    const glow = elt('div');
    glow.style.cssText = `position:absolute; right:-110px; top:-110px; width:300px; height:300px; border-radius:50%; background:radial-gradient(circle, ${hi ? 'rgba(184,255,0,.15)' : 'rgba(255,255,255,.06)'}, transparent 70%); pointer-events:none;`;
    card.appendChild(glow);

    // header tag
    const head = elt('div');
    head.style.cssText = 'display:flex; align-items:center; justify-content:space-between; position:relative; z-index:2;';
    head.innerHTML = `<div style="display:flex;align-items:center;gap:9px;font-size:19px;font-weight:900;letter-spacing:.14em;text-transform:uppercase;color:${hi ? '#B8FF00' : 'rgba(255,255,255,.52)'};">
      <span style="width:8px;height:8px;border-radius:50%;background:${hi ? '#B8FF00' : 'rgba(255,255,255,.45)'};box-shadow:${hi ? '0 0 12px #B8FF00' : 'none'};"></span>${escapeHTML(cfg.kicker || (isRight ? 'OPTION B' : 'OPTION A'))}
    </div>
    <div style="padding:5px 12px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.10);font-size:15px;font-weight:800;letter-spacing:.08em;color:rgba(255,255,255,.55);">${escapeHTML(cfg.tag || '')}</div>`;
    card.appendChild(head);

    // center hero value + pill
    const mid = elt('div');
    mid.style.cssText = 'display:flex; flex-direction:column; align-items:center; text-align:center; gap:18px; position:relative; z-index:2; margin:16px 0;';
    const amt = elt('div', '', null, cfg.amount || '');
    amt.style.cssText = `font-size:${cfg.amountSize || 72}px; font-weight:900; letter-spacing:-.055em; line-height:1; color:${hi ? '#B8FF00' : '#FFFFFF'}; text-shadow:${hi ? '0 0 38px rgba(184,255,0,.32)' : '0 8px 30px rgba(0,0,0,.6)'}; white-space:nowrap;`;
    mid.appendChild(amt);

    if (cfg.pill) {
      const pl = elt('div', '', null, cfg.pill);
      pl.style.cssText = `display:inline-flex; align-items:center; padding:12px 24px; border-radius:999px; font-size:26px; font-weight:900; letter-spacing:.04em; text-transform:uppercase; background:${hi ? '#B8FF00' : 'rgba(255,255,255,.12)'}; color:${hi ? '#08090A' : '#FFFFFF'}; border:1px solid ${hi ? 'transparent' : 'rgba(255,255,255,.18)'}; box-shadow:${hi ? '0 0 28px rgba(184,255,0,.28)' : 'none'};`;
      mid.appendChild(pl);
    }

    if (cfg.sub) {
      const sb = elt('div', '', null, cfg.sub);
      sb.style.cssText = 'font-size:22px; font-weight:800; letter-spacing:.02em; color:rgba(255,255,255,.62); line-height:1.25;';
      mid.appendChild(sb);
    }
    card.appendChild(mid);

    // bottom visual meter / sparkline + footer
    const foot = elt('div');
    foot.style.cssText = 'position:relative; z-index:2; display:flex; flex-direction:column; gap:14px; border-top:1px solid rgba(255,255,255,.08); padding-top:18px;';
    if (cfg.spark === 'exp') {
      foot.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 360 64" width="100%" height="58" style="display:block;overflow:visible;">
        <path d="M 6 58 L 210 57 Q 285 55 318 34 T 354 6" fill="none" stroke="#B8FF00" stroke-width="5" stroke-linecap="round" style="filter:drop-shadow(0 0 10px rgba(184,255,0,.55));"/>
        <circle cx="354" cy="6" r="6" fill="#fff" stroke="#B8FF00" stroke-width="3.5"/>
      </svg>`);
    } else if (cfg.spark === 'flat') {
      foot.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 360 64" width="100%" height="58" style="display:block;overflow:visible;">
        <path d="M 6 32 L 354 32" fill="none" stroke="rgba(255,255,255,.32)" stroke-width="5" stroke-linecap="round" stroke-dasharray="10 8"/>
        <circle cx="354" cy="32" r="5.5" fill="rgba(255,255,255,.55)"/>
      </svg>`);
    }
    if (cfg.footer) {
      const ft = elt('div');
      ft.style.cssText = 'display:flex; align-items:center; justify-content:space-between; font-size:18px; font-weight:800; letter-spacing:.08em; text-transform:uppercase; color:rgba(255,255,255,.46);';
      ft.innerHTML = `<span>${escapeHTML(cfg.footer)}</span><span style="color:${accentCol};">${escapeHTML(cfg.footerRight || '')}</span>`;
      foot.appendChild(ft);
    }
    card.appendChild(foot);
    return card;
  };

  wrap.appendChild(makeCard(left, false, 0));
  wrap.appendChild(makeCard(right, true, 1));

  // Center VS badge
  const vs = elt('div', '', null, opts.vsText || 'OR');
  vs.style.cssText = 'position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:68px; height:68px; border-radius:50%; background:#0E1110; border:2px solid rgba(255,255,255,.18); box-shadow:0 12px 32px rgba(0,0,0,.75); display:flex; align-items:center; justify-content:center; font-size:22px; font-weight:900; letter-spacing:.06em; color:#fff; z-index:6;';
  wrap.appendChild(vs);

  return wrap;
}

/** 10. ExponentialBreakoutChart — flat-then-vertical exponential curve smashing through a red $1M ceiling */
export function ExponentialBreakoutChart(t, opts = {}) {
  const {
    start = 0, end = 3.0, w = 900, h = 500, kicker = 'EXPONENTIAL BREAKOUT',
    title = 'PENNY COMPOUNDING CURVE', dayFrom = 1, dayTo = 28,
     smashAt = null, showSmashBadge = true, ceilingLabel = '$1,000,000 CEILING',
  } = opts;
  const p = eio(seg(t, start, end));
  const curDay = Math.round(lerp(dayFrom, dayTo, p));
  const card = GlassCard({ w, h: h + 165, pad: 32, kicker: null, title: null, tilt: true });
  const body = card.body;

  // Custom header with live DAY ticker pill on the right
  const hdr = elt('div');
  hdr.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:16px; margin-bottom:14px;';
  const leftHdr = elt('div');
  leftHdr.style.cssText = 'flex:1; min-width:0;';
  leftHdr.innerHTML = `<div style="display:flex;align-items:center;gap:10px;font-size:20px;font-weight:800;letter-spacing:.14em;color:rgba(255,255,255,.45);text-transform:uppercase;margin-bottom:8px;"><span style="width:8px;height:8px;border-radius:50%;background:#B8FF00;box-shadow:0 0 12px #B8FF00;"></span>${escapeHTML(kicker)}</div>
    <div style="font-size:31px;font-weight:900;letter-spacing:-.03em;color:#fff;white-space:nowrap;">${escapeHTML(title)}</div>`;
  const dayPill = elt('div');
  const isBreakout = curDay >= 28 || (smashAt != null && t >= smashAt);
  dayPill.style.cssText = `flex-shrink:0; white-space:nowrap; padding:12px 24px; border-radius:999px; background:${isBreakout ? '#B8FF00' : 'rgba(184,255,0,.14)'}; border:1.5px solid #B8FF00; color:${isBreakout ? '#08090A' : '#B8FF00'}; font-size:28px; font-weight:900; letter-spacing:.06em; font-variant-numeric:tabular-nums; box-shadow:0 0 28px rgba(184,255,0,.28);`;
  dayPill.textContent = `DAY ${String(curDay).padStart(2, '0')}`;
  hdr.appendChild(leftHdr);
  hdr.appendChild(dayPill);
  body.appendChild(hdr);

  const innerW = w - 64;
  const padL = 36, padR = 36, padT = 56, padB = 54;
  const plotW = innerW - padL - padR, plotH = h - padT - padB;

  // Build 28-day exponential points (flat up to Day 20, bending up Day 21-25, rocketing Day 26-28 past 1.0M to 1.342M)
  const maxVal = 1342177.28;
  const ceilingVal = 1000000;
  // Slightly exaggerated visual curve exponent so Days 21..25 are visible while still hugging the floor up to Day 20
  const valForDay = (d) => (d <= 20 ? 0.015 * (d / 20) : 0.015 + 0.985 * Math.pow((d - 20) / 8, 2.55));
  const ceilNorm = valForDay(27.58); // $1M sits between Day 27 ($671k) and Day 28 ($1.34M)
  const ceilY = padT + (1 - ceilNorm) * plotH;

  const totalPts = 36;
  const maxDayShown = lerp(dayFrom, dayTo, p);
  const pts = [];
  for (let i = 0; i <= totalPts; i++) {
    const d = 1 + (i / totalPts) * 27;
    const x = padL + ((d - 1) / 27) * plotW;
    const y = padT + (1 - valForDay(d)) * plotH;
    pts.push([x, y, d]);
  }
  const line = smoothPath(pts);
  const progressFrac = clamp((maxDayShown - 1) / 27, 0.02, 1);
  const tip = pointAt(pts, progressFrac);

  const chart = elt('div');
  chart.style.cssText = `position:relative; width:100%; height:${h}px;`;
  const gid = uid('ebg'), fid = uid('ebf');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${innerW} ${h}`);
  svg.setAttribute('width', innerW); svg.setAttribute('height', h);
  svg.style.cssText = 'display:block; overflow:visible;';
  svg.innerHTML = `
    <defs>
      <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="rgba(255,255,255,.38)"/>
        <stop offset=".62" stop-color="#B8FF00"/>
        <stop offset="1" stop-color="#B8FF00"/>
      </linearGradient>
      <linearGradient id="${gid}-area" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="rgba(184,255,0,.28)"/>
        <stop offset="1" stop-color="rgba(184,255,0,0)"/>
      </linearGradient>
      <filter id="${fid}" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="7" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>`;

  // Grid lines
  for (let i = 1; i <= 4; i++) {
    const y = padT + (i / 4) * plotH;
    svg.insertAdjacentHTML('beforeend', `<line x1="${padL}" x2="${innerW - padR}" y1="${y}" y2="${y}" stroke="rgba(255,255,255,.06)" stroke-width="1"/>`);
  }
  // X-axis day markers: DAY 01, DAY 10, DAY 20, DAY 28
  for (const [d, lab] of [[1, 'DAY 01'], [10, 'DAY 10'], [20, 'DAY 20'], [28, 'DAY 28']]) {
    const x = padL + ((d - 1) / 27) * plotW;
    svg.insertAdjacentHTML('beforeend', `<text x="${x}" y="${h - 14}" fill="rgba(255,255,255,.42)" font-size="18" font-weight="800" font-family="Inter,sans-serif" text-anchor="${d === 1 ? 'start' : d === 28 ? 'end' : 'middle'}">${lab}</text>`);
  }

  // Dashed red $1,000,000 ceiling line
  svg.insertAdjacentHTML('beforeend', `
    <line x1="${padL}" x2="${innerW - padR}" y1="${ceilY}" y2="${ceilY}" stroke="#EF4444" stroke-width="3" stroke-dasharray="12 9" opacity=".9"/>
    <rect x="${padL + 8}" y="${ceilY - 38}" width="256" height="30" rx="15" fill="rgba(239,68,68,.16)" stroke="#EF4444" stroke-width="1.2"/>
    <text x="${padL + 136}" y="${ceilY - 17}" fill="#EF4444" font-size="17" font-weight="900" font-family="Inter,sans-serif" text-anchor="middle" letter-spacing="1.5">${escapeHTML(ceilingLabel)}</text>
  `);

  // Area & glowing curve
  const first = pts[0], last = pts[pts.length - 1];
  svg.insertAdjacentHTML('beforeend', `
    <path d="${line} L${last[0]},${padT + plotH} L${first[0]},${padT + plotH} Z" fill="url(#${gid}-area)" opacity="${clamp(progressFrac * 1.2)}"/>
    <path d="${line}" fill="none" stroke="url(#${gid})" stroke-width="8" stroke-linecap="round" filter="url(#${fid})" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1 - progressFrac}"/>
    <circle cx="${tip[0]}" cy="${tip[1]}" r="20" fill="#B8FF00" opacity=".24"/>
    <circle cx="${tip[0]}" cy="${tip[1]}" r="8.5" fill="#fff" stroke="#B8FF00" stroke-width="4.5"/>
  `);

  chart.appendChild(svg);

  // Live value or Smash $1,342,177 badge
  const pennyValues = {
    1: '$0.01', 5: '$0.16', 10: '$5.12', 15: '$163.84', 20: '$5,242',
    21: '$10,485', 22: '$20,971', 23: '$41,943', 24: '$83,886',
    25: '$167,772', 26: '$335,544', 27: '$671,088', 28: '$1,342,177',
  };
  let curValStr = '$5,242';
  for (const k of Object.keys(pennyValues).map(Number).sort((a, b) => a - b)) {
    if (curDay >= k) curValStr = pennyValues[k];
  }
  const smashed = showSmashBadge && (curDay >= 28 || (smashAt != null && t >= smashAt));
  if (smashed) {
    const sp = spring(seg(t, smashAt != null ? smashAt : end - 0.35, (smashAt != null ? smashAt : end - 0.35) + 0.38));
    const smashBadge = elt('div');
    smashBadge.style.cssText = `
      position:absolute; right:26px; top:${Math.max(16, ceilY - 66)}px;
      transform:scale(${0.75 + 0.25 * sp}); opacity:${Math.min(1, sp * 1.5)};
      padding:14px 26px; border-radius:20px; background:#B8FF00; color:#08090A;
      box-shadow:0 0 44px rgba(184,255,0,.65), 0 14px 32px rgba(0,0,0,.6);
      display:flex; flex-direction:column; align-items:flex-end; z-index:5;
    `;
    smashBadge.innerHTML = `<div style="font-size:15px;font-weight:900;letter-spacing:.14em;text-transform:uppercase;opacity:.78;">DAY 28 · CEILING SMASHED</div>
      <div style="font-size:44px;font-weight:900;letter-spacing:-.04em;line-height:1.02;">$1,342,177</div>`;
    chart.appendChild(smashBadge);
  } else {
    const tipBadge = elt('div', '', null, curValStr);
    tipBadge.style.cssText = `
      position:absolute; left:${clamp(tip[0], 110, innerW - 110)}px; top:${Math.max(24, tip[1] - 24)}px;
      transform:translate(-50%,-100%); padding:8px 18px; border-radius:999px;
      background:#131614; border:1.5px solid #B8FF00; color:#B8FF00;
      font-size:24px; font-weight:900; white-space:nowrap; box-shadow:0 8px 24px rgba(0,0,0,.6);
    `;
    chart.appendChild(tipBadge);
  }

  body.appendChild(chart);
  return card.el;
}

/** 11. PayoffGrid30 — 3D-tilted 6x5 (30 days) grid where the final 3 squares glow intensely bright lime */
export function PayoffGrid30(t, opts = {}) {
  const {
    start = 0, w = 900, h = 590, kicker = '30-DAY COMPOUNDING MAP',
    title = 'WHERE THE $5.36M ACTUALLY HAPPENS', banner = '90% OF THE PAYOFF IN THE LAST 3 DAYS',
  } = opts;
  const card = GlassCard({ w, h, pad: 32, kicker, title, tilt: true });
  const body = card.body;

  const stage = elt('div');
  stage.style.cssText = 'position:relative; flex:1; display:flex; align-items:center; justify-content:center; perspective:1100px;';
  const grid = elt('div');
  grid.style.cssText = `
    display:grid; grid-template-columns:repeat(6, 114px); grid-template-rows:repeat(5, 64px);
    gap:12px; transform:rotateX(22deg) rotateY(-5deg) rotateZ(1deg); transform-style:preserve-3d;
  `;

  for (let d = 1; d <= 30; d++) {
    const isLast3 = d >= 28;
    const isWeek4 = d >= 21 && d <= 27;
    const cellAt = start + (d / 30) * 0.75;
    const p = spring(seg(t, cellAt, cellAt + 0.38));
    const cell = elt('div');
    const bg = isLast3
      ? 'linear-gradient(180deg, #D4FF4D, #B8FF00)'
      : isWeek4
        ? 'rgba(184,255,0,.20)'
        : 'rgba(255,255,255,.055)';
    const border = isLast3
      ? '2px solid #FFFFFF'
      : isWeek4
        ? '1px solid rgba(184,255,0,.45)'
        : '1px solid rgba(255,255,255,.10)';
    const shadow = isLast3
      ? '0 0 38px rgba(184,255,0,.85), 0 12px 24px rgba(0,0,0,.6)'
      : 'none';
    const zLift = isLast3 ? 18 * p : 0;
    cell.style.cssText = `
      position:relative; border-radius:14px; background:${bg}; border:${border}; box-shadow:${shadow};
      display:flex; flex-direction:column; align-items:center; justify-content:center;
      transform:translateZ(${zLift}px) scale(${0.88 + 0.12 * p * (isLast3 ? 1.05 : 1)});
      opacity:${Math.min(1, p * 1.4)};
    `;
    const num = elt('div', '', null, `D${String(d).padStart(2, '0')}`);
    num.style.cssText = `font-size:${isLast3 ? 23 : 19}px; font-weight:900; letter-spacing:-.02em; color:${isLast3 ? '#08090A' : isWeek4 ? '#B8FF00' : 'rgba(255,255,255,.45)'};`;
    cell.appendChild(num);
    if (isLast3) {
      const sub = elt('div', '', null, d === 28 ? '$1.3M' : d === 29 ? '$2.7M' : '$5.3M');
      sub.style.cssText = 'font-size:14px; font-weight:900; color:#08090A; opacity:.85; margin-top:1px;';
      cell.appendChild(sub);
    }
    grid.appendChild(cell);
  }
  stage.appendChild(grid);
  body.appendChild(stage);

  // Bottom callout banner inside card
  const bp = spring(seg(t, start + 0.65, start + 1.15));
  const bar = elt('div');
  bar.style.cssText = `
    margin-top:12px; padding:14px 24px; border-radius:18px;
    background:rgba(184,255,0,.14); border:1.5px solid rgba(184,255,0,.55);
    display:flex; align-items:center; justify-content:center; gap:12px;
    font-size:23px; font-weight:900; letter-spacing:.06em; text-transform:uppercase; color:#B8FF00;
    box-shadow:0 0 28px rgba(184,255,0,.18);
    opacity:${bp}; transform:translateY(${(1 - bp) * 12}px);
  `;
  bar.innerHTML = `<span style="width:10px;height:10px;border-radius:50%;background:#B8FF00;box-shadow:0 0 14px #B8FF00;"></span>${escapeHTML(banner)}`;
  body.appendChild(bar);

  return card.el;
}

/** 12. HeroNumberSlam — 0.3s-readable giant single-focus hero number/statement (mg-v5 / se-google / se-demissao DNA) */
export function HeroNumberSlam(t, at, heroText, opts = {}) {
  const {
    size = 210, kicker = null, sub = null, pill = null, color = '#FFFFFF',
    accent = '#B8FF00', inverted = false, ring = true, maxW = 980,
  } = opts;
  const raw = seg(t, at, at + 0.22);
  const k = eob(raw);
  const b = (1 - eo(raw)) * 12;
  const wrap = elt('div');
  wrap.style.cssText = `
    position:relative; width:${maxW}px; display:flex; flex-direction:column;
    align-items:center; justify-content:center; text-align:center;
    font-family:Inter,'Space Grotesk',Montserrat,sans-serif;
  `;

  if (ring && !inverted) {
    const r = elt('div');
    const pulse = 1 + 0.05 * Math.sin(t * 6);
    r.style.cssText = `
      position:absolute; left:50%; top:50%; width:560px; height:560px; border-radius:50%;
      transform:translate(-50%,-50%) scale(${k * pulse});
      background:radial-gradient(circle, ${accent === '#EF4444' ? 'rgba(239,68,68,.18)' : 'rgba(184,255,0,.18)'}, transparent 68%);
      pointer-events:none;
    `;
    wrap.appendChild(r);
  }

  if (kicker) {
    const kp = eob(seg(t, at - 0.04, at + 0.18));
    const kd = elt('div', '', null, kicker);
    kd.style.cssText = `
      font-size:36px; font-weight:900; letter-spacing:.18em; text-transform:uppercase;
      color:${inverted ? 'rgba(8,9,10,.72)' : 'rgba(255,255,255,.58)'};
      margin-bottom:18px; transform:translateY(${(1 - kp) * 18}px); opacity:${clamp(kp * 1.4)};
    `;
    wrap.appendChild(kd);
  }

  const num = elt('div', '', null, heroText);
  const textCol = inverted ? '#08090A' : color;
  const glow = inverted
    ? 'none'
    : (color === '#B8FF00' || accent === '#B8FF00' && color !== '#FFFFFF'
      ? '0 0 64px rgba(184,255,0,.45), 0 14px 40px rgba(0,0,0,.75)'
      : color === '#EF4444'
        ? '0 0 64px rgba(239,68,68,.48), 0 14px 40px rgba(0,0,0,.75)'
        : '0 16px 50px rgba(0,0,0,.8)');
  num.style.cssText = `
    font-size:${size}px; font-weight:900; letter-spacing:-.06em; line-height:.94;
    color:${textCol}; text-shadow:${glow}; white-space:nowrap;
    transform:scale(${lerp(0.45, 1, k)}); filter:blur(${b.toFixed(1)}px);
  `;
  wrap.appendChild(num);

  if (pill) {
    const pp = eob(seg(t, at + 0.07, at + 0.28));
    const pl = elt('div', '', null, pill);
    const pillBg = inverted ? '#08090A' : accent;
    const pillFg = inverted ? '#B8FF00' : (accent === '#EF4444' ? '#FFFFFF' : '#08090A');
    pl.style.cssText = `
      margin-top:32px; padding:16px 38px; border-radius:999px;
      background:${pillBg}; color:${pillFg};
      font-size:38px; font-weight:900; letter-spacing:.05em; text-transform:uppercase;
      box-shadow:${inverted ? '0 18px 44px rgba(0,0,0,.35)' : `0 0 42px ${accent === '#EF4444' ? 'rgba(239,68,68,.42)' : 'rgba(184,255,0,.38)'}`};
      transform:scale(${lerp(0.6, 1, pp)}); opacity:${clamp(pp * 1.5)};
    `;
    wrap.appendChild(pl);
  }

  if (sub) {
    const sp = eob(seg(t, at + 0.1, at + 0.32));
    const sb = elt('div', '', null, sub);
    sb.style.cssText = `
      margin-top:24px; font-size:40px; font-weight:800; letter-spacing:-.02em;
      color:${inverted ? 'rgba(8,9,10,.82)' : 'rgba(255,255,255,.68)'};
      transform:translateY(${(1 - sp) * 16}px); opacity:${clamp(sp * 1.4)};
    `;
    wrap.appendChild(sb);
  }

  return wrap;
}

/** 13. GlowingCoinCard — high-focus 3D card for the $0.01 doubling penny beat */
export function GlowingCoinCard(t, at, opts = {}) {
  const { amount = '$0.01', badge = 'DOUBLES EVERY DAY', kicker = 'OPTION B · THE PENNY' } = opts;
  const p = eob(seg(t, at, at + 0.24));
  const pulse = 1 + 0.04 * Math.sin(t * 8);
  const card = GlassCard({ w: 840, h: 660, pad: 44, tilt: false, glow: true }).el;
  card.style.border = '2px solid rgba(184,255,0,.55)';
  card.style.boxShadow = '0 44px 100px rgba(0,0,0,.78), 0 0 70px rgba(184,255,0,.22)';
  card.style.transform = `perspective(1100px) rotateY(${lerp(-18, -4, p)}deg) rotateX(3deg) scale(${lerp(0.75, 1, p)})`;

  const body = card.querySelector('div:last-child');
  body.style.alignItems = 'center';
  body.style.justifyContent = 'space-between';

  const top = elt('div');
  top.style.cssText = 'display:flex; align-items:center; gap:12px; font-size:28px; font-weight:900; letter-spacing:.16em; color:#B8FF00; text-transform:uppercase;';
  top.innerHTML = `<span style="width:12px;height:12px;border-radius:50%;background:#B8FF00;box-shadow:0 0 18px #B8FF00;"></span>${escapeHTML(kicker)}`;
  body.appendChild(top);

  const orb = elt('div');
  orb.style.cssText = 'position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center; my:auto;';
  orb.innerHTML = `
    <div style="position:absolute;width:420px;height:420px;border-radius:50%;border:2px dashed rgba(184,255,0,.35);transform:scale(${pulse}) rotate(${(t * 28).toFixed(1)}deg);"></div>
    <div style="position:absolute;width:320px;height:320px;border-radius:50%;background:radial-gradient(circle,rgba(184,255,0,.26),transparent 70%);transform:scale(${pulse});"></div>
    <div style="position:relative;font-size:205px;font-weight:900;letter-spacing:-.06em;line-height:1;color:#B8FF00;text-shadow:0 0 60px rgba(184,255,0,.55),0 12px 36px rgba(0,0,0,.8);transform:scale(${pulse});">${escapeHTML(amount)}</div>
  `;
  body.appendChild(orb);

  const bot = elt('div', '', null, badge);
  bot.style.cssText = 'padding:16px 40px; border-radius:999px; background:#B8FF00; color:#08090A; font-size:36px; font-weight:900; letter-spacing:.05em; text-transform:uppercase; box-shadow:0 0 40px rgba(184,255,0,.45);';
  body.appendChild(bot);

  return card;
}

/** 14. MonolithBars3D — unboxed stage monolith comparison ($1,000,000 tall pillar vs microscopic $5,242 speck) */
export function MonolithBars3D(t, start, opts = {}) {
  const { leftVal = '$1,000,000', rightVal = '$5,242', header = 'DAY 20 OF 30' } = opts;
  const wrap = elt('div');
  wrap.style.cssText = 'position:relative; width:920px; height:940px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; font-family:Inter,sans-serif;';

  const hd = elt('div');
  hd.style.cssText = 'padding:12px 34px; border-radius:999px; background:rgba(255,255,255,.07); border:1.5px solid rgba(255,255,255,.16); font-size:32px; font-weight:900; letter-spacing:.14em; color:#FFFFFF; text-transform:uppercase;';
  hd.textContent = header;
  wrap.appendChild(hd);

  const stage = elt('div');
  stage.style.cssText = 'position:relative; width:860px; height:680px; transform:perspective(1200px) rotateY(-6deg) rotateX(4deg);';

  const floor = elt('div');
  floor.style.cssText = 'position:absolute; left:30px; right:30px; bottom:90px; height:3px; background:rgba(255,255,255,.22); box-shadow:0 0 24px rgba(255,255,255,.15);';
  stage.appendChild(floor);

  const kL = eob(seg(t, start, start + 0.35));
  const hL = Math.round(480 * clamp(kL, 0, 1.08));
  const leftCol = elt('div');
  leftCol.style.cssText = `
    position:absolute; left:110px; bottom:93px; width:230px; height:${hL}px;
    border-radius:24px 24px 6px 6px;
    background:linear-gradient(180deg, rgba(255,255,255,.38), rgba(255,255,255,.11));
    border:1.5px solid rgba(255,255,255,.32);
    box-shadow:0 24px 60px rgba(0,0,0,.75), 0 2px 0 rgba(255,255,255,.5) inset;
  `;
  stage.appendChild(leftCol);

  const leftNum = elt('div', '', null, leftVal);
  leftNum.style.cssText = `
    position:absolute; left:225px; bottom:${93 + hL + 22}px; transform:translateX(-50%);
    font-size:74px; font-weight:900; letter-spacing:-.05em; color:#FFFFFF; white-space:nowrap;
    text-shadow:0 10px 30px rgba(0,0,0,.85);
  `;
  stage.appendChild(leftNum);

  const leftLab = elt('div', '', null, 'CASH');
  leftLab.style.cssText = 'position:absolute; left:225px; bottom:24px; transform:translateX(-50%); font-size:36px; font-weight:900; letter-spacing:.08em; color:rgba(255,255,255,.65);';
  stage.appendChild(leftLab);

  const kR = eob(seg(t, start + 0.14, start + 0.48));
  const hR = Math.round(18 * clamp(kR, 0, 1.15));
  const rightCol = elt('div');
  rightCol.style.cssText = `
    position:absolute; left:520px; bottom:93px; width:230px; height:${hR}px;
    border-radius:10px; background:#B8FF00;
    box-shadow:0 0 42px rgba(184,255,0,.75);
  `;
  stage.appendChild(rightCol);

  const rightNum = elt('div', '', null, rightVal);
  rightNum.style.cssText = `
    position:absolute; left:635px; bottom:${93 + hR + 22}px; transform:translateX(-50%) scale(${clamp(kR, 0, 1.1)});
    font-size:76px; font-weight:900; letter-spacing:-.05em; color:#B8FF00; white-space:nowrap;
    text-shadow:0 0 36px rgba(184,255,0,.45), 0 10px 30px rgba(0,0,0,.85);
  `;
  stage.appendChild(rightNum);

  const rightBadge = elt('div', '', null, '-99.5% BEHIND');
  rightBadge.style.cssText = `
    position:absolute; left:635px; bottom:${93 + hR + 114}px; transform:translateX(-50%) scale(${clamp(kR, 0, 1)});
    padding:10px 24px; border-radius:999px; background:rgba(239,68,68,.18); border:2px solid #EF4444;
    color:#EF4444; font-size:26px; font-weight:900; letter-spacing:.06em; white-space:nowrap;
  `;
  stage.appendChild(rightBadge);

  const rightLab = elt('div', '', null, 'PENNY');
  rightLab.style.cssText = 'position:absolute; left:635px; bottom:24px; transform:translateX(-50%); font-size:36px; font-weight:900; letter-spacing:.08em; color:#B8FF00;';
  stage.appendChild(rightLab);

  wrap.appendChild(stage);
  return wrap;
}

/** 15. BreakoutCurveStage — unboxed high-voltage exponential curve shattering the red $1,000,000 ceiling */
export function BreakoutCurveStage(t, start, end, opts = {}) {
  const { dayFrom = 20, dayTo = 28, smashAt = null } = opts;
  const p = eio(seg(t, start, end));
  const curDayF = lerp(dayFrom, dayTo, p);
  const curDay = Math.min(28, Math.max(dayFrom, Math.round(curDayF)));
  const isSmashed = smashAt != null ? t >= smashAt : curDay >= 28;

  const vals = {
    20: '$5,242', 21: '$10,485', 22: '$20,971', 23: '$41,943',
    24: '$83,886', 25: '$167,772', 26: '$335,544', 27: '$671,088', 28: '$1,342,177',
  };
  const valStr = vals[curDay] || '$5,242';

  const wrap = elt('div');
  wrap.style.cssText = 'position:relative; width:960px; height:980px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; font-family:Inter,sans-serif;';

  const top = elt('div');
  top.style.cssText = 'display:flex; flex-direction:column; align-items:center; gap:10px;';
  const dayTag = elt('div', '', null, `DAY ${curDay}`);
  dayTag.style.cssText = `
    padding:12px 38px; border-radius:999px;
    background:${isSmashed ? '#B8FF00' : 'rgba(184,255,0,.16)'};
    border:2px solid #B8FF00;
    color:${isSmashed ? '#08090A' : '#B8FF00'};
    font-size:44px; font-weight:900; letter-spacing:.08em;
    box-shadow:0 0 38px rgba(184,255,0,.35);
  `;
  top.appendChild(dayTag);

  const bigVal = elt('div', '', null, valStr);
  bigVal.style.cssText = `
    font-size:${isSmashed ? 142 : 118}px; font-weight:900; letter-spacing:-.055em; line-height:1;
    color:${isSmashed ? '#B8FF00' : '#FFFFFF'};
    text-shadow:${isSmashed ? '0 0 60px rgba(184,255,0,.55)' : '0 10px 34px rgba(0,0,0,.8)'};
    margin-top:8px;
  `;
  top.appendChild(bigVal);
  wrap.appendChild(top);

  const chartW = 920, chartH = 560;
  const padL = 40, padR = 50, padT = 60, padB = 70;
  const plotW = chartW - padL - padR, plotH = chartH - padT - padB;
  const valForDay = (d) => (d <= 20 ? 0.02 * (d / 20) : 0.02 + 0.98 * Math.pow((d - 20) / 8, 2.45));
  const ceilY = padT + (1 - valForDay(27.45)) * plotH;

  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const d = 1 + (i / 40) * 27;
    const x = padL + ((d - 1) / 27) * plotW;
    const y = padT + (1 - valForDay(d)) * plotH;
    pts.push([x, y]);
  }
  const line = smoothPath(pts);
  const prog = clamp((curDayF - 1) / 27, 0.02, 1);
  const tip = pointAt(pts, prog);

  const box = elt('div');
  box.style.cssText = `position:relative; width:${chartW}px; height:${chartH}px;`;
  const gid = uid('bcs'), fid = uid('bcf');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${chartW} ${chartH}`);
  svg.setAttribute('width', chartW); svg.setAttribute('height', chartH);
  svg.style.cssText = 'display:block; overflow:visible;';

  const smashX = padL + (26.45 / 27) * plotW;
  svg.innerHTML = `
    <defs>
      <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="rgba(255,255,255,.35)"/>
        <stop offset=".55" stop-color="#B8FF00"/>
        <stop offset="1" stop-color="#B8FF00"/>
      </linearGradient>
      <linearGradient id="${gid}-a" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="rgba(184,255,0,.32)"/>
        <stop offset="1" stop-color="rgba(184,255,0,0)"/>
      </linearGradient>
      <filter id="${fid}" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="9" result="b"/>
        <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <line x1="${padL}" x2="${chartW - padR}" y1="${padT + plotH}" y2="${padT + plotH}" stroke="rgba(255,255,255,.22)" stroke-width="3"/>
    <line x1="${padL}" x2="${chartW - padR}" y1="${ceilY}" y2="${ceilY}" stroke="#EF4444" stroke-width="4" stroke-dasharray="14 10"/>
    <rect x="${padL}" y="${ceilY - 52}" width="310" height="42" rx="21" fill="rgba(239,68,68,.20)" stroke="#EF4444" stroke-width="2"/>
    <text x="${padL + 155}" y="${ceilY - 24}" fill="#EF4444" font-size="22" font-weight="900" font-family="Inter,sans-serif" text-anchor="middle" letter-spacing="2">$1,000,000 CEILING</text>
    <path d="${line} L${pts[pts.length - 1][0]},${padT + plotH} L${pts[0][0]},${padT + plotH} Z" fill="url(#${gid}-a)" opacity="${prog}"/>
    <path d="${line}" fill="none" stroke="url(#${gid})" stroke-width="12" stroke-linecap="round" filter="url(#${fid})" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${1 - prog}"/>
    ${isSmashed ? `<circle cx="${smashX}" cy="${ceilY}" r="42" fill="none" stroke="#B8FF00" stroke-width="4" opacity=".75"/><circle cx="${smashX}" cy="${ceilY}" r="18" fill="#FFFFFF"/>` : ''}
    <circle cx="${tip[0]}" cy="${tip[1]}" r="28" fill="#B8FF00" opacity=".32"/>
    <circle cx="${tip[0]}" cy="${tip[1]}" r="12" fill="#FFFFFF" stroke="#B8FF00" stroke-width="6"/>
    <text x="${padL}" y="${chartH - 16}" fill="rgba(255,255,255,.55)" font-size="24" font-weight="900" font-family="Inter,sans-serif">DAY 01</text>
    <text x="${padL + (19 / 27) * plotW}" y="${chartH - 16}" fill="rgba(255,255,255,.55)" font-size="24" font-weight="900" font-family="Inter,sans-serif" text-anchor="middle">DAY 20</text>
    <text x="${chartW - padR}" y="${chartH - 16}" fill="#B8FF00" font-size="24" font-weight="900" font-family="Inter,sans-serif" text-anchor="end">DAY 28</text>
  `;
  box.appendChild(svg);
  wrap.appendChild(box);

  return wrap;
}

/** 16. IsometricGrid30 — unboxed 3D isometric 6x5 grid (mg-quadrado style) where final 3 squares ignite */
export function IsometricGrid30(t, start, opts = {}) {
  const { headline = '90% IN 3 DAYS', sub = 'DAYS 28, 29 & 30' } = opts;
  const wrap = elt('div');
  wrap.style.cssText = 'position:relative; width:960px; height:980px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; font-family:Inter,sans-serif;';

  const top = elt('div');
  top.style.cssText = 'display:flex; flex-direction:column; align-items:center; text-align:center;';
  top.innerHTML = `
    <div style="font-size:32px;font-weight:900;letter-spacing:.18em;color:#B8FF00;text-transform:uppercase;margin-bottom:10px;">${escapeHTML(sub)}</div>
    <div style="font-size:112px;font-weight:900;letter-spacing:-.055em;line-height:.95;color:#FFFFFF;text-shadow:0 12px 40px rgba(0,0,0,.8);">${escapeHTML(headline)}</div>
  `;
  wrap.appendChild(top);

  const stage = elt('div');
  stage.style.cssText = 'position:relative; width:920px; height:680px; display:flex; align-items:center; justify-content:center; perspective:1100px;';
  const grid = elt('div');
  grid.style.cssText = `
    display:grid; grid-template-columns:repeat(6, 126px); grid-template-rows:repeat(5, 86px);
    gap:14px; transform:rotateX(36deg) rotateZ(-12deg) rotateY(4deg); transform-style:preserve-3d;
  `;

  for (let d = 1; d <= 30; d++) {
    const isLast3 = d >= 28;
    const isWeek4 = d >= 21 && d <= 27;
    const cellAt = start + (d / 30) * 0.45;
    const p = eob(seg(t, cellAt, cellAt + 0.28));
    const cell = elt('div');
    const bg = isLast3
      ? 'linear-gradient(180deg, #E2FF70, #B8FF00)'
      : isWeek4
        ? 'rgba(184,255,0,.22)'
        : 'rgba(255,255,255,.065)';
    const border = isLast3
      ? '3px solid #FFFFFF'
      : isWeek4
        ? '1.5px solid rgba(184,255,0,.5)'
        : '1px solid rgba(255,255,255,.12)';
    const shadow = isLast3
      ? '0 0 54px rgba(184,255,0,.95), 0 18px 34px rgba(0,0,0,.75)'
      : '0 10px 24px rgba(0,0,0,.45)';
    const zLift = isLast3 ? 34 * clamp(p, 0, 1.15) : 0;
    cell.style.cssText = `
      position:relative; border-radius:16px; background:${bg}; border:${border}; box-shadow:${shadow};
      display:flex; flex-direction:column; align-items:center; justify-content:center;
      transform:translateZ(${zLift.toFixed(1)}px) scale(${0.85 + 0.15 * clamp(p, 0, 1.1) * (isLast3 ? 1.08 : 1)});
      opacity:${clamp(p * 1.5)};
    `;
    const num = elt('div', '', null, isLast3 ? (d === 28 ? '$1.3M' : d === 29 ? '$2.7M' : '$5.3M') : String(d).padStart(2, '0'));
    num.style.cssText = `font-size:${isLast3 ? 30 : 26}px; font-weight:900; letter-spacing:-.04em; color:${isLast3 ? '#08090A' : isWeek4 ? '#B8FF00' : 'rgba(255,255,255,.45)'};`;
    cell.appendChild(num);
    grid.appendChild(cell);
  }
  stage.appendChild(grid);
  wrap.appendChild(stage);
  return wrap;
}

export { odometer };
