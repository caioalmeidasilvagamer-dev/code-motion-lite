// Motion UI v3 — Signature Micro-VFX Library ("Light-Studio Editorial" + Dark-Mode Tech)
// 1. Radial Halftone Dot Burst expanding behind hero cards / headlines
// 2. Crisp Pixel-Mosaic Block Reveal wipes (red/pink/accent squares snapping in before text appears)
// 3. Tilted Rounded Photo/Portfolio Cards (-4deg / +3deg) with crisp borders, floating pill badges,
//    and vector icon stickers popping in with spring overshoot
// 4. Clean Smartphone UI Mockup + Multi-Layer Atmospheric Sky/Clouds Cutaway with floating icons

import { clamp01, lerp, prog, outExpo, outCubic, inOutCubic, springPop } from './transitions.js';

function rnd(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. RADIAL HALFTONE DOT BURST
// ─────────────────────────────────────────────────────────────────────────────
export function drawHalftoneBurst(ctx, cx, cy, t, start, opts = {}) {
  const {
    dur = 0.95,
    maxRadius = 560,
    rings = 11,
    dotsPerRingBase = 14,
    maxDotR = 13.5,
    minDotR = 2.2,
    color = '#DC2626',
    secondaryColor = '#FB7185',
    alpha = 0.26,
    rotateSpeed = 0.08,
    fadeOutAt = null,
    fadeOutDur = 0.35,
  } = opts;

  const p = outExpo(prog(t, start, start + dur));
  if (p <= 0.002) return;
  let fade = 1;
  if (fadeOutAt != null && t > fadeOutAt) {
    fade = 1 - inOutCubic(prog(t, fadeOutAt, fadeOutAt + fadeOutDur));
  }
  if (fade <= 0.002) return;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((t - start) * rotateSpeed);

  const breathe = 1 + 0.025 * Math.sin((t - start) * 2.6);

  for (let rIdx = 1; rIdx <= rings; rIdx++) {
    const rn = rIdx / rings;
    // Inner rings expand slightly ahead of outer rings for a juicy radial ripple
    const ringDelay = rn * 0.24;
    const rp = outExpo(clamp01((p - ringDelay) / (1 - ringDelay)));
    if (rp <= 0.01) continue;

    const radius = rn * maxRadius * rp * breathe;
    const count = Math.round(dotsPerRingBase + rIdx * 5);
    // Dot size peaks near mid-inner rings and tapers gracefully outward
    const taper = Math.sin(Math.PI * Math.pow(rn, 0.72));
    const dotR = lerp(minDotR, maxDotR, taper) * rp;
    const ringAlpha = alpha * fade * (1 - rn * 0.58) * rp;
    ctx.fillStyle = rIdx % 2 === 0 ? color : secondaryColor;
    ctx.globalAlpha = clamp01(ringAlpha);

    const angOff = (rIdx % 2) * (Math.PI / count);
    ctx.beginPath();
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + angOff;
      const dx = Math.cos(a) * radius;
      const dy = Math.sin(a) * radius;
      ctx.moveTo(dx + dotR, dy);
      ctx.arc(dx, dy, dotR, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.restore();
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. CRISP PIXEL-MOSAIC BLOCK REVEAL WIPE
// ─────────────────────────────────────────────────────────────────────────────
/**
 * Snappy pixel-mosaic squares snapping in deterministically before text/card appears,
 * then clearing away in a staggered wave to unveil razor-sharp content underneath.
 *
 * @returns {number} textRevealProgress [0..1] — drives exact text appearance right behind the blocks
 */
export function drawPixelMosaicReveal(ctx, x, y, w, h, t, start, opts = {}) {
  const {
    inDur = 0.26,
    holdDur = 0.08,
    outDur = 0.30,
    cellSize = 44,
    gap = 4,
    palette = ['#DC2626', '#991B1B', '#F43F5E', '#FB7185', '#FDA4AF', '#111827'],
    seed = 42,
    direction = 'diag', // 'diag' | 'ltr' | 'center'
    quantSteps = 10,    // crisp snappy pixel feel
  } = opts;

  const cols = Math.max(2, Math.ceil(w / cellSize));
  const rows = Math.max(1, Math.ceil(h / cellSize));
  const cw = w / cols;
  const ch = h / rows;

  const totalDur = inDur + holdDur + outDur;
  const uRaw = (t - start) / totalDur;
  // Text becomes visible cleanly once blocks cover the middle
  const textReveal = clamp01((t - (start + inDur * 0.72)) / Math.max(0.08, outDur * 0.45));
  if (uRaw <= 0 || uRaw >= 1.15) return textReveal;

  ctx.save();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const jitter = (rnd(idx * 3.7 + seed) - 0.5) * 0.22;
      let order;
      if (direction === 'ltr') order = c / Math.max(1, cols - 1);
      else if (direction === 'center') order = Math.hypot((c + 0.5) / cols - 0.5, (r + 0.5) / rows - 0.5) * 1.4;
      else order = (c / Math.max(1, cols - 1)) * 0.65 + (r / Math.max(1, rows - 1)) * 0.35;

      const dIn = clamp01(order + jitter) * inDur * 0.72;
      const dOut = clamp01(order + jitter * 0.8) * outDur * 0.72;

      const tOn = start + dIn;
      const tOff = start + inDur + holdDur + dOut;
      if (t < tOn || t > tOff + 0.08) continue;

      // Quantized snap-in / snap-out scale for authentic crisp pixel-mosaic pop
      const pIn = clamp01((t - tOn) / 0.075);
      const pOut = clamp01((t - tOff) / 0.075);
      const snap = (v) => Math.round(v * quantSteps) / quantSteps;
      const s = snap(pIn) * (1 - snap(pOut));
      if (s <= 0.05) continue;

      const col = palette[Math.floor(rnd(idx * 11.3 + seed * 5) * palette.length) % palette.length];
      const bx = x + c * cw + gap * 0.5;
      const by = y + r * ch + gap * 0.5;
      const bw = Math.max(2, (cw - gap) * s);
      const bh = Math.max(2, (ch - gap) * s);

      ctx.fillStyle = col;
      ctx.fillRect(
        bx + (cw - gap - bw) * 0.5,
        by + (ch - gap - bh) * 0.5,
        bw,
        bh
      );
    }
  }
  ctx.restore();
  return textReveal;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. FLOATING PILL BADGES & CRISP VECTOR ICON STICKERS (SPRING OVERSHOOT)
// ─────────────────────────────────────────────────────────────────────────────
export function drawFloatingPillBadge(ctx, text, opts = {}) {
  const {
    w = 300,
    h = 74,
    bg = '#DC2626',
    bgEnd = '#991B1B',
    color = '#FFFFFF',
    border = 'rgba(255,255,255,0.28)',
    dot = '#FFFFFF',
    fontSize = 26,
    ts = 1,
    shadow = true,
  } = opts;

  ctx.save();
  if (shadow) {
    ctx.shadowColor = 'rgba(17, 24, 39, 0.22)';
    ctx.shadowBlur = 24 * ts;
    ctx.shadowOffsetY = 10 * ts;
  }
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, bg);
  g.addColorStop(1, bgEnd || bg);
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, h / 2);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Subtle top glass rim inside pill
  const rim = ctx.createLinearGradient(0, 0, 0, h * 0.5);
  rim.addColorStop(0, 'rgba(255,255,255,0.24)');
  rim.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.clip();
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, w, h * 0.48);
  ctx.restore();

  // Status dot + uppercase crisp label
  ctx.font = `900 ${fontSize}px "Inter", system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  const dotGap = dot ? 22 : 0;
  const startX = (w - (tw + dotGap)) * 0.5;
  if (dot) {
    ctx.beginPath();
    ctx.arc(startX + 5, h * 0.5, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = dot;
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(text, startX + dotGap, h * 0.5 + 1);
  ctx.restore();
}

/**
 * Draw crisp glossy circular/squircle icon stickers:
 *   'sparkle' | 'bolt' | 'play' | 'check' | 'cursor' | '4k' | 'layers' | 'wave'
 */
export function drawIconSticker(ctx, kind, size = 108, opts = {}) {
  const {
    bg = '#FFFFFF',
    bgEnd = '#F4F4F5',
    border = '#DC2626',
    iconColor = '#DC2626',
    radius = 28,
    ts = 1,
  } = opts;

  ctx.save();
  ctx.shadowColor = 'rgba(17, 24, 39, 0.22)';
  ctx.shadowBlur = 24 * ts;
  ctx.shadowOffsetY = 10 * ts;

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, bg);
  g.addColorStop(1, bgEnd);
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, radius);
  ctx.fillStyle = g;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = border;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  const cx = size * 0.5;
  const cy = size * 0.5;
  const u = size * 0.28;
  ctx.fillStyle = iconColor;
  ctx.strokeStyle = iconColor;
  ctx.lineWidth = Math.max(4, size * 0.065);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'sparkle') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - u * 1.15);
    ctx.quadraticCurveTo(cx, cy, cx + u * 1.15, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy + u * 1.15);
    ctx.quadraticCurveTo(cx, cy, cx - u * 1.15, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy - u * 1.15);
    ctx.fill();
  } else if (kind === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(cx + u * 0.15, cy - u * 1.1);
    ctx.lineTo(cx - u * 0.75, cy + u * 0.1);
    ctx.lineTo(cx - u * 0.05, cy + u * 0.1);
    ctx.lineTo(cx - u * 0.2, cy + u * 1.15);
    ctx.lineTo(cx + u * 0.78, cy - u * 0.12);
    ctx.lineTo(cx + u * 0.06, cy - u * 0.12);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'play') {
    ctx.beginPath();
    ctx.moveTo(cx - u * 0.55, cy - u * 0.85);
    ctx.lineTo(cx + u * 0.92, cy);
    ctx.lineTo(cx - u * 0.55, cy + u * 0.85);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'check') {
    ctx.beginPath();
    ctx.moveTo(cx - u * 0.75, cy + u * 0.05);
    ctx.lineTo(cx - u * 0.18, cy + u * 0.62);
    ctx.lineTo(cx + u * 0.85, cy - u * 0.55);
    ctx.stroke();
  } else if (kind === 'cursor') {
    ctx.beginPath();
    ctx.moveTo(cx - u * 0.65, cy - u * 0.85);
    ctx.lineTo(cx - u * 0.65, cy + u * 0.82);
    ctx.lineTo(cx - u * 0.12, cy + u * 0.34);
    ctx.lineTo(cx + u * 0.32, cy + u * 0.95);
    ctx.lineTo(cx + u * 0.60, cy + u * 0.78);
    ctx.lineTo(cx + u * 0.16, cy + u * 0.18);
    ctx.lineTo(cx + u * 0.76, cy + u * 0.12);
    ctx.closePath();
    ctx.fill();
  } else if (kind === '4k') {
    ctx.font = `900 ${Math.round(size * 0.38)}px "InterDisplay", "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('4K', cx, cy + 2);
  } else if (kind === 'layers') {
    for (let i = -1; i <= 1; i++) {
      const yy = cy + i * u * 0.58;
      ctx.beginPath();
      ctx.moveTo(cx, yy - u * 0.38);
      ctx.lineTo(cx + u * 0.92, yy);
      ctx.lineTo(cx, yy + u * 0.38);
      ctx.lineTo(cx - u * 0.92, yy);
      ctx.closePath();
      if (i === -1) ctx.fill();
      else ctx.stroke();
    }
  } else if (kind === 'wave') {
    const hs = [0.35, 0.95, 0.55, 1.05, 0.45];
    hs.forEach((hf, i) => {
      const bx = cx + (i - 2) * (u * 0.44);
      const bh = u * 1.45 * hf;
      ctx.beginPath();
      ctx.roundRect(bx - u * 0.13, cy - bh * 0.5, u * 0.26, bh, u * 0.13);
      ctx.fill();
    });
  }
  ctx.restore();
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. TILTED ROUNDED PORTFOLIO / EDITORIAL PHOTO CARDS
// ─────────────────────────────────────────────────────────────────────────────
/**
 * Draw a high-craft agency editorial portfolio / UI card onto a 2x-supersampled canvas.
 * Variants: 'metrics' | 'code' | 'timeline' | 'alpha'
 */
