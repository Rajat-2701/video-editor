#!/usr/bin/env python3
"""
Phase 3: Data-driven audio mixer for DevShift.
Reads music & SFX cues dynamically from an episode manifest (config/episode.json)
and mixes them with the master narration WAV (public/audio/voiceover.wav),
sidechain-ducking music under speech and normalizing to target LUFS (-14 LUFS).

Zero hardcoded Episode 01 beat IDs.
"""

import argparse
import json
import math
import random
import struct
import subprocess
import wave
from pathlib import Path

SR = 44100
ROOT = Path(__file__).resolve().parent.parent


def clamp(v: float, lo: float = -1.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, v))


def write_wav_mono(path: Path, samples: list[float]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        data = bytearray(len(samples) * 2)
        for i, s in enumerate(samples):
            struct.pack_into("<h", data, i * 2, int(clamp(s) * 32767.0))
        wf.writeframes(data)


def mix_at(buf: list[float], t_sec: float, sound: list[float], gain: float = 1.0) -> None:
    start = int(t_sec * SR)
    n = len(buf)
    for i, s in enumerate(sound):
        idx = start + i
        if 0 <= idx < n:
            buf[idx] += s * gain


def env_ad(i: int, total: int, attack: float = 0.01) -> float:
    if total <= 1:
        return 0.0
    t = i / total
    if t < attack:
        return t / max(attack, 1e-6)
    return math.exp(-5.0 * (t - attack) / max(1.0 - attack, 1e-6))


def sfx_whoosh(dur: float = 0.34, pitch_lo: float = 220.0, pitch_hi: float = 1100.0) -> list[float]:
    n = int(dur * SR)
    rng = random.Random(42)
    out = []
    lp = 0.0
    for i in range(n):
        t = i / n
        env = math.sin(math.pi * t) ** 1.6
        cutoff = pitch_lo + (pitch_hi - pitch_lo) * math.sin(math.pi * t)
        alpha = min(0.95, 2.0 * math.pi * cutoff / SR)
        lp += alpha * (rng.uniform(-1.0, 1.0) - lp)
        out.append(lp * env * 0.55)
    return out


def sfx_pop(freq: float = 520.0, dur: float = 0.11) -> list[float]:
    n = int(dur * SR)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / n
        f = freq * (1.0 + 1.15 * (1.0 - t) ** 2)
        phase += 2.0 * math.pi * f / SR
        out.append(math.sin(phase) * env_ad(i, n, 0.04) * 0.5)
    return out


def sfx_click(dur: float = 0.045) -> list[float]:
    n = int(dur * SR)
    rng = random.Random(7)
    out = []
    for i in range(n):
        t = i / n
        tone = math.sin(2.0 * math.pi * 1850.0 * (i / SR))
        noise = rng.uniform(-1.0, 1.0) * 0.3
        out.append((tone * 0.7 + noise) * math.exp(-14.0 * t) * 0.55)
    return out


def sfx_chime(freqs: tuple[float, ...] = (587.33, 880.0), dur: float = 0.55) -> list[float]:
    n = int(dur * SR)
    out = [0.0] * n
    for k, f in enumerate(freqs):
        delay = int(k * 0.065 * SR)
        for i in range(delay, n):
            dt = (i - delay) / SR
            env = math.exp(-4.8 * dt) * min(1.0, dt / 0.008)
            out[i] += (math.sin(2.0 * math.pi * f * dt) + 0.25 * math.sin(4.0 * math.pi * f * dt)) * env * 0.28
    return out


def sfx_low_hit(dur: float = 0.48) -> list[float]:
    n = int(dur * SR)
    out = []
    phase = 0.0
    for i in range(n):
        dt = i / SR
        f = 135.0 * math.exp(-4.2 * dt) + 46.0
        phase += 2.0 * math.pi * f / SR
        env = math.exp(-5.0 * dt) * min(1.0, dt / 0.006)
        out.append(math.sin(phase) * env * 0.7)
    return out


def sfx_button_clack(dur: float = 0.12) -> list[float]:
    n = int(dur * SR)
    rng = random.Random(19)
    out = []
    for i in range(n):
        dt = i / SR
        thud = math.sin(2.0 * math.pi * 190.0 * dt) * math.exp(-28.0 * dt)
        snap = (math.sin(2.0 * math.pi * 1100.0 * dt) + rng.uniform(-0.4, 0.4)) * math.exp(-55.0 * dt)
        out.append((thud * 0.65 + snap * 0.45) * 0.7)
    return out


SFX_LIBRARY = {
    "whoosh": lambda c: sfx_whoosh(float(c.get("duration", 0.34)), float(c.get("pitchLo", 220)), float(c.get("pitchHi", 1100))),
    "pop": lambda c: sfx_pop(float(c.get("freq", 520)), float(c.get("duration", 0.11))),
    "click": lambda c: sfx_click(float(c.get("duration", 0.045))),
    "chime": lambda c: sfx_chime(tuple(c.get("freqs", [587.33, 880.0])), float(c.get("duration", 0.55))),
    "low_hit": lambda c: sfx_low_hit(float(c.get("duration", 0.48))),
    "button_clack": lambda c: sfx_button_clack(float(c.get("duration", 0.12))),
}


def build_music_bed(total_dur: float, bpm: float = 104.0) -> list[float]:
    n = int(total_dur * SR)
    out = [0.0] * n
    step = 60.0 / bpm / 2.0
    chords = [
        (220.00, 261.63, 329.63, 440.00),
        (174.61, 220.00, 261.63, 349.23),
        (261.63, 329.63, 392.00, 523.25),
        (196.00, 246.94, 293.66, 392.00),
    ]
    arp_pattern = [0, 2, 1, 3, 2, 1, 3, 0]
    bar_dur = step * 8.0

    for i in range(n):
        t = i / SR
        chord = chords[int(t / bar_dur) % len(chords)]
        pad = (
            math.sin(2.0 * math.pi * chord[0] * 0.5 * t) * 0.14
            + math.sin(2.0 * math.pi * chord[1] * 0.5 * t) * 0.10
            + math.sin(2.0 * math.pi * chord[2] * 0.5 * t) * 0.08
        )
        fade = min(1.0, t / 0.6) * min(1.0, max(0.0, (total_dur - t) / 0.9))
        out[i] += pad * fade * 0.35

    t = 0.0
    step_idx = 0
    while t < total_dur:
        chord = chords[int(t / bar_dur) % len(chords)]
        freq = chord[arp_pattern[step_idx % len(arp_pattern)]]
        note_n = int(step * 1.4 * SR)
        start = int(t * SR)
        fade_end = min(1.0, max(0.0, (total_dur - t) / 0.8))
        for j in range(note_n):
            idx = start + j
            if idx >= n:
                break
            dt = j / SR
            env = math.exp(-8.5 * dt) * min(1.0, dt / 0.008)
            s = math.sin(2.0 * math.pi * freq * dt) + 0.18 * math.sin(4.0 * math.pi * freq * dt)
            out[idx] += s * env * 0.11 * fade_end
        t += step
        step_idx += 1
    return out


def ffprobe_duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
        text=True,
    )
    return float(out.strip())


