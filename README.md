# CodeMotion Engine — Lite (Open-Core Skill for Codex, OpenCode, Cursor, Claude Code & CLI)

**Prompt your coding agent and render 3D & motion videos locally on a normal laptop.**  
Drop one `SKILL.md` into Codex, Cursor, Claude Code, or OpenCode and export crisp MP4s with Node 22+, Chrome, and FFmpeg — $0 per video forever.

> Built on the open `SKILL.md` standard (`agentskills.io`) + standalone Node CLI. Works with **Codex**, **OpenCode**, **Antigravity**, **OpenBot**, **Cursor**, **Claude Code**, or plain terminal commands.
>
> Built by **Caio Almeida** ([GitHub](https://github.com/caioalmeidasilvagamer-dev) · [Live 3D Demos & Full Studio](https://codemotion-3d.vercel.app/?utm_source=github&utm_medium=readme)).

---

## Why Code-Rendered Motion Graphics?

AI video generators burn credits, warp text, and fail brand consistency. After Effects costs monthly subscriptions and manual keyframing.

**CodeMotion Engine** turns your AI coding agent into a deterministic local video studio using **pure HTML5 / WebGL2 + Headless Chrome CDP + FFmpeg**:

- **Real WebGL2 3D Panel Stage** — 2×-supersampled canvases, 8-tap circular optical rack-focus bokeh (`0–9.5 px`), and GPU `RGBA16F` **12-subframe / 180° shutter cinema motion blur**
- **0.0 ms Peak-Aligned Audio Sync** — beats lock directly to narration word timestamps (`words.json`) and `-14 LUFS` loudness normalization
- **4K UHD + Transparent ProRes 4444 (`--alpha`)** — export vertical `9:16` Reels/Shorts, `16:9` widescreen, or transparent B-roll overlays for CapCut / Premiere / DaVinci
- **Zero `npm install` & $0 Runtime Cost** — uses Node 22+ built-in WebSocket CDP, Chrome/Edge, FFmpeg, and free local `edge-tts` narration
- **Saves Massive AI Agent Tokens** — instead of burning 100k+ tokens reinventing WebGL pipelines, motion blur, and FFmpeg capture loops, your agent loads one battle-tested `SKILL.md` and ships on the first render

---

## 60-Second Quick Start

### 1. Clone & Install Skill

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

The installer copies the skill to `~/.agents/skills/code-motion-engine` (Codex / Antigravity / OpenBot), `~/.config/opencode/skills/code-motion-engine` (OpenCode), `~/.cursor/skills/code-motion-engine` (Cursor), and `~/.claude/skills/code-motion-engine` (Claude Code), then runs `scripts/doctor.mjs` to verify Node 22+, Chrome/Edge, FFmpeg, and Python 3.

### 2. Run the Live Smoke Test

```bash
node scripts/doctor.mjs --smoke
```

You should see `ALL REQUIRED CHECKS PASSED` and `motion-ui/example passed CHECK OK`.

### 3. Generate Your First Short in 3 Commands

```bash
# 1. Scaffold a new Motion UI project
node scripts/new-short.mjs motion-ui ./my-first-short

# 2. (Optional) Generate $0 narration + word timestamps
python scripts/voice_edge.py --text "Stop paying monthly subscriptions for motion graphics." --out ./my-first-short/data/narration.wav

# 3. Render 1080x1920 @ 30fps MP4 with cinema motion blur
node styles/motion-ui/shared/render.mjs video ./my-first-short/index.html ./my-first-short/output.mp4 --fps 30 --scale 1 --gpu
```

Or simply prompt **Claude Code / Codex / Cursor**:
> *"Use the codemotion skill to build a 15-second Motion UI reel explaining why local code rendering beats AI video credits, QA the contact sheet stills, and render 1080x1920 MP4."*

---

## Lite (Free) vs. Full Studio ($19 One-Time)

Need photorealistic 3D cutaways, continuous low-poly explainers, multi-voice 3D shorts, 16:9 cutscenes, CC0 foley/PBR auto-fetchers, and commercial client rights? Watch live local renders at **[codemotion-3d.vercel.app](https://codemotion-3d.vercel.app/?utm_source=github&utm_medium=readme)** or grab the complete **Full Studio** ($19 once — less than one month of cloud AI video credits):

| Feature | **Lite (Free — This Repo)** | **Full Studio ($19 One-Time)** |
|---|:---:|:---:|
| **`motion-ui`** (WebGL2 Editorial Cinema 3D + 12-subframe blur + `--alpha`) | Included | Included |
| **`zack-mech3d`** (Photorealistic 3D Mechanical & Science Cutaways + 8K Earth/HDRI PBR example) | — | Included |
| **`desmontando-3d`** (Bright Toy Low-Poly 3D Explainers + Articulated Mascot + Air Fryer full example) | — | Included |
| **`lowpoly-story`** (PS2/GTA-style 16:9 3D Cutscene Studio + Multi-Voice Audio Mixer + Auto-Foley) | — | Included |
| **Commercial Sales Reel & 3D Showcase Presets** (`motion-ui/sales-reel` + `showcase`) | — | Included |
| **Auto CC0 Asset & Foley Fetchers** (`fetch-assets.mjs` Poly Haven PBR/HDRI + `fetch-sfx.mjs` Openverse CC0) | — | Included |
| **`doctor.mjs` + `new-short.mjs` + `$0` Edge-TTS Voice Pipeline** | Included | Included |
| **License** | MIT | Full Commercial & Client License |

### Watch Live Renders & Get Full Studio ($19 One-Time):
👉 **[Live 3D Demos & Full Studio ($19 via Payhip)](https://codemotion-3d.vercel.app/?utm_source=github&utm_medium=readme)**

---

## Requirements

- **Node.js 22+** (required for built-in WebSocket CDP — zero `npm install`)
- **Google Chrome, Chromium, or Microsoft Edge**
- **FFmpeg & FFprobe** on `PATH`
- **Python 3.10+** (optional, for `mix.py` audio mastering and `voice_edge.py` free narration: `pip install numpy edge-tts`)

See [QUICKSTART.md](./QUICKSTART.md) and [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) for OS-specific setup tips.

---

## License

CodeMotion Engine Lite is open-sourced under the [MIT License](./LICENSE).  
Commercial multi-style studio pack (`zack-mech3d`, `desmontando-3d`, `lowpoly-story`, and showcase/sales-reel presets) is available under a commercial license at **[codemotion-3d.vercel.app](https://codemotion-3d.vercel.app/?utm_source=github&utm_medium=readme)**.
