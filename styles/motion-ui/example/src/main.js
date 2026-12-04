// Boot: fonts -> script.json -> timing -> captions -> shots. Then draw(t) renders film time t.
// Virtual 2.5D/3D camera system + connected outgoing/incoming transitions + full-screen color inversion climax.
import { W, H, clamp, seg, eo, rnd, elt, ACCENTS, applyAccent, cssVar } from './core/lib.js';
import { T, loadTiming } from './core/timing.js';
import { buildCaptions, drawCaptions, captionList } from './core/captions.js';
import { buildShots } from './shots.js';
import {
  initScene, resetScene, setTarget, setCam, scene,
  add as addScene, raw as rawScene, shakeAt, transitionPose, cutFlash, grainTile,
} from './core/scene.js';
import { drawScreenWatermark } from './core/watermark.js';
import { drawRewindEffect, drawErrorOverlay } from './core/fx.js';

const stage = document.getElementById('stage');
const bgEl = document.getElementById('bg');
const world = document.getElementById('world');
const spot = document.getElementById('spot');
const vigEl = document.getElementById('vignette');
const overlay = document.getElementById('overlay');
const octx = overlay.getContext('2d');
const flashEl = document.getElementById('flash');
const fadeEl = document.getElementById('fade');
const stampEl = document.getElementById('stamp');
const OP = (window.OP = { ready: false });

const isCapture = location.search.includes('capture');
const isAlpha = location.search.includes('alpha=1');
let grain = null;

function drawGrain(t, inverted = false) {
  if (!grain) grain = grainTile(360);
  const frame = Math.floor(t * 30);
  const ox = Math.floor(rnd(frame * 1.7) * 360), oy = Math.floor(rnd(frame * 2.3 + 9) * 360);
  octx.save();
  octx.globalAlpha = inverted ? 0.018 : 0.022;
  octx.globalCompositeOperation = 'overlay';
  octx.imageSmoothingEnabled = false;
  octx.drawImage(grain, -ox, -oy, W + 360, H + 360);
  octx.restore();
}

function drawVolumetricCone(t, inverted = false, enabled = true) {
  if (inverted || !enabled) return;
  // subtle volumetric spotlight cone from top centre (like se-dia & se-demissao)
  octx.save();
  const grad = octx.createRadialGradient(540, -120, 20, 540, 760, 820);
  grad.addColorStop(0, 'rgba(184, 255, 0, 0.075)');
  grad.addColorStop(0.55, 'rgba(184, 255, 0, 0.022)');
  grad.addColorStop(1, 'rgba(184, 255, 0, 0)');
  octx.fillStyle = grad;
  octx.beginPath();
  octx.moveTo(390, 0);
  octx.lineTo(690, 0);
  octx.lineTo(1040, 1540);
  octx.lineTo(40, 1540);
  octx.closePath();
  octx.fill();
  octx.restore();
}

function drawOverlay(t, shot, camState) {
  const inverted = !!camState.invert;
  octx.setTransform(1, 0, 0, 1, 0, 0);
  octx.clearRect(0, 0, W, H);
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = 'source-over';
  drawVolumetricCone(t, inverted, camState.spotCone !== false);
  drawGrain(t, inverted);
  // channel mark: adapts colour automatically on full-screen neon inversion
  drawScreenWatermark(octx, {
    x: 540, y: 112,
    opacity: inverted ? 0.38 : 0.18,
    size: 27,
    color: inverted ? '#08090A' : null,
  });
  if (shot && shot.fx) {
    for (const f of shot.fx) {
      const p = seg(t, f.at, f.at + (f.dur || (f.type === 'rewind' ? 1.1 : 0.9)));
      if (p <= 0 || p >= 1) continue;
      if (f.type === 'rewind') drawRewindEffect(octx, p);
      else if (f.type === 'error') drawErrorOverlay(octx, p, f.label || 'ERROR');
    }
  }
}

function shotAt(t) {
  const S = OP._shots; let i = S.length - 1;
  while (i > 0 && S[i].at > t) i--;
  const sh = S[i], end = i < S.length - 1 ? S[i + 1].at : T.dur;
  const prev = i > 0 ? S[i - 1] : null;
  const prevD = prev ? Math.max(0.001, sh.at - prev.at) : 0;
  return { shot: sh, prev, prevD, i, lt: t - sh.at, d: Math.max(0.001, end - sh.at), end };
}

