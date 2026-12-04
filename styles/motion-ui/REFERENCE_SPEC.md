# Motion UI v3 — Agency-Grade WebGL2 + Light-Studio Editorial Specification (`REFERENCE_SPEC.md`)

Codifies the **Motion UI v3** engineering standard combining viral fast-paced kinetic typography DNA (`se-*`, `mg-*`) with studio-grade WebGL2 3D panel rendering (`gl3d-stage.js`), 12-subframe cinema motion blur, shape-morph transitions, 0ms event-driven peak audio sync, and the **Light-Studio Editorial** agency aesthetic.

---

## 1. WebGL2 3D UI Panel Stage (`shared/gl3d-stage.js`)
- **2× Supersampled Crisp Textures:** Every UI panel, editorial card, badge, icon sticker, smartphone face, and kinetic display word is rasterized onto an offscreen 2D canvas at `TS = 2` (with dirty-arg caching via `createPanel().redraw(...)`) and uploaded with mipmaps + 8× anisotropic filtering (`EXT_texture_filter_anisotropic`). Canvas shadows multiply `shadowBlur`/`shadowOffset` by `TS`.
- **Optical Depth-of-Field:** Per-panel mipmap bias `blur = clamp(panel.blur + aperture * |z - focus| / focus, 0, 6.5)` augmented with a 5-tap micro-bokeh kernel when `bias > 0.35`, creating genuine filmic shallow DOF in browser WebGL2.
- **Moving Glass Sheen Band:** Analytic diagonal specular band + secondary glint edge in fragment shader (`sheen`, `sheenPos`, `sheenWidth`, `sheenAngle`), strictly multiplied by `c.a` so sheen stays inside rounded card bezels.
- **Glossy Floor Reflection:** Mirrored pass across `opts.floorY` with exact clip (`if (uRef > 0.5 && vW.y > uFy) discard;`), mip softening (`+1.75`), and exponential distance decay (`reflectAlpha * exp(-dy / reflectDecay)`).
- **Subtle Depth Fog & Alpha Safety:** Smoothstep distance fog blends distant panels into the studio backdrop (`#F4F4F5` or `#08090A`); when `?alpha=1` is active (`alphaMode: true`), fog gently attenuates alpha instead of tinting into an opaque color so ProRes 4444 overlays composite cleanly over talking-head video.
- **Depth Sort with Bias:** Panels sort back-to-front along the camera forward vector `z = dot(pos - eye, fwd)`, nudged by `bias` (`8–20` for card art, `120–450` for floating pill badges, stickers, and foreground display text).

---

## 2. Cinema Motion Blur (12 Sub-Frames / 180° Shutter)
- **GPU `RGBA16F` Accumulation (`createMotionBlurAccumulator`):** Averages `12` evenly spaced sub-frames across a `180°` shutter (`0.5 / fps` seconds centered on `t`) in linear half-float precision via WebGL2 additive FBO blending (`gl.ONE, gl.ONE`, weight `1/12`).
- **Why 12 Sub-Frames:** 4–5 sub-frames produce visible stepped ghost copies on fast camera whips and card slams; 12 sub-frames yield smooth, buttery After Effects RSMB-grade streaks with zero ghosting and mathematically exact premultiplied alpha averaging in `--alpha` mode.

---

## 3. Shape-Morph Transitions & Anticipation (`shared/transitions.js`)
- **Zero Flat Cross-Dissolves:** Beats transform into each other via `circle ↔ rounded card ↔ full-bleed wipe` (`evalShapeMorph` + `drawShapeMorphCanvas`).
- **~8% Squash Anticipation:** First ~22% of each morph compresses the source shape (`scaleY: 1.0 → 0.92`, `scaleX: 1.0 → 1.045`) before expanding smoothly (`inOutQuint`) with zero curve inversion.
- **Flood First, Then Ease In (93% → 100%):** The expanding shape floods to the incoming scene's background color (`floodStart: 0.52 → floodEnd: 0.88`), and the incoming beat enters via `incomingBeatEase` (`scale 0.93 → 1.00`, `outExpo`, subtle 18 px rise and 4.5 px blur settle).

---

## 4. Event-Driven 0ms Peak-Aligned Audio Sync (`window.EVENTS` → `events.json` → `shared/mix.py`)
- **Single Clock:** Every visual beat, pixel-mosaic snap, card landing, sticker pop, shape-morph squash/expand, and lockup hit is derived from one `B` timing object and exported in `window.EVENTS = [{ name, t }, ...]`.
- **0.0 ms Drift Alignment:** `render.mjs events` writes `events.json`. `shared/mix.py` locates each sample's exact envelope peak (`argmax(env(s))` for `align: "peak"`, onset for `start`, tail for `end`) and places `st = round(t * SR) - ref`, printing per-cue sync errors (target `0.00 ms`).
- **Loudness Standard:** Final 48 kHz 24-bit stereo WAV is normalized via two-pass EBU R128 `loudnorm` to **`-15.0 LUFS` (`TP=-1.5 dBTP`, `LRA=11`)**.

---

## 5. Light-Studio Editorial Preset (`shared/presets.js` + `shared/micro-vfx.js`)
- **Color Tokens:** `#F4F4F5` crisp studio off-white, `#DC2626 → #991B1B` rich glossy crimson gradient, `#111827` deep charcoal ink, `#F43F5E` / `#FB7185` pixel-mosaic accents, `#0284C7 → #38BDF8 → #E0F2FE` atmospheric sky cutaway.
- **Mixed Typography:** Thin italic sans-serif lead-ins (`Inter Light Italic` 200–300) paired with giant heavy glossy display words (`InterDisplay Black` 900) featuring top specular sheen and soft editorial drop shadow.
- **Micro-VFX:** Radial Halftone Dot Burst · Crisp Pixel-Mosaic Block Reveal · Tilted `-4° / +3°` Rounded Portfolio Cards + Floating Pill Badges & Spring-Overshoot Icon Stickers · 12-Slice 3D Smartphone UI Mockup over Drifting Clouds.
- **Mandatory Contact-Sheet QA Gate:** Always export `review/contact_sheet.jpg` (`shared/contact_sheet.py`) across every beat and transition midpoint and inspect visually before encoding final MP4 / ProRes 4444 `.mov`.
