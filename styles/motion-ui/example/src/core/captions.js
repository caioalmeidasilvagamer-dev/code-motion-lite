// High-retention lower-third kinetic captions (inspired by se-demissao, se-dia, se-posts).
// Automatically splits long sentences into punchy 3-5 word single-line beats (1-to-1 matched with Whisper words)
// so captions refresh every ~1.0s at 56-62px with zero multi-line clutter, and adapts to full-screen color inversion.
import { clamp, seg, eob, elt } from './lib.js';
import { T, lineWords } from './timing.js';

export const CAP = { bottom: 235, width: 960, size: 60, min: 48 };

let caps = [], root = null, stamp = null, builtIdx = -1;

const cleanKey = (w) => String(w || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

function chunkLineWords(words) {
  if (words.length <= 5) return [words];
  const out = [];
  let cur = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    cur.push(w);
    const hasPunct = /[,.;?!]$/.test(w.txt);
    const rem = words.length - 1 - i;
    if ((hasPunct && cur.length >= 2 && rem >= 2) || (cur.length >= 4 && rem >= 2) || cur.length >= 5) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) {
    if (cur.length === 1 && out.length) out[out.length - 1].push(cur[0]);
    else out.push(cur);
  }
  return out;
}

export function buildCaptions(script) {
  caps = [];
  script.lines.forEach((ln, i) => {
    if (script.captions === false || ln.caption === false) return;
    const ws = lineWords(i);
    if (!ws.length) return;
    const capTokens = ln.caps
      ? String(ln.caps).replace(/\|/g, ' ').trim().split(/\s+/).filter(Boolean)
      : null;
    const redSet = new Set((ln.redWords || []).map(cleanKey));
    const limeSet = new Set((ln.limeWords || []).map(cleanKey));
    const lineAccent = ln.accent || 'lime';
    const words = ws.map((w, j) => {
      const rawCap = capTokens && capTokens[j] ? capTokens[j].replace(/^\*/, '') : w.w;
      const k = cleanKey(rawCap);
      let tone = lineAccent;
      if (redSet.has(k)) tone = 'red';
      else if (limeSet.has(k)) tone = 'lime';
      else if (typeof ln.splitToneAt === 'number' && j >= ln.splitToneAt) tone = ln.postTone || 'lime';
      return { txt: rawCap, s: w.s, e: w.e, tone };
    });

    const groups = chunkLineWords(words);
    groups.forEach((g, gi) => {
      const isFirstOfVideo = i === 0 && gi === 0;
      const isLastOfLine = gi === groups.length - 1;
      caps.push({
        id: caps.length,
        line: i,
        s: isFirstOfVideo ? 0 : g[0].s - 0.04,
        e: isLastOfLine ? T.lines[i].end + 0.28 : groups[gi + 1][0].s - 0.04,
        words: g,
        text: g.map((w) => w.txt).join(' '),
      });
    });
  });

  // Seamless hold until next chunk starts, never overlapping
  caps.forEach((c, k) => {
    const n = caps[k + 1];
    if (n) c.e = Math.min(n.s - 0.005, Math.max(c.e, n.s - 0.005));
  });
  return caps;
}
export const captionList = () => caps;

function ensureRoot() {
  if (root) return root;
  root = document.getElementById('captions');
  if (!root) { root = elt('div'); root.id = 'captions'; document.getElementById('stage').appendChild(root); }
  stamp = null;
  return root;
}

function makeLine(c) {
  const wrap = elt('div', 'mui-caption');
  wrap.style.cssText = `
    position:absolute; left:50%; bottom:${CAP.bottom}px; transform:translateX(-50%);
    width:${CAP.width}px; display:flex; flex-wrap:wrap; justify-content:center; align-items:center;
    gap:6px .24em; text-align:center; text-wrap:balance; pointer-events:none;
    font-family:Inter,'Space Grotesk',Montserrat,sans-serif; font-weight:900;
    letter-spacing:-.04em; line-height:1.08;
    transition:none;
  `;
  const chars = c.text.length;
  const size = Math.round(clamp(CAP.size - Math.max(0, chars - 20) * 0.55, CAP.min, CAP.size));
  wrap.style.fontSize = size + 'px';
  c.words.forEach((w, i) => {
    const s = elt('span', 'cw', null, w.txt);
    s.style.cssText = 'display:inline-block; position:relative; padding:2px 10px; margin:0 -4px; border-radius:10px; will-change:transform,color,background;';
    s.dataset.i = String(i);
    wrap.appendChild(s);
  });
  return wrap;
}

export function drawCaptions(t, inverted = false) {
  ensureRoot();
  const c = caps.find((c) => t >= c.s - 0.03 && t <= c.e);
  if (!c) { if (stamp) { stamp.remove(); stamp = null; builtIdx = -1; } root.style.opacity = '0'; return; }
  root.style.opacity = '1';

  if (builtIdx !== c.id || !stamp) {
    if (stamp) stamp.remove();
    stamp = makeLine(c);
    stamp.style.top = 'auto';
    root.appendChild(stamp);
    builtIdx = c.id;
  }

  const lt = t - c.s;
  const p = c.id === 0 && t < 0.25 ? 1 : eob(seg(lt, 0, 0.18));
  const size = parseFloat(stamp.style.fontSize) || CAP.size;
  stamp.style.opacity = String(clamp(lt * 10 + (c.id === 0 ? 1 : 0.2), 0, 1));
  stamp.style.transform = `translateX(-50%) translateY(${(1 - p) * size * 0.22}px) scale(${0.92 + 0.08 * p})`;

  let active = -1;
  for (let i = 0; i < c.words.length; i++) if (t >= c.words[i].s - 0.025) active = i;
  if (active < 0) active = 0;
  const spans = stamp.children;
  for (let i = 0; i < spans.length; i++) {
    const s = spans[i];
    const w = c.words[i];
    const on = i === active;
    const past = i < active;
    const isRed = w && w.tone === 'red';
    if (inverted) {
      s.style.background = on ? '#08090A' : 'transparent';
      s.style.color = on ? '#B8FF00' : past ? 'rgba(8,9,10,.88)' : 'rgba(8,9,10,.42)';
      s.style.textShadow = 'none';
      s.style.transform = on ? 'translateY(-3px) scale(1.06)' : 'translateY(0) scale(1)';
    } else {
      const hiCol = isRed ? '#EF4444' : '#B8FF00';
      const hiBg = isRed ? 'rgba(239,68,68,.18)' : 'rgba(184,255,0,.16)';
      const hiBorder = isRed ? '1.5px solid rgba(239,68,68,.55)' : '1.5px solid rgba(184,255,0,.55)';
      const hiGlow = isRed ? 'rgba(239,68,68,.45)' : 'rgba(184,255,0,.38)';
      s.style.background = on ? hiBg : 'transparent';
      s.style.border = on ? hiBorder : '1.5px solid transparent';
      s.style.color = on ? hiCol : past ? 'rgba(255,255,255,.86)' : 'rgba(255,255,255,.36)';
      s.style.textShadow = on ? `0 0 24px ${hiGlow}, 0 2px 16px rgba(0,0,0,.95)` : '0 3px 18px rgba(0,0,0,.95)';
      s.style.transform = on ? 'translateY(-3px) scale(1.06)' : 'translateY(0) scale(1)';
    }
  }
}

export function captionAt(t) { return caps.find((c) => t >= c.s && t <= c.e) || null; }
