// Motion UI v4 — Kinetic Type Springs, Continuous 3D Camera, Liquid-Ink Wipe, Torn-Paper & Guide Splines
import { clamp01, lerp, prog, outExpo, outCubic } from './transitions.js';

export const wordFrame = (sec, fps = 30) => Math.round(sec * fps);
export const frameTime = (f, fps = 30) => f / fps;

/** Exact analytical Remotion-equivalent damped harmonic oscillator spring(fps, damping, stiffness, mass). */
export function springVal(t, startT, { damping = 13, stiffness = 140, mass = 0.7 } = {}) {
  const dt = t - startT;
  if (dt <= 0) return 0;
  const omega0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const omegad = omega0 * Math.sqrt(1 - zeta * zeta);
    const val = 1 - Math.exp(-zeta * omega0 * dt) * (Math.cos(omegad * dt) + (zeta / Math.sqrt(1 - zeta * zeta)) * Math.sin(omegad * dt));
    return Math.abs(1 - val) < 0.0005 && dt > 0.45 ? 1 : val;
  }
  const val = 1 - Math.exp(-omega0 * dt) * (1 + omega0 * dt);
  return Math.abs(1 - val) < 0.0005 ? 1 : val;
}

/** Recipe C: 3D Swing-In (spring 13/140/0.7, rotateY +/-80deg, rotateZ +/-18deg, z: 700->0, x: 380->0). */
export function evalSwingIn3D(t, startT, side = 1, distZ = 700, distX = 380) {
  const sp = springVal(t, startT, { damping: 13, stiffness: 140, mass: 0.7 });
  const inv = 1 - sp;
  const DEG = Math.PI / 180;
  return {
    dx: side * distX * inv,
    dz: distZ * inv,
    rx: 0,
    ry: side * 80 * DEG * inv,
    rz: -side * 18 * DEG * inv,
    alpha: clamp01((t - startT) / 0.09),
  };
}

/** Recipe F: Elastic Slam (scale 0 -> 1 with overshoot, spring 9/190/0.8). */
export function evalElasticSlam(t, startT) {
  if (t < startT) return { scale: 0, alpha: 0 };
  const s = springVal(t, startT, { damping: 9, stiffness: 190, mass: 0.8 });
  return { scale: Math.max(0.001, s), alpha: clamp01((t - startT) / 0.05) };
}

/** Recipe E: Elastic Stretch (scaleX 0.15 -> 1, spring 8/150/0.8). */
export function evalElasticStretch(t, startT) {
  if (t < startT) return { scaleX: 0.15, alpha: 0 };
  const sp = springVal(t, startT, { damping: 8, stiffness: 150, mass: 0.8 });
  return { scaleX: lerp(0.15, 1.0, sp), alpha: clamp01((t - startT) / 0.06) };
}

/** Recipe D: Per-Letter Pop (spring 10/230/0.6, 0.45-frame stagger @ 30fps so phrases resolve snappily). */
export function evalLetterPop(t, startT, idx, total, randomOrder = false) {
  const order = randomOrder ? ((idx * 7 + 3) % Math.max(1, total)) : idx;
  const tLetter = startT + order * (0.28 / 30);
  if (t < tLetter) return { scale: 0, dy: 0, alpha: 0 };
  const sp = springVal(t, tLetter, { damping: 10, stiffness: 230, mass: 0.6 });
  const jit = randomOrder ? (1 - clamp01((t - tLetter) / 0.22)) * (((idx % 2 === 0 ? -1 : 1) * 14)) : 0;
  return { scale: Math.max(0.001, sp), dy: jit, alpha: clamp01((t - tLetter) / 0.04) };
}

/** Recipe L: Per-object rack-focus blur curve (0..9 px over ~10 frames = 0.33s). */
export function evalRackFocus(t, startT, dur = 0.34, fromPx = 0, toPx = 9) {
  return lerp(fromPx, toPx, outCubic(prog(t, startT, startT + dur)));
}

