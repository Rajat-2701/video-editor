#!/usr/bin/env python3
"""
v2 QA Capture Script for DevShift.
Tests:
  - Missing-asset error surfacing (non-silent failure)
  - Valid synthetic episode rendering at 1080x1920
  - Console/page error count
  - Forward -> Reverse -> Forward deterministic seeking
  - Keyframe screenshots saved to qa/
"""

import argparse
import functools
import http.server
import json
import socketserver
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
QA_DIR = ROOT / "qa"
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


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--episode", default=str(ROOT / "config" / "episode.json"))
    parser.add_argument("--test-missing-asset", action="store_true")
    args = parser.parse_args()

    QA_DIR.mkdir(parents=True, exist_ok=True)
    episode = json.loads(Path(args.episode).read_text(encoding="utf-8"))
    scenes = episode.get("tracks", {}).get("scenes", [])

    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}/index.html?render=1"

    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME,
            headless=True,
            args=["--no-sandbox", "--disable-gpu-sandbox"],
        )
        page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        page.goto(base_url, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_function("() => window.__DIRECTOR__ && window.__DIRECTOR__.ready === true", timeout=20000)
        page.wait_for_timeout(200)

        saved = []
        for idx, s in enumerate(scenes, start=1):
            t = s["start"] + (s["end"] - s["start"]) * 0.58
            info = page.evaluate(f"async () => await window.__DIRECTOR__.seek({t:.4f})")
            page.wait_for_timeout(120)
            out_path = QA_DIR / f"v2_scene_{idx:02d}_{s['id']}.png"
            page.screenshot(path=str(out_path))
            saved.append(out_path)
            print(f"Captured {out_path.name} [t={t:5.2f}s scene={info['activeSceneId']}]")

        # Forward -> Reverse -> Forward determinism test
        t_test = scenes[-1]["start"] + 1.1 if scenes else 1.0
        a = page.evaluate(f"async () => await window.__DIRECTOR__.seek({t_test:.4f})")
        page.evaluate("async () => await window.__DIRECTOR__.seek(0.2)")
        page.evaluate("async () => await window.__DIRECTOR__.seek(5.0)")
        b = page.evaluate(f"async () => await window.__DIRECTOR__.seek({t_test:.4f})")
        det_ok = (a["activeSceneId"] == b["activeSceneId"]) and (abs(a["progress"] - b["progress"]) < 1e-6)

        missing_check = None
        if args.test_missing_asset:
            broken_path = DIST / "config" / "_broken_test.json"
            broken = json.loads(json.dumps(episode))
            broken["tracks"]["scenes"][0]["source"] = "./synthetic/does_not_exist.mp4"
            broken_path.write_text(json.dumps(broken), encoding="utf-8")
            try:
                page.goto(f"{base_url}&episode=./config/_broken_test.json", wait_until="domcontentloaded", timeout=20000)
                page.wait_for_function("() => window.__DIRECTOR__ && window.__DIRECTOR__.ready === true", timeout=15000)
                errs = page.evaluate("() => window.__DIRECTOR__.getErrors()")
                banner_hidden = page.evaluate("() => document.getElementById('error-banner').hidden")
                missing_check = (len(errs) > 0) and (not banner_hidden)
                print(f"Missing-asset check: {'PASS' if missing_check else 'FAIL'} (errors={errs})")
            finally:
                if broken_path.exists():
                    broken_path.unlink()

        browser.close()

    httpd.shutdown()

    print("\n=== v2 QA SUMMARY ===")
    print(f"Screenshots saved : {len(saved)}")
    print(f"Determinism check : {'PASS' if det_ok else 'FAIL'}")
    if missing_check is not None:
        print(f"Missing-asset UI  : {'PASS' if missing_check else 'FAIL'}")
    print(f"Console errors    : {len(console_errors)}")
    for e in console_errors:
        print("  CONSOLE ERR:", e)
    print(f"Page errors       : {len(page_errors)}")
    for e in page_errors:
        print("  PAGE ERR:", e)


if __name__ == "__main__":
    main()