function applyLayerTransform(layerEl, pose, cam, drift, sh) {
  const tx = (pose.x || 0) + (cam.camX || 0) + (drift.x || 0) + (sh.x || 0);
  const ty = (pose.y || 0) + (cam.camY || 0) + (drift.y || 0) + (sh.y || 0);
  const zoom = (pose.zoom || 1) * (cam.camZoom || 1) * (drift.scale || 1);
  const rx = (pose.rotX || 0) + (cam.camRotX || 0);
  const ry = (pose.rotY || 0) + (cam.camRotY || 0);
  const rz = (pose.rotZ || 0) + (cam.camRotZ || 0) + (sh.r || 0);
  const sx = (pose.stretchX || 1) * (cam.stretchX || 1);
  const sy = (pose.stretchY || 1) * (cam.stretchY || 1);
  const blur = (pose.blur || 0) + (cam.motionBlur || 0);

  layerEl.style.transformOrigin = '540px 840px';
  const has3D = Math.abs(rx) > 0.01 || Math.abs(ry) > 0.01;
  layerEl.style.transform = `${has3D ? 'perspective(1150px) ' : ''}translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(3)}deg) scale(${(zoom * sx).toFixed(4)},${(zoom * sy).toFixed(4)})`;
  layerEl.style.opacity = String(clamp(pose.opacity ?? 1, 0, 1));
  layerEl.style.filter = blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : 'none';
}

function draw(t) {
  t = clamp(t, 0, T.dur - 1e-4);
  const { shot, prev, prevD, i, lt, d } = shotAt(t);
  const S = OP._scene;

  resetScene();

  // Dynamic spotlight drift
  const sx = Math.sin(t * 0.35) * 160 + Math.sin(t * 0.11) * 70;
  const sy = Math.cos(t * 0.27) * 35;
  spot.style.transform = `translate(${sx}px,${sy}px) scale(${1.08 + 0.05 * Math.sin(t * 0.4)})`;

  const transType = shot.trans || (i > 0 ? 'zoom-through' : 'none');
  const transDur = shot.transDur || 0.22;

  // 1. Outgoing connected transition layer (first 180ms after a cut)
  if (prev && lt < 0.18 && transType !== 'none' && transType !== 'invert-slam' && !prev.noGhost) {
    const outLayer = elt('div', 'mui-layer-out');
    outLayer.style.cssText = 'position:absolute; inset:0; pointer-events:none; transform-style:preserve-3d;';
    scene.root.appendChild(outLayer);
    setTarget(outLayer);
    prev.draw(prevD + lt, prevD, t, S);
    const outCam = { ...scene.camState };
    const outPose = transitionPose(transType, lt, transDur, 'out');
    applyLayerTransform(outLayer, outPose, outCam, { x: 0, y: 0, scale: 1.045 }, { x: 0, y: 0, r: 0 });
  }

  // 2. Incoming active shot layer
  const inLayer = elt('div', 'mui-layer-in');
  inLayer.style.cssText = 'position:absolute; inset:0; pointer-events:none; transform-style:preserve-3d;';
  scene.root.appendChild(inLayer);
  setTarget(inLayer);
  shot.draw(lt, d, t, S);
  const activeCam = { ...scene.camState };
  const inPose = i > 0 ? transitionPose(transType, lt, transDur, 'in') : { x: 0, y: 0, zoom: 1, rotX: 0, rotY: 0, rotZ: 0, opacity: 1, blur: 0, stretchX: 1, stretchY: 1 };

  // Camera shake (from shot.shake array + activeCam.camShake)
  let sh = { x: 0, y: 0, r: 0 };
  if (shot.shake) for (const v of shot.shake) {
    const at = typeof v === 'number' ? v : v.at;
    const amp = typeof v === 'number' ? 22 : (v.amp || 22);
    const s = shakeAt(t, at, amp, v.dur || 0.16);
    sh = { x: sh.x + s.x, y: sh.y + s.y, r: sh.r + s.r };
  }
  if (activeCam.camShake > 0) {
    const frame = Math.round(t * 60);
    sh.x += Math.sin(frame * 11.7) * activeCam.camShake;
    sh.y += Math.cos(frame * 8.3) * activeCam.camShake * 0.8;
    sh.r += Math.sin(frame * 5.1) * activeCam.camShake * 0.05;
  }

  // Continuous camera life drift (scale 1.00 -> 1.045 across every beat)
  const camP = clamp(lt / Math.max(0.001, d));
  const drift = {
    scale: 1.0 + 0.045 * camP,
    x: Math.sin(t * 0.55 + i * 1.3) * 4.0,
    y: Math.cos(t * 0.42 + i * 0.9) * 4.0,
  };

  applyLayerTransform(inLayer, inPose, activeCam, drift, sh);
  world.style.transform = 'none';

  // Full-screen color inversion mode (like mg-v5 climax) + v3 --alpha transparent overlay support
  const isInverted = !!activeCam.invert;
  const invCol = activeCam.invertColor || '#B8FF00';
  const isLight = OP.script && OP.script.preset === 'light-studio-editorial';
  if (isAlpha) {
    document.documentElement.style.background = 'transparent';
    document.body.style.background = 'transparent';
    stage.style.background = 'transparent';
    if (bgEl) bgEl.style.display = 'none';
    if (spot) spot.style.display = 'none';
    if (vigEl) vigEl.style.display = 'none';
  } else {
    if (bgEl) {
      bgEl.style.backgroundColor = isInverted ? invCol : (isLight ? '#F4F4F5' : '#08090A');
      bgEl.style.backgroundImage = isInverted
        ? 'repeating-linear-gradient(90deg, rgba(8,9,10,.055) 0 1px, transparent 1px 48px), repeating-linear-gradient(0deg, rgba(8,9,10,.055) 0 1px, transparent 1px 48px)'
        : isLight
          ? 'repeating-linear-gradient(90deg, rgba(17,24,39,.048) 0 1px, transparent 1px 54px), repeating-linear-gradient(0deg, rgba(17,24,39,.048) 0 1px, transparent 1px 54px)'
          : 'repeating-linear-gradient(90deg, rgba(255,255,255,.030) 0 1px, transparent 1px 48px), repeating-linear-gradient(0deg, rgba(255,255,255,.030) 0 1px, transparent 1px 48px)';
    }
    if (spot) spot.style.opacity = isInverted ? '0' : '1';
    if (vigEl) vigEl.style.opacity = isInverted ? '0.18' : (isLight ? '0.25' : '1');
  }

  drawOverlay(t, shot, activeCam);

  // Accent/white flash on cut
  const fl = i > 0 ? cutFlash(t, shot.at, transType === 'invert-slam' ? 0.14 : 0.09) * (transType === 'invert-slam' ? 0.35 : 0.09) : 0;
  flashEl.style.background = transType === 'invert-slam' ? '#FFFFFF' : (shot.flashColor || cssVar('--accent', '#B8FF00'));
  flashEl.style.opacity = String(fl);

  // ZERO black fade-in: frame 0.0s opens at 100% brightness; fade out only in the final 0.35s
  const fade = clamp((T.dur - t) / 0.35);
  fadeEl.style.opacity = String(1 - fade);

  drawCaptions(t, isInverted);
}

