# Motion UI v4: Editorial Cinema 3D & Modern Tech (9:16 / 16:9)

Fast local code-built editorial cinema and motion design — **zero AI video models, zero After Effects required, zero paid stock subscriptions**. Motion UI v4 upgrades the hardware **WebGL2 3D Panel Stage** (`shared/gl3d-stage.js`) with **8-tap optical rack-focus bokeh (`0–9.5 px`)**, **Vox-style layered archival/grid/vignette backgrounds + animated film grain** (`shared/editorial-bg.js`), **continuous 3D dolly/orbit/crane camera + liquid-ink & torn-paper wipes + word-level spring kinetic recipes** (`shared/editorial-fx.js`), **real CC0 Openverse foley SFX** (`scripts/fetch-sfx.mjs` -> `assets/sfx/real/`), and **0ms peak-aligned audio** (`-14 LUFS`, voice ~`+8 dB` above SFX).

**Strict Anti-Slop Ban:** Glossy 3D SaaS pill buttons, top watermark banners (`"MOTION UI v3 · STUDIO EDITORIAL"`), sparkles/emoji stickers, text gradients, and flat un-textured solid backgrounds are **permanently banned** across editorial projects. Use real high-res photo cutouts floating in 3D Z-space for physical objects, paired with crisp minimal OS / frosted dark glass UI **only** when depicting actual software alerts.

---

## 1. v4 Engine Modules (`styles/motion-ui/shared/` + `scripts/`)

| File | Capability |
|---|---|
| `shared/gl3d-stage.js` | WebGL2 3D panel stage (`createStage`, `createPanel`, `faceCamera`, `createMotionBlurAccumulator`): 2×-supersampled 2D-canvas textures, **8-tap circular optical rack-focus bokeh** (`blur: 0..9.5 px`), subtle depth fog, and **GPU `RGBA16F` 12-subframe / 180° shutter cinema motion blur**. |
| `shared/editorial-bg.js` | Layered Vox-style background plate generator (`createEditorialPlates` -> `paper-receipt`, `crimson-grid`, `charcoal-archival`, `crimson-paper-split`), animated 30 fps monochrome film grain (`drawFilmGrain`), and blurred foreground 3D parallax props (`createBillCutoutPanel`, `createInkDropPanel`). |
| `shared/editorial-fx.js` | Analytical spring solver (`springVal`), word-frame helpers (`wordFrame`), named Kinetic Type recipes (`evalSwingIn3D` `13/140/0.7` `±80°`, `evalElasticSlam` `9/190/0.8`, `evalElasticStretch` `8/150/0.8`, `evalLetterPop` `10/230/0.6`, `evalRackFocus`, `drawPerLetterWord`), continuous 3D camera rig (`evalCinemaCamera` `k: 1.0 → 1.16`), 8–10 frame `drawLiquidInkWipeMask`, `drawTornPaperReveal`, and `drawCurvedGuideSpline`. |
| `shared/transitions.js` | Core easings (`outExpo`, `outCubic`, `inOutCubic`), `prog(t, start, end)`, `lerp`, and legacy shape-morph transitions. |
| `shared/render.mjs` | Headless Chrome WebGL2 renderer: `events`, `check`, `stills`, `video` (`--gpu`, `--fps 30`, `--scale 1|2`, `--alpha` ProRes 4444 `.mov`, `--audio`). |
| `shared/contact_sheet.py` | Numbered QA contact sheet generator (`--cols`, `--events`, `--title`). |
| `shared/mix.py` | Event-driven **0.00 ms** peak-aligned audio mixer (`--voice`, `--events`, `--lib`, `--len`, `--lufs -14`). |
| `scripts/fetch-sfx.mjs` | Free Openverse Audio API (`license=cc0`) downloader/trimmer caching 48 kHz stereo CC0 WAVs + `manifest.json` into `assets/sfx/real/`. |
| `shared/fonts/` | Bundled OFL **Inter**, **InterDisplay**, and **Instrument Serif** (`Regular` & `Italic`) fonts. |

---

## 2. Standard Motion UI v4 Editorial Cinema 3D Rules

1. **Layered Textured Backgrounds Only (Zero Flat Solids):** Every beat renders over rich composite plates (`paper-receipt` `#F4F4F2`, `crimson-grid` `#B51722 → #7A0404`, `charcoal-archival` `#0E0E10`, `crimson-paper-split`) + animated subtle film grain + vignette.
2. **Always-Alive 3D Camera & Depth:** Every shot maintains continuous dolly push-in (`k: 1.0 → 1.16` via `dz = P * (1 - 1/k)`), subtle orbital drift or vertical crane-up, blurred foreground Z-parallax debris (`z > 250`, `blur: 6.5–8 px`), and rack-focus blur shifts (`0 ↔ 9 px`) guiding viewer attention.
3. **Real Cutouts + Curved Guide Splines + Organic Wipes:** Physical objects use real isolated product PNGs in 3D space with soft offset drop shadows; beats connect via animated curved Bezier guide splines, 8–10 frame liquid-ink wipes, torn-paper reveals, and `0.14 s` blurred whip-pans.
4. **Word-Locked Frames & Real CC0 Sound (`-14 LUFS`):** Key hits align to `frame = Math.round(start * 30)` from `data/words.json`. Pair visuals with cached CC0 foley (`assets/sfx/real/`) mixed **~8 dB below voiceover RMS** and normalized to **`-14.0 LUFS` (`TP <= -1.0 dBTP`)**.
5. **Dual Presets Kept Compatible:** Editorial Cinema 3D (default v4), plus existing Light-Studio Editorial & Dark-Mode Tech (`example/`).

---

## 3. Standard Motion UI v4 Production Pipeline

```bash
# 1. Cache real CC0 foley WAVs from Openverse Audio API (once, zero API keys)
node scripts/fetch-sfx.mjs

# 2. Export window.EVENTS -> events.json
node styles/motion-ui/shared/render.mjs events <proj>/index.html <proj>/events.json --gpu

# 3. Mix 0ms peak-synced CC0 SFX (~8dB under voice, -14 LUFS)
python styles/motion-ui/shared/mix.py <proj>/cues.json <proj>/data/mix.wav --voice <proj>/data/narration.wav --events <proj>/events.json --lib assets/sfx/real --len <dur> --lufs -14

# 4. Mandatory QA Stills & Contact Sheet FIRST
node styles/motion-ui/shared/render.mjs stills <proj>/index.html <proj>/review/stills <timestamps...> --gpu
python styles/motion-ui/shared/contact_sheet.py <proj>/review/stills review/contact_sheet_v3.jpg --cols 5 --events <proj>/events.json

# 5. Render final master (1080x1920 @ 30fps, GPU WebGL2 + 12-subframe blur)
node styles/motion-ui/shared/render.mjs video <proj>/index.html output/<name>.mp4 --fps 30 --scale 1 --gpu --audio <proj>/data/mix.wav
```
