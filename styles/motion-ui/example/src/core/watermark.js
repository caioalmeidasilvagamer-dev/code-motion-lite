// ── Optional brand watermark ───────────────────────────────────────────────────
// The channel name stamped INTO the picture, the way top 3D explainer channels brand their scenes:
// one diegetic 3D stamp for scenes/objects, one quiet screen stamp for flat 2D work.
// Geometry only — a tiny geometric "K" + a play mark, then wide-tracked Inter Black caps,
// on a transparent canvas: no box, no glow, no shadow plate.
//
//   3D  (3D styles):  const wm = make3DWatermarkMesh({ width: 1.4, color: '#3F3A33' });
//                     wm.position.set(0, -2.87, 0.78); root.add(wm);   // flush on the part
//   2D  (all styles): drawScreenWatermark(ctx);                          // y 215, under the UI
//
// This shared file imports nothing, so the 2D styles can use it too (they have no import map).
// The 3D styles' copy at src/core/watermark.js is this file plus `import * as THREE from 'three'`
// at the top and `bindWatermarkThree(THREE)` at the bottom, which is what makes
// make3DWatermarkMesh({ ... }) a one-liner in a scene.
//
// Rules of the house: opacity 0.20–0.30 on 2D, 0.22–0.30 on 3D, never over a face,
// a caption, a label pill or the bottom caption band (y 1250–1550). Engraved = dark tint
// on a light part, light tint on a dark part — the material colour exists for exactly that.

export const WATERMARK_TEXT = (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('brand')) || '';
const FAMILY = "Inter, 'Inter Black', 'Arial Black', sans-serif";

let _three = null;
/** 3D projects call this once with their three namespace. The 3D style copies do it for you. */
export function bindWatermarkThree(three) { _three = three; }

// ── tiny mark: a geometric K + a play triangle ────────────────────────────────
function kWidth(g, h) { g.font = `900 ${h}px ${FAMILY}`; return g.measureText('K').width * 0.92; }
/** mark width for a given K height (layout before drawing) */
function markWidth(g, h) { return kWidth(g, h) + h * 0.20 + h * 0.50; }

function drawMark(g, x, yMid, h, color) {
  g.save();
  g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = `900 ${h}px ${FAMILY}`;
  const kw = kWidth(g, h);
  g.save(); g.translate(x, yMid); g.scale(0.92, 1); g.fillText('K', 0, 0); g.restore();
  // play triangle, optically centred against the K
  const tw = h * 0.50, th = h * 0.64, tx = x + kw + h * 0.20, ty = yMid + h * 0.01;
  g.beginPath();
  g.moveTo(tx, ty - th / 2); g.lineTo(tx + tw, ty); g.lineTo(tx, ty + th / 2);
  g.closePath(); g.fill();
  g.restore();
  return kw + h * 0.20 + tw;
}

/** draws `text` with manual tracking; returns its width */
function tracked(g, text, x, y, size, track, color) {
  g.font = `900 ${size}px ${FAMILY}`; g.fillStyle = color;
  g.textAlign = 'left'; g.textBaseline = 'middle';
  let cx = x;
  for (const ch of text) { g.fillText(ch, cx, y); cx += g.measureText(ch).width + track; }
  return cx - x - track;
}

/** the whole lockup on a transparent canvas: mark + gap + wordmark (white; tinted by the material) */
function lockupCanvas(text, size, trackEm) {
  const word = text.toUpperCase();
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const pad = size * 0.26;
  const track = size * trackEm;
  const h = size * 0.92;

  g.font = `900 ${size}px ${FAMILY}`;
  let wordW = 0; for (const ch of word) wordW += g.measureText(ch).width;
  wordW += track * (word.length - 1);
  const mw = markWidth(g, h);
  const gap = size * 0.66;

  c.width = Math.ceil(pad * 2 + mw + gap + wordW);
  c.height = Math.ceil(size * 1.42 + pad * 2);
  const g2 = c.getContext('2d');
  const yMid = c.height / 2;
  drawMark(g2, pad, yMid, h, '#FFFFFF');
  tracked(g2, word, pad + mw + gap, yMid + size * 0.02, size, track, '#FFFFFF');
  return c;
}

let _canvas = null, _canvasKey = '';
function cached(text, size, trackEm) {
  const key = `${text}|${size}|${trackEm}`;
  if (key !== _canvasKey) { _canvas = lockupCanvas(text, size, trackEm); _canvasKey = key; }
  return _canvas;
}

/**
 * A flat, transparent watermark plane to lay flush on any 3D surface — floor, wall,
 * window frame, casing, fuselage. polygonOffset + depthWrite:false means no z-fighting
 * and no black box around the letters.
 *   width   plane width in scene units (the texture keeps its aspect)
 *   opacity 0.22–0.30 (use a dark `color` on light parts, a light one on dark parts)
 */
export function make3DWatermarkMesh({ text = WATERMARK_TEXT, width = 0.9, opacity = 0.28, color = '#FFFFFF', three = null, toneMapped = true } = {}) {
  const THREE = three || _three;
  if (!THREE) throw new Error('make3DWatermarkMesh: call bindWatermarkThree(THREE) once, or pass { three: THREE }');
  if (typeof document === 'undefined') throw new Error('make3DWatermarkMesh: needs a browser canvas');

  if (!text || !text.trim()) { const empty = new THREE.Group(); empty.name = 'brand-watermark'; return empty; }
  const canvas = cached(text, 256, 0.22);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;

  const geo = new THREE.PlaneGeometry(width, width * (canvas.height / canvas.width));
  const mat = new THREE.MeshBasicMaterial({
    map: tex, color, transparent: true, opacity, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    side: THREE.DoubleSide, toneMapped,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'brand-watermark';
  mesh.renderOrder = 6;
  mesh.userData.watermark = text;
  return mesh;
}

/**
 * Quiet screen watermark for 2D motion graphics and map videos: "@yourhandle"
 * with the K mark, centred on (x, y). Defaults sit in the top safe zone —
 * clear of the Shorts right-hand buttons and of the bottom caption band.
 * Two-tone by default (a hair of white over a hair of ink), so it survives a white
 * board and a black board without the caller picking a colour. Pass `color` to force one.
 */
export function drawScreenWatermark(ctx, { x = 540, y = 215, opacity = 0.22, size = 34, color = null, text = WATERMARK_TEXT } = {}) {
  if (!ctx || opacity <= 0 || !text || !text.trim()) return;
  const word = `@${text.toUpperCase()}`;
  const track = size * 0.16;
  const h = size * 0.78;
  ctx.save();
  ctx.font = `900 ${size}px ${FAMILY}`;
  let tw = 0; for (const ch of word) tw += ctx.measureText(ch).width;
  tw += track * (word.length - 1);
  const mw = markWidth(ctx, h);
  const gap = size * 0.42;
  const x0 = x - (mw + gap + tw) / 2;

  const pass = (dy, col, a) => {
    ctx.globalAlpha = a;
    drawMark(ctx, x0, y + dy, h, col);
    tracked(ctx, word, x0 + mw + gap, y + dy + size * 0.02, size, track, col);
  };

  if (color) {
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = size * 0.30; ctx.shadowOffsetY = size * 0.04;
    pass(0, color, opacity);
  } else {
    pass(-size * 0.045, '#FFFFFF', opacity * 0.9);      // highlight (reads on dark)
    pass(+size * 0.045, '#0E0F13', opacity * 0.75);     // deboss  (reads on light)
  }
  ctx.restore();
}
