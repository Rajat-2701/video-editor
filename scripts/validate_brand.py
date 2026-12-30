#!/usr/bin/env python3
"""
Validate DevShift brand integrity across active manifests, templates,
source files, documentation, and brand assets.

Fails with exit code 1 if:
  - config/brand.json and public/config/brand.json are out of sync
  - Any active episode manifest sets `brand` to a value other than brand.json's `name`
  - Any stale "Headline Se Aage" or "Rajat Builds" reference appears in active files
    (outside explicit prohibition notes in AGENTS.md / BRAND_GUIDELINES.md).
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BRAND_PATH = ROOT / "config" / "brand.json"
PUBLIC_BRAND_PATH = ROOT / "public" / "config" / "brand.json"

STALE_PATTERN = re.compile(r"(headline[ _-]?se[ _-]?aage|rajat[ _-]?builds)", re.IGNORECASE)

ALLOWLIST = [
    ("AGENTS.md", "do not reuse"),
    ("BRAND_GUIDELINES.md", "stale"),
]

SCAN_PATHS = [
    "AGENTS.md",
    "index.html",
    "STYLE_BIBLE.md",
    "BRAND_GUIDELINES.md",
    "config",
    "public/config",
    "assets/brand",
    "public/brand",
    "src",
]

MANIFEST_FILES = [
    "config/episode.json",
    "config/episode.template.json",
    "public/config/episode.json",
]


def is_allowed(rel: str, line: str) -> bool:
    for path_match, marker in ALLOWLIST:
        if rel == path_match and marker.lower() in line.lower():
            return True
    return False


def main() -> int:
    errors: list[str] = []

    if not BRAND_PATH.exists():
        print("FAIL: config/brand.json is missing", file=sys.stderr)
        return 1

    brand = json.loads(BRAND_PATH.read_text(encoding="utf-8"))
    expected_name = brand.get("name", "")
    if not expected_name:
        errors.append("config/brand.json is missing `name`")

    if not PUBLIC_BRAND_PATH.exists():
        errors.append("public/config/brand.json is missing (copy from config/brand.json)")
    elif BRAND_PATH.read_text(encoding="utf-8") != PUBLIC_BRAND_PATH.read_text(encoding="utf-8"):
        errors.append("public/config/brand.json differs from config/brand.json")

    for rel in MANIFEST_FILES:
        p = ROOT / rel
        if not p.exists():
            continue
        data = json.loads(p.read_text(encoding="utf-8"))
        manifest_brand = data.get("brand")
        if manifest_brand is not None and manifest_brand != expected_name:
            errors.append(
                f"{rel}: brand mismatch '{manifest_brand}' != authoritative '{expected_name}'"
            )

    checked_files = 0
    for target in SCAN_PATHS:
        tp = ROOT / target
        if not tp.exists():
            continue
        files = [tp] if tp.is_file() else [f for f in tp.rglob("*") if f.is_file()]
        for f in files:
            if f.suffix.lower() not in {".json", ".md", ".html", ".css", ".js", ".svg", ".txt"}:
                continue
            checked_files += 1
            rel = f.relative_to(ROOT).as_posix()
            for lineno, line in enumerate(f.read_text(encoding="utf-8").splitlines(), start=1):
                if STALE_PATTERN.search(line) and not is_allowed(rel, line):
                    errors.append(f"{rel}:{lineno}: stale reference -> {line.strip()}")

    print(f"Authoritative brand : {expected_name} ({brand.get('tagline', '')})")
    print(f"Active files scanned: {checked_files}")
    if errors:
        print(f"Status              : FAIL ({len(errors)} issue(s))")
        for e in errors:
            print("  -", e)
        return 1

    print("Status              : PASS (0 stale references, manifests aligned)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
