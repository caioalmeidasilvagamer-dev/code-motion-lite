// The per-video file: shot list + sound cues for "THE RULE OF 72" (38 s, 11 cuts).
// Every shot is a pure function of local time `lt`; every reveal is placed on a measured word.
// Components take ABSOLUTE film time `t` plus absolute start/end times, so timings below use `st + x`.
import { L, T, Wd } from './core/timing.js';
import { clamp, seg, lerp, spring, ACCENTS } from './core/lib.js';
import * as K from './components.js';

const cut = (i) => Math.max(0, L(i) - 0.05);

export function buildShots() {
  const shots = [], cues = [];
  const add = (s) => shots.push(s);
  const cue = (t, type, opts = {}) => cues.push({ t: +Math.max(0, t).toFixed(3), type, ...opts });

  // S01 - hook (starts at -0.18 so frame 0.0s opens at 100% brightness with kinetic motion underway)
  add({ id: 'S01', at: 0, note: 'hook: kinetic headline, 72 badge, one accent rule',
    draw(lt, d, t, S) {
      // a ghost 72 behind the headline (added first so the type stays on top)
      const ghost = K.AnimatedCounter(t, -0.15, 1.4, 0, 72, 'int', { size: 520, label: null, sub: null, glow: false });
      ghost.style.opacity = '0.035';
      ghost.style.filter = 'blur(2px)';
      if (ghost.lastElementChild) ghost.lastElementChild.style.display = 'none';
      S.add(ghost, { x: 540, y: 880 });
      S.add(K.KineticHeadline(t, 'YOUR MONEY CAN DOUBLE', {
        start: -0.18, size: 126, highlight: ['DOUBLE'], kicker: 'THE RULE OF 72', maxW: 940,
        sub: 'No saving. No luck. Just one number.',
      }), { x: 540, y: 720 });
      const p = K.Pill('2 DIGITS', { solid: true, size: 30 });
      p.style.transform = `scale(${spring(seg(t, 1.55, 2.05))})`;
      p.style.opacity = String(clamp((t - 1.55) * 4));
      S.add(p, { x: 540, y: 1215 });
    } });
  cue(0.02, 'ui_whoosh', { gain: 0.75 });
  cue(0.12, 'ui_pop', { gain: 0.65 });
  cue(1.62, 'ui_pop', { gain: 0.55 });
  cue(Wd('two-digit', 0) - 0.05, 'ui_tick', { gain: 0.45 });

  // S02 - 72
  {
    const st = cut(1);
    add({ id: 'S02', at: st, note: 'counter 0 to 72, the rule lands on "seventy-two"',
      draw(lt, d, t, S) {
        const hit = Wd('seventy-two', 1);
        S.add(K.AnimatedCounter(t, st + 0.1, Math.max(st + 0.9, hit + 0.35), 0, 72, 'int', {
          size: 330, label: 'THE RULE', sub: 'divide it by your annual return',
        }), { x: 540, y: 780 });
        S.add(K.Pill('72 / 8', { solid: true, size: 34 }), { x: 540, y: 1190 });
        S.add(K.AccentRule(t, st + 0.3, { w: 520 }), { x: 540, y: 1260 });
      } });
    cue(st + 0.06, 'ui_whoosh', { gain: 0.7 });
    cue(st + 0.12, 'ui_tick', { gain: 0.5 });
    cue(st + 0.55, 'ui_tick', { gain: 0.4 });
    cue(st + 0.95, 'ui_thud', { gain: 0.55 });
  }

  // S03 - nine years (flip clock)
  {
    const st = cut(2);
    add({ id: 'S03', at: st, note: 'flip clock 08 to 09 on "nine"',
      draw(lt, d, t, S) {
        S.add(K.FlipClock(t, '08', {
          start: st, step: 1, period: 1.15, once: true, size: 180, label: 'YEARS TO DOUBLE', sub: 'AT 8%',
        }), { x: 540, y: 860 });
        S.add(K.Pill('AT 8%', { solid: true, size: 32 }), { x: 540, y: 1230 });
        const soft = K.KineticHeadline(t, 'ONE NUMBER. NO GUESSWORK.', {
          start: st + 0.55, size: 46, highlight: ['NO'], maxW: 820, rule: false,
        });
        soft.style.opacity = '0.55';
        S.add(soft, { x: 540, y: 430 });
      } });
    cue(st + 0.05, 'ui_whoosh', { gain: 0.7 });
    cue(st + 1.15, 'ui_tick', { gain: 0.55 });
    cue(st + 1.55, 'ui_thud', { gain: 0.5 });
  }

  // S04 - 8% vs 12%
  {
    const st = cut(3);
    add({ id: 'S04', at: st, note: 'bar compare: 9 years vs 6 years, -33% badge',
      draw(lt, d, t, S) {
        S.add(K.BarCompare(t, [
          { label: '8%', value: 9, display: '9 YEARS', sub: 'your return', accent: false, color: 'rgba(255,255,255,.18)' },
          { label: '12%', value: 6, display: '6 YEARS', sub: 'your return', accent: true, deltaText: '-33%' },
        ], { start: st + 0.08, stagger: 0.18, kicker: 'SAME MONEY. LESS TIME.', title: 'TIME TO DOUBLE' }), { x: 540, y: 930 });
        const note = K.Pill('+4 POINTS = 3 YEARS', { size: 24, accent: 'rgba(255,255,255,.56)', bg: 'rgba(255,255,255,.035)' });
        note.style.opacity = String(clamp((t - st - 1.05) * 4));
        S.add(note, { x: 540, y: 1245 });
      } });
    cue(st + 0.05, 'ui_whoosh', { gain: 0.7 });
    cue(st + 0.25, 'ui_pop', { gain: 0.55 });
    cue(st + 0.48, 'ui_pop', { gain: 0.55 });
    cue(Wd('six', 3) - 0.08, 'ui_thud', { gain: 0.55 });
  }

  // S05 - Rule of 72 stamp
  {
    const st = cut(4);
    const stampAt = st + 0.22;
    add({ id: 'S05', at: st, note: 'rubber stamp RULE 72, reverse headline',
      shake: [{ at: stampAt, amp: 19 }],
      draw(lt, d, t, S) {
        S.add(K.KineticHeadline(t, "THAT'S THE RULE", {
          start: st + 0.02, size: 62, highlight: ['RULE'], kicker: 'THE FORMULA', maxW: 900, rule: false,
        }), { x: 540, y: 520 });
        S.add(K.StampBadge(t, 'RULE 72', 'var(--accent)', {
          at: stampAt, size: 118, sub: 'WORKS BOTH WAYS', rotate: -5.5,
        }), { x: 540, y: 900 });
        S.add(K.KineticHeadline(t, 'AND IT WORKS IN REVERSE', {
          start: st + 1.45, size: 58, highlight: ['REVERSE'], maxW: 900, rule: false,
        }), { x: 540, y: 1240 });
      } });
    cue(st + 0.04, 'ui_whoosh', { gain: 0.7 });
    cue(stampAt, 'ui_thud', { gain: 0.8 });
    cue(st + 1.5, 'ui_pop', { gain: 0.6 });
  }

  // S06 - inflation news clipping
  {
    const st = cut(5);
    add({ id: 'S06', at: st, note: 'news card, marker swipe, red circle around 2%',
      draw(lt, d, t, S) {
        S.add(K.NewsHighlightCard(t,
          'INFLATION IS EATING YOUR CASH',
          'THE RULE OF 72 - 2% A YEAR',
          'EATING', '2%',
          { start: st + 0.06, rotate: -2.4, circleColor: '#EF4444', lang: 'en' }), { x: 540, y: 930 });
        const tag = K.Pill('SAME RULE. OPPOSITE DIRECTION.', { size: 22, accent: 'rgba(255,255,255,.55)', bg: 'rgba(255,255,255,.035)' });
        tag.style.opacity = String(clamp((t - st - 1.15) * 4));
        S.add(tag, { x: 540, y: 1285 });
      } });
    cue(st + 0.04, 'ui_whoosh', { gain: 0.7 });
    cue(st + 0.35, 'ui_marker', { gain: 0.55 });
    cue(st + 0.8, 'ui_pop', { gain: 0.5 });
  }

  // S07 - purchasing power line chart
  {
    const st = cut(6);
    const pts = [100, 90.6, 82.0, 74.3, 67.3, 60.9, 55.2, 50.0, 45.3];
    const vals = ['$100', '$91', '$82', '$74', '$67', '$61', '$55', '$50', '$45'];
    add({ id: 'S07', at: st, note: 'neon line: purchasing power halves at 35 years, red split',
      draw(lt, d, t, S) {
        S.add(K.NeonLineChart(t, pts, 7, {
          start: st + 0.08, end: st + 2.45, kicker: '2% INFLATION', title: 'WHAT $100 BUYS', trend: 'down',
          splitLabel: '35 YEARS', values: vals, w: 900, h: 520,
        }), { x: 540, y: 930 });
        const half = K.Pill('HALF YOUR MONEY', { solid: true, size: 26 });
        half.style.opacity = String(clamp((t - st - 1.9) * 3));
        half.style.transform = `scale(${0.9 + 0.1 * spring(seg(t, st + 1.9, st + 2.3))})`;
        S.add(half, { x: 540, y: 1310 });
      } });
    cue(st + 0.04, 'ui_whoosh', { gain: 0.7 });
    cue(st + 0.5, 'ui_tick', { gain: 0.4 });
    cue(st + 1.2, 'ui_tick', { gain: 0.4 });
    cue(Wd('thirty-five', 6) - 0.05, 'ui_thud', { gain: 0.55 });
  }

  // S08 - fees cut the waveform
  {
    const st = cut(7);
    const cutT = Wd('fees', 7) + 0.18;
    add({ id: 'S08', at: st, note: 'waveform, scissors cut on "fees", -1% badge',
      draw(lt, d, t, S) {
        S.add(K.AudioWaveformCut(t, {
          start: st + 0.08, dur: 2.45, cutAt: cutT, w: 900, h: 370, kicker: 'FEES', title: 'YOUR GROWTH',
          label: '1% A YEAR', sub: 'CUTS BOTH WAYS', cutLabel: 'CUT',
        }), { x: 540, y: 800 });
        const minus = K.Pill('-1% / YEAR', { solid: true, size: 30 });
        minus.style.background = '#EF4444';
        minus.style.color = '#fff';
        minus.style.opacity = String(clamp((t - cutT - 0.05) * 4));
        minus.style.transform = `scale(${0.85 + 0.15 * spring(seg(t, cutT, cutT + 0.3))})`;
        S.add(minus, { x: 540, y: 1130 });
        const note = K.Pill('SMALL NUMBER. HUGE DIFFERENCE.', { size: 22, accent: 'rgba(255,255,255,.55)', bg: 'rgba(255,255,255,.035)' });
        note.style.opacity = String(clamp((t - st - 2.4) * 4));
        S.add(note, { x: 540, y: 1230 });
      } });
    cue(st + 0.04, 'ui_whoosh', { gain: 0.7 });
    cue(cutT, 'ui_marker', { gain: 0.6 });
    cue(cutT + 0.12, 'ui_thud', { gain: 0.55 });
  }

  // S09 - the rate, not the salary (data grid)
  {
    const st = cut(8);
    add({ id: 'S09', at: st, note: '40x40 grid lights in waves, YOU pin, 100%',
      draw(lt, d, t, S) {
        S.add(K.DataGrid3D(t, 40, 40, [
          { pct: 18, at: st + 0.12, dur: 0.65 },
          { pct: 62, at: st + 0.82, dur: 0.85 },
          { pct: 100, at: st + 1.7, dur: 0.95 },
        ], {
          w: 900, h: 720, kicker: 'COMPOUNDING', title: 'THE RATE, NOT THE SALARY',
          pinText: 'YOU', canvasSize: 440,
        }), { x: 540, y: 890 });
        const line = K.KineticHeadline(t, 'SALARY IS ONE NUMBER. RATE IS EVERY YEAR.', {
          start: st + 0.7, size: 42, highlight: ['RATE'], maxW: 860, rule: false,
        });
        line.style.opacity = '0.62';
        S.add(line, { x: 540, y: 1335 });
      } });
    cue(st + 0.04, 'ui_whoosh', { gain: 0.7 });
    cue(st + 0.15, 'ui_tick', { gain: 0.45 });
    cue(st + 0.9, 'ui_pop', { gain: 0.5 });
    cue(st + 1.85, 'ui_thud', { gain: 0.6 });
  }

  // S10 - comment CTA
  {
    const st = cut(9);
    add({ id: 'S10', at: st, note: 'comment pill types RULE, send button lights',
      draw(lt, d, t, S) {
        S.add(K.CommentCTA(t, 'RULE', "and I'll send you the calculator.", {
          start: st + 0.02, typeAt: Wd('RULE', 9) - 0.04, typeEnd: Wd('RULE', 9) + 0.5,
          lang: 'en', label: 'COMMENT', w: 900, h: 370,
        }), { x: 540, y: 900 });
        const arrow = K.KineticHeadline(t, 'ONE WORD. ONE TOOL.', {
          start: st + 0.55, size: 48, highlight: ['ONE'], maxW: 820, rule: false,
        });
        arrow.style.opacity = '0.55';
        S.add(arrow, { x: 540, y: 1240 });
      } });
    cue(st + 0.04, 'ui_whoosh', { gain: 0.7 });
    cue(st + 0.3, 'ui_pop', { gain: 0.5 });
    cue(st + 0.65, 'ui_tick', { gain: 0.35 });
    cue(st + 0.8, 'ui_tick', { gain: 0.35 });
    cue(st + 0.95, 'ui_tick', { gain: 0.35 });
    cue(st + 1.35, 'ui_pop', { gain: 0.5 });
  }

  // S11 - close
  {
    const st = cut(10);
    add({ id: 'S11', at: st, note: 'close: math does not care + MATH stamp',
      shake: [{ at: st + 0.92, amp: 15 }],
      draw(lt, d, t, S) {
        S.add(K.KineticHeadline(t, "THE MATH DOESN'T CARE", {
          start: st + 0.02, size: 102, highlight: ['MATH'], kicker: 'RULE OF 72', maxW: 940,
          sub: 'How you feel about it is not a variable.',
        }), { x: 540, y: 760 });
        S.add(K.StampBadge(t, 'MATH', 'var(--accent)', {
          at: st + 0.92, size: 92, sub: 'IT ONLY COMPOUNDS', rotate: -4,
        }), { x: 540, y: 1205 });
      } });
    cue(st + 0.04, 'ui_whoosh', { gain: 0.7 });
    cue(st + 0.12, 'ui_pop', { gain: 0.5 });
    // no effect on the final stamp: the last spoken words get the room
  }

  // lights-out tail: one quiet tick in the final breathing room
  return { shots, cues };
}
