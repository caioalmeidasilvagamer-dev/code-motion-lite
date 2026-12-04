// Motion UI v3 — Shape-Morph Transitions, ~8% Squash Anticipation & Smooth 93%->100% Ease-In
// Replaces basic cross-dissolves with fluid agency-grade shape-morphs:
//   circle <-> rounded card <-> full-bleed wipe
// Every transition obeys motion-design physics:
//   1. ~8% squash anticipation pose right before expansion (scale 1.0 -> 0.92 with slight volume stretch)
//   2. Fluid radius + bounds morph with zero curve inversion (circle -> rounded rect -> full bleed)
//   3. Background colour flood first, then incoming beat settles cleanly from 93% -> 100%

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const prog = (t, a, b) => clamp01((t - a) / ((b - a) || 1e-6));

export const outExpo = (k) => {
  k = clamp01(k);
  return k >= 1 ? 1 : 1 - Math.pow(2, -10 * k);
};
export const outCubic = (k) => 1 - Math.pow(1 - clamp01(k), 3);
export const inCubic = (k) => {
  k = clamp01(k);
  return k * k * k;
};
export const inOutCubic = (k) => {
  k = clamp01(k);
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};
export const inOutQuint = (k) => {
  k = clamp01(k);
  return k < 0.5 ? 16 * Math.pow(k, 5) : 1 - Math.pow(-2 * k + 2, 5) / 2;
};
export const sine = (k) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(k));
export const outBack = (k, s = 1.70158) => {
  k = clamp01(k);
  const c3 = s + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
};

/** Spring overshoot tuned for floating badges & icon stickers (settles cleanly without jitter) */
export function springPop(t, at, dur = 0.42, overshoot = 1.85) {
  const u = prog(t, at, at + dur);
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return outBack(u, overshoot);
}

/**
 * Incoming beat smooth 93% -> 100% ease-in settle (zero hard snap, zero bounce).
 * @returns {{ scale: number, opacity: number, y: number, blur: number, p: number }}
 */
export function incomingBeatEase(t, revealAt, dur = 0.46, opts = {}) {
  const { fromScale = 0.93, risePx = 18, maxBlur = 4.5 } = opts;
  const raw = prog(t, revealAt, revealAt + dur);
  const k = outExpo(raw);
  return {
    p: k,
    scale: lerp(fromScale, 1.0, k),
    opacity: clamp01(raw * 3.8),
    y: (1 - k) * risePx,
    blur: (1 - k) * maxBlur,
  };
}

/**
 * Compute an ~8% squash anticipation pose before an expansion/launch.
 * During anticipation window [0..anticFrac]: compresses to ~0.92 with subtle perpendicular bulge (~1.045).
 * @param {number} u Normalized progress [0..1] across the full transition
 * @param {number} anticFrac Fraction spent in anticipation (default 0.22)
 * @returns {{ phase: 'idle'|'anticipation'|'morph'|'done', antic: number, expand: number, scaleX: number, scaleY: number }}
 */
export function anticipationEnvelope(u, anticFrac = 0.22) {
  if (u <= 0) return { phase: 'idle', antic: 0, expand: 0, scaleX: 1, scaleY: 1 };
  if (u >= 1) return { phase: 'done', antic: 0, expand: 1, scaleX: 1, scaleY: 1 };
  if (u < anticFrac) {
    const a = sine(u / anticFrac); // smooth 0 -> 1 dip
    // ~8% squash on height + subtle volume preservation on width
    return {
      phase: 'anticipation',
      antic: a,
      expand: 0,
      scaleX: lerp(1.0, 1.045, a),
      scaleY: lerp(1.0, 0.92, a),
    };
  }
  const e = clamp01((u - anticFrac) / (1 - anticFrac));
  // Smoothly unwind squash in first 15% of expansion so there is zero kink!
  const unwind = 1 - outCubic(clamp01(e / 0.18));
  return {
    phase: 'morph',
    antic: unwind,
    expand: e,
    scaleX: lerp(1.0, 1.045, unwind),
    scaleY: lerp(1.0, 0.92, unwind),
  };
}

/**
 * Evaluate a shape-morph transition state (circle <-> rounded card <-> full-bleed wipe).
 *
 * Modes:
 *   - 'circle-to-full':   starts as a circle at (cx,cy), squashes ~8%, morphs circle -> rounded card -> full-bleed wipe
 *   - 'card-to-full':     starts as a rounded card (startW x startH, startR), squashes ~8%, expands to full-bleed
 *   - 'full-to-card':     contracts full-bleed -> rounded card
 *   - 'circle-to-card':   morphs circle -> rounded card
 *
 * @param {number} t Current film time (seconds)
 * @param {number} start Transition start time (seconds)
 * @param {number} dur Transition total duration (seconds, e.g. 0.56)
 * @param {object} opts Configuration
 */
