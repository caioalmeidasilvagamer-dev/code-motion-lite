// Motion UI v3 — Headless Chrome WebGL2 / Canvas / DOM Renderer
// Drives any v3 animation page exposing window.renderAt(t), window.TOTAL, window.ready, window.EVENTS
// (or legacy OP.draw / OP.duration / OP.cues) and pipes lossless frames directly to ffmpeg.
//
// Usage:
//   node shared/render.mjs events <page.html> <events.json> [--gpu] [--root <dir>]
//   node shared/render.mjs check  <page.html> [--gpu] [--root <dir>]
//   node shared/render.mjs stills <page.html> <outDir> <t1> <t2> ... [--gpu] [--scale 1] [--alpha] [--root <dir>]
//   node shared/render.mjs video  <page.html> <out.mp4|out.mov> [--fps 30] [--scale 1] [--gpu] [--alpha] [--audio <wav>] [--crf 17] [--root <dir>]
//
// Flags:
//   --gpu    Enable hardware WebGL2 GPU (required for gl3d-stage.js 3D WebGL2 scenes)
//   --alpha  Transparent overlay mode (?alpha=1): ProRes 4444 .mov (yuva444p10le) for CapCut/Premiere
//   --scale  1 = 1080x1920 (default), 2 = 4K UHD (2160x3840)
//   --fps    Framerate (default 30)
//   --audio  Mux synced WAV audio (e.g. data/mix.wav) into the final master
//   --root   Static server root directory (defaults to styles/motion-ui parent if page is inside styles/motion-ui)

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, dirname, relative, extname, join, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as wait } from 'node:timers/promises';

const argv = process.argv.slice(2);
const flag = (n) => {
  const i = argv.indexOf(n);
  if (i < 0) return null;
  const v = argv[i + 1];
  argv.splice(i, 2);
  return v;
};
const bool = (n) => {
  const i = argv.indexOf(n);
  if (i < 0) return false;
  argv.splice(i, 1);
  return true;
};

const GPU = bool('--gpu') || !bool('--no-gpu');
const ALPHA = bool('--alpha');
const DRAFT = bool('--draft');
const FPS = +(flag('--fps') || 30);
const SCALE = +(flag('--scale') || 1);
const CRF = +(flag('--crf') || (DRAFT ? 26 : 17));
const ROOT0 = flag('--root');
const AUDIO = flag('--audio');
const SUB = flag('--sub'); // optional motion-blur subframe override (?sub=12)
const [mode, pageArg, out, ...rest] = argv;

if (!mode || !pageArg || (mode !== 'check' && !out)) {
  console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(0, 18).join('\n'));
  process.exit(1);
}

const page = resolve(pageArg);
// Auto-detect sensible root so ../shared/* imports resolve automatically
let defaultRoot = dirname(page);
if (existsSync(resolve(defaultRoot, '../shared/gl3d-stage.js'))) {
  defaultRoot = resolve(defaultRoot, '..');
}
const ROOT = resolve(ROOT0 || defaultRoot);
const rel = relative(ROOT, page).split(sep).join('/');

const CHROME = process.env.CHROME || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].find((p) => p && existsSync(p));

if (!CHROME) {
  console.error('Chrome not found: set CHROME=/path/to/chrome');
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
};

const server = createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  const p = resolve(ROOT, '.' + (urlPath.startsWith('/') ? urlPath : '/' + urlPath));
  if (!p.startsWith(ROOT) || !existsSync(p) || statSync(p).isDirectory()) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, {
    'Content-Type': TYPES[extname(p).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  res.end(readFileSync(p));
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const HTTP = `http://127.0.0.1:${server.address().port}`;

const prof = mkdtempSync(join(tmpdir(), 'mui-v3-chrome-'));
const chromeArgs = [
  '--headless=new',
  '--remote-debugging-port=0',
  `--user-data-dir=${prof}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--hide-scrollbars',
  '--window-size=1080,1920',
  '--force-device-scale-factor=1',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  ...(GPU
    ? ['--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])]
    : ['--disable-gpu']),
  ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
  'about:blank',
];

const chrome = spawn(CHROME, chromeArgs, { stdio: 'ignore' });
let dbgPort = null;
for (let i = 0; i < 200 && !dbgPort; i++) {
  try {
    dbgPort = readFileSync(join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim();
  } catch {
    await wait(100);
  }
}
if (!dbgPort) {
  console.error('Chrome did not start');
  chrome.kill('SIGKILL');
  process.exit(1);
}

const target = await (await fetch(`http://127.0.0.1:${dbgPort}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let mid = 0;
const pend = new Map();
const logs = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) {
    const p = pend.get(m.id);
    pend.delete(m.id);
    m.error ? p.rej(new Error(m.error.message)) : p.res(m.result);
  } else if (m.method === 'Runtime.exceptionThrown') {
    logs.push('EXCEPTION: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    logs.push('ERROR: ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
  }
};

const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const i = ++mid;
    pend.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });

const ev = async (expr) => {
  const x = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (x.exceptionDetails) {
    throw new Error(x.exceptionDetails.exception?.description || x.exceptionDetails.text);
  }
  return x.result.value;
};

const cleanup = (code) => {
  try { ws.close(); } catch {}
  try { chrome.kill('SIGKILL'); } catch {}
  try { server.close(); } catch {}
  setTimeout(() => {
    try { rmSync(prof, { recursive: true, force: true }); } catch {}
    process.exit(code);
  }, 150);
};

