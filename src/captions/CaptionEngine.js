/**
 * Upgraded CaptionEngine for DevShift v2.
 * Supports:
 *   1. Scene-level `captionLines` (Hinglish lines with `*highlighted*` keywords)
 *   2. Real word-level `timings.json` `words[]` (highlights the active spoken word)
 * Strictly deterministic for forward and reverse seeking.
 */
export class CaptionEngine {
  constructor(containerEl, timings) {
    this.el = containerEl;
    this.timings = timings || {};
    this.scenes = this.timings.scenes || [];
    this.words = this.timings.words || [];
    this._activeKey = '';
  }

  _parseLine(line) {
    const tokens = [];
    const parts = line.split(/(\*[^*]+\*)/g).filter(Boolean);
    for (const part of parts) {
      const isHighlight = part.startsWith('*') && part.endsWith('*');
      const clean = isHighlight ? part.slice(1, -1) : part;
      for (const word of clean.trim().split(/\s+/)) {
        if (word) tokens.push({ text: word, highlight: isHighlight });
      }
    }
    return tokens;
  }

  _renderFromWords(t, scene) {
    // Show a compact rolling window of up to 8 words around the active spoken word.
    const sceneWords = scene
      ? this.words.filter((w) => w.end > scene.start && w.start < scene.end)
      : this.words;
    if (sceneWords.length === 0) {
      this.el.innerHTML = '';
      this._activeKey = '';
      return;
    }

    let activeIdx = sceneWords.findIndex((w) => t >= w.start && t <= w.end);
    if (activeIdx === -1) {
      activeIdx = sceneWords.findIndex((w) => w.start > t);
      activeIdx = activeIdx === -1 ? sceneWords.length - 1 : Math.max(0, activeIdx - 1);
    }

    const windowSize = 6;
    const chunkStart = Math.floor(activeIdx / windowSize) * windowSize;
    const chunk = sceneWords.slice(chunkStart, chunkStart + windowSize);
    const key = `w:${chunkStart}:${activeIdx}`;
    if (key === this._activeKey) return;
    this._activeKey = key;

    const mid = Math.ceil(chunk.length / 2);
    const line1 = chunk.slice(0, mid);
    const line2 = chunk.slice(mid);
    const renderLine = (arr, offset) =>
      arr
        .map((w, i) => {
          const isCurrent = chunkStart + offset + i === activeIdx;
          return `<span class="cap-word ${isCurrent ? 'active-word' : ''}">${w.text}</span>`;
        })
        .join('');

    this.el.innerHTML =
      `<div class="caption-line">${renderLine(line1, 0)}</div>` +
      (line2.length ? `<div class="caption-line">${renderLine(line2, mid)}</div>` : '');
    this.el.style.opacity = '1';
  }

  clear() {
    this.el.innerHTML = '';
    this.el.style.opacity = '0';
    this._activeKey = '';
  }

  update(t, activeScene = null) {
    const scene =
      activeScene ||
      this.scenes.find((s) => t >= s.start && t < s.end) ||
      null;

    // Prefer scene captionLines when explicitly curated for Hinglish polish;
    // otherwise render directly from real word-level timestamps in timings.json.
    if (scene && Array.isArray(scene.captionLines) && scene.captionLines.length > 0) {
      const parsedLines = scene.captionLines.map((l) => this._parseLine(l));
      const totalWords = parsedLines.reduce((acc, arr) => acc + arr.length, 0);
      const localT = Math.max(0, t - scene.start);
      const dur = Math.max(0.4, scene.end - scene.start);
      const revealed = Math.max(1, Math.min(totalWords, Math.ceil((localT / (dur * 0.72)) * totalWords)));
      const key = `s:${scene.id}:${revealed}`;
      if (key !== this._activeKey) {
        this._activeKey = key;
        let idx = 0;
        this.el.innerHTML = parsedLines
          .map((words) => {
            const inner = words
              .map((w) => {
                const visible = idx < revealed;
                const isCurrent = idx === revealed - 1;
                idx++;
                const cls = `cap-word ${w.highlight ? 'highlight' : ''} ${isCurrent ? 'active-word' : ''}`;
                return `<span class="${cls}" style="opacity:${visible ? 1 : 0.46}">${w.text}</span>`;
              })
              .join('');
            return `<div class="caption-line">${inner}</div>`;
          })
          .join('');
      }
      const fadeIn = Math.min(1, localT / 0.14);
      const fadeOut = Math.min(1, Math.max(0, (scene.end - t) / 0.16));
      this.el.style.opacity = String(Math.max(0, Math.min(fadeIn, fadeOut)));
      return;
    }

    this._renderFromWords(t, scene);
  }
}