export function drawEditorialCard(ctx, w, h, opts = {}) {
  const {
    ts = 1,
    variant = 'metrics',
    kicker = 'AGENCY PIPELINE',
    title = 'WebGL2 3D Stage',
    metric = '12×',
    metricLabel = 'SUB-FRAME BLUR',
    theme = 'light', // 'light' | 'dark' | 'crimson'
    borderColor = '#DC2626',
    borderWidth = 4,
    radius = 34,
    progress = 1,
  } = opts;

  ctx.save();
  // Crisp soft studio shadow
  ctx.shadowColor = theme === 'dark' ? 'rgba(17, 24, 39, 0.36)' : 'rgba(17, 24, 39, 0.18)';
  ctx.shadowBlur = 46 * ts;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 22 * ts;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (theme === 'dark') {
    bgGrad.addColorStop(0, '#18181B');
    bgGrad.addColorStop(1, '#09090B');
  } else if (theme === 'crimson') {
    bgGrad.addColorStop(0, '#DC2626');
    bgGrad.addColorStop(1, '#991B1B');
  } else {
    bgGrad.addColorStop(0, '#FFFFFF');
    bgGrad.addColorStop(1, '#FAFAFA');
  }
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, radius);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = borderWidth;
  ctx.stroke();

  const ink = theme === 'light' ? '#111827' : '#FFFFFF';
  const muted = theme === 'light' ? '#6B7280' : 'rgba(255,255,255,0.62)';
  const accent = theme === 'crimson' ? '#FFFFFF' : '#DC2626';
  const pad = 34;

  // Clip inner art safely
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(borderWidth * 0.5, borderWidth * 0.5, w - borderWidth, h - borderWidth, radius - 2);
  ctx.clip();

  // Top header row: crimson dot + kicker + crisp mini dots
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(pad + 6, pad + 10, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '800 18px "Inter", sans-serif';
  ctx.fillStyle = muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(kicker.toUpperCase(), pad + 22, pad + 11);

  // Window dots right
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(w - pad - i * 18, pad + 10, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? accent : (theme === 'light' ? '#E4E4E7' : 'rgba(255,255,255,0.2)');
    ctx.fill();
  }

  // Card Title
  ctx.font = '900 34px "InterDisplay", "Inter", sans-serif';
  ctx.fillStyle = ink;
  ctx.fillText(title, pad, pad + 56);

  // Embedded Portfolio / Editorial Visual Stage Box
  const boxX = pad;
  const boxY = pad + 92;
  const boxW = w - pad * 2;
  const boxH = h - boxY - 122;

  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 20);
  ctx.fillStyle = theme === 'light' ? '#F4F4F5' : (theme === 'crimson' ? 'rgba(0,0,0,0.22)' : '#111827');
  ctx.fill();
  ctx.strokeStyle = theme === 'light' ? 'rgba(17,24,39,0.08)' : 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (variant === 'metrics') {
    // Clean agency growth curve + highlighted bars
    const bars = [0.28, 0.42, 0.36, 0.58, 0.72, 0.94];
    const bw = (boxW - 64) / bars.length - 12;
    const baseY = boxY + boxH - 28;
    bars.forEach((v, i) => {
      const bx = boxX + 32 + i * (bw + 12);
      const bh = (boxH - 68) * v * clamp01(progress * 1.2 - i * 0.08);
      const isLast = i === bars.length - 1;
      const g = ctx.createLinearGradient(bx, baseY - bh, bx, baseY);
      if (isLast) {
        g.addColorStop(0, '#EF4444');
        g.addColorStop(1, '#991B1B');
      } else {
        g.addColorStop(0, theme === 'light' ? '#D4D4D8' : 'rgba(255,255,255,0.26)');
        g.addColorStop(1, theme === 'light' ? '#E4E4E7' : 'rgba(255,255,255,0.10)');
      }
      ctx.beginPath();
      ctx.roundRect(bx, baseY - Math.max(8, bh), bw, Math.max(8, bh), 10);
      ctx.fillStyle = g;
      ctx.fill();
    });
    // Rising sparkline on top
    ctx.beginPath();
    bars.forEach((v, i) => {
      const px = boxX + 32 + i * (bw + 12) + bw * 0.5;
      const py = baseY - (boxH - 68) * v - 14;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  } else if (variant === 'code') {
    // Crisp dark code-driven motion snippet preview (concise lines so zero edge clip)
    const lines = [
      ['stage: ', 'GL3D(4K)', ' // GPU'],
      ['blur:  ', '12 sub', ' // 180°'],
      ['sync:  ', '0.0ms', ' // peak'],
      ['style: ', 'Studio', ' // crisp'],
    ];
    lines.forEach(([a, b, c], i) => {
      const ly = boxY + 42 + i * 38;
      ctx.font = '700 19px ui-monospace, Consolas, monospace';
      ctx.fillStyle = theme === 'light' ? '#6B7280' : '#9CA3AF';
      ctx.fillText(a, boxX + 22, ly);
      const wa = ctx.measureText(a).width;
      ctx.fillStyle = '#EF4444';
      ctx.fillText(b, boxX + 22 + wa, ly);
      const wb = ctx.measureText(b).width;
      ctx.fillStyle = theme === 'light' ? '#111827' : '#F4F4F5';
      ctx.fillText(c, boxX + 22 + wa + wb, ly);
    });
  } else if (variant === 'timeline') {
    // Clean multi-track NLE/code keyframe timeline with playhead & diamonds
    const tracks = ['#DC2626', '#111827', '#F43F5E'];
    tracks.forEach((col, i) => {
      const ty = boxY + 34 + i * 48;
      ctx.beginPath();
      ctx.roundRect(boxX + 24, ty, boxW - 48, 28, 8);
      ctx.fillStyle = theme === 'light' ? 'rgba(17,24,39,0.06)' : 'rgba(255,255,255,0.08)';
      ctx.fill();
      const segX = boxX + 24 + i * 38;
      const segW = (boxW - 110) * (0.55 + i * 0.14);
      ctx.beginPath();
      ctx.roundRect(segX, ty, segW, 28, 8);
      ctx.fillStyle = col;
      ctx.fill();
      // Keyframe diamond
      const kx = segX + segW * 0.5;
      ctx.save();
      ctx.translate(kx, ty + 14);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
    });
    // Vertical playhead
    const phX = boxX + 24 + (boxW - 48) * (0.25 + 0.55 * progress);
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(phX, boxY + 14);
    ctx.lineTo(phX, boxY + boxH - 14);
    ctx.stroke();
  } else {
    // 'alpha' checkerboard transparent overlay preview
    const sq = 22;
    for (let ry = 0; ry < boxH; ry += sq) {
      for (let rx = 0; rx < boxW; rx += sq) {
        const even = ((rx / sq) + (ry / sq)) % 2 === 0;
        ctx.fillStyle = even ? 'rgba(17,24,39,0.06)' : 'rgba(255,255,255,0.5)';
        ctx.fillRect(boxX + rx, boxY + ry, Math.min(sq, boxW - rx), Math.min(sq, boxH - ry));
      }
    }
    // Floating crimson badge floating over checkerboard
    const pillW = Math.min(boxW - 60, 260), pillH = 58;
    ctx.save();
    ctx.translate(boxX + (boxW - pillW) * 0.5, boxY + (boxH - pillH) * 0.5);
    drawFloatingPillBadge(ctx, 'PRORES 4444 α', { w: pillW, h: pillH, fontSize: 20, ts });
    ctx.restore();
  }

  // Footer metric bar
  const footY = h - 60;
  ctx.font = '900 48px "InterDisplay", "Inter", sans-serif';
  ctx.fillStyle = accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(metric, pad, footY);
  const mw = ctx.measureText(metric).width;
  ctx.font = '800 18px "Inter", sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText(metricLabel.toUpperCase(), pad + mw + 16, footY + 4);

  ctx.restore(); // end clip
  ctx.restore();
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. ATMOSPHERIC SKY & CLOUDS BACKDROP + CLEAN 3D SMARTPHONE UI MOCKUP
// ─────────────────────────────────────────────────────────────────────────────
export function drawAtmosphericSkyBackdrop(ctx, w, h, t = 0) {
  // Lush daylight editorial sky gradient (deeper azure top for ultra-crisp white headline legibility)
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0.0, '#0369A1');
  sky.addColorStop(0.28, '#0EA5E9');
  sky.addColorStop(0.62, '#7DD3FC');
  sky.addColorStop(1.0, '#F0F9FF');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Warm upper-right sun atmospheric bloom
  const sun = ctx.createRadialGradient(w * 0.82, h * 0.14, 20, w * 0.82, h * 0.14, w * 0.88);
  sun.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  sun.addColorStop(0.35, 'rgba(224, 242, 254, 0.34)');
  sun.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // Soft multi-layered volumetric cloud puffs drifting smoothly horizontally
  const drawCloudCluster = (cx, cy, scale, opacity) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    const puffs = [
      [-180, 26, 125], [-85, -18, 155], [35, -36, 175],
      [155, -8, 140], [245, 34, 110], [0, 42, 165],
    ];
    for (const [px, py, pr] of puffs) {
      const cg = ctx.createRadialGradient(px, py - pr * 0.25, pr * 0.1, px, py, pr);
      cg.addColorStop(0, `rgba(255, 255, 255, ${opacity})`);
      cg.addColorStop(0.65, `rgba(241, 245, 249, ${(opacity * 0.72).toFixed(3)})`);
      cg.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  // Back cloud bank (slow drift)
  drawCloudCluster(w * 0.22 + t * 18, h * 0.28, 1.35, 0.42);
  drawCloudCluster(w * 0.82 - t * 14, h * 0.38, 1.25, 0.38);
  // Mid cloud bank
  drawCloudCluster(w * 0.14 + t * 28, h * 0.64, 1.65, 0.68);
  drawCloudCluster(w * 0.85 + t * 22, h * 0.72, 1.55, 0.65);
  // Foreground soft cloud mist at bottom
  drawCloudCluster(w * 0.48 - t * 34, h * 0.89, 2.2, 0.86);
}

/**
 * Draw the crisp 2x-supersampled Smartphone UI Mockup screen + obsidian-titanium bezel + Dynamic Island.
 * Designed for WebGL2 3D placement with 10–12 thin depth slices behind it (per engine-3d.md).
 */
export function drawSmartphoneFace(ctx, w, h, opts = {}) {
  const {
    ts = 1,
    progress = 0.78,
    headline = 'MOTION UI v3',
    sub = '4K · 30 FPS · 0ms SYNC',
    stat = '4K UHD',
    timeLabel = '9:41',
  } = opts;

  const bezel = 16;
  const outerR = 66;
  const innerR = 52;

  ctx.save();
  // Outer titanium frame + crisp shadow
  ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
  ctx.shadowBlur = 44 * ts;
  ctx.shadowOffsetY = 24 * ts;
  const frameGrad = ctx.createLinearGradient(0, 0, w, h);
  frameGrad.addColorStop(0, '#3F3F46');
  frameGrad.addColorStop(0.25, '#18181B');
  frameGrad.addColorStop(0.75, '#09090B');
  frameGrad.addColorStop(1, '#27272A');
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, outerR);
  ctx.fillStyle = frameGrad;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Inner display screen
  const sx = bezel, sy = bezel, sw = w - bezel * 2, sh = h - bezel * 2;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(sx, sy, sw, sh, innerR);
  ctx.clip();

  // Bright studio off-white app UI inside phone
  const scrBg = ctx.createLinearGradient(sx, sy, sx, sy + sh);
  scrBg.addColorStop(0, '#FFFFFF');
  scrBg.addColorStop(1, '#F4F4F5');
  ctx.fillStyle = scrBg;
  ctx.fillRect(sx, sy, sw, sh);

  // Status bar + Dynamic Island
  ctx.font = '800 20px "Inter", sans-serif';
  ctx.fillStyle = '#111827';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(timeLabel, sx + 34, sy + 34);

  // Dynamic Island pill
  const diW = 128, diH = 34;
  ctx.beginPath();
  ctx.roundRect(sx + (sw - diW) * 0.5, sy + 16, diW, diH, diH * 0.5);
  ctx.fillStyle = '#09090B';
  ctx.fill();
  // Tiny lens dot inside Dynamic Island
  ctx.beginPath();
  ctx.arc(sx + sw * 0.5 + 36, sy + 33, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = '#1E293B';
  ctx.fill();

  // Signal + battery icons right
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.roundRect(sx + sw - 66, sy + 26, 30, 15, 4);
  ctx.fill();

  // App Header
  ctx.font = '800 17px "Inter", sans-serif';
  ctx.fillStyle = '#DC2626';
  ctx.fillText('● LIVE RENDER ENGINE', sx + 30, sy + 92);

  ctx.font = '900 38px "InterDisplay", "Inter", sans-serif';
  ctx.fillStyle = '#111827';
  ctx.fillText(headline, sx + 30, sy + 134);

  // Hero Red Preview Card inside Phone
  const cX = sx + 26, cY = sy + 174, cW = sw - 52, cH = 320;
  const cg = ctx.createLinearGradient(cX, cY, cX + cW, cY + cH);
  cg.addColorStop(0, '#EF4444');
  cg.addColorStop(0.55, '#DC2626');
  cg.addColorStop(1, '#991B1B');
  ctx.beginPath();
  ctx.roundRect(cX, cY, cW, cH, 28);
  ctx.fillStyle = cg;
  ctx.fill();

  // Subtle halftone dots inside phone hero card
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cX, cY, cW, cH, 28);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.beginPath();
      ctx.arc(cX + 26 + c * 46, cY + 28 + r * 52, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Stat inside phone hero card
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'italic 300 26px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Exported locally in', cX + cW * 0.5, cY + 114);
  ctx.font = '900 76px "InterDisplay", "Inter", sans-serif';
  ctx.fillText(stat, cX + cW * 0.5, cY + 188);

  // Pill inside phone card
  ctx.beginPath();
  ctx.roundRect(cX + cW * 0.5 - 122, cY + 242, 244, 42, 21);
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fill();
  ctx.font = '800 17px "Inter", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(sub, cX + cW * 0.5, cY + 264);

  // Render Progress Bar + Waveform Metrics
  const mY = cY + cH + 34;
  ctx.textAlign = 'left';
  ctx.font = '800 18px "Inter", sans-serif';
  ctx.fillStyle = '#4B5563';
  ctx.fillText('CINEMA MOTION BLUR · 12 SUB', cX, mY);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#DC2626';
  ctx.fillText(`${Math.round(clamp01(progress) * 100)}%`, cX + cW, mY);

  // Track
  ctx.beginPath();
  ctx.roundRect(cX, mY + 20, cW, 14, 7);
  ctx.fillStyle = '#E4E4E7';
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(cX, mY + 20, Math.max(18, cW * clamp01(progress)), 14, 7);
  ctx.fillStyle = '#DC2626';
  ctx.fill();

  // Two sleek metric chips below progress bar
  const chipW = (cW - 14) * 0.5;
  const chipY = mY + 54;
  [
    ['AUDIO SYNC', '0.0 ms'],
    ['AI CREDITS', '$0.00'],
  ].forEach(([k, v], i) => {
    const x0 = cX + i * (chipW + 14);
    ctx.beginPath();
    ctx.roundRect(x0, chipY, chipW, 108, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = 'rgba(17,24,39,0.09)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '800 15px "Inter", sans-serif';
    ctx.fillStyle = '#6B7280';
    ctx.fillText(k, x0 + 20, chipY + 34);
    ctx.font = '900 34px "InterDisplay", "Inter", sans-serif';
    ctx.fillStyle = i === 0 ? '#DC2626' : '#111827';
    ctx.fillText(v, x0 + 20, chipY + 74);
  });

  // Home indicator bar
  ctx.beginPath();
  ctx.roundRect(sx + (sw - 140) * 0.5, sy + sh - 22, 140, 6, 3);
  ctx.fillStyle = 'rgba(17,24,39,0.28)';
  ctx.fill();

  ctx.restore(); // end screen clip
  ctx.restore();
}

/** Draw thin metallic edge-thickness slice for the 3D smartphone body in WebGL2. */
export function drawSmartphoneBodySlice(ctx, w, h) {
  const outerR = 66;
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#52525B');
  g.addColorStop(0.2, '#18181B');
  g.addColorStop(0.8, '#09090B');
  g.addColorStop(1, '#3F3F46');
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, outerR);
  ctx.fillStyle = g;
  ctx.fill();
}

export { springPop };
