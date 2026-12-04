#!/usr/bin/env node
/**
 * CodeMotion Engine — Preflight Doctor (zero npm dependencies, Node 22+)
 * Verifies local runtime prerequisites and prints copy-paste fix commands.
 *
 * Usage:
 *   node scripts/doctor.mjs           # Check Node, Chrome/Edge, FFmpeg, Python, styles
 *   node scripts/doctor.mjs --smoke   # Also boot Motion UI example check in headless Chrome
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const IS_WIN = process.platform === 'win32';
const IS_MAC = process.platform === 'darwin';
const RUN_SMOKE = process.argv.includes('--smoke');

let failures = 0;
let warnings = 0;

function pass(label, detail) {
  console.log(`  [PASS] ${label}${detail ? ` — ${detail}` : ''}`);
}
function warn(label, detail, fix) {
  warnings++;
  console.log(`  [WARN] ${label}${detail ? ` — ${detail}` : ''}`);
  if (fix) console.log(`         Fix: ${fix}`);
}
function fail(label, detail, fix) {
  failures++;
  console.log(`  [FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
  if (fix) console.log(`         Fix: ${fix}`);
}

function runCmd(cmd, args) {
  const res = spawnSync(cmd, args, { encoding: 'utf8', shell: false });
  return {
    ok: res.status === 0,
    stdout: (res.stdout || '').trim(),
    stderr: (res.stderr || '').trim(),
    error: res.error,
  };
}

function findChrome() {
  if (process.env.CHROME && fs.existsSync(process.env.CHROME)) {
    return process.env.CHROME;
  }
  const candidates = IS_WIN
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      ]
    : IS_MAC
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Chromium.app/Contents/MacOS/Chromium',
          '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
        ]
      : [
          '/usr/bin/google-chrome',
          '/usr/bin/google-chrome-stable',
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
        ];
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  for (const bin of ['google-chrome', 'chromium', 'chromium-browser']) {
    const r = runCmd(IS_WIN ? 'where' : 'which', [bin]);
    if (r.ok && r.stdout) return r.stdout.split(/\r?\n/)[0].trim();
  }
  return null;
}

console.log('\nCodeMotion Engine — Preflight Doctor');
console.log(`Platform: ${process.platform} (${os.arch()}) | Pack root: ${ROOT}\n`);

// 1. Node.js >= 22
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor >= 22) {
  pass('Node.js', `v${process.versions.node} (built-in CDP WebSocket ready)`);
} else {
  fail(
    'Node.js',
    `Found v${process.versions.node}, requires Node 22+`,
    IS_WIN
      ? 'winget install OpenJS.NodeJS.LTS'
      : IS_MAC
        ? 'brew install node@22'
        : 'Install Node 22+ from https://nodejs.org'
  );
}

// 2. Chrome / Chromium / Edge
const chrome = findChrome();
if (chrome) {
  pass('Headless Browser', chrome);
} else {
  fail(
    'Headless Browser',
    'Chrome, Chromium, or Edge not found',
    IS_WIN
      ? 'Install Google Chrome or set $env:CHROME="C:\\path\\to\\chrome.exe"'
      : IS_MAC
        ? 'brew install --cask google-chrome'
        : 'sudo apt install chromium-browser  (or set CHROME=/path/to/chrome)'
  );
}

// 3. FFmpeg & FFprobe
const ff = runCmd('ffmpeg', ['-version']);
if (ff.ok) {
  const firstLine = ff.stdout.split(/\r?\n/)[0];
  pass('FFmpeg', firstLine);
} else {
  fail(
    'FFmpeg',
    'Not found in PATH',
    IS_WIN
      ? 'winget install Gyan.FFmpeg  (then restart terminal)'
      : IS_MAC
        ? 'brew install ffmpeg'
        : 'sudo apt install ffmpeg'
  );
}

const fp = runCmd('ffprobe', ['-version']);
if (fp.ok) {
  pass('FFprobe', 'Available');
} else {
  fail('FFprobe', 'Not found in PATH (bundled with FFmpeg)');
}

// 4. Python 3 + optional voice/mix packages
let pyBin = null;
for (const candidate of IS_WIN ? ['python', 'py', 'python3'] : ['python3', 'python']) {
  const r = runCmd(candidate, ['--version']);
  if (r.ok && /Python 3\./i.test(r.stdout + r.stderr)) {
    pyBin = candidate;
    pass('Python 3', (r.stdout || r.stderr).trim());
    break;
  }
}
if (!pyBin) {
  warn(
    'Python 3',
    'Not found (needed for audio mixing and free Edge TTS narration)',
    IS_WIN
      ? 'winget install Python.Python.3.12'
      : IS_MAC
        ? 'brew install python'
        : 'sudo apt install python3 python3-pip'
  );
} else {
  const np = runCmd(pyBin, ['-c', 'import numpy; print(numpy.__version__)']);
  if (np.ok) pass('Python numpy (audio mix)', `v${np.stdout}`);
  else warn('Python numpy (audio mix)', 'Not installed (needed for tools/mix.py)', `${pyBin} -m pip install numpy`);

  const et = runCmd(pyBin, ['-c', 'import edge_tts; print("ok")']);
  if (et.ok) pass('Python edge-tts ($0 narration)', 'Installed');
  else warn('Python edge-tts ($0 narration)', 'Not installed (free local-API voiceover)', `${pyBin} -m pip install edge-tts`);
}

// 5. Styles integrity
const stylesDir = path.join(ROOT, 'styles');
if (!fs.existsSync(stylesDir)) {
  fail('Styles folder', `Missing ${stylesDir}`);
} else {
  const styles = fs.readdirSync(stylesDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  if (styles.length === 0) {
    fail('Styles folder', 'No style engines found');
  } else {
    pass('Installed Style Engines', styles.join(', '));
    for (const s of styles) {
      const hasDoc = fs.existsSync(path.join(stylesDir, s, 'STYLE.md'));
      const hasEx = fs.existsSync(path.join(stylesDir, s, 'example'));
      if (hasDoc && hasEx) {
        pass(`  style/${s}`, 'STYLE.md + example/ present');
      } else {
        warn(`  style/${s}`, `STYLE.md=${hasDoc}, example=${hasEx}`);
      }
    }
  }
}

// 6. Optional live headless Chrome smoke test
if (RUN_SMOKE && failures === 0) {
  const motionEx = path.join(ROOT, 'styles', 'motion-ui', 'example');
  if (fs.existsSync(path.join(motionEx, 'tools', 'capture.mjs'))) {
    console.log('\nRunning live headless Chrome smoke check on styles/motion-ui/example...');
    const res = spawnSync(process.execPath, ['tools/capture.mjs', 'check'], {
      cwd: motionEx,
      encoding: 'utf8',
    });
    if (res.status === 0 && (res.stdout || '').includes('CHECK OK')) {
      pass('Live Headless Smoke Test', 'motion-ui/example passed CHECK OK');
    } else {
      fail('Live Headless Smoke Test', (res.stderr || res.stdout || 'Unknown error').slice(0, 300));
    }
  }
}

console.log('\n-----------------------------------------');
if (failures === 0) {
  console.log(`ALL REQUIRED CHECKS PASSED (${warnings} optional warning${warnings === 1 ? '' : 's'}). Ready to render!`);
  process.exit(0);
} else {
  console.log(`${failures} REQUIRED CHECK(S) FAILED. Fix the items above and re-run: node scripts/doctor.mjs`);
  process.exit(1);
}
