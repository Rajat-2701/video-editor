#!/usr/bin/env python3
"""
Phase 1: Master audio ingestion and word-level alignment for DevShift.

STRICT RULES:
  - Never modifies or overwrites the original supplied MP3/WAV (verified by SHA-256).
  - Never falls back to another TTS voice.
  - Never fabricates missing timestamps.
  - Uses faster-whisper (preferred) or openai-whisper with word_timestamps=True.
  - Preserves Hindi (Devanagari) and Hinglish/English words accurately.
  - Enforces monotonic timestamps strictly bounded within [0, totalDuration].
  - Reports word probability / low-confidence words and any alignment warnings.
"""

import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "public" / "audio"
OUT_WAV = AUDIO_DIR / "voiceover.wav"
OUT_TIMINGS = AUDIO_DIR / "timings.json"

BRAND_CONFIG = ROOT / "config" / "brand.json"


def load_brand_defaults() -> dict:
    if BRAND_CONFIG.exists():
        try:
            return json.loads(BRAND_CONFIG.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {}


DEFAULT_BRAND_CFG = load_brand_defaults()
DEFAULT_BRAND_NAME = DEFAULT_BRAND_CFG.get("name", "DevShift")
DEFAULT_VOICE_NAME = DEFAULT_BRAND_CFG.get("voiceover", {}).get("voiceName", "Bunty")
DEFAULT_VOICE_ID = DEFAULT_BRAND_CFG.get("voiceover", {}).get("voiceId", "FZkK3TvQ0pjyDmT8fzIW")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def ffprobe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    )
    return float(out.strip())


def convert_to_master_wav(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(src),
            "-ar",
            "44100",
            "-ac",
            "1",
            "-c:a",
            "pcm_s16le",
            str(dst),
        ]
    )


def clean_word_text(raw: str) -> str:
    # Strip outer whitespace and common edge punctuation while keeping Devanagari,
    # Latin words, numbers, and internal apostrophes/hyphens intact.
    text = raw.strip()
    text = re.sub(r'^[\s"“”‘’()\[\]{},;:|—–\-।.!?]+|[\s"“”‘’()\[\]{},;:|—–\-।.!?]+$', "", text)
    return text


def sanitize_words(raw_words: list[dict], duration: float) -> tuple[list[dict], list[str], dict]:
    """Enforce monotonic, duration-bounded timestamps without fabricating missing entries."""
    warnings: list[str] = []
    cleaned: list[dict] = []
    missing_ts_count = 0
    clamped_count = 0
    monotonic_adjustments = 0
    low_conf_words = []

    prev_end = 0.0
    for idx, w in enumerate(raw_words):
        raw_text = str(w.get("raw", "")).strip()
        if not raw_text:
            continue

        start_val = w.get("start")
        end_val = w.get("end")
        if start_val is None or end_val is None:
            missing_ts_count += 1
            warnings.append(f"word[{idx}] '{raw_text}' skipped: missing start/end timestamp")
            continue

        start = float(start_val)
        end = float(end_val)
        prob = w.get("probability")
        prob_round = round(float(prob), 4) if prob is not None else None

        # Bound within [0, duration]
        orig_s, orig_e = start, end
        start = max(0.0, min(duration, start))
        end = max(0.0, min(duration, end))
        if start != orig_s or end != orig_e:
            clamped_count += 1

        # Enforce monotonicity against previous word's end
        if start < prev_end:
            start = prev_end
            monotonic_adjustments += 1
        if end < start:
            end = min(duration, start)
            monotonic_adjustments += 1

        display_text = clean_word_text(raw_text) or raw_text
        entry = {
            "index": len(cleaned),
            "text": display_text,
            "raw": raw_text,
            "start": round(start, 4),
            "end": round(end, 4),
            "probability": prob_round,
        }
        cleaned.append(entry)
        prev_end = end

        if prob_round is not None and prob_round < 0.6:
            low_conf_words.append(
                {
                    "index": entry["index"],
                    "text": entry["text"],
                    "start": entry["start"],
                    "probability": prob_round,
                }
            )

    probs = [w["probability"] for w in cleaned if w["probability"] is not None]
    stats = {
        "wordCount": len(cleaned),
        "missingTimestampsSkipped": missing_ts_count,
        "clampedToDuration": clamped_count,
        "monotonicAdjustments": monotonic_adjustments,
        "avgProbability": round(sum(probs) / len(probs), 4) if probs else None,
        "minProbability": round(min(probs), 4) if probs else None,
        "lowConfidenceCount": len(low_conf_words),
        "lowConfidenceWords": low_conf_words,
        "monotonicVerified": all(
            cleaned[i]["start"] <= cleaned[i]["end"]
            and (i == 0 or cleaned[i]["start"] >= cleaned[i - 1]["end"])
            for i in range(len(cleaned))
        ),
        "withinDurationVerified": all(
            0.0 <= w["start"] <= duration and 0.0 <= w["end"] <= duration for w in cleaned
        ),
    }
    return cleaned, warnings, stats


def load_audio_16k_float32(wav_path: Path):
    """Decode audio to 16kHz mono float32 numpy array via FFmpeg (bypasses PyAV version mismatches)."""
    import numpy as np  # type: ignore

    pcm = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(wav_path),
            "-f",
            "f32le",
            "-acodec",
            "pcm_f32le",
            "-ar",
            "16000",
            "-ac",
            "1",
            "-",
        ]
    )
    return np.frombuffer(pcm, dtype=np.float32)


