// Timing: every cut, word and number is placed on the narration's clock.
//   data/lines.json  { duration, lines: [{ i, text, start, end }] }   (voice.py, or estimate.py)
//   data/words.json  [{ w, line, s, e }]                              (words.py, or estimate.py)
// L(i) = line start · Le(i) = line end · Wd(word, line) = start of the first word matching the prefix.
export const T = { dur: 0, lines: [], words: [] };

const norm = (w) => String(w).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9']+/g, '');

export async function loadTiming() {
  const get = async (f) => { const r = await fetch(f, { cache: 'no-store' }); if (!r.ok) throw new Error(`missing ${f}: run voice.py + words.py (or estimate.py)`); return r.json(); };
  const lines = await get('data/lines.json'), words = await get('data/words.json');
  T.lines = lines.lines; T.words = words; T.dur = lines.duration;
  return T;
}

export const L = (i) => { const l = T.lines[i]; if (!l) throw new Error(`no line ${i}`); return l.start; };
export const Le = (i) => { const l = T.lines[i]; if (!l) throw new Error(`no line ${i}`); return l.end; };
export function Wd(word, line, which = 's') {
  const n = norm(word);
  const hit = T.words.find((w) => (line == null || w.line === line) && norm(w.w).startsWith(n));
  if (!hit) throw new Error(`word "${word}" not found${line != null ? ` in line ${line}` : ''}`);
  return hit[which];
}
export const lineWords = (i) => T.words.filter((w) => w.line === i);
export const wordAt = (t) => {
  let lo = 0, hi = T.words.length - 1, hit = null;
  while (lo <= hi) { const m = (lo + hi) >> 1; const w = T.words[m]; if (w.s <= t) { hit = w; lo = m + 1; } else hi = m - 1; }
  return hit;
};
