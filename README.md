```text
╭────────────────────────────────────────────────────────────────────────────────────────╮
│                                                                                        │
│   ▄████▄  ▄████▄  █████▄  ██████        ██▄  ▄██  ▄████▄  ██████ ██  ▄████▄  ██▄  ██   │
│  ██▀  ▀  ██▀  ▀██ ██  ▀██ ██            ███▄▄███ ██▀  ▀██   ██   ██ ██▀  ▀██ ███▄ ██   │
│  ██      ██    ██ ██   ██ █████  █████  ██ ▀▀ ██ ██    ██   ██   ██ ██    ██ ██ ▀███   │
│  ██▄  ▄  ██▄  ▄██ ██  ▄██ ██            ██    ██ ██▄  ▄██   ██   ██ ██▄  ▄██ ██  ▀██   │
│   ▀████▀  ▀████▀  █████▀  ██████        ██    ██  ▀████▀    ██   ██  ▀████▀  ██   ██   │
│                                                                                        │
│     LOCAL 3D & MOTION VIDEO ENGINE FOR AI CODING AGENTS  ·  $0/VIDEO  ·  MIT LITE      │
│                                                                                        │
├────────────────────────────────────────────────────────────────────────────────────────┤
│  $ node scripts/doctor.mjs --smoke                                                     │
│  ✓ Node 22+   ✓ Chrome CDP   ✓ FFmpeg   ✓ motion-ui/example CHECK OK (0 npm deps)      │
╰────────────────────────────────────────────────────────────────────────────────────────╯
```

<div align="center">

