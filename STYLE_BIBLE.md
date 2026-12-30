# DEVSHIFT — MASTER STYLE BIBLE

> **Status:** Authoritative for all active DevShift productions.
> **Brand tokens & defaults:** [config/brand.json](file:///Users/rajatchugh/Documents/video-editor/config/brand.json) · **Workflow & rules:** [AGENTS.md](file:///Users/rajatchugh/Documents/video-editor/AGENTS.md) · **Design system:** [BRAND_GUIDELINES.md](file:///Users/rajatchugh/Documents/video-editor/BRAND_GUIDELINES.md)

## 1. Visual Direction

**Style:** Modern, minimal, technical, premium, and clean — built for working developers.

### Use
- Realistic IDE and terminal screen recordings (readable font size, real code/output)
- Authentic AI coding assistant demonstrations (Claude Code, Cursor, ChatGPT, agents)
- Real-world developer B-roll
- Clean diagrams, architecture flows, diffs, and motion graphics
- Kinetic Hinglish/English technical captions
- Fast, purposeful, readable editing

### Strictly Avoid
- Stickman characters or cartoon characters
- Painted illustrations or cartoon environments
- Fantasy 3D scenes
- Unreadable fake UI gibberish or fabricated code outputs
- Generic stock filler unrelated to what the developer is learning

---

## 2. Video Output Standard
- **Aspect Ratio:** `9:16` (vertical)
- **Resolution:** `1080 × 1920`
- **Frame Rate:** `30 FPS`
- **Duration:** `45–60 seconds`
- **Format:** `MP4` (`H.264 High`, `yuv420p`, `BT.709`, `+faststart` + `AAC-LC 44.1 kHz stereo`)
- **Platform:** YouTube Shorts (target publish: `8:30 PM IST`)

---

## 3. Audio Rules
- **Master Audio:** User-provided ElevenLabs **Bunty** (`FZkK3TvQ0pjyDmT8fzIW`) MP3/WAV is always the master narration and timing source of truth.
- **Strict Rule:** Never replace, regenerate, modify, or auto-substitute the supplied master narration with another TTS voice.
- **Alignment:** Extract real word-level timestamps with `.venv/bin/python scripts/prepare_master_audio.py` and verify pauses with FFmpeg `silencedetect`.
- **Sound Design:** Subtle UI clicks, keyboard/terminal taps, whooshes, soft pops, and clean tech bed ducked under narration (`-14 LUFS` target, no clipping).

---

## 4. Approval Gates
1. **Topic, Script & Workflow Plan Approval** (all 9 daily workflow items prepared)
2. **Master Audio & Visual Plan Approval** (supplied Bunty MP3/WAV + real recordings/assets in place)
3. **Visual & Sync QA Approval** (0 console errors, safe-zone check, accurate captions, `validate_brand.py` PASS) before final MP4 render
