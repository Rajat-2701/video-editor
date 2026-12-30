#!/usr/bin/env python3
"""
Generate Rajat Builds Episode 01 Hindi voiceover with exact word-level
timestamps using edge-tts (hi-IN-MadhurNeural).

Outputs:
  - public/audio/voiceover.mp3
  - public/audio/timings.json
"""

import asyncio
import json
import subprocess
from pathlib import Path

import edge_tts

VOICE = "hi-IN-MadhurNeural"
RATE = "+18%"
PITCH = "-1Hz"

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "public" / "audio"
BEATS_DIR = AUDIO_DIR / "beats"

# Each beat pairs natural Devanagari Hindi TTS text (for authentic pronunciation)
# with its Hinglish caption phrase and pause after the beat.
BEATS = [
    {
        "id": "hook",
        "index": 1,
        "tts": "AI तुमसे झूठ नहीं बोलता। उसे सच का मतलब ही नहीं पता।",
        "caption_lines": ["AI tumse *jhooth* nahi bolta…", "usse *sach* ka matlab nahi pata"],
        "pause_after": 0.28,
    },
    {
        "id": "setup",
        "index": 2,
        "tts": "जब तुम AI से कोई सवाल पूछते हो, तो वह दिमाग में Google search नहीं चला रहा होता।",
        "caption_lines": ["AI *Google search* nahi", "chala raha hota"],
        "pause_after": 0.22,
    },
    {
        "id": "mechanism",
        "index": 3,
        "tts": "वह बस पिछले शब्दों को देखकर अगला most likely word गेस करता है।",
        "caption_lines": ["Agla *most likely* word", "*guess* karta hai"],
        "pause_after": 0.24,
    },
    {
        "id": "analogy",
        "index": 4,
        "tts": "जैसे तुम्हारे फोन का autocomplete। बस trillion times बड़ा।",
        "caption_lines": ["Phone ka *autocomplete*…", "bas *trillion times* bada"],
        "pause_after": 0.30,
    },
    {
        "id": "problem",
        "index": 5,
        "tts": "अब दिक्कत तब होती है जब AI के पास exact answer नहीं होता।",
        "caption_lines": ["Jab *exact answer*", "nahi hota…"],
        "pause_after": 0.34,
    },
    {
        "id": "comedy",
        "index": 6,
        "tts": "वह रुक कर यह नहीं कहता, भाई, मुझे नहीं पता। वह full confidence के साथ एक नया fact बना देता है।",
        "caption_lines": ["*Full confidence* se", "naya *fact* bana deta hai"],
        "pause_after": 0.32,
    },
    {
        "id": "proof",
        "index": 7,
        "tts": "इसी को कहते हैं AI hallucination। टोन बिल्कुल एक्सपर्ट जैसी, पर नीचे fact बिल्कुल खाली।",
        "caption_lines": ["Isi ko kehte hain", "*AI Hallucination*"],
        "pause_after": 0.30,
    },
    {
        "id": "takeaway",
        "index": 8,
        "tts": "इसलिए AI को अपना brainstorm partner बनाओ, जज नहीं। जरूरी fact हो, तो हमेशा verify करो।",
        "caption_lines": ["*Brainstorm* partner banao,", "important fact *verify* karo"],
        "pause_after": 0.26,
    },
    {
        "id": "outro",
        "index": 9,
        "tts": "ऐसे ही tech को simple भाषा में समझने के लिए, follow करो Rajat Builds।",
        "caption_lines": ["Follow karo", "*Rajat Builds*"],
        "pause_after": 0.45,
    },
]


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


async def synthesize_beat(beat: dict) -> tuple[Path, list[dict]]:
    out_path = BEATS_DIR / f"beat_{beat['index']:02d}_{beat['id']}.mp3"
    communicate = edge_tts.Communicate(
        beat["tts"],
        VOICE,
        rate=RATE,
        pitch=PITCH,
        boundary="WordBoundary",
    )
    words = []
    with open(out_path, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_s = chunk["offset"] / 10_000_000.0
                dur_s = chunk["duration"] / 10_000_000.0
                words.append(
                    {
                        "text": chunk["text"],
                        "start": round(start_s, 4),
                        "end": round(start_s + dur_s, 4),
                    }
                )
    return out_path, words


async def main() -> None:
    BEATS_DIR.mkdir(parents=True, exist_ok=True)
    concat_inputs = []
    cursor = 0.0
    scenes = []
    all_words = []

    for beat in BEATS:
        mp3_path, raw_words = await synthesize_beat(beat)
        audio_dur = ffprobe_duration(mp3_path)
        pause = beat["pause_after"]
        scene_start = cursor
        scene_end = cursor + audio_dur + pause

        shifted_words = []
        for w in raw_words:
            entry = {
                "text": w["text"],
                "start": round(scene_start + w["start"], 4),
                "end": round(scene_start + w["end"], 4),
                "sceneId": beat["id"],
                "sceneIndex": beat["index"],
            }
            shifted_words.append(entry)
            all_words.append(entry)

        scenes.append(
            {
                "id": beat["id"],
                "index": beat["index"],
                "start": round(scene_start, 4),
                "audioEnd": round(scene_start + audio_dur, 4),
                "end": round(scene_end, 4),
                "duration": round(audio_dur + pause, 4),
                "captionLines": beat["caption_lines"],
                "ttsText": beat["tts"],
                "wordCount": len(shifted_words),
            }
        )

        # Normalize beat to 44.1kHz mono WAV and append silence padding
        wav_path = BEATS_DIR / f"beat_{beat['index']:02d}_{beat['id']}.wav"
        subprocess.check_call(
            [
                "ffmpeg",
                "-y",
                "-v",
                "error",
                "-i",
                str(mp3_path),
                "-af",
                f"apad=pad_dur={pause}",
                "-ar",
                "44100",
                "-ac",
                "1",
                str(wav_path),
            ]
        )
        concat_inputs.append(wav_path)
        cursor = scene_end
        print(f"Beat {beat['index']:02d} ({beat['id']:>9s}): {audio_dur:5.2f}s + {pause:.2f}s pause  [{len(shifted_words)} words]")

    concat_list = BEATS_DIR / "concat.txt"
    concat_list.write_text(
        "\n".join(f"file '{p.as_posix()}'" for p in concat_inputs) + "\n",
        encoding="utf-8",
    )

    vo_wav = AUDIO_DIR / "voiceover.wav"
    vo_mp3 = AUDIO_DIR / "voiceover.mp3"
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_list),
            "-c:a",
            "pcm_s16le",
            str(vo_wav),
        ]
    )
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(vo_wav),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "192k",
            str(vo_mp3),
        ]
    )

    total_duration = ffprobe_duration(vo_wav)
    timings = {
        "title": "AI Jhooth Kyun Bolta Hai?",
        "brand": "Rajat Builds",
        "voice": VOICE,
        "rate": RATE,
        "pitch": PITCH,
        "fps": 30,
        "width": 1080,
        "height": 1920,
        "totalDuration": round(total_duration, 4),
        "scenes": scenes,
        "words": all_words,
    }
    timings_path = AUDIO_DIR / "timings.json"
    timings_path.write_text(json.dumps(timings, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nTotal duration: {total_duration:.2f}s | {len(all_words)} words")
    print(f"Saved: {vo_mp3}")
    print(f"Saved: {timings_path}")


if __name__ == "__main__":
    asyncio.run(main())