/** Render word per-letter with exact prefix-width kerning + optional arc & per-letter pop. */
export function drawPerLetterWord(ctx, text, cx, cy, opts = {}) {
  const {
    t = 0, startT = 0, color = '#FFFFFF', arcR = 0, pop = true, randomOrder = false,
    shadowColor = null, shadowOffset = 0,
  } = opts;
  ctx.save();
  const fullW = ctx.measureText(text).width;
  const startX = -fullW * 0.5;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const xBefore = ctx.measureText(text.slice(0, i)).width;
    const xAfter = ctx.measureText(text.slice(0, i + 1)).width;
    const cw = xAfter - xBefore;
    const lx = startX + xBefore + cw * 0.5;
    const pState = pop ? evalLetterPop(t, startT, i, text.length, randomOrder) : { scale: 1, dy: 0, alpha: 1 };
    if (pState.alpha <= 0.01) continue;

    ctx.save();
    let px = cx + lx;
    let py = cy + pState.dy;
    let rot = 0;
    if (Math.abs(arcR) > 10) {
      const th = lx / arcR;
      px = cx + arcR * Math.sin(th);
      py = cy + (arcR > 0 ? arcR * (1 - Math.cos(th)) : -Math.abs(arcR) * (1 - Math.cos(th))) + pState.dy;
      rot = th;
    }
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.scale(pState.scale, pState.scale);
    ctx.globalAlpha = pState.alpha;

    if (shadowColor && shadowOffset > 0) {
      ctx.fillStyle = shadowColor;
      ctx.fillText(ch, -cw * 0.5 + shadowOffset, shadowOffset);
    }
    ctx.fillStyle = color;
    ctx.fillText(ch, -cw * 0.5, 0);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Continuous 3D Cinema Camera Rig: steady dolly push-in (k: 1.0 -> 1.16),
 * gentle orbital drift, optional vertical crane-up, and whip-pan impulses.
 */
export function evalCinemaCamera(t, t0, t1, D_BASE, opts = {}) {
  const {
    kStart = 1.0, kEnd = 1.15,
    orbitAmpX = 28, orbitAmpY = 16, orbitSpeed = 0.85,
    craneFromY = 0, craneToY = 0,
    focusZ = 0, aperture = 2.6,
  } = opts;
  const u = prog(t, t0, t1);
  const k = lerp(kStart, kEnd, u);
  const dz = D_BASE * (1 - 1 / k);
  const eyeX = Math.sin(t * orbitSpeed) * orbitAmpX;
  const eyeY = lerp(craneFromY, craneToY, outCubic(u)) + Math.cos(t * orbitSpeed * 0.72) * orbitAmpY;
  const eye = [eyeX, eyeY, D_BASE - dz];
  const target = [eyeX * 0.16, lerp(craneFromY, craneToY, outCubic(u)) * 0.55, focusZ];
  const focusDist = Math.hypot(eye[0] - target[0], eye[1] - target[1], eye[2] - focusZ);
  return { eye, target, focus: focusDist, aperture, k, dz };
}

/**
 * Recipe I: 8-to-10-frame Liquid-Ink Wipe clipping mask expanding from top-right.
 * Builds an organic simplex-like noise-wobbled ink pool + 4 trailing droplets!
 */
export function drawLiquidInkWipeMask(ctx, W, H, p, drawUnder, drawOver) {
  drawUnder(ctx);
  if (p <= 0.002) return;
  if (p >= 0.998) {
    drawOver(ctx);
    return;
  }
  const e = outExpo(p);
  const cx = W * 0.92;
  const cy = H * 0.06;
  const R = e * 2850;
  const pts = 56;

  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const wob = 1
      + 0.11 * Math.sin(a * 5 + p * 7.2)
      + 0.065 * Math.cos(a * 9 - p * 4.5)
      + 0.04 * Math.sin(a * 14 + 1.3);
    const rr = R * wob;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  // Four leading organic ink droplets racing slightly ahead along the SW wipe diagonal
  const dropSpecs = [
    { ang: 2.15, distMul: 1.07, rad: 42 },
    { ang: 2.38, distMul: 1.11, rad: 28 },
    { ang: 2.55, distMul: 1.05, rad: 34 },
    { ang: 1.98, distMul: 1.09, rad: 24 },
  ];
  for (const d of dropSpecs) {
    const dx = cx + Math.cos(d.ang) * (R * d.distMul + 26);
    const dy = cy + Math.sin(d.ang) * (R * d.distMul + 26);
    const dr = d.rad * Math.sin(Math.min(1, p * 1.15) * Math.PI);
    if (dr > 1) {
      ctx.moveTo(dx + dr, dy);
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
    }
  }
  ctx.clip();
  drawOver(ctx);
  ctx.restore();
}

/**
 * Torn-Paper Reveal transition: rips horizontally/diagonally across the frame with
 * fibrous white paper edge & soft cast shadow onto the revealed scene underneath.
 */
export function drawTornPaperReveal(ctx, W, H, p, drawUnder, drawOver) {
  drawUnder(ctx);
  if (p >= 0.995) return;
  if (p <= 0.005) {
    drawOver(ctx);
    return;
  }
  const e = outCubic(p);
  const edgeBaseY = lerp(-80, H + 120, 1 - e);

  // Soft feathered paper curl & shadow so 12-subframe motion blur blends smoothly without stepping
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 14;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  for (let x = W; x >= 0; x -= 16) {
    const jag = Math.sin(x * 0.029) * 22 + Math.cos(x * 0.088) * 10 + Math.sin(x * 0.21) * 5;
    ctx.lineTo(x, edgeBaseY + jag);
  }
  ctx.closePath();
  ctx.fillStyle = '#EAE8E2';
  ctx.fill();
  ctx.restore();

  // Clipped remaining upper torn paper sheet
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  for (let x = W; x >= 0; x -= 16) {
    const jag = Math.sin(x * 0.029) * 22 + Math.cos(x * 0.088) * 10 + Math.sin(x * 0.21) * 5;
    ctx.lineTo(x, edgeBaseY + jag);
  }
  ctx.closePath();
  ctx.save();
  ctx.clip();
  drawOver(ctx);
  ctx.restore();

  // Crisp torn white paper fiber edge
  ctx.strokeStyle = 'rgba(244, 244, 242, 0.85)';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let x = W; x >= 0; x -= 16) {
    const jag = Math.sin(x * 0.029) * 22 + Math.cos(x * 0.088) * 10 + Math.sin(x * 0.21) * 5;
    if (x === W) ctx.moveTo(x, edgeBaseY + jag);
    else ctx.lineTo(x, edgeBaseY + jag);
  }
  ctx.stroke();
  ctx.restore();
}

