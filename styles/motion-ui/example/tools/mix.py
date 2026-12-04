"""Faceless Shorts soundtrack: narration + procedural sound effects + a quiet music bed, all made here with numpy.
No AI audio, no downloads: the built-in cues are synthesised, and real samples are optional.

  python3 tools/mix.py [project=.]          -> data/mix.wav (48 kHz stereo)

Reads data/cues.json (node tools/capture.mjs cues), data/narration.wav if it exists (voice.py or words.py --audio),
and script.json "music": "bed" | "tension" | "none" | "audio/your-track.mp3". The music ducks under the voice.

CUE TYPES (built in, works offline)
  soft:   whoosh slide pop plop gulp boing bubbles sizzle sparkle thud slam tock zip alarm inhale heartbeat ding
  hi-fi:  glass_crack tape_rewind record_scratch wind_gust riser mech_click glitch error_buzz
  ui:     ui_pop ui_tick ui_whoosh ui_thud ui_marker   (Motion UI: cards, counters, transitions, stamps, marker)

CUSTOM SAMPLES (drop-in, no code)
  Put <type>.wav (or .mp3/.flac/.ogg/.m4a) in SKILL/assets/sfx/ and use that name as a cue type — e.g.
  {"t": 12.4, "type": "impact_deep"} plays assets/sfx/impact_deep.wav. A project can override the library with its own
  assets/sfx/ folder, and any cue can point at a file directly with {"file": "audio/boom.wav"}.
  Lookup order: $FACELESS_SKILL/assets/sfx, <project>/assets/sfx, <project>/../assets/sfx,
  ~/.config/opencode/skills/faceless-shorts/assets/sfx. (+ gain, dur, pan on every cue)
"""
import json, os, re, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io import wavfile

# Motion UI v3 Event-Driven 0ms Peak-Aligned Mode:
# If invoked as `python mix.py cues.json out.wav --events events.json --lib sounds/` delegate to shared/mix.py
if '--events' in sys.argv or '--lib' in sys.argv:
    _shared_mix = Path(__file__).resolve().parents[2] / 'shared' / 'mix.py'
    if _shared_mix.exists():
        import runpy
        runpy.run_path(str(_shared_mix), run_name='__main__')
        sys.exit(0)

P = Path(sys.argv[1] if len(sys.argv) > 1 else '.')
SR = 48000
rng = np.random.default_rng(11)
cj = json.loads((P / 'data/cues.json').read_text(encoding='utf-8-sig'))
script = json.loads((P / 'script.json').read_text(encoding='utf-8-sig'))
EV_FILE = P / 'data/events.json'
EV_MAP = {e['name']: float(e['t']) for e in json.loads(EV_FILE.read_text(encoding='utf-8-sig'))} if EV_FILE.exists() else {}
DUR = float(cj['duration'])
N = int(DUR * SR) + SR // 10

SKILL = Path(os.environ.get('FACELESS_SKILL', Path.home() / '.config/opencode/skills/faceless-shorts'))
SAMPLE_DIRS = [SKILL / 'assets/sfx', P / 'assets/sfx', P.parent / 'assets/sfx']
EXTS = ('.wav', '.mp3', '.flac', '.ogg', '.m4a')


def lp(x, f, o=2): b, a = signal.butter(o, min(f, SR / 2 - 100) / (SR / 2), 'low'); return signal.lfilter(b, a, x)
def hp(x, f, o=2): b, a = signal.butter(o, f / (SR / 2), 'high'); return signal.lfilter(b, a, x)
def bp(x, f0, f1, o=2): b, a = signal.butter(o, [f0 / (SR / 2), f1 / (SR / 2)], 'band'); return signal.lfilter(b, a, x)
def db(x): return 10 ** (x / 20)
def tt(d): return np.arange(int(d * SR)) / SR
def env(n, a=0.005, r=None):
    """attack a seconds then exponential release over the rest"""
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    rest = n - na; e[na:] = np.exp(-np.linspace(0, r or 5, rest)) if rest > 0 else 1; return e
def sweep(f0, f1, d, shape='exp'):
    t = tt(d); f = f0 * (f1 / f0) ** (t / d) if shape == 'exp' else f0 + (f1 - f0) * t / d
    return np.sin(2 * np.pi * np.cumsum(f) / SR)
