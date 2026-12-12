# Quickstart (2 Minutes, Zero API Keys)

Run studio-grade code-rendered videos locally on your computer using **Node 22+**, **Chrome/Edge**, and **FFmpeg** — zero After Effects, zero paid video APIs, zero monthly subscriptions.

## 1. Install the Skill & Run Preflight Check

**macOS / Linux:**
```bash
bash install.sh
```

**Windows (PowerShell):**
```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

This automatically installs the `code-motion-engine` skill into Claude Code (`~/.claude/skills`), Codex / Open Agents (`~/.agents/skills`), and/or Cursor (`~/.cursor/skills`), then runs `node scripts/doctor.mjs`.

## 2. Verify Your First Engine (Zero `npm install` Needed)

Run the live smoke test against the bundled `motion-ui` example:

```bash
node scripts/doctor.mjs --smoke
```

You should see **`motion-ui/example passed CHECK OK`**.

## 3. Create & Render Your Own Short

```bash
# 1. Scaffold a new project from any included style
node scripts/new-short.mjs motion-ui my-first-reel

# 2. Enter the new project folder
cd ~/codemotion-projects/my-first-reel

# 3. (Optional) Generate $0 narration + exact word timings from script.json
# Windows: use `python` or `py` instead of `python3`
python3 <SKILL_DIR>/scripts/voice_edge.py .

# 4. Validate shots, timing, and layout in headless Chrome
node tools/capture.mjs check

# 5. Inspect contact sheet before full render
node tools/capture.mjs sheet review/all.jpg 0.5 9

# 6. Export final 1080x1920 MP4 (with synced audio mix if present)
node tools/capture.mjs video renders/out.mp4
```

## 4. Use With Claude Code / Codex / Cursor

Once installed via `install.sh` or `install.ps1`, simply prompt your coding agent:

> "Use `code-motion-engine` (`motion-ui` style) to create a 30-second vertical explainer about why compound interest beats salary raises. Run `capture.mjs check` and render a contact sheet first."

The agent reads `SKILL.md` -> loads only the requested `styles/<style>/STYLE.md` (*progressive disclosure*) -> writes clean `script.json` & `src/shots.js` -> validates deterministically via `capture.mjs` without burning tokens in blind trial-and-error loops.

## Optional Branding / Watermark

By default, rendered videos have **no watermark**. To add your own handle/brand to compatible templates, pass `?brand=YOURHANDLE` or edit `WATERMARK_TEXT` in `src/core/watermark.js`.
