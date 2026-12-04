"""Motion UI v3 — Event-Driven 0ms Peak-Aligned Audio Mixer (-15 LUFS Master).

Reads window.EVENTS exported into events.json (`[{name, t}]`) and aligns every whoosh,
pop, pixel-tick, card-snap, morph-swoosh, riser, and sub-hit by exact envelope peak
(`align: "peak" | "start" | "end"`) with 0.0 ms drift, then normalizes the final
stereo 48 kHz WAV cleanly to -15.0 LUFS (`TP=-1.5 dBTP`).

Usage:
  python mix.py cues.json out.wav --events events.json --lib sounds/ [--lib extra/] [--len 12.0] [--lufs -15] [--quant 0]

Cue format:
  {"event": "hero.slam", "offset": 0.0, "file": "sub_hit", "db": -5, "align": "peak",
   "pitch": 1.0, "lp": 8000, "hp": 35, "dur": 0.6, "pan": 0.0}
Bed format:
  {"type": "bed", "file": "agency_pulse_bed", "at": 0.0, "to": 12.0, "db": -16,
   "fade_in": 0.12, "fade_out": 0.75, "env": [[0.0, 0], ["lockup.land", 2.0], [11.6, -6]]}
"""
import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
FILES: list[str] = []


def find_sample(name: str, pick: int = 0) -> str:
    hits = [f for f in FILES if name.lower() in os.path.basename(f).lower()]
    if not hits:
        sys.exit(f'mix.py ERROR: no sound file matches "{name}" in search libraries')
    return hits[min(pick, len(hits) - 1)]


def load_wav(path: str) -> np.ndarray:
    raw = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def filt(x: np.ndarray, freq: float, kind: str) -> np.ndarray:
    freq = max(20.0, min(float(freq), SR * 0.48))
    return sosfilt(butter(2, freq / (SR / 2), kind, output='sos'), x, axis=0)


def repitch(x: np.ndarray, k: float) -> np.ndarray:
    if abs(k - 1.0) < 1e-3:
        return x
    n = max(1, int(len(x) / k))
    idx = np.arange(n) * k
    i0 = np.floor(idx).astype(int)
    fr = (idx - i0)[:, None]
    i1 = np.minimum(i0 + 1, len(x) - 1)
    return x[i0] * (1.0 - fr) + x[i1] * fr


def envelope(x: np.ndarray) -> np.ndarray:
    e = np.abs(x).max(axis=1)
    w = max(1, int(0.006 * SR))
    return np.convolve(e, np.ones(w) / w, 'same')


def onset_idx(x: np.ndarray) -> int:
    e = envelope(x)
    return int(np.argmax(e > e.max() * 0.08))


def tail_end_idx(x: np.ndarray) -> int:
    e = envelope(x)
    idx = np.where(e > e.max() * 0.05)[0]
    return int(idx[-1]) if len(idx) else len(x) - 1


def normalize_lufs(raw_wav: str, out_wav: str, target_lufs: float = -15.0, target_tp: float = -1.5):
    """Two-pass EBU R128 loudnorm via ffmpeg to hit exact target LUFS without pumping."""
    p1 = subprocess.run(
        [
            'ffmpeg', '-hide_banner', '-i', raw_wav,
            '-af', f'loudnorm=I={target_lufs}:TP={target_tp}:LRA=11:print_format=json',
            '-f', 'null', '-',
        ],
        capture_output=True, text=True, check=True,
    )
    m = re.search(r'\{[^{}]*"input_i"[^{}]*\}', p1.stderr, re.S)
    if not m:
        # Fallback single-pass loudnorm
        subprocess.run(
            [
                'ffmpeg', '-v', 'error', '-y', '-i', raw_wav,
                '-af', f'loudnorm=I={target_lufs}:TP={target_tp}:LRA=11',
                '-ar', str(SR), '-ac', '2', '-c:a', 'pcm_s24le', out_wav,
            ],
            check=True,
        )
        return None
    stats = json.loads(m.group(0))
    af = (
        f"loudnorm=I={target_lufs}:TP={target_tp}:LRA=11:linear=true"
        f":measured_I={stats['input_i']}"
        f":measured_TP={stats['input_tp']}"
        f":measured_LRA={stats['input_lra']}"
        f":measured_thresh={stats['input_thresh']}"
        f":offset={stats['target_offset']}"
        f":print_format=json"
    )
    p2 = subprocess.run(
        [
            'ffmpeg', '-hide_banner', '-y', '-i', raw_wav,
            '-af', af, '-ar', str(SR), '-ac', '2', '-c:a', 'pcm_s24le', out_wav,
        ],
        capture_output=True, text=True, check=True,
    )
    m2 = re.search(r'\{[^{}]*"output_i"[^{}]*\}', p2.stderr, re.S)
    return json.loads(m2.group(0)) if m2 else stats