def noise(d): return rng.standard_normal(int(d * SR))
def norm(x): return x / (np.abs(x).max() + 1e-9)


# ---------- the soft house effects ----------
def whoosh(d=0.38, **_):
    n = noise(d); lo, hi = lp(n, 500), lp(n, 2200)
    k = np.sin(np.pi * np.linspace(0, 1, len(n))); x = (lo * (1 - k) + hi * k) * k ** 1.5
    return x / (np.abs(x).max() + 1e-9) * 0.5
def slide(d=1.0, **_):
    n = lp(noise(d), 700); e = np.sin(np.pi * np.linspace(0, 1, len(n))) ** 2
    return n / (np.abs(n).max() + 1e-9) * e * 0.35 + sweep(260, 120, d) * e * 0.08
def pop(**_): x = sweep(560, 240, 0.11) * env(int(0.11 * SR), 0.002, 6); return lp(x, 3000) * 0.7
def plop(**_): x = sweep(700, 180, 0.14) * env(int(0.14 * SR), 0.002, 5); return lp(x, 2500) * 0.6
def gulp(**_):
    a = sweep(320, 140, 0.16) * env(int(0.16 * SR), 0.01, 4); b = sweep(240, 90, 0.2) * env(int(0.2 * SR), 0.01, 4)
    x = np.concatenate([a, np.zeros(int(0.04 * SR)), b]); return lp(x, 1800) * 0.8
def boing(**_):
    d = 0.42; t = tt(d); f = 200 * (1 + 0.6 * t / d) * (1 + 0.08 * np.sin(2 * np.pi * 18 * t))
    return lp(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.004, 4), 2000) * 0.55
def bubbles(d=2.0, **_):
    x = np.zeros(int(d * SR))
    for _ in range(int(d * 7)):
        st = rng.integers(0, max(1, len(x) - int(0.08 * SR))); f = rng.uniform(380, 900); b = sweep(f, f * 1.6, 0.06) * env(int(0.06 * SR), 0.003, 5)
        x[st:st + len(b)] += b * rng.uniform(0.2, 0.5)
    return lp(x, 2500) * 0.5
def sizzle(d=1.0, **_):
    n = bp(noise(d), 1800, 4500); crack = (rng.random(len(n)) < 0.002).astype(float); crack = lp(crack, 300) * 40
    e = np.minimum(1, np.linspace(0, 6, len(n))) * np.linspace(1, 0.2, len(n)); return n * (0.4 + crack) * e * 0.12
def sparkle(d=1.2, **_):
    notes = [784, 880, 1047, 1175, 1319, 1568]; x = np.zeros(int(d * SR) + SR // 2)
    for k, f in enumerate(notes):
        st = int(k * d / len(notes) * SR); n = int(0.4 * SR); t = tt(0.4)
        x[st:st + n] += (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)) * env(n, 0.004, 6) * 0.22
    return lp(x, 4500)
def thud(**_):
    d = 0.35; t = tt(d); x = np.sin(2 * np.pi * (70 + 40 * np.exp(-t * 30)) * t) * env(len(t), 0.002, 7)
    return x * 0.9 + lp(noise(d), 220) * env(len(t), 0.001, 12) * 0.3
def slam(**_):
    d = 0.5; t = tt(d); x = np.sin(2 * np.pi * (60 + 60 * np.exp(-t * 25)) * t) * env(len(t), 0.002, 6)
    return np.tanh(1.6 * (x + lp(noise(d), 1200) * env(len(t), 0.001, 10) * 0.6)) * 0.9