def main() -> int:
    parser = argparse.ArgumentParser(description="Data-driven audio mixer for DevShift.")
    parser.add_argument("--episode", default=str(ROOT / "config" / "episode.json"), help="Episode manifest JSON path.")
    parser.add_argument("--vo", default=str(ROOT / "public" / "audio" / "voiceover.wav"), help="Master voiceover WAV path.")
    parser.add_argument("--out-dir", default=str(ROOT / "public" / "audio"), help="Output directory for mixed audio.")
    args = parser.parse_args()

    episode_path = Path(args.episode).resolve()
    vo_path = Path(args.vo).resolve()
    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    episode = json.loads(episode_path.read_text(encoding="utf-8"))
    total_dur = ffprobe_duration(vo_path)
    target_lufs = float(episode.get("format", {}).get("targetLufs", -14))

    n = int(total_dur * SR) + SR // 10
    sfx_buf = [0.0] * n
    cues_applied = 0

    for scene in episode.get("tracks", {}).get("scenes", []):
        scene_start = float(scene.get("start", 0.0))
        scene_end = float(scene.get("end", total_dur))
        for cue in scene.get("sfx", []):
            cue_type = cue.get("type")
            builder = SFX_LIBRARY.get(cue_type)
            if not builder:
                print(f"WARNING: Unknown SFX cue type '{cue_type}' in scene '{scene.get('id')}', skipping.")
                continue
            at = cue.get("at")
            if at is not None:
                t_sec = float(at)
            elif "endOffset" in cue:
                t_sec = scene_end + float(cue["endOffset"])
            else:
                t_sec = scene_start + float(cue.get("offset", 0.0))
            gain = float(cue.get("gain", 0.25))
            mix_at(sfx_buf, max(0.0, t_sec), builder(cue), gain)
            cues_applied += 1

    music_cfg = episode.get("tracks", {}).get("music", {})
    music_enabled = bool(music_cfg.get("enabled", True))
    music_gain = float(music_cfg.get("volume", 0.22)) if music_enabled else 0.0
    music_buf = build_music_bed(total_dur + 0.1, float(music_cfg.get("bpm", 104.0))) if music_enabled else [0.0] * n

    sfx_path = out_dir / "sfx_bed.wav"
    music_path = out_dir / "music_bed.wav"
    final_wav = out_dir / "final_mix.wav"
    final_m4a = out_dir / "final_mix.m4a"

    write_wav_mono(sfx_path, sfx_buf)
    write_wav_mono(music_path, music_buf)

    filter_complex = (
        "[0:a]aresample=44100,volume=1.0[vo];"
        f"[1:a]aresample=44100,volume={music_gain}[mus];"
        "[2:a]aresample=44100,volume=0.85[sfx];"
        "[mus][vo]sidechaincompress=threshold=0.04:ratio=4:attack=30:release=260[musduck];"
        "[vo][musduck][sfx]amix=inputs=3:duration=first:dropout_transition=0:normalize=0,"
        f"loudnorm=I={target_lufs}:TP=-1.5:LRA=9[out]"
    )
    subprocess.check_call(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(vo_path),
            "-i", str(music_path),
            "-i", str(sfx_path),
            "-filter_complex", filter_complex,
            "-map", "[out]",
            "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le",
            str(final_wav),
        ]
    )
    subprocess.check_call(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(final_wav),
            "-c:a", "aac", "-b:a", "192k",
            str(final_m4a),
        ]
    )
    print(f"Data-driven mix complete ({cues_applied} SFX cues, music={'on' if music_enabled else 'off'}, target={target_lufs} LUFS)")
    print(f"Saved: {final_wav}")
    print(f"Saved: {final_m4a}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
