// Frame-exact capture through headless Chrome. No npm packages (Node 22+). Run from the project folder.
// Motion UI renders DOM + CSS + SVG + Canvas, so frames are captured with Page.captureScreenshot (not toDataURL).
//   node tools/capture.mjs check                         boot, list shots + captions, report errors
//   node tools/capture.mjs cues                          write data/cues.json (the sound cues, for tools/mix.py)
//   node tools/capture.mjs sheet review/all.jpg [step=0.5] [cols=9]   contact sheet, time-stamped
//   node tools/capture.mjs frames review/full "1.2,8.4"  full-size JPEGs of those times
//   node tools/capture.mjs video renders/out.mp4 [start end] [--draft]   the film with data/mix.wav if it exists
//   node tools/capture.mjs preview                       serve the project and print a URL
//   node tools/capture.mjs seq "0,0.5,1.2"               sequential draws (catches DOM state bugs the sheet hides)
//   node tools/capture.mjs probe 4.5                     dump scene element boxes for layout debugging
// CHROME=/path/to/chrome overrides the browser. FPS=60 renders 60 fps (default 30). --crf=22 overrides CRF.
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FPS = +(process.env.FPS || 30);
const W = 1080, H = 1920;
const CHROME = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium',
  '/usr/bin/chromium-browser', '/snap/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find((p) => p && fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const args = process.argv.slice(2), flags = new Set(args.filter((a) => a.startsWith('--')));
const [mode, ...rest] = args.filter((a) => !a.startsWith('--'));

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.otf': 'font/otf', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml; charset=utf-8' };

