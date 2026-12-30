/**
 * Independent Media Layer for DevShift v2 compositor.
 * Handles real B-roll video, static images, and authentic screen recordings.
 * Surfaces explicit missing-asset errors instead of silently rendering blank frames.
 */
export class MediaLayer {
  constructor(containerEl) {
    this.el = containerEl;
    this.items = new Map();
    this.errors = [];
  }

  async preloadScenes(scenes) {
    this.el.innerHTML = '';
    this.items.clear();
    this.errors = [];

    const tasks = [];
    for (const scene of scenes) {
      if (!scene.source) continue;
      if (scene.layerType !== 'broll' && scene.layerType !== 'image' && scene.layerType !== 'screen_recording') {
        continue;
      }
      tasks.push(this._loadSceneAsset(scene));
    }
    await Promise.all(tasks);
    return this.errors;
  }

  _loadSceneAsset(scene) {
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.className = 'media-item';
      wrap.dataset.sceneId = scene.id;

      const src = scene.source;
      const isVideo = /\.(mp4|webm|mov)$/i.test(src);

      let innerParent = wrap;
      if (scene.layerType === 'screen_recording') {
        wrap.classList.add('screen-recording');
        const frame = document.createElement('div');
        frame.className = 'screen-frame';
        const chrome = document.createElement('div');
        chrome.className = 'screen-chrome';
        chrome.innerHTML = `
          <span class="chrome-dot" style="background:#ef4444"></span>
          <span class="chrome-dot" style="background:#f59e0b"></span>
          <span class="chrome-dot" style="background:#22c55e"></span>
          <span class="chrome-title">${scene.windowTitle || src.split('/').pop()}</span>
        `;
        frame.appendChild(chrome);
        wrap.appendChild(frame);
        innerParent = frame;
      }

      if (isVideo) {
        const video = document.createElement('video');
        video.src = src;
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.crossOrigin = 'anonymous';
        const onLoaded = () => {
          cleanup();
          this.items.set(scene.id, { wrap, media: video, type: 'video', scene });
          resolve();
        };
        const onError = () => {
          cleanup();
          const msg = `Missing or unreadable video asset for scene "${scene.id}": ${src}`;
          this.errors.push(msg);
          console.error(msg);
          resolve();
        };
        const cleanup = () => {
          video.removeEventListener('loadeddata', onLoaded);
          video.removeEventListener('error', onError);
        };
        video.addEventListener('loadeddata', onLoaded);
        video.addEventListener('error', onError);
        innerParent.appendChild(video);
        this.el.appendChild(wrap);
      } else {
        const img = document.createElement('img');
        img.src = src;
        img.alt = scene.id;
        const onLoad = () => {
          cleanup();
          this.items.set(scene.id, { wrap, media: img, type: 'image', scene });
          resolve();
        };
        const onError = () => {
          cleanup();
          const msg = `Missing or unreadable image asset for scene "${scene.id}": ${src}`;
          this.errors.push(msg);
          console.error(msg);
          resolve();
        };
        const cleanup = () => {
          img.removeEventListener('load', onLoad);
          img.removeEventListener('error', onError);
        };
        img.addEventListener('load', onLoad);
        img.addEventListener('error', onError);
        innerParent.appendChild(img);
        this.el.appendChild(wrap);
      }
    });
  }

  /**
   * Deterministic update for timestamp `t`. For video assets, returns a promise
   * that resolves once the exact frame at `targetTime` is seeked.
   */
  async renderScene(scene, localT, p) {
    for (const [id, entry] of this.items.entries()) {
      entry.wrap.classList.toggle('active', id === scene?.id);
    }
    if (!scene) return;
    const entry = this.items.get(scene.id);
    if (!entry) return;

    // Subtle Ken Burns push-in for B-roll / images
    const zoom = scene.effect === 'ken_burns' ? 1.0 + p * 0.08 : 1.0;
    entry.media.style.transform = `scale(${zoom.toFixed(4)})`;

    if (entry.type === 'video') {
      const video = entry.media;
      const offset = Number(scene.mediaStart || 0);
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
      const target = Math.min(dur - 0.04, Math.max(0, (offset + localT) % dur));
      if (Math.abs(video.currentTime - target) > 0.016) {
        await new Promise((resolve) => {
          let done = false;
          const finish = () => {
            if (done) return;
            done = true;
            video.removeEventListener('seeked', finish);
            resolve();
          };
          video.addEventListener('seeked', finish, { once: true });
          video.currentTime = target;
          // Safety fallback in case codec already sits on target frame
          setTimeout(finish, 250);
        });
      }
    }
  }
}