def tock(**_): d = 0.09; t = tt(d); return (np.sin(2 * np.pi * 420 * t) + 0.3 * np.sin(2 * np.pi * 840 * t)) * env(len(t), 0.001, 9) * 0.35
def ding(d=0.9, **_):
    """approval bell: a bright 4-partial strike, soft tail (payment approved)"""
    t = tt(min(float(d), 1.4)); base = 880.0
    x = (np.sin(2 * np.pi * base * t) * 0.62 + np.sin(2 * np.pi * base * 1.5 * t) * 0.24
         + np.sin(2 * np.pi * base * 2.01 * t) * 0.13 + np.sin(2 * np.pi * base * 2.99 * t) * 0.05)
    x *= np.exp(-t * 3.2) * np.minimum(1, t / 0.004)
    return norm(x)

def zip_(**_):
    d = 0.32; n = bp(noise(d), 400, 3000); k = np.linspace(0, 1, len(n))
    return (n / (np.abs(n).max() + 1e-9) * 0.35 + sweep(300, 1100, d) * 0.12) * np.sin(np.pi * k) ** 1.2
def alarm(d=2.0, **_):
    x = np.zeros(int(d * SR)); one = np.sin(2 * np.pi * 150 * tt(0.22)) * env(int(0.22 * SR), 0.02, 5)
    for st in np.arange(0, d - 0.25, 0.5): i = int(st * SR); x[i:i + len(one)] += one
    return lp(x, 900) * 0.55
def inhale(d=1.0, **_):
    n = bp(noise(d), 300, 2600); k = np.linspace(0, 1, len(n)); e = np.sin(np.pi * np.minimum(1, k * 1.15)) ** 1.5 * (0.6 + 0.4 * k)
    return n / (np.abs(n).max() + 1e-9) * e * 0.5
def heartbeat(**_):
    one = lambda d, f: np.sin(2 * np.pi * f * tt(d)) * env(int(d * SR), 0.004, 7)
    x = np.concatenate([one(0.16, 58), np.zeros(int(0.09 * SR)), one(0.2, 52) * 0.75]); return lp(x, 300) * 1.0


# ---------- the hi-fi effects (mechanical / VHS / error) ----------
def glass_crack(d=0.6, **_):
    """sharp high-frequency transient + crystalline shards ringing out"""
    n = int(d * SR); x = np.zeros(n)
    for _ in range(30):                                            # the break: a burst of brittle transients
        st = int(rng.uniform(0, 0.055) * SR) if rng.random() < 0.75 else int(rng.uniform(0.05, d * 0.8) * SR)
        L = max(2, int(rng.uniform(0.003, 0.028) * SR))
        if st + L >= n: continue
        b = rng.standard_normal(L) * np.exp(-np.linspace(0, 7, L))
        x[st:st + L] += b * rng.uniform(0.25, 1.0)
    x = hp(x, 2200)
    for _ in range(16):                                            # shards: short, bright resonances
        f = rng.uniform(2200, 8200); st = int(rng.uniform(0, d * 0.55) * SR); L = int(rng.uniform(0.05, 0.32) * SR)
        L = min(L, n - st)
        if L < 32: continue
        t = np.arange(L) / SR
        b = (np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 2.71 * t)) * np.exp(-np.linspace(0, 9, L))
        x[st:st + L] += b * rng.uniform(0.05, 0.16)
    t = tt(0.22); x[:len(t)] += np.sin(2 * np.pi * 85 * t) * np.exp(-t * 26) * 0.45   # the pane letting go
    return norm(x)


