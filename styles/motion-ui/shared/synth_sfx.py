"""Motion UI v3 — Agency-Grade Procedural SFX Kit Generator (0 API keys, 0 downloads).

Generates clean, punchy, modern editorial/agency sound effects into a folder so mix.py
can align every whoosh, pop, pixel-tick, card snap, morph swoosh, riser, and sub-hit
by exact envelope peak with 0.0ms drift.

Usage:
  python synth_sfx.py <out_folder>
"""
import os
import sys
import wave
import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000


def save_stereo(name: str, left: np.ndarray, right: np.ndarray | None, folder: str):
    if right is None:
        right = np.roll(left, 14) * 0.98
    s = np.stack([left, right], axis=1)
    pk = np.abs(s).max() + 1e-9
    s = (s / pk) * 0.92
    path = os.path.join(folder, f"{name}.wav")
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(s, -1, 1) * 32767).astype(np.int16).tobytes())


def bp(x, lo, hi, order=2):
    lo = max(25.0, min(lo, SR * 0.45))
    hi = max(lo + 40.0, min(hi, SR * 0.48))
    return sosfilt(butter(order, [lo / (SR / 2), hi / (SR / 2)], 'band', output='sos'), x)


def lp(x, fc, order=2):
    fc = max(40.0, min(fc, SR * 0.48))
    return sosfilt(butter(order, fc / (SR / 2), 'low', output='sos'), x)


def hp(x, fc, order=2):
    fc = max(20.0, min(fc, SR * 0.45))
    return sosfilt(butter(order, fc / (SR / 2), 'high', output='sos'), x)


def exp_sweep(f0, f1, dur):
    t = np.arange(int(dur * SR)) / SR
    f = f0 * (f1 / f0) ** (t / max(dur, 1e-6))
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def env_ad(n, attack_s, decay_s):
    t = np.arange(n) / SR
    return np.minimum(1.0, t / max(attack_s, 1e-4)) * np.exp(-t / max(decay_s, 1e-4))


def make_whoosh(dur, f_lo, f_hi, seed, sub_hz=110.0):
    n = int(dur * SR)
    rng = np.random.default_rng(seed)
    xL = rng.standard_normal(n)
    xR = rng.standard_normal(n)
    outL, outR = np.zeros(n), np.zeros(n)
    hop = 256
    for i in range(0, n - hop, hop):
        u = i / n
        # Asymmetric sleek agency swoosh peaking cleanly at 42%
        curve = np.sin(np.pi * (u ** 0.85))
        fc = f_lo + (f_hi - f_lo) * (curve ** 1.2)
        seg_len = min(hop * 2, n - i)
        win = np.hanning(seg_len)
        outL[i:i + seg_len] += bp(xL[i:i + seg_len], fc * 0.55, fc * 1.45) * win
        outR[i:i + seg_len] += bp(xR[i:i + seg_len], fc * 0.52, fc * 1.48) * win
    u_all = np.linspace(0, 1, n)
    sh = np.sin(np.pi * (u_all ** 0.82)) ** 1.7
    body = exp_sweep(sub_hz * 1.5, sub_hz * 0.7, dur)[:n] * sh * 0.24
    return outL * sh + body, outR * sh + body


def make_morph_swoosh(dur=0.46, seed=7):
    """Elastic shape-morph swoosh: quick compression inhale -> crisp resonant bloom."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(seed)
    nz = rng.standard_normal(n)
    # Build-up into peak around 55% then velvety release
    u = t / dur
    sh = np.exp(-((u - 0.52) / 0.22) ** 2)
    airL = bp(nz, 420, 4200) * sh
    airR = bp(rng.standard_normal(n), 460, 4400) * sh
    # Warm resonant pitch glide (elastic rubber/glass morph feel)
    f = 150 + 360 * np.exp(-((u - 0.52) / 0.16) ** 2)
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * sh * 0.32
    sub = np.sin(2 * np.pi * np.cumsum(95 - 40 * u) / SR) * sh * 0.42
    return lp(airL * 0.72 + tone + sub, 7500), lp(airR * 0.72 + tone + sub, 7500)


def make_pop(f0=640, f1=210, dur=0.14, warm=True):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t * 36)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(n, 0.0018, 0.026)
    harm = np.sin(2 * np.pi * np.cumsum(f * 2.02) / SR) * env_ad(n, 0.001, 0.012) * (0.18 if warm else 0.32)
    click = bp(np.random.default_rng(int(f0)).standard_normal(n), 1800, 5600) * env_ad(n, 0.0005, 0.004) * 0.22
    x = lp(body + harm + click, 6800)
    return x, np.roll(x, 8)


def make_pixel_tick(dur=0.055, f0=2350, seed=19):
    """Crisp tactile woodblock/pixel snap for Pixel-Mosaic block reveals."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(seed)
    wood = (
        np.sin(2 * np.pi * f0 * t) * 0.58
        + np.sin(2 * np.pi * (f0 * 1.48) * t) * 0.26
        + np.sin(2 * np.pi * (f0 * 0.52) * t) * 0.24
    ) * env_ad(n, 0.0004, 0.0065)
    snap = bp(rng.standard_normal(n), 3200, 9600) * env_ad(n, 0.0003, 0.0038) * 0.45
    x = lp(wood + snap, 10500)
    return x, np.roll(x, 6)