try {
  await send('Page.enable');
  await send('Runtime.enable');
  const sc = mode === 'stills' ? SCALE : SCALE;
  const qs = new URLSearchParams({ capture: '1', t: '0', scale: String(sc), fps: String(FPS) });
  if (ALPHA) qs.set('alpha', '1');
  if (SUB) qs.set('sub', String(SUB));

  await send('Page.navigate', { url: `${HTTP}/${rel}?${qs.toString()}` });

  for (let i = 0; i < 200; i++) {
    const ready = await ev('typeof window.renderAt === "function" && typeof window.ready !== "undefined"').catch(() => false);
    if (ready) break;
    await wait(150);
  }
  await ev('Promise.resolve(window.ready).then(() => true)');

  const hasCanvas = await ev('!!document.getElementById("c")');
  const total = await ev('Number(window.TOTAL || (window.OP && OP.duration ? OP.duration() : 0))');

  if (mode === 'events') {
    const evs = await ev('JSON.stringify(window.EVENTS || [], null, 2)');
    mkdirSync(dirname(resolve(out)), { recursive: true });
    writeFileSync(resolve(out), evs, 'utf8');
    console.log(`${JSON.parse(evs).length} events -> ${resolve(out)}`);
    cleanup(0);
  } else if (mode === 'check') {
    console.log(`CHECK: ${rel} | duration=${total.toFixed(2)}s | fps=${FPS} | scale=${sc} | alpha=${ALPHA}`);
    const evCount = await ev('(window.EVENTS || []).length');
    console.log(`  window.EVENTS: ${evCount} events`);
    for (let t = 0; t <= total + 1e-4; t += 0.5) {
      await ev(`Promise.resolve(window.renderAt(${Math.min(t, total)}))`);
    }
    if (logs.length) {
      console.error(logs.join('\n'));
      cleanup(1);
    } else {
      console.log('CHECK OK');
      cleanup(0);
    }
  } else if (mode === 'stills') {
    const outDir = resolve(out);
    mkdirSync(outDir, { recursive: true });
    const times = rest.length
      ? rest.flatMap((s) => s.split(',')).map(Number).filter((n) => !Number.isNaN(n))
      : Array.from({ length: Math.ceil(total * 2) + 1 }, (_, i) => +(i * 0.5).toFixed(2)).filter((t) => t <= total);

    const ext = ALPHA ? 'png' : 'jpg';
    const dataUrlArgs = ALPHA ? "'image/png'" : "'image/jpeg', 0.92";

    for (const t of times) {
      let buf;
      if (hasCanvas) {
        const b64 = await ev(`(async()=>{ await window.renderAt(${t}); return document.getElementById('c').toDataURL(${dataUrlArgs}).split(',')[1]; })()`);
        buf = Buffer.from(b64, 'base64');
      } else {
        await ev(`(async()=>{ await window.renderAt(${t}); await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); })()`);
        const shot = await send('Page.captureScreenshot', { format: ALPHA ? 'png' : 'jpeg', quality: 92, fromSurface: true });
        buf = Buffer.from(shot.data, 'base64');
      }
      writeFileSync(join(outDir, `${t.toFixed(2)}.${ext}`), buf);
    }
    if (logs.length) console.warn('WARNINGS:\n' + logs.join('\n'));
    console.log(`stills (${times.length} frames) -> ${outDir}`);
    cleanup(0);
  } else if (mode === 'video') {
    const outPath = resolve(out);
    mkdirSync(dirname(outPath), { recursive: true });
    const n = Math.round(total * FPS);
    const t0 = Date.now();

    const venc = ALPHA
      ? ['-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0']
      : ['-c:v', 'libx264', '-preset', DRAFT ? 'ultrafast' : 'medium', '-crf', String(CRF), '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];

    const aud = AUDIO && existsSync(resolve(AUDIO))
      ? ['-i', resolve(AUDIO), '-map', '0:v', '-map', '1:a', ...(ALPHA ? ['-c:a', 'pcm_s16le'] : ['-c:a', 'aac', '-b:a', '256k'])]
      : (ALPHA ? [] : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k']);

    const ffArgs = [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', ALPHA ? 'png' : 'mjpeg', '-i', '-',
      ...aud,
      ...venc,
      '-t', String(n / FPS),
      outPath,
    ];
    const ff = spawn('ffmpeg', ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let err = '';
    ff.stderr.on('data', (d) => { err += d.toString(); });
    const fin = new Promise((ok, no) => ff.on('close', (c) => (c === 0 ? ok() : no(new Error(err || `ffmpeg exit ${c}`)))));

    const dataUrlArgs = ALPHA ? "'image/png'" : "'image/jpeg', 0.95";
    for (let f = 0; f < n; f++) {
      const ft = f / FPS;
      const len = await ev(`(async()=>{ await window.renderAt(${ft}); window.__f = document.getElementById('c').toDataURL(${dataUrlArgs}).split(',')[1]; return window.__f.length; })()`);
      let b64 = '';
      for (let o = 0; o < len; o += 4_000_000) {
        b64 += await ev(`window.__f.slice(${o}, ${o + 4_000_000})`);
      }
      if (!ff.stdin.write(Buffer.from(b64, 'base64'))) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if (f % FPS === 0 || f === n - 1) {
        const elapsed = (Date.now() - t0) / 1000;
        process.stdout.write(`\r${f + 1}/${n} frames (${elapsed.toFixed(1)}s)`);
      }
    }
    ff.stdin.end();
    await fin;
    console.log(`\nSAVED ${outPath} (${n} frames @ ${FPS}fps, scale=${sc}${ALPHA ? ', ProRes 4444 ALPHA' : ''}, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    if (logs.length) console.warn('WARNINGS:\n' + logs.join('\n'));
    cleanup(0);
  } else {
    console.error('Unknown mode:', mode);
    cleanup(1);
  }
} catch (e) {
  console.error('FAILED:', e.stack || e.message);
  if (logs.length) console.error('CHROME LOGS:\n' + logs.join('\n'));
  cleanup(1);
}
