# DevShift — Persistent Project Instructions

> **Separate channel.** Do NOT reuse `Headline Se Aage` or `Rajat Builds` identity, topics, or editorial instructions.
> **Structured brand source of truth:** [config/brand.json](file:///Users/rajatchugh/Documents/video-editor/config/brand.json)

## Channel Identity
- **Channel:** DevShift
- **Tagline:** *Build smarter. Code better. Work with AI.*
- **Primary Platform:** YouTube Shorts (`8:30 PM IST` target publishing time)
- **Audience:** Working developers who want to improve productivity using AI.
- **Language:** Natural Hindi voiceover with Hinglish/English technical captions.
- **Voiceover Standard:** ElevenLabs **Bunty** (`Voice ID: FZkK3TvQ0pjyDmT8fzIW`) — user-provided MP3/WAV is always the master audio. **Never** replace, regenerate, modify, or auto-substitute it with another TTS voice.

## Content Direction
Practical AI-assisted software development:
- AI coding assistants & coding agents (Claude Code, Cursor, ChatGPT, dev tools)
- React, Next.js, Node.js & full-stack development
- Debugging, code review & AI-assisted workflows
- Developer productivity, automation, code quality, architecture & useful AI ecosystem updates

Avoid generic AI motivation, unsupported claims, shallow tool promotion, and repetitive topics. Every Short must teach something developers can apply immediately.

## Daily Production Workflow (9 Deliverables per Video)
For every new DevShift video, prepare:
1. Topic and why it matters to developers
2. Strong opening hook
3. Complete Hindi/Hinglish voiceover script
4. Exact scene-by-scene visual instructions
5. Screen recording or demonstration requirements
6. On-screen captions with timing
7. Editing and transition instructions
8. YouTube title, description, and hashtags
9. Final quality checklist

The user reviews the content, generates the **Bunty** voiceover, approves QA, and uploads manually (target: **8:30 PM IST**).

## Key References
- Visual & video production standards: [STYLE_BIBLE.md](file:///Users/rajatchugh/Documents/video-editor/STYLE_BIBLE.md)
- Logo, palette, typography & safe zones: [BRAND_GUIDELINES.md](file:///Users/rajatchugh/Documents/video-editor/BRAND_GUIDELINES.md)
- Reusable episode manifest template: [config/episode.template.json](file:///Users/rajatchugh/Documents/video-editor/config/episode.template.json)
- Permanent animated YouTube Subscribe + Bell CTA (minimal, no extra card/logo box): auto-appended after narration via `config/brand.json` → `src/layers/subscribeCtaLayer.js` + reusable Bunty audio `assets/voiceover/devshift_standard_cta_bunty.mp3` (`5.329s`) + synced SFX (`assets/sfx/subscribe_click.mp3` @ `p=0.51`, `assets/sfx/bell_notification.mp3` @ `p=0.79`)
- Brand integrity check (run before every render): `.venv/bin/python scripts/validate_brand.py`