def make_card_snap(dur=0.18, seed=23):
    """Crisp glossy card landing: soft paper thwip + tight low-mid body."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(seed)
    air = bp(rng.standard_normal(n), 1200, 6200) * env_ad(n, 0.002, 0.018) * 0.55
    body = np.sin(2 * np.pi * np.cumsum(260 * np.exp(-t * 32) + 88) / SR) * env_ad(n, 0.0015, 0.038) * 0.85
    x = lp(air + body, 7800)
    return x, np.roll(x, 10)


def make_glass_click(dur=0.09, f0=3100, seed=27):
    """Crisp crystalline glass tap / UI click: tight specular harmonic ping + micro transient."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(seed)
    ping = (
        np.sin(2 * np.pi * f0 * t) * 0.55
        + np.sin(2 * np.pi * (f0 * 1.62) * t) * 0.30
        + np.sin(2 * np.pi * (f0 * 2.41) * t) * 0.15
    ) * env_ad(n, 0.0005, 0.011)
    tap = bp(rng.standard_normal(n), 2800, 9500) * env_ad(n, 0.0003, 0.0045) * 0.38
    x = lp(ping + tap, 11500)
    return x, np.roll(x, 7)


def make_error_buzz(dur=0.34, seed=37):
    """Crisp modern UI error double-buzz for 'PRINTING LOCKED — CYAN LOW' alert."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    # Two tight detuned low-mid buzz pulses (138Hz + 144Hz + subtle 276Hz grit) with crisp 0.03s gap
    p1 = (t < 0.13).astype(float) * np.minimum(1.0, t / 0.004) * np.minimum(1.0, np.maximum(0.0, (0.13 - t) / 0.012))
    t2 = np.maximum(0.0, t - 0.165)
    p2 = ((t >= 0.165) & (t < 0.33)).astype(float) * np.minimum(1.0, t2 / 0.004) * np.exp(-t2 * 9.5)
    gate = p1 + p2
    raw = (
        np.sign(np.sin(2 * np.pi * 138 * t)) * 0.40
        + np.sign(np.sin(2 * np.pi * 144 * t)) * 0.36
        + np.sin(2 * np.pi * 276 * t) * 0.28
    ) * gate
    x = lp(raw, 1650)
    return x, np.roll(x, 10)


def make_sub_hit(dur=0.58, seed=31):
    """Modern agency sub-hit: ultra-clean 88->36Hz sub drop + crisp tactile top snap."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(seed)
    f = 36 + 56 * np.exp(-t * 22)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_ad(n, 0.0015, 0.16)
    punch = np.sin(2 * np.pi * np.cumsum(190 * np.exp(-t * 42) + 52) / SR) * env_ad(n, 0.0008, 0.05) * 0.65
    crack = bp(rng.standard_normal(n), 750, 5400) * env_ad(n, 0.0006, 0.014) * 0.42
    x = np.tanh((sub * 1.15 + punch + crack) * 1.35)
    return x, np.roll(x, 9)


def make_halftone_bloom(dur=0.52, seed=41):
    """Silky shimmering radial bloom for Halftone Dot Burst."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(seed)
    u = t / dur
    env = np.sin(np.pi * (u ** 0.65)) ** 1.4
    # Warm major-9th soft shimmer pad chord (D4-A4-E5)
    chord = (
        np.sin(2 * np.pi * 293.66 * t) * 0.45
        + np.sin(2 * np.pi * 440.0 * t) * 0.35
        + np.sin(2 * np.pi * 659.25 * t) * 0.20
    ) * env
    airL = bp(rng.standard_normal(n), 1400, 6800) * env * 0.28
    airR = bp(rng.standard_normal(n), 1500, 7000) * env * 0.28
    return lp(chord + airL, 8200), lp(chord + airR, 8200)


def make_riser_glow(dur=1.45, seed=53):
    """Smooth modern rising swell landing cleanly at tail."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = t / dur
    rng = np.random.default_rng(seed)
    rise = (u ** 2.2) * np.minimum(1.0, (dur - t) / 0.025)
    f = 146.83 * (3.0 ** u)
    tone = (np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.55 + np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR) * 0.30) * rise
    airL = bp(rng.standard_normal(n), 600 + 2800 * u.mean(), 7200) * rise * 0.48
    airR = bp(rng.standard_normal(n), 640 + 2800 * u.mean(), 7400) * rise * 0.48
    return lp(tone + airL, 9000), lp(tone + airR, 9000)