def tape_rewind(d=0.9, **_):
    """classic VHS/cassette fast-rewind: tape hiss under a 28-45 Hz motor flutter, a bright band that opens
    up mid-scrub, two reverse-chirp harmonics spooling down, and the transport latch clicking it shut"""
    d = float(max(d, 0.32)); n = int(d * SR)
    t = np.arange(n) / SR
    raw = rng.standard_normal(n)
    band = bp(raw, 900, 6200)                     # tape passing the head
    air = hp(raw, 6500)
    sweep = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.8      # brightness opens -> closes
    fl = 33 + 9 * np.sin(2 * np.pi * 0.7 * t + 0.6)          # 24-42 Hz motor flutter
    am = 0.45 + 0.55 * (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(fl) / SR)) ** 2
    hiss = (band * (0.62 + 0.55 * sweep) + air * 0.85 * sweep) * am
    f = 2900 * np.exp(-t * 3.1) + 420            # reverse chirp: high -> low
    chirp = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.30
    chirp += np.sin(2 * np.pi * np.cumsum(f * 2.02) / SR) * 0.10
    chirp += np.sin(2 * np.pi * np.cumsum(f * 0.5) / SR) * 0.08
    chirp *= 0.35 + 0.65 * np.clip(1 - t / (d * 0.95), 0, 1)
    whirr = signal.sawtooth(2 * np.pi * np.cumsum(72 + 40 * t / d) / SR) * 0.16
    x = hiss * 0.85 + chirp * 0.95 + lp(whirr, 1100)
    e = np.minimum(1, t / 0.008) * np.minimum(1, (d - t) / 0.02)
    x *= e

    def tick(at, f0, dec, g):
        L = int(0.06 * SR); ts = np.arange(L) / SR
        s = (np.sin(2 * np.pi * f0 * ts) + 0.7 * np.sin(2 * np.pi * f0 * 1.63 * ts)
             + 0.5 * np.sin(2 * np.pi * f0 * 2.90 * ts)) * np.exp(-ts * dec)
        i = int(max(0, at) * SR); j = min(n, i + L)
        if j > i: x[i:j] += s[:j - i] * g

    tick(d - 0.075, 1250, 80, 0.45)              # the leader slipping
    tick(d - 0.012, 2100, 120, 2.30)             # the transport latch
    return norm(x)


def record_scratch(d=0.3, **_):
    """vinyl zip: the pitch drops out from under the music"""
    t = tt(d); n = len(t)
    f = 950 * np.exp(-t * 9.0) + 85
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.7 + bp(noise(d), 300, 4200) * 0.55
    e = np.exp(-t * 7) * np.minimum(1, t / 0.004)
    return norm(x * e)


def wind_gust(d=1.8, **_):
    """cold air howling past the glass: bandpassed noise + a wandering resonance"""
    t = tt(d); n = noise(d)
    lo = bp(n, 170, 900); hi = bp(n, 600, 2600)
    howl = np.sin(2 * np.pi * np.cumsum(300 + 170 * np.sin(2 * np.pi * 0.7 * t) + 130 * t / d) / SR)
    k = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.1
    x = (lo * 0.95 + hi * 0.30 * (0.5 + 0.5 * np.sin(2 * np.pi * 0.4 * t)) + howl * 0.10) * k
    return norm(x)


def riser(d=1.7, **_):
    """cinematic tension sweep landing on a hit"""
    t = tt(d); n = len(t)
    k = (t / d) ** 1.7
    tone = np.sin(2 * np.pi * np.cumsum(170 * (7.0 ** (t / d))) / SR)
    nz = bp(noise(d), 220, 6200)
    x = (0.45 * tone + 0.55 * nz) * k
    h = int(0.14 * SR); th = tt(0.14)
    x[n - h:] += (np.sin(2 * np.pi * 68 * th) * np.exp(-th * 26)) * 0.75
    return norm(x)


def mech_click(d=0.16, **_):
    """crisp metallic latch / shutter"""
    x = np.zeros(int(d * SR))
    for f, a, dur, dec in [(4300, 0.9, 0.012, 70), (7100, 0.5, 0.008, 110), (1650, 0.35, 0.045, 26)]:
        L = int(dur * SR); t = tt(dur)
        b = (np.sin(2 * np.pi * f * t) + 0.45 * np.random.default_rng(int(f)).standard_normal(L)) * np.exp(-t * dec)
        x[:L] += b * a * 0.5
    return norm(x)


def glitch(d=0.28, **_):
    """digital static burst, gated in chunks"""
    n = int(d * SR)
    raw = rng.standard_normal(n)
    gate = np.zeros(n)
    for _ in range(6):
        st = int(rng.uniform(0, d * 0.88) * SR); L = int(rng.uniform(0.01, 0.05) * SR)
        gate[st:st + min(L, n - st)] = 1
    x = np.round(raw * gate * 3) / 3
    return norm(hp(x, 350))


