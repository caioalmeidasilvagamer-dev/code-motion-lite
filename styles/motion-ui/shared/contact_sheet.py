"""Motion UI v3 — Aspect-Aware Contact Sheet Generator.

Tiles a folder of key timestamp stills (<t>.jpg or <t>.png) into one crisp labelled
review grid image, auto-adapting tile dimensions for 9:16 portrait vs 16:9 landscape
and placing high-contrast dark pill labels so timestamps read cleanly on BOTH
Light-Studio Editorial (#F4F4F5) and Dark-Mode Tech (#08090A) frames.

Usage:
  python contact_sheet.py <stills_dir> <out.jpg> [--cols 6] [--events events.json] [--title "Motion UI v3"]
"""
import argparse
import glob
import json
import math
import os
from PIL import Image, ImageDraw, ImageFont


def load_font(size: int):
    candidates = [
        'C:/Windows/Fonts/segoeuib.ttf',
        'C:/Windows/Fonts/arialbd.ttf',
        '/System/Library/Fonts/Helvetica.ttc',
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    ]
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def parse_ts(path: str) -> float:
    stem = os.path.splitext(os.path.basename(path))[0]
    if stem.startswith('t'):
        stem = stem[1:]
    return float(stem)


def nearest_event(t: float, events: list, tol: float = 0.22) -> str:
    best = None
    best_dt = tol
    for ev in events:
        dt = abs(float(ev['t']) - t)
        if dt <= best_dt:
            best_dt = dt
            best = ev['name']
    return best or ''


def main():
    ap = argparse.ArgumentParser(description='Tile key timestamps into one labelled contact sheet.')
    ap.add_argument('stills_dir', help='Directory containing <timestamp>.jpg or <timestamp>.png stills')
    ap.add_argument('out', help='Output JPEG path (e.g. review/contact_sheet.jpg)')
    ap.add_argument('--cols', type=int, default=6, help='Number of columns in the grid')
    ap.add_argument('--tile-w', type=int, default=0, help='Override tile width (auto by aspect if 0)')
    ap.add_argument('--events', default=None, help='Optional events.json to display matching beat names')
    ap.add_argument('--title', default='MOTION UI v3 · CONTACT SHEET', help='Header banner title')
    args = ap.parse_args()

    files = []
    for pat in ('[0-9]*.jpg', '[0-9]*.png', 't[0-9]*.jpg', 't[0-9]*.png'):
        files.extend(glob.glob(os.path.join(args.stills_dir, pat)))
    files = sorted(set(files), key=parse_ts)
    if not files:
        raise SystemExit(f'No timestamped stills found in {args.stills_dir}')

    events = []
    if args.events and os.path.exists(args.events):
        events = json.load(open(args.events, encoding='utf-8'))

    sample = Image.open(files[0])
    sw, sh = sample.size
    portrait = sh > sw
    if args.tile_w > 0:
        tw = args.tile_w
        th = round(tw * sh / sw)
    else:
        tw, th = (360, 640) if portrait else (640, 360)

    cols = max(1, min(args.cols, len(files)))
    rows = math.ceil(len(files) / cols)
    pad = 14
    header_h = 68

    sheet_w = cols * tw + (cols + 1) * pad
    sheet_h = header_h + rows * th + (rows + 1) * pad
    sheet = Image.new('RGB', (sheet_w, sheet_h), (17, 24, 39))
    draw = ImageDraw.Draw(sheet)

    font_title = load_font(28)
    font_sub = load_font(18)
    font_ts = load_font(20)
    font_ev = load_font(15)

    # Top review header bar
    draw.text((pad + 4, 18), args.title, fill=(244, 244, 245), font=font_title)
    meta = f"{len(files)} frames · {sw}×{sh} · {parse_ts(files[0]):.2f}s → {parse_ts(files[-1]):.2f}s"
    bbox = draw.textbbox((0, 0), meta, font=font_sub)
    draw.text((sheet_w - pad - (bbox[2] - bbox[0]) - 4, 24), meta, fill=(156, 163, 175), font=font_sub)

    for i, fpath in enumerate(files):
        t = parse_ts(fpath)
        img = Image.open(fpath)
        if img.mode == 'RGBA':
            # Composite alpha overlays over a subtle checkerboard so transparency is obvious in QA
            bg = Image.new('RGB', img.size, (34, 38, 46))
            bg.paste(img, mask=img.split()[3])
            img = bg
        else:
            img = img.convert('RGB')
        tile = img.resize((tw, th), Image.Resampling.LANCZOS)
        td = ImageDraw.Draw(tile)

        # Crisp dark rounded timestamp badge at top-left (readable on light & dark frames)
        ts_txt = f"{t:05.2f}s"
        ev_txt = nearest_event(t, events)
        tb = td.textbbox((0, 0), ts_txt, font=font_ts)
        bw = (tb[2] - tb[0]) + 22
        bh = (tb[3] - tb[1]) + 14
        td.rounded_rectangle([10, 10, 10 + bw, 10 + bh], radius=10, fill=(17, 24, 39))
        td.text((21, 14), ts_txt, fill=(255, 255, 255), font=font_ts)

        if ev_txt:
            eb = td.textbbox((0, 0), ev_txt, font=font_ev)
            ew = (eb[2] - eb[0]) + 18
            eh = (eb[3] - eb[1]) + 10
            td.rounded_rectangle([10, 14 + bh, 10 + ew, 14 + bh + eh], radius=8, fill=(220, 38, 38))
            td.text((19, 17 + bh), ev_txt, fill=(255, 255, 255), font=font_ev)

        # Subtle tile border so white frames separate cleanly
        td.rectangle([0, 0, tw - 1, th - 1], outline=(55, 65, 81), width=1)

        cx = pad + (i % cols) * (tw + pad)
        cy = header_h + pad + (i // cols) * (th + pad)
        sheet.paste(tile, (cx, cy))

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    sheet.save(args.out, quality=90, optimize=True)
    print(f"CONTACT SHEET: {args.out} ({len(files)} frames, {cols}x{rows}, {sheet_w}x{sheet_h})")


if __name__ == '__main__':
    main()
