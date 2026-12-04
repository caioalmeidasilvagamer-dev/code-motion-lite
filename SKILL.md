---
name: code-motion-engine
description: Build and render studio-grade dark/light-mode kinetic typography and UI motion-graphics vertical videos (1080x1920, 30/60fps) completely in code using Node 22+, headless Chrome CDP, and FFmpeg — zero After Effects, zero npm install, zero paid AI video APIs. Use when creating faceless Reels/Shorts/TikToks, finance/tech/product explainers, animated charts, counters, glass cards, or comment-CTA reels.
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