def error_buzz(d=0.4, **_):
    """game-show wrong answer: two detuned saws, gated and low"""
    t = tt(d); n = len(t)
    saw = lambda f: signal.sawtooth(2 * np.pi * f * t)
    x = saw(110) + saw(116) + 0.5 * saw(220)
    e = np.minimum(1, t / 0.005) * np.exp(-t * 7.0)
    return norm(lp(x * e, 1500))


# ---------- Motion UI: crisp, subtle interface sounds ----------
def ui_pop(d=0.10, **_):
    """soft muted bubble pop: a card or pill lands. Round, never clicky."""
    t = tt(d); n = len(t)
    f = 430 * np.exp(-t * 17) + 195
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 8)
    x += lp(noise(d), 1300) * env(n, 0.001, 16) * 0.12
    return lp(x, 3400) * 0.72


def ui_tick(d=0.026, **_):
    """ultra-short soft click: a counter digit or a typed character. Very quiet by design."""
    t = tt(d); n = len(t)
    x = (np.sin(2 * np.pi * 2500 * t) * 0.55 + np.sin(2 * np.pi * 4100 * t) * 0.22) * env(n, 0.0008, 30)
    x += hp(noise(d), 2800) * env(n, 0.0005, 36) * 0.22
    return lp(x, 9000) * 0.5


def ui_whoosh(d=0.34, **_):
    """airy low-pass sweep: a scene transition. No high whistle, no hard edge."""
    n = noise(d)
    lo, mid = lp(n, 420), bp(n, 260, 2600)
    k = np.sin(np.pi * np.linspace(0, 1, len(n))) ** 1.35
    x = (lo * 0.82 + mid * 0.42) * k
    x += sweep(240, 150, d) * k * 0.055
    return norm(x) * 0.55


def ui_thud(d=0.30, **_):
    """deep punchy sub-impact: a big number or a rubber stamp. Weight without a boom."""
    t = tt(d); n = len(t)
    x = np.sin(2 * np.pi * np.cumsum(58 * np.exp(-t * 13) + 38) / SR) * env(n, 0.002, 8)
    x += lp(noise(d), 170) * env(n, 0.001, 15) * 0.30
    return norm(x) * 0.95


def ui_marker(d=0.28, **_):
    """soft felt-tip paper swipe: a highlighter mark crosses a word."""
    n = bp(noise(d), 900, 3800)
    e = np.sin(np.pi * np.linspace(0, 1, len(n))) ** 1.55
    t = tt(d)
    x = n * e + np.sin(2 * np.pi * 1400 * t) * e * 0.035
    return norm(x) * 0.42


def riser_tension(d=1.6, **_):
    """frantic pitch + filter rising tension swell with 16Hz pulse under counters and chart climbs"""
    d = float(max(0.35, d)); t = tt(d); n = len(t)
    k = (t / d) ** 1.55
    f = 140 * (11.0 ** (t / d))
    pulse = 0.72 + 0.28 * np.sin(2 * np.pi * (8 + 14 * (t / d)) * t)
    tone = (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.55
            + signal.sawtooth(2 * np.pi * np.cumsum(f * 0.5) / SR) * 0.25)
    nz = bp(noise(d), 300, 6800) * (0.35 + 0.65 * (t / d))
    x = (tone * 0.52 + nz * 0.48) * k * pulse
    e = np.minimum(1, t / 0.015) * np.minimum(1, (d - t) / 0.025)
    return norm(x * e) * 0.85


def slam_impact(d=0.42, **_):
    """heavy sub-drop (95->32 Hz saturated punch) + transient crack for stamps, shatters & color-flip climax"""
    d = float(max(0.22, d)); t = tt(d); n = len(t)
    f_sub = 32 + 68 * np.exp(-t * 24)
    sub = np.sin(2 * np.pi * np.cumsum(f_sub) / SR) * env(n, 0.0015, 6.2)
    punch = np.sin(2 * np.pi * np.cumsum(160 * np.exp(-t * 38) + 45) / SR) * env(n, 0.001, 14)
    crack = bp(noise(d), 450, 5200) * env(n, 0.0008, 26) * 0.55
    low_thump = lp(noise(d), 210) * env(n, 0.001, 12) * 0.45
    x = np.tanh((sub * 1.15 + punch * 0.75 + crack + low_thump) * 1.55)
    return norm(x) * 0.98