/** Animated curved Bezier editorial guide spline with start anchor circle & crisp arrowhead. */
export function drawCurvedGuideSpline(ctx, p0, cp1, cp2, p1, progress, opts = {}) {
  const p = clamp01(progress);
  if (p <= 0.01) return;
  const { color = '#F4F4F2', width = 3, dashed = false, arrowSize = 12 } = opts;

  const evalPt = (t) => {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * cp1[0] + 3 * u * t * t * cp2[0] + t * t * t * p1[0],
      u * u * u * p0[1] + 3 * u * u * t * cp1[1] + 3 * u * t * t * cp2[1] + t * t * t * p1[1],
    ];
  };

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  if (dashed) ctx.setLineDash([10, 8]);

  const steps = Math.max(8, Math.round(40 * p));
  ctx.beginPath();
  let last = p0;
  let prev = p0;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * p;
    const pt = evalPt(t);
    if (i === 0) ctx.moveTo(pt[0], pt[1]);
    else ctx.lineTo(pt[0], pt[1]);
    prev = last;
    last = pt;
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Start node dot
  ctx.beginPath();
  ctx.arc(p0[0], p0[1], width * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Crisp arrowhead at tip
  if (p > 0.12) {
    const ang = Math.atan2(last[1] - prev[1], last[0] - prev[0]);
    ctx.beginPath();
    ctx.moveTo(last[0], last[1]);
    ctx.lineTo(last[0] - Math.cos(ang - 0.45) * arrowSize, last[1] - Math.sin(ang - 0.45) * arrowSize);
    ctx.lineTo(last[0] - Math.cos(ang + 0.45) * arrowSize, last[1] - Math.sin(ang + 0.45) * arrowSize);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