function serve(port = 0) {
  return new Promise((res) => {
    const srv = http.createServer((req, r) => {
      const u = decodeURIComponent(req.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { if (process.env.DEBUG_404) console.log('404', u, '->', f); r.writeHead(404); r.end(); return; }
      r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(f).pipe(r);
    });
    srv.listen(port, '127.0.0.1', () => res(srv));
  });
}

async function openPage(port) {
  if (!CHROME) throw new Error('Chrome not found: install Google Chrome or set CHROME=/path/to/chrome');
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'mui-chrome-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', '--window-size=1080,1920', '--force-device-scale-factor=1',
    '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
    ...(process.env.SOFTWARE_GL ? ['--use-angle=swiftshader'] : []),
    ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    'about:blank'], { stdio: 'ignore' });
  let dbg;
  for (let i = 0; i < 240 && !dbg; i++) { try { dbg = fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch { await sleep(100); } }
  if (!dbg) throw new Error('Chrome did not start');
  const r = await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: 'PUT' });
  const target = await r.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pend = new Map(), logs = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') logs.push('EXCEPTION ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push('ERROR ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
    else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') logs.push('LOG ' + m.params.entry.text);
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => {
    const x = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (x.exceptionDetails) throw new Error(x.exceptionDetails.exception?.description || x.exceptionDetails.text);
    return x.result.value;
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  if (flags.has('--alpha')) {
    await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  }
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html?capture=1${flags.has('--alpha') ? '&alpha=1' : ''}${process.env.QS || ''}` });
  for (let i = 0; ; i++) {
    const st = await ev('window.OP ? (OP.bootError ? "ERR:" + OP.bootError : OP.ready) : false').catch(() => false);
    if (st === true) break;
    if (typeof st === 'string') throw new Error('boot failed: ' + st + '\n' + logs.join('\n'));
    if (i > 1600) throw new Error('boot timeout\n' + logs.join('\n'));
    await sleep(100);
  }
  const close = () => { try { ws.close(); } catch {} chrome.kill('SIGKILL'); setTimeout(() => { try { fs.rmSync(prof, { recursive: true, force: true }); } catch {} }, 300); };
  return { ev, logs, close, send };
}

async function screenshot(P, q = 0.93) {
  const isAlpha = flags.has('--alpha');
  const s = await P.send('Page.captureScreenshot', {
    format: isAlpha ? 'png' : 'jpeg',
    ...(isAlpha ? {} : { quality: Math.round(q * 100) }),
    fromSurface: true, captureBeyondViewport: false,
    clip: { x: 0, y: 0, width: W, height: H, scale: 1 },
  });
  return Buffer.from(s.data, 'base64');
}

async function render(P, t, q = 0.93, label = '') {
  await P.ev(`(async()=>{ OP.label(${JSON.stringify(label)}); OP.draw(${t}); await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); return true; })()`);
  return screenshot(P, q);
}

const srv = await serve(mode === 'preview' ? 8765 : 0), port = srv.address().port;
if (mode === 'preview') { console.log(`open http://127.0.0.1:${port}/  (Ctrl+C to stop)`); }
else {
  const P = await openPage(port);
  try {
    const dur = await P.ev('OP.duration()');
    if (mode === 'check') {
      console.log(`duration ${dur.toFixed(2)} s · ${W}x${H} · ${FPS} fps`);
      for (const s of await P.ev('OP.shots()')) console.log(`${String(s.id).padEnd(5)} ${s.at.toFixed(2).padStart(6)} → ${s.end.toFixed(2).padStart(6)}  (${(s.end - s.at).toFixed(2)} s)  ${s.note}`);
      console.log('captions:'); for (const c of await P.ev('OP.captions()')) console.log(`  ${c.s.toFixed(2).padStart(6)}–${c.e.toFixed(2).padEnd(6)} ${c.text}`);
      let bad = 0; for (let t = 0; t < dur; t += 0.25) { try { await P.ev(`OP.draw(${t})`); } catch (e) { bad++; console.log(`ERROR at ${t.toFixed(2)}: ${e.message.split('\n')[0]}`); } }
      if (P.logs.length) console.log(P.logs.join('\n'));
      console.log(bad || P.logs.length ? 'CHECK FAILED' : 'CHECK OK');
    } else if (mode === 'cues') {
      const cues = await P.ev('OP.cues()');
      fs.mkdirSync(path.join(ROOT, 'data'), { recursive: true });
      fs.writeFileSync(path.join(ROOT, 'data/cues.json'), JSON.stringify({ duration: dur, cues }, null, 1));
      console.log(`data/cues.json: ${cues.length} cues, ${dur.toFixed(2)} s`);
    } else if (mode === 'events') {
      const out = path.resolve(ROOT, rest[0] || 'data/events.json');
      const evs = await P.ev('window.EVENTS || (OP.shots ? OP.shots().map(s => ({ name: s.id, t: s.at })) : [])');
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, JSON.stringify(evs, null, 2));
      console.log(`${out}: ${evs.length} events`);
    } else if (mode === 'frames') {
      const dir = path.resolve(ROOT, rest[0] || 'review/frames'); fs.mkdirSync(dir, { recursive: true });
      for (const t of (rest[1] || '0').split(',').map(Number)) {
        fs.writeFileSync(path.join(dir, `t${t.toFixed(2)}.jpg`), await render(P, t, 0.94));
      }
      console.log(dir);
    } else if (mode === 'sheet') {
      const out = path.resolve(ROOT, rest[0] || 'review/all.jpg'), step = +(rest[1] || 0.5), cols = +(rest[2] || 9);
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mui-sheet-')); let n = 0;
      for (let t = step / 2; t < dur; t += step) fs.writeFileSync(path.join(tmp, `f${String(n++).padStart(4, '0')}.jpg`), await render(P, t, 0.86, t.toFixed(2)));
      const rows = Math.ceil(n / cols); fs.mkdirSync(path.dirname(out), { recursive: true });
      const ff = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', path.join(tmp, 'f%04d.jpg'), '-vf', `scale=216:384,tile=${cols}x${rows}:padding=4:color=black`, '-frames:v', '1', '-q:v', '3', out]);
      fs.rmSync(tmp, { recursive: true, force: true });
      if (ff.status) throw new Error('ffmpeg: ' + ff.stderr);
      console.log(`${out} (${n} frames, every ${step} s)`);
    } else if (mode === 'seq') {
      const times = (rest[0] || '0,0.5,1.2').split(',').map(Number);
      for (const t of times) await P.ev(`OP.draw(${t})`);
      const info = await P.ev(`(() => { const c=document.getElementById('captions'); return {inline:c.style.opacity, computed:getComputedStyle(c).opacity, text:c.textContent.slice(0,60)}; })()`);
      console.log(JSON.stringify(info));
      fs.mkdirSync(path.resolve(ROOT, 'review'), { recursive: true });
      fs.writeFileSync(path.resolve(ROOT, 'review/seq.jpg'), await screenshot(P, 0.94));
      console.log(path.resolve(ROOT, 'review/seq.jpg'));
    } else if (mode === 'probe-cap') {
      const t = +(rest[0] || 0);
      const out = await P.ev(`(() => { OP.draw(0); OP.draw(${t}); const c=document.getElementById('captions'); return {inline:c.style.opacity, computed:getComputedStyle(c).opacity, text:c.textContent.slice(0,80), child:c.firstElementChild ? getComputedStyle(c.firstElementChild).opacity : null}; })()`);
      console.log(JSON.stringify(out, null, 1));
    } else if (mode === 'probe') {
      const t = +(rest[0] || 0);
      const out = await P.ev(`(() => { OP.draw(${t}); return [...document.querySelectorAll('#scene *')].map(e => { const r=e.getBoundingClientRect(); const s=getComputedStyle(e); return {tag:e.tagName, cls:String(e.className).slice(0,40), text:(e.textContent||'').slice(0,28), x:+r.x.toFixed(1), y:+r.y.toFixed(1), w:+r.width.toFixed(1), h:+r.height.toFixed(1), bg:s.backgroundColor, pos:s.position, ov:s.overflow, tf:s.transform.slice(0,80)}; }); })()`);
      console.log(JSON.stringify(out, null, 1));
    } else if (mode === 'video') {
      const isAlpha = flags.has('--alpha');
      const out = path.resolve(ROOT, rest[0] || (isAlpha ? 'renders/overlay-alpha.mov' : 'renders/video.mp4')); fs.mkdirSync(path.dirname(out), { recursive: true });
      const mix = path.join(ROOT, 'data/mix.wav'), hasMix = fs.existsSync(mix);
      const a0 = rest[1] ? +rest[1] : 0, a1 = rest[2] ? Math.min(+rest[2], dur) : dur;
      const n = Math.round((a1 - a0) * FPS);
      const crfFlag = [...flags].find((f) => f.startsWith('--crf='));
      const crf = crfFlag ? +crfFlag.split('=')[1] : (flags.has('--draft') ? 28 : 18);
      const venc = isAlpha
        ? ['-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0']
        : ['-c:v', 'libx264', '-preset', flags.has('--draft') ? 'ultrafast' : 'medium', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
      const aenc = isAlpha ? ['-c:a', 'pcm_s16le'] : ['-c:a', 'aac', '-b:a', '192k'];
      const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', isAlpha ? 'png' : 'mjpeg', '-i', '-',
        ...(hasMix ? ['-ss', String(a0), '-t', String(a1 - a0), '-i', mix] : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']), '-map', '0:v', '-map', '1:a',
        ...venc, ...aenc, '-shortest', out], { stdio: ['pipe', 'inherit', 'inherit'] });
      const t0 = Date.now();
      for (let i = 0; i < n; i++) {
        const b = await render(P, a0 + i / FPS, flags.has('--draft') ? 0.82 : 0.94);
        if (!ff.stdin.write(b)) await new Promise((r) => ff.stdin.once('drain', r));
        if (i % 60 === 0) process.stdout.write(`\r${i}/${n} frames`);
      }
      ff.stdin.end(); await new Promise((r) => ff.on('close', r));
      console.log(`\r${out} (${n} frames, ${hasMix ? 'with data/mix.wav' : 'SILENT: no data/mix.wav'}, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    } else console.log('modes: check · cues · sheet · frames · video · preview');
  } finally { P.close(); srv.close(); }
}