def whip_whoosh(d=0.20, **_):
    """fast directional camera whip / zoom-through doppler swoosh"""
    d = float(max(0.12, d)); t = tt(d); n = len(t)
    nz = noise(d)
    mid = bp(nz, 380, 4800)
    hi = bp(nz, 1600, 7500)
    k = np.sin(np.pi * (t / d) ** 0.78) ** 1.8
    doppler = sweep(720, 165, d, shape='exp') * k * 0.28
    x = (mid * 0.85 + hi * 0.45 * k) * k + doppler
    return norm(x) * 0.78


def tick_accel(d=0.85, **_):
    """accelerating pitch-climbing digital/mechanical ticks for fast day/number races"""
    d = float(max(0.25, d)); n = int(d * SR); x = np.zeros(n)
    n_ticks = max(4, min(16, int(round(d * 13))))
    for k in range(n_ticks):
        u = k / max(1, n_ticks - 1)
        pos_s = d * (1 - (1 - u) ** 1.65) * 0.94
        st = int(pos_s * SR)
        L = min(int(0.024 * SR), n - st)
        if L < 16: continue
        ts = np.arange(L) / SR
        f0 = 1950 + 1650 * u
        tk = (np.sin(2 * np.pi * f0 * ts) * 0.65 + np.sin(2 * np.pi * (f0 * 1.58) * ts) * 0.28) * np.exp(-ts * 150)
        tk += hp(rng.standard_normal(L), 3000) * np.exp(-ts * 190) * 0.25
        x[st:st + L] += tk * (0.65 + 0.35 * u)
    return norm(lp(x, 10000)) * 0.72


FX = dict(inhale=inhale, heartbeat=heartbeat, whoosh=whoosh, slide=slide, pop=pop, plop=plop, gulp=gulp, boing=boing,
          bubbles=bubbles, sizzle=sizzle, sparkle=sparkle, thud=thud, slam=slam, tock=tock, zip=zip_, alarm=alarm,
          glass_crack=glass_crack, tape_rewind=tape_rewind, record_scratch=record_scratch, wind_gust=wind_gust,
          riser=riser, mech_click=mech_click, glitch=glitch, error_buzz=error_buzz, ding=ding,
          ui_pop=ui_pop, ui_tick=ui_tick, ui_whoosh=ui_whoosh, ui_thud=ui_thud, ui_marker=ui_marker,
          riser_tension=riser_tension, slam_impact=slam_impact, whip_whoosh=whip_whoosh, tick_accel=tick_accel)
LEVEL = dict(inhale=-15, heartbeat=-8, whoosh=-17, slide=-19, pop=-14, plop=-15, gulp=-11, boing=-15, bubbles=-21,
             sizzle=-18, sparkle=-17, thud=-11, slam=-9, tock=-18, zip=-14, alarm=-17,
             glass_crack=-9, tape_rewind=-4, record_scratch=-13, wind_gust=-19, riser=-15, mech_click=-11,
             glitch=-11, error_buzz=-12, ding=-15,
             ui_pop=-14, ui_tick=-22, ui_whoosh=-16, ui_thud=-10, ui_marker=-19,
             riser_tension=-14, slam_impact=-8, whip_whoosh=-13, tick_accel=-17)
BRIGHT = {'glass_crack', 'mech_click', 'glitch', 'tape_rewind', 'ding', 'ui_tick', 'ui_marker', 'whip_whoosh', 'tick_accel', 'riser_tension'}   # keep the top end open