def make_studio_air_bed(dur=13.0, seed=61):
    """Ultra-subtle warm studio air room tone so there is zero sterile digital silence."""
    n = int(dur * SR)
    rng = np.random.default_rng(seed)
    L = bp(rng.standard_normal(n), 320, 4800) * 0.45
    R = bp(rng.standard_normal(n), 340, 4900) * 0.45
    return L, R


def make_agency_pulse_bed(dur=13.0, bpm=120.0, seed=71):
    """Sleek modern agency rhythmic bed (120 BPM): tight muted sub-kick, crisp percussive pluck, warm fifths."""
    n = int(dur * SR)
    beat = 60.0 / bpm
    xL = np.zeros(n)
    xR = np.zeros(n)
    rng = np.random.default_rng(seed)
    roots = [73.42, 73.42, 65.41, 82.41]  # D2, D2, C2, E2 — sleek editorial tech energy
    total_beats = int(np.ceil(dur / beat)) + 1

    for b in range(total_beats):
        st = int(b * beat * SR)
        if st >= n:
            break
        root = roots[(b // 4) % len(roots)]
        # Tight muted kick on beats 0, 2 (and subtle ghost on 3.5)
        if b % 2 == 0:
            L = min(int(0.22 * SR), n - st)
            ts = np.arange(L) / SR
            kick = np.sin(2 * np.pi * np.cumsum(50 + 78 * np.exp(-ts * 28)) / SR) * np.exp(-ts * 17)
            xL[st:st + L] += kick * 0.65
            xR[st:st + L] += kick * 0.65
        # Crisp quiet off-beat rim/hat tick
        off_st = st + int(beat * 0.5 * SR)
        if off_st < n:
            L = min(int(0.045 * SR), n - off_st)
            ts = np.arange(L) / SR
            hat = bp(rng.standard_normal(L), 5200, 11500) * np.exp(-ts * 90) * 0.16
            xL[off_st:off_st + L] += hat * 0.9
            xR[off_st:off_st + L] += hat * 1.1
        # Modern plucky bass/synth note every beat (subtle stereo ping)
        pl_f = root * (2.0 if b % 2 == 0 else 3.0)
        L = min(int(0.32 * SR), n - st)
        ts = np.arange(L) / SR
        pl = (np.sin(2 * np.pi * pl_f * ts) + 0.28 * np.sin(4 * np.pi * pl_f * ts)) * np.exp(-ts * 9.5) * np.minimum(1, ts / 0.004)
        panL = 0.85 if b % 2 == 0 else 1.12
        panR = 1.12 if b % 2 == 0 else 0.85
        xL[st:st + L] += pl * 0.36 * panL
        xR[st:st + L] += pl * 0.36 * panR

    # Warm minimal sustained D-A pad underneath
    t = np.arange(n) / SR
    pad = (np.sin(2 * np.pi * 146.83 * t) * 0.5 + np.sin(2 * np.pi * 220.0 * t) * 0.32 + np.sin(2 * np.pi * 293.66 * t) * 0.18)
    pad *= (0.85 + 0.15 * np.sin(2 * np.pi * 0.25 * t)) * 0.14
    xL = lp(xL + pad, 4200)
    xR = lp(xR + pad, 4200)
    return xL, xR


def generate_kit(folder: str):
    os.makedirs(folder, exist_ok=True)
    save_stereo('whoosh_fast', *make_whoosh(0.28, 460, 4600, 1, 130), folder)
    save_stereo('whoosh_wide', *make_whoosh(0.48, 280, 3400, 2, 95), folder)
    save_stereo('morph_swoosh', *make_morph_swoosh(0.44, 7), folder)
    save_stereo('pop_soft', *make_pop(580, 195, 0.13, True), folder)
    save_stereo('pop_bright', *make_pop(820, 290, 0.11, False), folder)
    save_stereo('pixel_tick', *make_pixel_tick(0.055, 2400, 19), folder)
    save_stereo('glass_click', *make_glass_click(0.09, 3100, 27), folder)
    save_stereo('error_buzz', *make_error_buzz(0.34, 37), folder)
    save_stereo('card_snap', *make_card_snap(0.18, 23), folder)
    save_stereo('halftone_bloom', *make_halftone_bloom(0.54, 41), folder)
    save_stereo('sub_hit', *make_sub_hit(0.58, 31), folder)
    save_stereo('riser_glow', *make_riser_glow(1.35, 53), folder)
    save_stereo('studio_air_bed', *make_studio_air_bed(36.0, 61), folder)
    save_stereo('agency_pulse_bed', *make_agency_pulse_bed(36.0, 120.0, 71), folder)
    print(f"SFX KIT GENERATED: {folder} (14 stereo 48kHz agency WAVs)")


if __name__ == '__main__':
    out_dir = sys.argv[1] if len(sys.argv) > 1 else 'sounds'
    generate_kit(out_dir)