def main():
    ap = argparse.ArgumentParser(description='Motion UI v3 Event-Driven 0ms Peak-Aligned Audio Mixer')
    ap.add_argument('cues', help='Path to cues.json')
    ap.add_argument('out', help='Output WAV path (48kHz stereo PCM24)')
    ap.add_argument('--lib', action='append', required=True, help='SFX library folder(s)')
    ap.add_argument('--events', default=None, help='Path to events.json dumped from window.EVENTS')
    ap.add_argument('--voice', default=None, help='Optional narration.wav (commercial voiceover with auto bed ducking)')
    ap.add_argument('--voice-db', type=float, default=-14.5, help='Target RMS level for voiceover before master norm (dB)')
    ap.add_argument('--len', type=float, default=None, help='Total mix length in seconds')
    ap.add_argument('--gain', type=float, default=0.0, help='Pre-normalization master gain (dB)')
    ap.add_argument('--lufs', type=float, default=-15.0, help='Target integrated loudness in LUFS (0 to disable)')
    ap.add_argument('--quant', type=float, default=0.0, help='Optional quantization grid Hz (e.g. 12 for posterised)')
    args = ap.parse_args()

    for lib in args.lib:
        for d, _, fs in os.walk(lib):
            for f in sorted(fs):
                if f.lower().endswith(('.wav', '.aif', '.aiff', '.mp3', '.flac')) and not f.startswith('._'):
                    FILES.append(os.path.join(d, f))

    ev_map = {}
    if args.events and os.path.exists(args.events):
        ev_list = json.load(open(args.events, encoding='utf-8-sig'))
        ev_map = {e['name']: float(e['t']) for e in ev_list}

    quant = (lambda t: float(np.ceil(t * args.quant - 1e-6) / args.quant)) if args.quant else (lambda t: float(t))

    def resolve_t(c, key='event', fallback='at'):
        if key in c:
            if c[key] not in ev_map:
                sys.exit(f'mix.py ERROR: unknown event "{c[key]}" (available: {sorted(ev_map.keys())})')
            return quant(ev_map[c[key]]) + float(c.get('offset', 0.0))
        return float(c[fallback]) + float(c.get('offset', 0.0))

    def tval(v):
        return quant(ev_map[v]) if isinstance(v, str) else float(v)

    total_len = args.len or ev_map.get('end') or 12.0
    N = int(round(total_len * SR))
    mix = np.zeros((N + SR * 4, 2), dtype=np.float64)
    bed_bus = np.zeros((N + SR * 4, 2), dtype=np.float64)
    sfx_bus = np.zeros((N + SR * 4, 2), dtype=np.float64)
    voice_bus = None
    voice_rms = None
    if args.voice and os.path.exists(args.voice):
        v0 = load_wav(args.voice)
        # Clean commercial voiceover polish: subtle 75Hz rumble high-pass + consistent RMS
        v0 = filt(v0, 75.0, 'high')
        voice_bus = np.zeros((N + SR * 4, 2), dtype=np.float64)
        vn = min(len(v0), len(voice_bus))
        voice_bus[:vn] = v0[:vn]
        active_v = voice_bus[np.abs(voice_bus.mean(axis=1)) > 0.015]
        v_rms = float(np.sqrt(np.mean(active_v ** 2) + 1e-12)) if len(active_v) else float(np.sqrt(np.mean(voice_bus ** 2) + 1e-12))
        target_v_rms = 10 ** (args.voice_db / 20.0)
        voice_bus *= target_v_rms / v_rms
        voice_rms = target_v_rms
        print(f"VO   0.00-{vn / SR:5.2f}s  RMS={args.voice_db:+.1f} dB  {os.path.basename(args.voice)}")

    cache: dict[str, np.ndarray] = {}
    placed = []

    cues_data = json.load(open(args.cues, encoding='utf-8-sig'))
    for c in cues_data:
        f = find_sample(c['file'], c.get('pick', 0))
        if f not in cache:
            s0 = load_wav(f)
            cache[f] = s0 / (np.abs(s0).max() + 1e-9)
        s = repitch(cache[f], float(c.get('pitch', 1.0)))
        if c.get('lp'):
            s = filt(s, c['lp'], 'low')
        if c.get('hp'):
            s = filt(s, c['hp'], 'high')

        if c.get('type') == 'bed':
            t0 = resolve_t(c) if ('event' in c or 'at' in c) else 0.0
            t1 = tval(c['to_event']) if 'to_event' in c else float(c.get('to', total_len))
            n = max(1, int(round((t1 - t0) * SR)))
            off = int(float(c.get('from', 0.0)) * SR)
            src = s[off:] if off < len(s) else s
            reps = int(np.ceil(n / max(1, len(src)))) + 1
            body = np.concatenate([src] * reps)[:n].copy()
            # Normalize bed by RMS when voiceover is present so db is exact dB relative to voiceover (-24 dB = 24 dB below voice!)
            if voice_rms is not None and c.get('rel_voice', True):
                b_rms = float(np.sqrt(np.mean(body ** 2) + 1e-12))
                g = np.full(n, (voice_rms * (10 ** (float(c.get('db', -24.0)) / 20.0))) / b_rms)
            else:
                g = np.full(n, 10 ** (float(c.get('db', -22.0)) / 20.0))
            tt = np.arange(n) / SR + t0
            if c.get('env'):
                pts = sorted((tval(p[0]), float(p[1])) for p in c['env'])
                g *= 10 ** (np.interp(tt, [p[0] for p in pts], [p[1] for p in pts]) / 20.0)
            fi = min(n, int(float(c.get('fade_in', 0.15)) * SR))
            fo = min(n, int(float(c.get('fade_out', 0.65)) * SR))
            if fi > 0:
                g[:fi] *= np.linspace(0, 1, fi) ** 2
            if fo > 0:
                g[-fo:] *= np.linspace(1, 0, fo) ** 2
            st = max(0, int(round(t0 * SR)))
            nn = min(n, len(bed_bus) - st)
            bed_bus[st:st + nn] += body[:nn] * g[:nn, None]
            print(f"BED  {t0:6.2f}-{t1:5.2f}s  {float(c.get('db', -24)):+5.1f} dB  {os.path.basename(f)}")
            continue

        if c.get('dur'):
            n = max(1, int(round(float(c['dur']) * SR)))
            s = s[:n].copy()
            fade = min(n, int(0.06 * SR))
            if fade > 0:
                s[-fade:] *= np.linspace(1, 0, fade)[:, None]

        pan = float(c.get('pan', 0.0))
        gain = 10 ** (float(c.get('db', -12.0)) / 20.0)
        s = s * gain * np.array([np.sqrt((1.0 - pan) / 2.0), np.sqrt((1.0 + pan) / 2.0)]) * np.sqrt(2.0)

        al = c.get('align', 'peak')
        ref = {'peak': int(np.argmax(envelope(s))), 'start': onset_idx(s), 'end': tail_end_idx(s)}[al]
        t = resolve_t(c)
        target_sample = int(round(t * SR))
        st = target_sample - ref
        if st < 0:
            s = s[-st:]
            ref += st
            st = 0
        nn = min(len(s), len(sfx_bus) - st)
        if nn > 0:
            sfx_bus[st:st + nn] += s[:nn]
            actual_t = (st + ref) / SR
            placed.append((t, al, c.get('event', ''), os.path.basename(f), actual_t))

    # Dynamic sidechain ducking of the studio bed whenever the narrator speaks (smooth 60ms follower)
    if voice_bus is not None:
        v_abs = np.abs(voice_bus.mean(axis=1))
        win = max(1, int(0.06 * SR))
        v_env = np.convolve(v_abs, np.ones(win) / win, 'same')
        v_norm = np.clip(v_env / (float(v_env.max()) * 0.25 + 1e-9), 0.0, 1.0)
        duck = 1.0 - 0.35 * v_norm  # extra ~3.7 dB smooth pocket ducking while speech is active
        bed_bus *= duck[:, None]
        mix = voice_bus + bed_bus + sfx_bus
    else:
        mix = bed_bus + sfx_bus

    mix = mix[:N] * (10 ** (args.gain / 20.0))
    fo = min(N, int(0.35 * SR))
    if fo > 0:
        mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
    # Gentle safety soft-clip before loudness normalization
    mix = np.tanh(mix * 1.15) / 1.15
    pk = np.abs(mix).max() + 1e-9
    if pk > 0.89:
        mix *= 0.89 / pk

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tf:
        tmp_wav = tf.name
    try:
        subprocess.run(
            ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le', tmp_wav],
            input=mix.astype(np.float32).tobytes(), check=True,
        )
        if args.lufs and args.lufs < 0:
            lstats = normalize_lufs(tmp_wav, args.out, target_lufs=args.lufs, target_tp=-1.5)
        else:
            os.replace(tmp_wav, args.out)
            tmp_wav = None
            lstats = None
    finally:
        if tmp_wav and os.path.exists(tmp_wav):
            os.remove(tmp_wav)

    worst = 0.0
    for t, al, ev, name, actual in sorted(placed):
        err_ms = (actual - t) * 1000.0
        worst = max(worst, abs(err_ms))
        print(f"SYNC {t:6.3f}s  {ev[:22]:22s} {al:5s}  {err_ms:+5.2f} ms  {name}")

    lufs_str = (
        f" | LUFS={lstats.get('output_i', '?')} TP={lstats.get('output_tp', '?')} dBTP"
        if lstats else ""
    )
    print(f"MIX DONE -> {args.out} ({total_len:.2f}s | {len(placed)} cues | worst drift={worst:.2f} ms{lufs_str})")


if __name__ == '__main__':
    main()