# ---------- music beds ----------
def music_bed():
    bpm = 100; beat = 60 / bpm; bar = beat * 4
    chords = [[261.6, 329.6, 392.0], [220.0, 261.6, 329.6], [174.6, 220.0, 261.6], [196.0, 246.9, 293.7]]
    x = np.zeros(N)
    nb = int(np.ceil(DUR / bar)) + 1
    for b in range(nb):
        ch = chords[b % 4]; st = int(b * bar * SR); n = int(bar * SR)
        if st >= N: break
        t = tt(bar); e = np.minimum(1, t / 0.4) * np.minimum(1, (bar - t) / 0.4)
        pad = sum(np.sin(2 * np.pi * f / 2 * t) + 0.25 * np.sin(2 * np.pi * f * t) for f in ch) * e * 0.10
        x[st:st + n] += pad[:max(0, min(n, N - st))]
        for k in range(8):
            f = ch[[0, 1, 2, 1, 2, 0, 1, 2][k]] * (2 if k % 4 == 2 else 1); ps = st + int(k * beat / 2 * SR); pn = int(0.5 * SR)
            if ps + pn >= N: continue
            pt = tt(0.5); pl = (np.sin(2 * np.pi * f * pt) + 0.35 * np.sin(4 * np.pi * f * pt)) * env(pn, 0.003, 7) * 0.12
            x[ps:ps + pn] += pl
    x = lp(x, 3200)
    fade = np.ones(N); fo = int(1.2 * SR); fade[-fo:] = np.linspace(1, 0, fo)
    return x / (np.abs(x).max() + 1e-9) * fade

def music_pulse():
    """minimal percussive / plucked bass pulse: kick on 1 & 3, one low pluck per half bar, a soft tick on
    2 & 4 — no melody, no arpeggio, nothing that climbs. Sits 16 dB under the narrator."""
    bpm = 96; beat = 60 / bpm; bar = beat * 4
    x = np.zeros(N)
    roots = [55.0, 55.0, 49.0, 55.0]                    # A1 A1 G1 A1: a floor, not a tune
    nb = int(np.ceil(DUR / bar)) + 1
    for b in range(nb):
        st = int(b * bar * SR)
        if st >= N: break
        root = roots[b % 4]
        for off, f, g in ((0.0, root, 1.0), (2 * beat, root * 1.5, 0.7)):   # plucked bass
            ps = st + int(off * SR); L = int(0.85 * SR)
            if ps + L >= N: continue
            ts = np.arange(L) / SR
            pl = (np.sin(2 * np.pi * f * ts) + 0.30 * np.sin(4 * np.pi * f * ts)
                  + 0.10 * np.sin(6 * np.pi * f * ts))
            pl *= np.exp(-ts * 6.2) * np.minimum(1, ts / 0.004)
            x[ps:ps + L] += pl * g * 0.26
        for off in (0.0, 2 * beat):                                          # soft kick
            ps = st + int(off * SR); L = int(0.26 * SR)
            if ps + L >= N: continue
            ts = np.arange(L) / SR
            kick = np.sin(2 * np.pi * np.cumsum(92 * np.exp(-ts * 20) + 46) / SR) * np.exp(-ts * 18)
            x[ps:ps + L] += kick * 0.42
        for off in (beat, 3 * beat):                                         # closed tick
            ps = st + int(off * SR); L = int(0.05 * SR)
            if ps + L >= N: continue
            ts = np.arange(L) / SR
            x[ps:ps + L] += bp(rng.standard_normal(L), 2600, 7200) * np.exp(-ts * 60) * 0.09
    x = lp(x, 1050)
    fi, fo = int(0.08 * SR), int(1.2 * SR)
    fade = np.ones(N); fade[:fi] *= np.linspace(0, 1, fi); fade[-fo:] = np.linspace(1, 0, fo)
    return x / (np.abs(x).max() + 1e-9) * fade


def music_tension():
    """kept as the old name: the tension bed is now the minimal pulse (no ascending arpeggio)"""
    return music_pulse()


def load_audio(f):
    out = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    a = np.frombuffer(out, dtype=np.float32).reshape(-1, 2).astype(np.float64); return a


def find_sample(name):
    """SKILL/assets/sfx/<name>.(wav|mp3|...) or a project-local override"""
    for d in SAMPLE_DIRS:
        for ext in EXTS:
            f = d / f'{name}{ext}'
            if f.exists(): return f
    return None


mix = np.zeros((N, 2))
# voice
vf = P / 'data/narration.wav'
voice = None
if vf.exists():
    v = load_audio(vf)[:N]; voice = np.zeros((N, 2)); voice[:len(v)] = v
    rms = np.sqrt(np.mean(voice ** 2) + 1e-12); voice *= db(-15.5) / rms   # +3.5 dB over the bed and effects
    mix += voice
