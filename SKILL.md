---
name: code-motion-engine
description: 'Use when the user wants a vertical (9:16) motion-graphics video rendered locally in code: kinetic typography, product or SaaS UI reels, animated counters and charts, finance or tech explainers, or comment-CTA Reels, Shorts and TikToks, with no After Effects and no paid AI video API.'
compatibility: Requires Node.js 22+, Chrome/Chromium/Edge, FFmpeg/FFprobe. Optional Python 3 + edge-tts + numpy for $0 narration and audio mixing.
metadata:
  edition: lite
  version: "1.0.0"
  spec: agentskills.io
---

# CodeMotion Engine (Lite — Motion UI)

Create finished, frame-accurate vertical motion-graphics videos purely in code (DOM + CSS + SVG + Canvas + WebGL2) via headless Chrome CDP and FFmpeg. **Zero paid API keys, zero npm packages, zero trial-and-error video-editing loops.**

## Included Engine (Lite Edition)

| Style ID | Visual Look | Output |
| :--- | :--- | :--- |
| `motion-ui` | Dark-mode & editorial kinetic typography, animated odometers, glowing line charts, bar comparisons, 3D data grids, split-flap clocks, waveform cuts, rubber stamps, and comment-CTA pills | 1080×1920 (`9:16`) · 30/60 fps |

> **Progressive Disclosure Rule:** Read `styles/motion-ui/STYLE.md` in full **only** when planning or editing shots. Never load unrelated files upfront.

## Deterministic Workflow (Token-Lean)

   On Windows use `python` (or `py`) wherever this file says `python3`: `doctor.mjs` prints the command that works on your machine.

1. **Preflight (first run):**
   ```bash
   node scripts/doctor.mjs --smoke
   ```
2. **Scaffold a new project:**
   ```bash
   node scripts/new-short.mjs motion-ui <short-name>
   ```
3. **Script & `$0` narration (optional):**
   Edit `script.json` (lines + captions), then generate free Edge TTS voiceover + exact word timestamps:
   ```bash
   python3 scripts/voice_edge.py <project-dir>
   ```
4. **Author shots (`src/shots.js`):**
   Follow `styles/motion-ui/STYLE.md`. Reuse `src/components.js` and `shared/` helpers — never rewrite timing/caption engines from scratch.
5. **Validate BEFORE rendering MP4 (mandatory QA gate):**
   ```bash
   node tools/capture.mjs check
   node tools/capture.mjs sheet review/all.jpg 0.5 9
   ```
   Inspect `review/all.jpg` for caption clearance (safe band `y 1250-1550`), layout overlap, and Frame `0.0s` brightness.
6. **Mix audio & render final MP4:**
   ```bash
   node tools/capture.mjs cues
   python3 tools/mix.py .
   node tools/capture.mjs video renders/out.mp4
   ```

## Guardrails
- Never spend user money on paid AI video/image APIs.
- Always run `node tools/capture.mjs check` and inspect `review/all.jpg` before running full MP4 export.
- Keep `WATERMARK_TEXT` blank by default unless the user supplies a brand handle.
