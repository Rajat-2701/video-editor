import { MediaLayer } from './layers/mediaLayer.js';
import { MotionLayer } from './layers/motionLayer.js';
import { SubscribeCtaLayer } from './layers/subscribeCtaLayer.js';
import { CaptionEngine } from './captions/CaptionEngine.js';

const params = new URLSearchParams(window.location.search);
const isRenderMode = params.get('render') === '1';
if (isRenderMode) {
  document.body.classList.add('render-mode');
}

const DEFAULT_WIDTH = 1080;
const DEFAULT_HEIGHT = 1920;

function fitPreviewStage() {
  if (isRenderMode) return;
  const stage = document.getElementById('stage');
  const scale = Math.min(window.innerWidth / DEFAULT_WIDTH, window.innerHeight / DEFAULT_HEIGHT);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitPreviewStage);
fitPreviewStage();

function showErrors(errors) {
  const banner = document.getElementById('error-banner');
  if (!errors || errors.length === 0) {
    banner.hidden = true;
    banner.textContent = '';
    return;
  }
  banner.hidden = false;
  banner.innerHTML = `<strong>ASSET / MANIFEST ERROR (${errors.length})</strong><br/>` + errors.map((e) => `• ${e}`).join('<br/>');
}

async function fetchJson(url, label) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load ${label} (${url}): HTTP ${res.status}`);
  }
  return res.json();
}

async function init() {
  const errors = [];
  const brandPath = params.get('brand') || './config/brand.json';
  const episodePath = params.get('episode') || './config/episode.json';

  let brand = {};
  try {
    brand = await fetchJson(brandPath, 'brand config');
  } catch (err) {
    errors.push(err.message);
    console.error(err.message);
  }

  const episode = await fetchJson(episodePath, 'episode manifest');
  const timingsPath = params.get('timings') || episode.timingsFile || './audio/timings.json';
  let timings = { totalDuration: 0, scenes: [], words: [] };
  try {
    timings = await fetchJson(timingsPath, 'timings.json');
  } catch (err) {
    errors.push(err.message);
    console.error(err.message);
  }

  // brand.json is strictly authoritative — episode manifests cannot override the global channel name.
  if (brand.name && episode.brand && episode.brand !== brand.name) {
    const msg = `Stale brand override in episode manifest: "${episode.brand}" (expected authoritative "${brand.name}" from brand.json).`;
    errors.push(msg);
    console.error(msg);
  }

  const brandName = brand.name || 'DevShift';
  const brandDisplay = brand.displayName || brandName.toUpperCase();
  document.title = `${brandName} — ${episode.title || brand.tagline || 'Build smarter. Code better. Work with AI.'}`;
  document.getElementById('brand-name').textContent = brandDisplay;

  const scenes = episode.tracks?.scenes || [];
  const maxSceneEnd = scenes.reduce((m, s) => Math.max(m, Number(s.end || 0)), 0);
  // Content duration ends right after the last scene / narration.
  const contentDuration = maxSceneEnd > 0 ? maxSceneEnd : Number(timings.totalDuration || 0);

  // Automatic reusable YouTube Subscribe CTA appended AFTER narration (never overlaps).
  const ctaBrandCfg = brand.subscribeCta || {};
  const ctaEpCfg = episode.subscribeCta || {};
  const ctaEnabled = ctaEpCfg.enabled !== undefined ? Boolean(ctaEpCfg.enabled) : Boolean(ctaBrandCfg.enabled);
  const minCta = Number(ctaBrandCfg.minDurationSec ?? 2.5);
  const maxCta = Number(ctaBrandCfg.maxDurationSec ?? 3.5);
  const rawCtaDur = Number(ctaEpCfg.durationSec ?? ctaBrandCfg.durationSec ?? 3.0);
  const ctaDuration = ctaEnabled ? Math.max(minCta, Math.min(maxCta, rawCtaDur)) : 0;
  const duration = contentDuration + ctaDuration;
  const fps = Number(episode.format?.fps || brand.format?.fps || 30);

  const mediaLayer = new MediaLayer(document.getElementById('media-layer'));
  const motionLayer = new MotionLayer(document.getElementById('motion-layer'), brand);
  const subscribeCtaLayer = new SubscribeCtaLayer(document.getElementById('subscribe-cta-layer'), brand);
  const captions = new CaptionEngine(document.getElementById('captions'), {
    ...timings,
    scenes,
  });

  const mediaErrors = await mediaLayer.preloadScenes(scenes);
  errors.push(...mediaErrors);
  showErrors(errors);

  const transitionEl = document.getElementById('transition-layer');
  const sceneTagEl = document.getElementById('scene-tag');
  const progressFill = document.getElementById('progress-fill');

  let activeSceneId = null;

  function applyTransition(scene, localT) {
    if (!scene || !scene.transitionIn || scene.transitionIn === 'cut') {
      transitionEl.style.opacity = '0';
      return;
    }
    const transDur = 0.24;
    if (localT < transDur) {
      const k = 1 - localT / transDur;
      if (scene.transitionIn === 'fade') {
        transitionEl.style.background = '#0f172a';
        transitionEl.style.opacity = String(k.toFixed(3));
      } else if (scene.transitionIn === 'flash') {
        transitionEl.style.background = '#fff8e8';
        transitionEl.style.opacity = String((k * 0.45).toFixed(3));
      } else {
        transitionEl.style.opacity = '0';
      }
    } else {
      transitionEl.style.opacity = '0';
    }
  }

  async function seek(rawT) {
    const t = Math.max(0, Math.min(duration, Number(rawT) || 0));
    const inSubscribeCta = ctaEnabled && t >= contentDuration;

    if (progressFill) {
      progressFill.style.width = duration > 0 ? `${Math.min(100, (t / duration) * 100).toFixed(2)}%` : '0%';
    }

    if (inSubscribeCta) {
      activeSceneId = '__subscribe_cta__';
      const ctaLocalT = t - contentDuration;
      const ctaP = ctaDuration > 0 ? Math.max(0, Math.min(1, ctaLocalT / ctaDuration)) : 1;
      if (sceneTagEl) sceneTagEl.textContent = 'SUBSCRIBE';
      await mediaLayer.renderScene(null, 0, 0);
      motionLayer.renderScene(null, 0);
      applyTransition(null, 1);
      captions.clear();
      subscribeCtaLayer.render(ctaP);
      return {
        t,
        activeSceneId,
        localT: Number(ctaLocalT.toFixed(4)),
        progress: Number(ctaP.toFixed(4)),
        hasErrors: errors.length > 0,
        errors,
      };
    }

    subscribeCtaLayer.hide();
    const scene =
      scenes.find((s) => t >= s.start && t < s.end) ||
      (t >= contentDuration - 0.05 ? scenes[scenes.length - 1] : null);

    activeSceneId = scene ? scene.id : null;
    const localT = scene ? Math.max(0, t - scene.start) : 0;
    const sceneDur = scene ? Math.max(0.01, scene.end - scene.start) : 1;
    const p = Math.max(0, Math.min(1, localT / sceneDur));

    if (sceneTagEl) {
      sceneTagEl.textContent = scene ? (scene.label || scene.layerType.toUpperCase()) : '';
    }

    await mediaLayer.renderScene(scene, localT, p);
    motionLayer.renderScene(scene, p);
    applyTransition(scene, localT);
    captions.update(t, scene);

    return {
      t,
      activeSceneId,
      localT: Number(localT.toFixed(4)),
      progress: Number(p.toFixed(4)),
      hasErrors: errors.length > 0,
      errors,
    };
  }

  window.__DIRECTOR__ = {
    ready: true,
    version: '2.0',
    duration,
    fps,
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
    errors,
    seek,
    getSceneInfo() {
      return {
        activeSceneId,
        sceneIds: scenes.map((s) => s.id),
        wordCount: (timings.words || []).length,
        errorCount: errors.length,
      };
    },
    getErrors() {
      return [...errors];
    },
  };

  await seek(0);

  // Interactive preview controls
  const playBtn = document.getElementById('play-btn');
  const scrub = document.getElementById('scrub');
  const timeLabel = document.getElementById('time-label');
  if (playBtn && scrub && timeLabel && !isRenderMode) {
    scrub.max = String(duration.toFixed(2));
    const audio = new Audio('./audio/final_mix.m4a');
    let playing = false;
    let rafId = null;

    const updateLabel = (t) => {
      timeLabel.textContent = `${t.toFixed(2)}s / ${duration.toFixed(2)}s`;
    };
    updateLabel(0);

    const tick = async () => {
      if (!playing) return;
      const t = audio.currentTime;
      if (t >= duration || audio.ended) {
        playing = false;
        playBtn.textContent = 'Play';
        await seek(duration);
        scrub.value = String(duration);
        updateLabel(duration);
        return;
      }
      await seek(t);
      scrub.value = String(t);
      updateLabel(t);
      rafId = requestAnimationFrame(tick);
    };

    playBtn.addEventListener('click', async () => {
      if (playing) {
        audio.pause();
        playing = false;
        playBtn.textContent = 'Play';
        if (rafId) cancelAnimationFrame(rafId);
      } else {
        if (audio.currentTime >= duration - 0.1) audio.currentTime = 0;
        await audio.play();
        playing = true;
        playBtn.textContent = 'Pause';
        rafId = requestAnimationFrame(tick);
      }
    });

    scrub.addEventListener('input', async () => {
      const t = parseFloat(scrub.value);
      audio.currentTime = t;
      await seek(t);
      updateLabel(t);
    });
  }
}

init().catch((err) => {
  showErrors([err.message || String(err)]);
  console.error('DevShift v2 init failed:', err);
});