export function evalShapeMorph(t, start, dur = 0.56, opts = {}) {
  const {
    mode = 'circle-to-full',
    stageW = 1080,
    stageH = 1920,
    cx = 540,
    cy = 960,
    startW = 160,
    startH = 160,
    startR = 80,
    midW = 760,
    midH = 920,
    midR = 44,
    endW = stageW + 40,
    endH = stageH + 40,
    endR = 0,
    anticFrac = 0.22,
    fillColor = '#DC2626',
    floodColor = '#F4F4F5',
    floodStart = 0.52,
    floodEnd = 0.88,
  } = opts;

  const u = prog(t, start, start + dur);
  const env = anticipationEnvelope(u, anticFrac);
  const e = inOutQuint(env.expand);

  let w, h, r;
  if (mode === 'circle-to-full') {
    // Two-stage smooth spline: circle -> rounded card (at e=0.45) -> full-bleed (e=1.0)
    if (e < 0.45) {
      const k = inOutCubic(e / 0.45);
      w = lerp(startW, midW, k);
      h = lerp(startH, midH, k);
      r = lerp(Math.min(startW, startH) * 0.5, midR, k);
    } else {
      const k = inOutCubic((e - 0.45) / 0.55);
      w = lerp(midW, endW, k);
      h = lerp(midH, endH, k);
      r = lerp(midR, endR, k);
    }
  } else if (mode === 'card-to-full') {
    w = lerp(startW, endW, e);
    h = lerp(startH, endH, e);
    r = lerp(startR, endR, Math.pow(e, 1.35));
  } else if (mode === 'full-to-card') {
    w = lerp(endW, startW, e);
    h = lerp(endH, startH, e);
    r = lerp(endR, startR, Math.sqrt(e));
  } else {
    // circle-to-card
    w = lerp(startW, midW, e);
    h = lerp(startH, midH, e);
    r = lerp(Math.min(startW, startH) * 0.5, midR, e);
  }

  w *= env.scaleX;
  h *= env.scaleY;
  r = Math.min(r, Math.min(w, h) * 0.5);

  const floodP = inOutCubic(prog(env.expand, floodStart, floodEnd));
  const active = u > 0.001 && u < 0.999;

  return {
    active,
    u,
    phase: env.phase,
    expand: e,
    x: cx - w / 2,
    y: cy - h / 2,
    cx,
    cy,
    w,
    h,
    r,
    fillColor,
    floodColor,
    floodP,
    scaleX: env.scaleX,
    scaleY: env.scaleY,
  };
}

/**
 * Draw a shape-morph transition directly onto a 2D Canvas context.
 * Floods the morphing shape cleanly from `fillColor` into `floodColor` before handoff
 * so the incoming beat eases in smoothly (93% -> 100%) with zero raw cut.
 */
export function drawShapeMorphCanvas(ctx, morph, opts = {}) {
  if (!morph || !morph.active) return;
  const { borderColor = null, borderWidth = 0, shadow = true, label = null, labelColor = '#FFFFFF' } = opts;

  ctx.save();
  if (shadow && morph.r > 2) {
    ctx.shadowColor = 'rgba(17, 24, 39, 0.24)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 18;
  }
  ctx.beginPath();
  ctx.roundRect(morph.x, morph.y, morph.w, morph.h, morph.r);
  ctx.fillStyle = morph.fillColor;
  ctx.fill();

  // Flood into incoming shot's background colour cleanly inside the rounded shape
  if (morph.floodP > 0.002 && morph.floodColor) {
    ctx.shadowColor = 'transparent';
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = morph.floodP;
    ctx.fillStyle = morph.floodColor;
    ctx.fillRect(morph.x - 4, morph.y - 4, morph.w + 8, morph.h + 8);
    ctx.restore();
  }

  if (borderColor && borderWidth > 0 && morph.r > 2) {
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = borderWidth;
    ctx.stroke();
  }

  // Optional label fading out smoothly as the shape floods
  if (label && morph.floodP < 0.55) {
    ctx.shadowColor = 'transparent';
    ctx.globalAlpha = clamp01(1 - morph.floodP * 2.4) * clamp01(1 - morph.expand * 1.4);
    ctx.fillStyle = labelColor;
    ctx.font = '900 32px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, morph.cx, morph.cy);
  }
  ctx.restore();
}
