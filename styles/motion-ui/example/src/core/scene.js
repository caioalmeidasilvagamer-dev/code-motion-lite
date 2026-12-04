// Scene & Virtual 2.5D/3D Camera System (camX, camY, camZoom, camRotX, camRotY, camRotZ, camShake, motionBlur, invert).
// Supports connected camera transitions (zoom-through, zoom-out, whip-left, whip-right, whip-up, flip-3d, invert-slam)
// and volumetric top spotlight cone. Every frame is a deterministic pure function of t.
import { elt, clamp, lerp, seg, eo, eob, rnd } from './lib.js';

export const DEFAULT_CAM = () => ({
  camX: 0,
  camY: 0,
  camZoom: 1,
  camRotX: 0,
  camRotY: 0,
  camRotZ: 0,
  camShake: 0,
  motionBlur: 0,
  stretchX: 1,
  stretchY: 1,
  invert: false,
  invertColor: '#B8FF00',
  spotCone: true,
});

export const scene = {
  root: null,
  target: null,
  accent: null,
  camState: DEFAULT_CAM(),
};

export function initScene(accent) {
  scene.accent = accent;
  scene.root = document.getElementById('scene');
  scene.target = scene.root;
  scene.camState = DEFAULT_CAM();
  return scene;
}

export function resetScene() {
  if (scene.root) scene.root.replaceChildren();
  scene.target = scene.root;
  scene.camState = DEFAULT_CAM();
}

export function setTarget(el) {
  scene.target = el || scene.root;
  scene.camState = DEFAULT_CAM();
}

/** Update the virtual 2.5D/3D camera for the current frame */
export function setCam(patch = {}) {
  Object.assign(scene.camState, patch);
  return scene.camState;
}

