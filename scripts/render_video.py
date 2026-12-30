#!/usr/bin/env python3
"""
v2 Deterministic Video Renderer for DevShift.
Drives the HTML/CSS/SVG/video compositor via Playwright at 1080x1920 @ 30 FPS
and pipes frames straight into FFmpeg muxed with public/audio/final_mix.m4a.
"""

import argparse
import functools
import http.server
import json
import socketserver
import subprocess
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
OUT_DIR = ROOT / "out"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=str(DIST))
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def ffprobe_duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
        text=True,
    )
    return float(out.strip())


def main():
    parser = argparse.ArgumentParser(description="Render a DevShift episode to MP4.")
    parser.add_argument("--episode", default=str(ROOT / "config" / "episode.json"))
    parser.add_argument("--audio", default=str(ROOT / "public" / "audio" / "final_mix.m4a"))
    parser.add_argument("--out", default=str(OUT_DIR / "render_v2.mp4"))
    parser.add_argument("--fps", type=int, default=30)
    args = parser.parse_args()

    out_mp4 = Path(args.out).resolve()
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    audio_m4a = Path(args.audio).resolve()
    episode = json.loads(Path(args.episode).read_text(encoding="utf-8"))
    fps = int(args.fps or episode.get("format", {}).get("fps", 30))

    audio_dur = ffprobe_duration(audio_m4a)
    httpd, port = start_server()
    url = f"http://127.0.0.1:{port}/index.html?render=1"

    print(f"Booting compositor to read authoritative duration (audio={audio_dur:.2f}s)...")
    t0 = time.time()
    proc = None

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=CHROME,
                headless=True,
                args=["--no-sandbox", "--disable-gpu-sandbox"],
            )
            page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
            page.goto(url, wait_until="domcontentloaded", timeout=30000)
            page.wait_for_function("() => window.__DIRECTOR__ && window.__DIRECTOR__.ready === true", timeout=20000)
            errs = page.evaluate("() => window.__DIRECTOR__.getErrors()")
            if errs:
                raise RuntimeError(f"Aborting render due to asset/manifest errors: {errs}")

            # Honor extended duration (e.g. automatic Subscribe CTA tail) without trimming/speeding audio.
            director_dur = float(page.evaluate("() => window.__DIRECTOR__.duration || 0"))
            total_dur = max(audio_dur, director_dur)
            total_frames = int(round(total_dur * fps))
            pad_tail = max(0.0, total_dur - audio_dur)

            audio_filter = ["-af", f"apad=whole_dur={total_dur:.6f}"] if pad_tail > 0.01 else []
            ffmpeg_cmd = [
                "ffmpeg", "-y", "-v", "error",
                "-f", "image2pipe", "-vcodec", "mjpeg", "-r", str(fps), "-i", "-",
                "-i", str(audio_m4a),
                "-map", "0:v:0", "-map", "1:a:0",
                "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
                "-r", str(fps),
                *audio_filter,
                "-c:a", "aac", "-b:a", "192k", "-ar", "44100", "-ac", "2",
                "-shortest", "-movflags", "+faststart",
                str(out_mp4),
            ]
            print(f"Rendering {total_frames} frames ({total_dur:.2f}s @ {fps} FPS, audio pad={pad_tail:.2f}s) -> {out_mp4}")
            proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE)

            for i in range(total_frames):
                t = i / fps
                page.evaluate(f"async () => await window.__DIRECTOR__.seek({t:.6f})")
                frame_bytes = page.screenshot(type="jpeg", quality=92, animations="allow")
                proc.stdin.write(frame_bytes)
                if (i + 1) % 60 == 0 or i + 1 == total_frames:
                    elapsed = time.time() - t0
                    rate = (i + 1) / max(elapsed, 1e-6)
                    print(f"  Frame {i + 1:4d}/{total_frames} ({(i + 1)/total_frames*100:5.1f}%) | {rate:4.1f} fps", flush=True)
            browser.close()
    finally:
        if proc and proc.stdin:
            proc.stdin.close()
        ret = proc.wait() if proc else 1
        httpd.shutdown()

    if ret != 0:
        raise RuntimeError(f"FFmpeg exited with code {ret}")
    print(f"DONE! Saved {out_mp4} ({out_mp4.stat().st_size / (1024*1024):.2f} MB) in {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