[![License: MIT](https://img.shields.io/badge/License-MIT-22FF66?style=flat-square&labelColor=050507)](./LICENSE)
[![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-FFFFFF?style=flat-square&labelColor=050507)](https://nodejs.org/)
[![Zero npm install](https://img.shields.io/badge/Dependencies-0%20npm%20packages-22FF66?style=flat-square&labelColor=050507)](#requirements)
[![Agent Skills Spec](https://img.shields.io/badge/Spec-agentskills.io-FFFFFF?style=flat-square&labelColor=050507)](./SKILL.md)
[![Live 3D Demos](https://img.shields.io/badge/Live%20Demos-Full%204--Studio%20Pack-22FF66?style=flat-square&labelColor=050507)](https://codemotion-3d.vercel.app/?utm_source=github&utm_medium=readme&utm_campaign=lite_badge)

**Turn your coding agent into a deterministic local 3D & motion video studio.**  
Drop one `SKILL.md` into **OpenCode**, **Antigravity**, **Codex**, **Claude Code**, or **Cursor** and render frame-accurate `1080×1920` and `16:9` MP4s locally with Node 22+, Chrome CDP, and FFmpeg.

[Quick Start](#quick-start) · [Setup by Agent](#setup-by-agent) · [CLI Workflow](#deterministic-cli-workflow) · [Lite vs Full Studio](#lite-free-vs-full-studio) · **[Watch Live 3D Demos →](https://codemotion-3d.vercel.app/?utm_source=github&utm_medium=readme&utm_campaign=lite_hero)**

</div>

---

## Why CodeMotion?

Cloud video models burn credits, distort typography, and break layout consistency between takes. **CodeMotion Engine** renders every frame directly from HTML5 / WebGL2 + Headless Chrome CDP + FFmpeg on your own laptop:

- **WebGL2 3D Stage & Cinema Motion Blur:** 2×-supersampled canvases, 8-tap optical rack-focus bokeh (`0–9.5 px`), and GPU `RGBA16F` 12-subframe / 180° shutter motion blur.
- **0.0 ms Peak-Aligned Audio Sync:** beats lock directly to narration word timestamps (`words.json`) with `-14 LUFS` loudness normalization and free local `edge-tts` narration.
- **Vertical, Widescreen & Transparent B-Roll:** export `9:16` Shorts/Reels, `16:9` widescreen, 4K UHD, or transparent ProRes 4444 (`--alpha`) overlays for Premiere, DaVinci, and CapCut.
- **Token-Lean Progressive Disclosure:** your agent reads `SKILL.md` first, loads only the requested `STYLE.md`, and runs a fast contact-sheet QA gate (`capture.mjs check` + `sheet`) before rendering the full MP4.
- **Works on Free Agent Limits:** built to run cleanly inside free weekly/provider limits in **OpenCode**, **Antigravity**, and **Codex**, as well as **Claude Code** (Pro/Max or API) and **Cursor**.

---

## Quick Start

### Option A: 1-Command Install via `skills.sh`

```bash
npx skills add caioalmeidasilvagamer-dev/code-motion-lite
```

### Option B: Clone & Auto-Install for All Detected Agents

**macOS / Linux:**
```bash
git clone https://github.com/caioalmeidasilvagamer-dev/code-motion-lite.git
cd code-motion-lite
bash install.sh
```

**Windows (PowerShell):**
```powershell
git clone https://github.com/caioalmeidasilvagamer-dev/code-motion-lite.git
cd code-motion-lite
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

The installer copies `code-motion-engine` into every detected skill folder (`~/.config/opencode/skills`, `~/.agents/skills`, `~/.claude/skills`, `~/.cursor/skills`) and verifies Node 22+, Chrome/Edge, FFmpeg, and Python 3.

### Verify with the Live Smoke Test

```bash
node scripts/doctor.mjs --smoke
```

Expected output: `ALL REQUIRED CHECKS PASSED` and `motion-ui/example passed CHECK OK`.

---

## Setup by Agent

Prefer installing for one specific agent or want the sharpest prompt for your harness? Use the exact paths and commands below.

| Agent | Free Tier Friendly | Skill Directory |
| :--- | :---: | :--- |
| **OpenCode** | ✓ | `~/.config/opencode/skills/code-motion-engine` |
| **Google Antigravity** | ✓ | `~/.agents/skills/code-motion-engine` |
| **OpenAI Codex (CLI / App)** | ✓ | `~/.agents/skills/code-motion-engine` |
| **Claude Code** | Paid / API | `~/.claude/skills/code-motion-engine` |
| **Cursor** | ✓ | `~/.cursor/skills/code-motion-engine` |

---

### OpenCode

> Runs cleanly on free provider limits inside OpenCode.

**Single-agent install (macOS / Linux):**
```bash
mkdir -p ~/.config/opencode/skills/code-motion-engine
cp -R SKILL.md QUICKSTART.md TROUBLESHOOTING.md scripts styles ~/.config/opencode/skills/code-motion-engine/
```

**Single-agent install (Windows PowerShell):**
```powershell
New-Item -ItemType Directory -Force "$HOME\.config\opencode\skills\code-motion-engine" | Out-Null
Copy-Item -Recurse -Force SKILL.md,QUICKSTART.md,TROUBLESHOOTING.md,scripts,styles "$HOME\.config\opencode\skills\code-motion-engine\"
```

**Launch & run in OpenCode:**
```bash
opencode
```
Then paste this token-lean prompt inside OpenCode:
```text
Load the code-motion-engine skill (read SKILL.md first, then styles/motion-ui/STYLE.md only).
1. Scaffold a new motion-ui short named "local-3d-demo" using scripts/new-short.mjs.
2. Build a 20-second 1080x1920 vertical video comparing local code-rendered 3D vs cloud video credits.
3. Run `node tools/capture.mjs check` and `node tools/capture.mjs sheet review/all.jpg 0.5 9` first, inspect review/all.jpg for overlap, and only then render renders/out.mp4.
```

---

### Google Antigravity

> Uses the global `~/.agents/skills` standard (or project-local `.agents/skills`) and works on Antigravity's free limits.

**Single-agent install (macOS / Linux):**
```bash
mkdir -p ~/.agents/skills/code-motion-engine
cp -R SKILL.md QUICKSTART.md TROUBLESHOOTING.md scripts styles ~/.agents/skills/code-motion-engine/
```

**Single-agent install (Windows PowerShell):**
```powershell
New-Item -ItemType Directory -Force "$HOME\.agents\skills\code-motion-engine" | Out-Null
Copy-Item -Recurse -Force SKILL.md,QUICKSTART.md,TROUBLESHOOTING.md,scripts,styles "$HOME\.agents\skills\code-motion-engine\"
```

**Prompt for Antigravity:**
```text
Use the installed code-motion-engine skill (~/.agents/skills/code-motion-engine/SKILL.md).
Create a 20-second 9:16 Motion UI explainer about why deterministic WebGL2 rendering beats cloud AI video credits.
Follow the mandatory QA gate: scaffold with scripts/new-short.mjs, generate $0 Edge-TTS narration with scripts/voice_edge.py, run `node tools/capture.mjs check`, inspect `review/all.jpg` visually, then export `renders/out.mp4`.
```

---

### OpenAI Codex (CLI & App)

> Discovers skills automatically from `~/.agents/skills` (`agentskills.io`, also compatible with OpenBot).

**Single-agent install (macOS / Linux):**
```bash
mkdir -p ~/.agents/skills/code-motion-engine
cp -R SKILL.md QUICKSTART.md TROUBLESHOOTING.md scripts styles ~/.agents/skills/code-motion-engine/
```

**Single-agent install (Windows PowerShell):**
```powershell
New-Item -ItemType Directory -Force "$HOME\.agents\skills\code-motion-engine" | Out-Null
Copy-Item -Recurse -Force SKILL.md,QUICKSTART.md,TROUBLESHOOTING.md,scripts,styles "$HOME\.agents\skills\code-motion-engine\"
```

**One-liner with Codex CLI:**
```bash
codex "Use the code-motion-engine skill (motion-ui style). Scaffold a project with scripts/new-short.mjs, build a 20s 1080x1920 vertical video with animated KPI cards and kinetic typography, validate with capture.mjs check + capture.mjs sheet review/all.jpg 0.5 9, then render renders/out.mp4."
```

---

### Claude Code

> For developers already using Claude Code (Pro/Max or API). Supports direct skill invocation via `/code-motion-engine`.

**Single-agent install (macOS / Linux):**
```bash
mkdir -p ~/.claude/skills/code-motion-engine
cp -R SKILL.md QUICKSTART.md TROUBLESHOOTING.md scripts styles ~/.claude/skills/code-motion-engine/
```

**Single-agent install (Windows PowerShell):**
```powershell
New-Item -ItemType Directory -Force "$HOME\.claude\skills\code-motion-engine" | Out-Null
Copy-Item -Recurse -Force SKILL.md,QUICKSTART.md,TROUBLESHOOTING.md,scripts,styles "$HOME\.claude\skills\code-motion-engine\"
```

**Run interactively inside Claude Code:**
```text
/code-motion-engine Build a 20-second 1080x1920 Motion UI short explaining how one SKILL.md renders 3D motion graphics locally. Run capture.mjs check and inspect review/all.jpg before exporting renders/out.mp4.
```

**Or run headless from the terminal:**
```bash
claude -p "Use the code-motion-engine skill (motion-ui style). Scaffold with scripts/new-short.mjs, build a 20s vertical reel, run capture.mjs check and capture.mjs sheet review/all.jpg 0.5 9, inspect for layout issues, and render renders/out.mp4."
```

---

<details>
<summary><strong>Cursor &amp; Project-Local Install</strong></summary>

**Cursor install (macOS / Linux):**
```bash
mkdir -p ~/.cursor/skills/code-motion-engine
cp -R SKILL.md QUICKSTART.md TROUBLESHOOTING.md scripts styles ~/.cursor/skills/code-motion-engine/
```

**Cursor install (Windows PowerShell):**
```powershell
New-Item -ItemType Directory -Force "$HOME\.cursor\skills\code-motion-engine" | Out-Null
Copy-Item -Recurse -Force SKILL.md,QUICKSTART.md,TROUBLESHOOTING.md,scripts,styles "$HOME\.cursor\skills\code-motion-engine\"
```

In Cursor Composer / Agent chat, reference `@code-motion-engine` or `SKILL.md` and ask it to scaffold with `scripts/new-short.mjs`, run `capture.mjs check` + `sheet`, and export `renders/out.mp4`.

</details>

---

## Deterministic CLI Workflow

Want to run the pipeline directly from your terminal without an agent?

```bash
# 1. Scaffold a new Motion UI project
node scripts/new-short.mjs motion-ui my-first-reel
cd ~/codemotion-projects/my-first-reel

# 2. (Optional) Generate $0 Edge-TTS narration + word timestamps from script.json
python3 ~/.agents/skills/code-motion-engine/scripts/voice_edge.py .

# 3. Validate timing, captions, and layout in headless Chrome (mandatory QA gate)
node tools/capture.mjs check
node tools/capture.mjs sheet review/all.jpg 0.5 9

# 4. Mix audio (if voiceover present) and export final 1080x1920 MP4
node tools/capture.mjs cues
python3 tools/mix.py .
node tools/capture.mjs video renders/out.mp4
```

---

## Lite (Free) vs Full Studio ($19 One-Time)

This MIT repository gives you the complete **`motion-ui`** engine, CLI preflight (`doctor.mjs`), project scaffolder (`new-short.mjs`), and `$0` Edge-TTS pipeline so you can test local rendering on your machine first.

When you need photorealistic 3D cutaways, continuous low-poly explainers, multi-voice 3D story shorts, CC0 PBR/foley auto-fetchers, and full commercial client rights, upgrade to the **Full Studio** ($19 one-time, less than a single month of cloud AI video credits):

| Feature | **Lite (Free MIT)** | **Full Studio ($19 One-Time)** |
| :--- | :---: | :---: |
| **`motion-ui`** (WebGL2 Editorial 3D + 12-subframe blur + `--alpha`) | ✓ | ✓ |
| **`doctor.mjs` + `new-short.mjs` + `$0` Edge-TTS Voice Pipeline** | ✓ | ✓ |
| **`zack-mech3d`** (Photorealistic 3D Science Cutaways + 8K Earth/HDRI PBR demo) | — | ✓ |
| **`desmontando-3d`** (Low-Poly 3D Explainers + Articulated Mascot + Air Fryer demo) | — | ✓ |
| **`lowpoly-story`** (Multi-Voice 3D Shorts & 16:9 Cutscenes + Auto-Foley Mixer) | — | ✓ |
| **Commercial Sales Reel & 3D Showcase Presets** | — | ✓ |
| **Auto CC0 Asset & Foley Fetchers** (Poly Haven PBR/HDRI + Openverse CC0) | — | ✓ |
| **License** | MIT | Full Commercial & Client License |

**[Watch Live Local 3D Renders & Get Full Studio ($19 One-Time) →](https://codemotion-3d.vercel.app/?utm_source=github&utm_medium=readme&utm_campaign=lite_table)**

---

## Requirements

- **Node.js 22+** (uses built-in WebSocket CDP, no `npm install` required)
- **Google Chrome, Chromium, or Microsoft Edge**
- **FFmpeg & FFprobe** on `PATH`
- **Python 3.10+** *(optional, for `mix.py` audio mastering and `voice_edge.py` free narration: `pip install numpy edge-tts`)*

See [QUICKSTART.md](./QUICKSTART.md) and [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) for OS-specific setup notes.

---

## License

CodeMotion Engine Lite is open-sourced under the [MIT License](./LICENSE).  
Built by **Caio Almeida** ([GitHub](https://github.com/caioalmeidasilvagamer-dev) · [CodeMotion 3D Studio](https://codemotion-3d.vercel.app/?utm_source=github&utm_medium=readme&utm_campaign=lite_footer)).