/** Add a component centred at (x, y) in 1080x1920 stage coordinates */
export function add(el, opts = {}) {
  if (!el) return el;
  const { x = 540, y = 960, rot = 0, rotX = 0, rotY = 0, scale = 1, opacity = 1, z = 0, blur = 0 } = opts;
  const wrap = elt('div', 'mui-slot');
  wrap.style.cssText = `position:absolute; left:0; top:0; z-index:${z}; pointer-events:none; transform-style:preserve-3d;`;
  const persp = (rotX || rotY) ? 'perspective(1100px) ' : '';
  const r3d = `${rotX ? `rotateX(${rotX.toFixed(2)}deg) ` : ''}${rotY ? `rotateY(${rotY.toFixed(2)}deg) ` : ''}`;
  wrap.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) ${persp}${r3d}rotate(${rot}deg) scale(${scale})`;
  wrap.style.opacity = String(opacity);
  if (blur > 0.05) wrap.style.filter = `blur(${blur.toFixed(2)}px)`;
  wrap.appendChild(el);
  (scene.target || scene.root).appendChild(wrap);
  return el;
}

/** Add full-bleed element without centring */
export function raw(el) {
  if (!el) return el;
  if (!el.style.position) el.style.position = 'absolute';
  (scene.target || scene.root).appendChild(el);
  return el;
}

/** 4-6 frame high-energy screen shake, deterministic */
export function shakeAt(t, at, amp = 22, dur = 0.16) {
  const p = (t - at) / dur;
  if (p < 0 || p > 1) return { x: 0, y: 0, r: 0 };
  const k = Math.pow(1 - p, 1.35) * amp;
  const frame = Math.round(t * 60);
  return {
    x: Math.sin(frame * 12.9898) * k,
    y: Math.cos(frame * 7.233) * k * 0.82,
    r: Math.sin(frame * 4.13) * k * 0.065,
  };
}

/** Compute connected camera transition offsets for incoming (dir='in') or outgoing (dir='out') layer.
 *  v3 supports shape-morph transitions (shape-morph-circle, shape-morph-card) with ~8% squash anticipation
 *  and smooth 93% -> 100% incoming ease-in alongside zoom-through / whip / flip-3d. */
export function transitionPose(type, lt, dur = 0.22, dir = 'in') {
  if (!type || type === 'none') {
    return { x: 0, y: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: 0, opacity: 1, blur: 0, stretchX: 1, stretchY: 1 };
  }
  if (dir === 'out') {
    const u = eo(seg(lt, 0, Math.min(0.20, dur)));
    if (type === 'shape-morph-circle' || type === 'shape-morph-card') {
      // ~8% squash anticipation dip before expanding into the morph flood
      const antic = u < 0.30 ? Math.sin((u / 0.30) * Math.PI * 0.5) : 1 - (u - 0.30) / 0.70;
      const sx = 1 + 0.045 * antic;
      const sy = 1 - 0.08 * antic;
      return { x: 0, y: 0, zoom: lerp(1, 1.12, u), rotX: 0, rotY: 0, rotZ: 0, opacity: 1 - u, blur: u * 6, stretchX: sx, stretchY: sy };
    }
    if (type === 'zoom-through') return { x: 0, y: 0, zoom: lerp(1, 2.35, u), rotX: 0, rotY: 0, rotZ: 0, opacity: 1 - u, blur: u * 14, stretchX: 1, stretchY: 1 };
    if (type === 'zoom-out') return { x: 0, y: 0, zoom: lerp(1, 0.36, u), rotX: 0, rotY: 0, rotZ: 0, opacity: 1 - u, blur: u * 10, stretchX: 1, stretchY: 1 };
    if (type === 'whip-left') { const b = Math.sin(u * Math.PI); return { x: lerp(0, -1040, u), y: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: -2 * b, opacity: 1 - u * 0.9, blur: b * 14, stretchX: 1 + 0.18 * b, stretchY: 1 }; }
    if (type === 'whip-right') { const b = Math.sin(u * Math.PI); return { x: lerp(0, 1040, u), y: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: 2 * b, opacity: 1 - u * 0.9, blur: b * 14, stretchX: 1 + 0.18 * b, stretchY: 1 }; }
    if (type === 'whip-up') { const b = Math.sin(u * Math.PI); return { x: 0, y: lerp(0, -1280, u), zoom: 1, rotX: 0, rotY: 0, rotZ: 0, opacity: 1 - u * 0.9, blur: b * 14, stretchX: 1, stretchY: 1 + 0.18 * b }; }
    if (type === 'flip-3d') return { x: 0, y: 0, zoom: lerp(1, 0.85, u), rotX: 0, rotY: lerp(0, 88, u), rotZ: 0, opacity: 1 - u, blur: u * 6, stretchX: 1, stretchY: 1 };
    return { x: 0, y: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: 0, opacity: 1 - u, blur: 0, stretchX: 1, stretchY: 1 };
  }
  // incoming layer: snappy settle (93% -> 100% smooth ease-in for shape-morph, spring overshoot for kinetic slams)
  const raw = seg(lt, 0, dur);
  if (raw >= 1) return { x: 0, y: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: 0, opacity: 1, blur: 0, stretchX: 1, stretchY: 1 };
  if (type === 'shape-morph-circle' || type === 'shape-morph-card') {
    const exp = raw >= 1 ? 1 : 1 - Math.pow(2, -10 * raw);
    return { x: 0, y: lerp(18, 0, exp), zoom: lerp(0.93, 1.0, exp), rotX: 0, rotY: 0, rotZ: 0, opacity: clamp(raw * 4.0), blur: (1 - exp) * 4.5, stretchX: 1, stretchY: 1 };
  }
  const k = eob(raw);
  const b = (1 - eo(raw));
  if (type === 'zoom-through') return { x: 0, y: 0, zoom: lerp(0.42, 1, k), rotX: lerp(8, 0, k), rotY: 0, rotZ: 0, opacity: clamp(raw * 4.5), blur: b * 10, stretchX: 1, stretchY: 1 };
  if (type === 'zoom-out') return { x: 0, y: 0, zoom: lerp(2.15, 1, k), rotX: 0, rotY: 0, rotZ: 0, opacity: clamp(raw * 4.5), blur: b * 10, stretchX: 1, stretchY: 1 };
  if (type === 'whip-left') return { x: lerp(960, 0, k), y: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: lerp(3, 0, k), opacity: clamp(raw * 5), blur: b * 13, stretchX: 1 + 0.16 * b, stretchY: 1 };
  if (type === 'whip-right') return { x: lerp(-960, 0, k), y: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: lerp(-3, 0, k), opacity: clamp(raw * 5), blur: b * 13, stretchX: 1 + 0.16 * b, stretchY: 1 };
  if (type === 'whip-up') return { x: 0, y: lerp(1150, 0, k), zoom: 1, rotX: 0, rotY: 0, rotZ: 0, opacity: clamp(raw * 5), blur: b * 13, stretchX: 1, stretchY: 1 + 0.16 * b };
  if (type === 'flip-3d') return { x: 0, y: 0, zoom: lerp(0.84, 1, k), rotX: lerp(10, 0, k), rotY: lerp(-86, 0, k), rotZ: 0, opacity: clamp(raw * 4.5), blur: b * 5, stretchX: 1, stretchY: 1 };
  if (type === 'invert-slam') return { x: 0, y: 0, zoom: lerp(1.38, 1, k), rotX: 0, rotY: 0, rotZ: 0, opacity: 1, blur: b * 8, stretchX: 1, stretchY: 1 };
  return { x: 0, y: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: 0, opacity: 1, blur: 0, stretchX: 1, stretchY: 1 };
}

export function cutFlash(t, at, dur = 0.11) {
  return clamp(1 - (t - at) / dur, 0, 1);
}

let _grain = null;
export function grainTile(size = 360) {
  if (_grain) return _grain;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  let seed = 1337;
  const next = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(next() * 255);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  _grain = c;
  return c;
}
