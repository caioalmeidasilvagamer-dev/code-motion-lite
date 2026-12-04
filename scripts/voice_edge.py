#!/usr/bin/env python3
"""
CodeMotion Engine — Free Zero-API Voiceover + Word Timing Generator (edge-tts)
Generates data/narration.wav, data/words.json, and data/lines.json from script.json
with zero paid API keys.

Requirements:
  pip install edge-tts
  ffmpeg on PATH

Usage:
  python scripts/voice_edge.py <project-dir> [--voice en-US-BrianMultilingualNeural] [--rate +8%] [--pitch +0Hz]
"""
import argparse
import asyncio
import json
import shutil
import subprocess
import sys
from pathlib import Path

try:
    import edge_tts
except ImportError:
    print("ERROR: edge-tts is not installed. Run: python -m pip install edge-tts", file=sys.stderr)
    sys.exit(1)


async def synth_line(text: str, voice: str, rate: str, pitch: str, mp3_path: Path):
    communicate = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
    word_events = []
    with open(mp3_path, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / 10_000_000.0
                dur = chunk["duration"] / 10_000_000.0
                word_events.append({
                    "word": chunk["text"],
                    "start": round(start, 3),
                    "end": round(start + dur, 3),
                })
    return word_events


def probe_duration(media_path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", str(media_path),
        ],
        text=True,
    ).strip()
    return float(out)


async def build_project_voice(project_dir: Path, voice_override: str, rate_override: str, pitch_override: str):
    script_path = project_dir / "script.json"
    if not script_path.exists():
        raise FileNotFoundError(f"Missing {script_path}")

    script = json.loads(script_path.read_text(encoding="utf-8"))
    lines = script.get("lines", [])
    if not lines:
        raise ValueError("script.json has no 'lines' array")

    voice = voice_override or script.get("voice") or "en-US-BrianMultilingualNeural"
    rate = rate_override or script.get("rate") or "+8%"
    pitch = pitch_override or script.get("pitch") or "+0Hz"
    lead = float(script.get("lead", 0.05))
    default_gap = float(script.get("gap", 0.08))
    outro = float(script.get("outro", 0.85))

    data_dir = project_dir / "data"
    tmp_dir = data_dir / "_tts_tmp"
    data_dir.mkdir(parents=True, exist_ok=True)
    if tmp_dir.exists():
        shutil.rmtree(tmp_dir)
    tmp_dir.mkdir(parents=True, exist_ok=True)

    concat_list = []
    all_words = []
    line_timings = []
    cursor = lead

    if lead > 0:
        lead_wav = tmp_dir / "lead.wav"
        subprocess.run(
            ["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", f"{lead:.3f}", str(lead_wav)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        concat_list.append(lead_wav)

    for idx, item in enumerate(lines):
        text = item["text"].strip()
        gap = float(item.get("gap", default_gap))
        mp3_path = tmp_dir / f"line_{idx:03d}.mp3"
        wav_path = tmp_dir / f"line_{idx:03d}.wav"

        raw_words = await synth_line(text, voice, rate, pitch, mp3_path)
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(mp3_path), "-ar", "48000", "-ac", "1", str(wav_path)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        dur = probe_duration(wav_path)
        start_t = cursor
        end_t = cursor + dur

        for w in raw_words:
            all_words.append({
                "word": w["word"],
                "start": round(start_t + w["start"], 3),
                "end": round(start_t + w["end"], 3),
                "line": idx,
            })

        line_timings.append({
            "index": idx,
            "text": text,
            "caps": item.get("caps", text.upper()),
            "start": round(start_t, 3),
            "end": round(end_t, 3),
        })
        concat_list.append(wav_path)
        cursor = end_t

        if gap > 0 and idx < len(lines) - 1:
            gap_wav = tmp_dir / f"gap_{idx:03d}.wav"
            subprocess.run(
                ["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", f"{gap:.3f}", str(gap_wav)],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            concat_list.append(gap_wav)
            cursor += gap

    if outro > 0:
        outro_wav = tmp_dir / "outro.wav"
        subprocess.run(
            ["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", f"{outro:.3f}", str(outro_wav)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        concat_list.append(outro_wav)
        cursor += outro

    list_file = tmp_dir / "concat.txt"
    list_file.write_text("\n".join(f"file '{p.as_posix()}'" for p in concat_list), encoding="utf-8")

    out_wav = data_dir / "narration.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(list_file), "-c:a", "pcm_s16le", str(out_wav)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    (data_dir / "words.json").write_text(json.dumps(all_words, indent=2), encoding="utf-8")
    (data_dir / "lines.json").write_text(json.dumps(line_timings, indent=2), encoding="utf-8")
    (data_dir / "words.txt").write_text(
        "\n".join(f"{w['start']:.3f}-{w['end']:.3f}\t{w['word']}" for w in all_words),
        encoding="utf-8",
    )
    shutil.rmtree(tmp_dir, ignore_errors=True)
    print(f"Generated {out_wav} ({cursor:.2f}s), {len(all_words)} words, {len(line_timings)} lines.")


def main():
    parser = argparse.ArgumentParser(description="Generate $0 Edge TTS narration and word timings.")
    parser.add_argument("project_dir", help="Path to short project directory containing script.json")
    parser.add_argument("--voice", default="", help="Override Edge TTS voice name")
    parser.add_argument("--rate", default="", help="Override rate (e.g. +10%)")
    parser.add_argument("--pitch", default="", help="Override pitch (e.g. +2Hz)")
    args = parser.parse_args()
    asyncio.run(build_project_voice(Path(args.project_dir).resolve(), args.voice, args.rate, args.pitch))


if __name__ == "__main__":
    main()
