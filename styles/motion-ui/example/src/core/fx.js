// YOUR BRAND screen effects: the viral "try -> fail -> rewind -> fix" grammar in two calls.
//
//   import { drawRewindEffect, drawErrorOverlay } from './core/fx.js';
//   if (t > rewindT && t < rewindT + 1.1) drawRewindEffect(ctx, (t - rewindT) / 1.1);
//   if (t > errorT && t < errorT + 0.9) drawErrorOverlay(ctx, (t - errorT) / 0.9, 'ERROR');
//
// Both draw over whatever is already on the canvas (call them after the shot, before the captions),
// both are pure canvas — no imports, so 2D and 3D styles use the same file.
// progress runs 0 -> 1 across the effect; pair with the `tape_rewind` / `error_buzz` cues in mix.py.

/** deterministic tiny RNG so a given progress always draws the same noise */
function rngFrom(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const eob = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

/**
 * VHS rewind: tracking bars, chroma split, "◀◀ REWIND" HUD, backwards timecode, scanlines.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} progress 0..1 across the effect
 */
export function drawRewindEffect(ctx, progress) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const p = clamp01(progress);
  const rnd = rngFrom(1 + Math.floor(p * 240));
  const inK = eob(clamp01(p / 0.10));
  const outK = 1 - eob(clamp01((p - 0.88) / 0.12));
  const a = inK * outK;

  ctx.save();

  // 1. tape tracking: bright bands that slide the wrong way
  ctx.globalCompositeOperation = 'lighter';
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const y = ((p * (1.6 + i * 0.35) + i * 0.21) % 1) * H;
    const h = (10 + i * 9 + rnd() * 26) * (0.6 + 0.4 * inK);
    const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    g.addColorStop(0, 'rgba(210,235,255,0)');
    g.addColorStop(0.45, `rgba(226,244,255,${0.16 * a})`);
    g.addColorStop(0.55, `rgba(255,255,255,${0.22 * a})`);
    g.addColorStop(1, 'rgba(210,235,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, y - h / 2, W, h);
    // torn pixels inside the band
    ctx.fillStyle = `rgba(255,255,255,${0.16 * a})`;
    for (let k = 0; k < 26; k++) {
      const dx = rnd() * W, dw = 20 + rnd() * 120;
      ctx.fillRect(dx, y - h / 2 + rnd() * h, dw, 2 + rnd() * 3);
    }
  }
  ctx.globalCompositeOperation = 'source-over';

  // 2. chroma split: red on the left edge, cyan on the right, plus the HUD ghosted
  ctx.globalAlpha = 0.20 * a;
  ctx.fillStyle = '#FF2D55'; ctx.fillRect(0, 0, 10, H);
  ctx.fillStyle = '#00E0FF'; ctx.fillRect(W - 10, 0, 10, H);
  ctx.globalAlpha = 1;

  // 3. scanlines + a rolling head-switch bar
  ctx.globalAlpha = 0.10 * a; ctx.fillStyle = '#0A0F16';
  for (let y = 0; y < H; y += 5) ctx.fillRect(0, y, W, 1);
  const sweep = ((p * 2.2) % 1) * H;
  const sg = ctx.createLinearGradient(0, sweep - 80, 0, sweep + 80);
  sg.addColorStop(0, 'rgba(255,255,255,0)');
  sg.addColorStop(0.5, `rgba(220,240,255,${0.13 * a})`);
  sg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 1; ctx.fillStyle = sg; ctx.fillRect(0, sweep - 80, W, 160);

  // 4. the HUD: ◀◀ REWIND  + backwards timecode
  const hx = W * 0.085, hy = H * 0.185;
  const blink = 0.72 + 0.28 * Math.sin(p * 46);
  const split = 3 + 3 * Math.sin(p * 31);
  const label = 'REWIND';
  ctx.font = `900 ${Math.round(W * 0.052)}px Inter, 'Arial Black', sans-serif`;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const lw = ctx.measureText(label).width;
  const tri = W * 0.030;

  const hud = (col, dx, dy, alpha) => {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.strokeStyle = col;
    for (let i = 0; i < 2; i++) {                       // ◀◀
      const x0 = hx + dx + i * (tri * 1.28);
      ctx.beginPath(); ctx.moveTo(x0 + tri, hy - tri * 0.62 + dy); ctx.lineTo(x0, hy + dy); ctx.lineTo(x0 + tri, hy + tri * 0.62 + dy);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillText(label, hx + dx + tri * 2.9, hy + dy);
    ctx.restore();
  };
  hud('rgba(255,45,85,0.85)', -split, 0, 0.9 * a);       // R
  hud('rgba(0,224,255,0.85)', split, 0, 0.9 * a);        // B
  hud(`rgba(255,255,255,${0.92 * blink})`, 0, 0, a);     // main

  // timecode scrubbing backwards: 00:00:SS:FF
  const total = 43 * 30;                                  // arbitrary tape length in frames
  const f = Math.max(0, Math.round(total * (1 - p) + (1 - p) * 240));
  const ss = String(Math.floor(f / 30)).padStart(2, '0');
  const ff = String(f % 30).padStart(2, '0');
  const tc = `00:00:${ss}:${ff}`;
  ctx.font = `800 ${Math.round(W * 0.040)}px Inter, monospace`;
  ctx.textAlign = 'left'; ctx.fillStyle = `rgba(255,255,255,${0.75 * a})`;
  ctx.fillText(`TC ${tc}`, hx, hy + W * 0.075);
  ctx.textAlign = 'right'; ctx.fillStyle = `rgba(255,255,255,${0.45 * a})`;
  ctx.font = `800 ${Math.round(W * 0.032)}px Inter, monospace`;
  ctx.fillText('SP  PLAY', W - hx, H * 0.06);
  ctx.textAlign = 'left';

  ctx.restore();
}

/**
 * Error stamp: a crimson flash, a crisp X badge and a label. Use on the bad take, right before the rewind.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} progress 0..1
 * @param {string} label badge text
 */
export function drawErrorOverlay(ctx, progress, label = 'ERROR') {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const p = clamp01(progress);
  const flash = 1 - clamp01(p / 0.22);
  const pop = eob(clamp01(p / 0.14));
  const fade = 1 - clamp01((p - 0.82) / 0.18);
  const shake = (1 - clamp01(p / 0.30)) * (W * 0.012) * Math.sin(p * 180);

  ctx.save();
  if (flash > 0.01) { ctx.fillStyle = `rgba(244,63,94,${0.34 * flash})`; ctx.fillRect(0, 0, W, H); }

  ctx.translate(W / 2 + shake, H * 0.42);
  ctx.scale(0.86 + 0.14 * pop, 0.86 + 0.14 * pop);
  ctx.globalAlpha = fade * Math.min(1, pop * 1.4);

  const bw = W * 0.62, bh = W * 0.20;
  ctx.fillStyle = 'rgba(10,12,18,0.90)';
  ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, bh * 0.22); ctx.fill();
  ctx.strokeStyle = 'rgba(244,63,94,0.95)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, bh * 0.22); ctx.stroke();

  // the X
  const r = bh * 0.30, xc = -bw / 2 + bh * 0.52;
  ctx.strokeStyle = '#F43F5E'; ctx.lineWidth = bh * 0.13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(xc, 0, r, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(xc - r * 0.5, -r * 0.5); ctx.lineTo(xc + r * 0.5, r * 0.5);
  ctx.moveTo(xc + r * 0.5, -r * 0.5); ctx.lineTo(xc - r * 0.5, r * 0.5); ctx.stroke();

  ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(bh * 0.40)}px Inter, 'Arial Black', sans-serif`;
  ctx.fillText(label.toUpperCase(), xc + r * 1.45, bh * 0.02);
  ctx.restore();
}