function setupPreview() {
  const q = new URLSearchParams(location.search);
  if (q.has('t')) { draw(+q.get('t')); return; }
  const audio = new Audio('data/mix.wav');
  audio.preload = 'auto';
  let t0 = null, raf = null;
  const btn = document.getElementById('play');
  btn.hidden = false;
  btn.onclick = () => {
    btn.hidden = true;
    t0 = performance.now();
    audio.currentTime = 0;
    audio.play().catch(() => {});
    if (raf) cancelAnimationFrame(raf);
    const loop = (now) => {
      const t = (now - t0) / 1000;
      if (t > T.dur) { btn.hidden = false; draw(T.dur - 0.001); t0 = null; return; }
      draw(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  };
  draw(0);
}

(async () => {
  try {
    const scale = () => {
      if (isCapture) return;
      const s = Math.min(innerWidth / W, innerHeight / H);
      stage.style.position = 'absolute';
      stage.style.transformOrigin = 'top left';
      stage.style.transform = `scale(${s})`;
      stage.style.left = `${Math.max(0, (innerWidth - W * s) / 2)}px`;
      stage.style.top = `${Math.max(0, (innerHeight - H * s) / 2)}px`;
    };
    scale(); addEventListener('resize', scale);

    await Promise.all([
      document.fonts.load('900 100px Inter'),
      document.fonts.load('800 100px Inter'),
      document.fonts.load('700 100px Inter'),
    ]);
    const script = await (await fetch('script.json', { cache: 'no-store' })).json();
    await loadTiming();
    const accent = applyAccent(ACCENTS[script.accent] || (script.preset === 'light-studio-editorial' ? ACCENTS.crimson : ACCENTS.lime));
    if (script.preset) document.documentElement.setAttribute('data-preset', script.preset);
    initScene(accent);
    buildCaptions(script);
    const { shots, cues } = buildShots();
    shots.sort((a, b) => a.at - b.at);
    OP._shots = shots; OP._cues = cues; OP.script = script; OP.accent = accent;
    OP._scene = { add: addScene, raw: rawScene, setCam, cam: setCam, scene, accent };
    window.EVENTS = [
      ...shots.map((s) => ({ name: `shot.${s.id}`, t: +s.at.toFixed(4) })),
      { name: 'end', t: +T.dur.toFixed(4) },
    ];
    window.TOTAL = T.dur;
    window.renderAt = draw;

    OP.duration = () => T.dur;
    OP.draw = draw;
    OP.shots = () => shots.map((s, i) => ({ id: s.id, at: +s.at.toFixed(3), end: +(i < shots.length - 1 ? shots[i + 1].at : T.dur).toFixed(3), note: s.note || '' }));
    OP.captions = () => captionList().map((c) => ({ s: +c.s.toFixed(3), e: +c.e.toFixed(3), text: c.words.map((w) => w.txt).join(' ') }));
    OP.cues = () => cues.slice().sort((a, b) => a.t - b.t);
    OP.label = (text) => {
      if (text == null || text === '') { stampEl.classList.remove('on'); stampEl.textContent = ''; }
      else { stampEl.textContent = String(text); stampEl.classList.add('on'); }
    };
    OP.ready = true;
    if (!isCapture) setupPreview();
  } catch (e) { OP.bootError = String((e && e.stack) || e); console.error(e); }
})();
