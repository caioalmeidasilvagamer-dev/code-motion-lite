# Troubleshooting & Self-Serve FAQ

Every common local setup issue has a 1-command fix below. Always run `node scripts/doctor.mjs` first to pinpoint what is missing.

## 1. `Node.js version < 22` or `WebSocket is not defined`
`capture.mjs` uses Node 22+'s native `WebSocket` API so you need **zero `npm install`** packages.
- **Windows:** `winget install OpenJS.NodeJS.LTS` (restart terminal after installing)
- **macOS:** `brew install node@22`
- **Linux:** Install Node 22 LTS from https://nodejs.org

## 2. `Chrome / Chromium not found`
Set the `CHROME` environment variable to your Chrome, Chromium, or Edge binary:
- **Windows PowerShell:** `$env:CHROME="C:\Program Files\Google\Chrome\Application\chrome.exe"`
- **macOS:** `export CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`
- **Linux:** `export CHROME="/usr/bin/chromium-browser"`

## 3. `ffmpeg: command not found`
- **Windows:** `winget install Gyan.FFmpeg` (then open a new terminal window)
- **macOS:** `brew install ffmpeg`
- **Linux:** `sudo apt update && sudo apt install -y ffmpeg`

## 4. Slow 3D Rendering on Laptops Without a Dedicated GPU
For 3D styles (`zack-mech3d`, `desmontando-3d`, `lowpoly-story`), render fast draft previews first:
- Use `--draft` when supported, or render stills before full video:
  `node tools/capture.mjs --stills review/stills`
- On headless/cloud servers without GPU acceleration:
  `SOFTWARE_GL=1 FPS=24 node tools/capture.mjs video renders/out.mp4`

## 5. Missing 8K Textures / HDRIs / `.glb` Models in `zack-mech3d`
Run the free CC0 asset downloader once from the pack root (no API keys required):
```bash
node scripts/fetch-assets.mjs
```

## 6. `edge-tts` or `numpy` Missing for Audio / Voiceover
Install both free Python packages in one line:
```bash
python -m pip install edge-tts numpy
```
If `edge-tts` cannot reach Microsoft's free TTS endpoint on your network, you can supply any local `.wav`/`.mp3` narration file in `data/narration.wav`.

## 7. `PowerShell execution policy` Warning on Windows
Run the installer with:
```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```