# music
mus = script.get('music', 'pulse')
if mus and mus != 'none':
    if mus == 'bed':
        m = music_bed()
    elif mus in ('tension', 'pulse'):
        m = music_pulse()
    else:
        m = None
    if m is None:
        a = load_audio(P / mus)[:N]; m = np.zeros(N); m[:len(a)] = a.mean(1); m /= np.abs(m).max() + 1e-9
    # bed sits 16 dB under the narrator's RMS, then ducks a little further while the voice is speaking
    mr = np.sqrt(np.mean(m ** 2) + 1e-12)
    if voice is not None:
        vr = np.sqrt(np.mean(voice ** 2) + 1e-12)
        m *= (vr * db(-16.5)) / mr
        lev = np.abs(voice.mean(1)); lev = signal.lfilter([1 - 0.9995], [1, -0.9995], lev); lev /= lev.max() + 1e-9
        m *= 1 - 0.26 * np.clip(lev * 3, 0, 1)
    else:
        m *= db(-20) / mr
    mix += np.stack([m, m], 1)
# effects: a real file wins over the synth table; v3 peak alignment when align='peak' or event is named
def _env_peak(arr):
    e = np.abs(arr).max(axis=1) if arr.ndim == 2 else np.abs(arr)
    w = max(1, int(0.006 * SR))
    return int(np.argmax(np.convolve(e, np.ones(w) / w, 'same')))

used_samples = 0
for c in cj['cues']:
    t0 = (EV_MAP[c['event']] + c.get('offset', 0.0)) if (c.get('event') and c['event'] in EV_MAP) else c['t']
    gain = c.get('gain', 1.0); pan = c.get('pan', 0.0)
    align_peak = c.get('align') == 'peak'
    src = Path(c['file']) if c.get('file') else find_sample(c['type'])
    if src is not None and Path(src).exists():
        a = load_audio(src)
        if c.get('dur'): a = a[:int(float(c['dur']) * SR)]
        a = a / (np.abs(a).max() + 1e-9) * db(-8) * gain
        ref = _env_peak(a) if align_peak else 0
        i = int(round(t0 * SR)) - ref
        if i < 0: a = a[-i:]; i = 0
        n = min(len(a), N - i)
        if n > 0:
            mix[i:i + n, 0] += a[:n, 0] * (1 - max(0, pan)); mix[i:i + n, 1] += a[:n, 1] * (1 + min(0, pan))
        used_samples += 1
        continue
    fn = FX.get(c['type'])
    if not fn: print('unknown cue type (no sample, no synth), skipped:', c['type']); continue
    x = fn(**({'d': c['dur']} if c.get('dur') else {}))
    x = (lp(x, 12000) if c['type'] in BRIGHT else lp(x, 5000)) * db(LEVEL[c['type']]) * gain / (np.abs(x).max() + 1e-9) * 0.9
    ref = _env_peak(x) if align_peak else 0
    i = int(round(t0 * SR)) - ref
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), N - i)
    if n > 0:
        mix[i:i + n, 0] += x[:n] * (1 - max(0, pan)); mix[i:i + n, 1] += x[:n] * (1 + min(0, pan))
# master: gentle soft-clip + EBU R128 -15 LUFS normalization
mix = np.tanh(mix * 1.2) / 1.2
mix *= db(-1.5) / (np.abs(mix).max() + 1e-9)
raw_out = P / 'data/mix.wav'
with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tf:
    tmp_path = tf.name
wavfile.write(tmp_path, SR, (mix * 32767).astype(np.int16))
try:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp_path, '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', str(SR), '-ac', '2', str(raw_out)], check=True)
finally:
    if os.path.exists(tmp_path): os.remove(tmp_path)
print(f"data/mix.wav: {DUR:.2f} s | voice: {'yes' if voice is not None else 'NO (captions-only)'} | music: {mus} | "
      f"{len(cj['cues'])} cues ({used_samples} from sample files) | -15 LUFS")