def transcribe_word_timestamps(
    wav_path: Path, model_size: str, language: str, initial_prompt: str | None
) -> tuple[str, str, list[dict]] | None:
    try:
        from faster_whisper import WhisperModel  # type: ignore

        audio_16k = load_audio_16k_float32(wav_path)
        model = WhisperModel(model_size, device="cpu", compute_type="int8")
        segments, info = model.transcribe(
            audio_16k,
            language=None if language == "auto" else language,
            initial_prompt=initial_prompt,
            word_timestamps=True,
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 250},
            condition_on_previous_text=True,
        )
        raw_words = []
        full_text_parts = []
        for seg in segments:
            full_text_parts.append(seg.text.strip())
            if seg.words:
                for w in seg.words:
                    raw_words.append(
                        {
                            "raw": w.word,
                            "start": w.start,
                            "end": w.end,
                            "probability": getattr(w, "probability", None),
                        }
                    )
        detected_lang = getattr(info, "language", language)
        return f"faster-whisper ({model_size}, lang={detected_lang})", " ".join(full_text_parts).strip(), raw_words
    except ImportError:
        pass

    try:
        import whisper  # type: ignore

        model = whisper.load_model(model_size)
        result = model.transcribe(
            str(wav_path),
            language=None if language == "auto" else language,
            initial_prompt=initial_prompt,
            word_timestamps=True,
        )
        raw_words = []
        for seg in result.get("segments", []):
            for w in seg.get("words", []):
                raw_words.append(
                    {
                        "raw": w.get("word", ""),
                        "start": w.get("start"),
                        "end": w.get("end"),
                        "probability": w.get("probability"),
                    }
                )
        return f"openai-whisper ({model_size})", result.get("text", "").strip(), raw_words
    except ImportError:
        return None


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Ingest a supplied ElevenLabs Bunty MP3/WAV as master audio and extract word-level timestamps."
    )
    parser.add_argument("input_audio", help="Path to user-supplied MP3 or WAV master voiceover file.")
    parser.add_argument("--title", default="Untitled Episode", help="Episode title.")
    parser.add_argument("--model", default="base", help="Whisper model size: tiny/base/small/medium/large-v3 (default: base).")
    parser.add_argument("--language", default="hi", help="Audio language code, e.g. hi, en, or auto (default: hi).")
    parser.add_argument(
        "--prompt",
        default=f"Hindi/Hinglish narration for {DEFAULT_BRAND_NAME} covering Indian history, current affairs, global news, science, technology, and AI.",
        help="Optional initial_prompt in Hindi/Hinglish to preserve Devanagari and English tech terms.",
    )
    parser.add_argument("--out-wav", default=str(OUT_WAV), help="Output master WAV path.")
    parser.add_argument("--out-timings", default=str(OUT_TIMINGS), help="Output timings JSON path.")
    parser.add_argument("--voice-label", default=f"ElevenLabs {DEFAULT_VOICE_NAME}", help="Voice label metadata.")
    parser.add_argument("--voice-id", default=DEFAULT_VOICE_ID, help="Voice ID metadata.")
    parser.add_argument(
        "--skip-align",
        action="store_true",
        help="Only convert and inspect the master WAV without running word-level alignment.",
    )
    args = parser.parse_args()

    src = Path(args.input_audio).expanduser().resolve()
    if not src.exists():
        print(f"ERROR: Master audio file not found: {src}", file=sys.stderr)
        return 1

    out_wav = Path(args.out_wav).expanduser().resolve()
    out_timings = Path(args.out_timings).expanduser().resolve()
    if src == out_wav:
        print("ERROR: Refusing to overwrite the original supplied audio file.", file=sys.stderr)
        return 1

    src_hash_before = sha256_file(src)
    convert_to_master_wav(src, out_wav)
    duration = ffprobe_duration(out_wav)
    print(f"Master WAV saved: {out_wav} ({duration:.3f}s)")

    if args.skip_align:
        print("Skipped word-level alignment (--skip-align).")
        return 0

    aligned = transcribe_word_timestamps(out_wav, args.model, args.language, args.prompt)
    if aligned is None:
        print(
            "\nALIGNER NOT INSTALLED: Cannot extract real word-level timestamps yet.\n"
            "No fake timestamps were generated and no TTS fallback was used.\n"
            "Run using the isolated project venv:\n"
            "  .venv/bin/python scripts/prepare_master_audio.py <audio_file>",
            file=sys.stderr,
        )
        return 2

    engine_name, transcript, raw_words = aligned
    words, warnings, stats = sanitize_words(raw_words, duration)

    src_hash_after = sha256_file(src)
    original_unchanged = src_hash_before == src_hash_after
    if not original_unchanged:
        raise RuntimeError("Integrity error: original supplied audio hash changed!")

    payload = {
        "title": args.title,
        "brand": DEFAULT_BRAND_NAME,
        "voice": args.voice_label,
        "voiceId": args.voice_id,
        "masterSource": str(src),
        "masterSourceSha256": src_hash_before,
        "originalUnchanged": original_unchanged,
        "alignmentEngine": engine_name,
        "fps": 30,
        "width": 1080,
        "height": 1920,
        "totalDuration": round(duration, 4),
        "transcript": transcript,
        "alignmentStats": stats,
        "warnings": warnings,
        "scenes": [],
        "words": words,
    }
    out_timings.parent.mkdir(parents=True, exist_ok=True)
    out_timings.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Engine              : {engine_name}")
    print(f"Transcript          : {transcript}")
    print(f"Words extracted     : {stats['wordCount']} (skipped missing: {stats['missingTimestampsSkipped']})")
    print(f"Avg word probability: {stats['avgProbability']} | Low-conf (<0.6): {stats['lowConfidenceCount']}")
    print(f"Monotonic verified  : {stats['monotonicVerified']}")
    print(f"Within duration     : {stats['withinDurationVerified']}")
    print(f"Original unchanged  : {original_unchanged}")
    print(f"Saved timings       : {out_timings}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
