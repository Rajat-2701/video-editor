import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PALETTE, VIDEO } from './palette.js';
import { StickmanRig } from './character/StickmanRig.js';
import { buildAllScenes } from './scenes/buildScenes.js';
import { CaptionEngine } from './captions/CaptionEngine.js';
import { DirectorTimeline } from './timeline/DirectorTimeline.js';

const params = new URLSearchParams(window.location.search);
const isRenderMode = params.get('render') === '1';
if (isRenderMode) {
  document.body.classList.add('render-mode');
}

function fitPreviewStage() {
  if (isRenderMode) return;
  const stage = document.getElementById('stage');
  const scale = Math.min(window.innerWidth / VIDEO.width, window.innerHeight / VIDEO.height);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitPreviewStage);
fitPreviewStage();

async function init() {
  const res = await fetch('./audio/timings.json');
  const timings = await res.json();

  const canvas = document.getElementById('webgl');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setSize(VIDEO.width, VIDEO.height, false);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const sceneRoot = new THREE.Scene();
  sceneRoot.background = new THREE.Color(PALETTE.navy);
  sceneRoot.fog = new THREE.FogExp2(PALETTE.navy, 0.045);

  const camera = new THREE.PerspectiveCamera(44, VIDEO.aspect, 0.1, 80);

  // Warm-vs-cool cinematic lighting rig
  const hemi = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.72);
  sceneRoot.add(hemi);

  const key = new THREE.DirectionalLight(0xffd08a, 1.65);
  key.position.set(4.5, 7.5, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 25;
  key.shadow.camera.left = -8;
  key.shadow.camera.right = 8;
  key.shadow.camera.top = 8;
  key.shadow.camera.bottom = -8;
  key.shadow.bias = -0.0005;
  sceneRoot.add(key);

  const rim = new THREE.DirectionalLight(0x3882f6, 1.45);
  rim.position.set(-5.5, 5.0, -4.5);
  sceneRoot.add(rim);

  const fill = new THREE.DirectionalLight(0xfff8e8, 0.48);
  fill.position.set(0, 2.5, 6.5);
  sceneRoot.add(fill);

  // Build all 9 painted 3D environments + reusable StickmanRig
  const scenes = buildAllScenes();
  Object.values(scenes).forEach((s) => sceneRoot.add(s.group));

  const stickman = new StickmanRig();
  sceneRoot.add(stickman.root);

  // Post-processing: RenderPass → controlled UnrealBloomPass → OutputPass
  const composer = new EffectComposer(renderer);
  composer.setSize(VIDEO.width, VIDEO.height);
  composer.addPass(new RenderPass(sceneRoot, camera));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(VIDEO.width, VIDEO.height),
    0.16, // subtle cinematic glow without washing out ink outlines
    0.45,
    0.99  // high threshold so pure white stickman stays crisp & ink-outlined
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const captionsEl = document.getElementById('captions');
  const captions = new CaptionEngine(captionsEl, timings);
  const progressFill = document.getElementById('progress-fill');

  const director = new DirectorTimeline({
    sceneRoot,
    camera,
    stickman,
    scenes,
    lights: { hemi, key, rim, fill },
    captions,
    timings,
  });

  function renderAt(t) {
    director.seek(t);
    if (progressFill) {
      progressFill.style.width = `${Math.min(100, (t / director.duration) * 100).toFixed(2)}%`;
    }
    composer.render();
  }

  // Expose deterministic API for headless Chrome / Playwright rendering & QA
  window.__DIRECTOR__ = {
    ready: true,
    duration: director.duration,
    fps: VIDEO.fps,
    width: VIDEO.width,
    height: VIDEO.height,
    timings,
    seek(t) {
      renderAt(Number(t) || 0);
      return {
        t: Number(t) || 0,
        activeSceneId: director.activeSceneId,
        cameraPos: camera.position.toArray(),
      };
    },
    getSceneInfo() {
      return {
        activeSceneId: director.activeSceneId,
        sceneIds: Object.keys(scenes),
        stickmanPos: stickman.root.position.toArray(),
      };
    },
    getStats() {
      return {
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      };
    },
  };

  // Initial frame
  renderAt(0);

  // Interactive preview controls
  const playBtn = document.getElementById('play-btn');
  const scrub = document.getElementById('scrub');
  const timeLabel = document.getElementById('time-label');
  if (scrub && playBtn && timeLabel && !isRenderMode) {
    scrub.max = String(director.duration.toFixed(2));
    const audio = new Audio('./audio/final_mix.m4a');
    let playing = false;
    let rafId = null;

    const updateLabel = (t) => {
      timeLabel.textContent = `${t.toFixed(2)}s / ${director.duration.toFixed(2)}s`;
    };
    updateLabel(0);

    const tick = () => {
      if (!playing) return;
      const t = audio.currentTime;
      if (t >= director.duration || audio.ended) {
        playing = false;
        playBtn.textContent = 'Play';
        renderAt(director.duration);
        scrub.value = String(director.duration);
        updateLabel(director.duration);
        return;
      }
      renderAt(t);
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
        if (audio.currentTime >= director.duration - 0.1) audio.currentTime = 0;
        await audio.play();
        playing = true;
        playBtn.textContent = 'Pause';
        rafId = requestAnimationFrame(tick);
      }
    });

    scrub.addEventListener('input', () => {
      const t = parseFloat(scrub.value);
      audio.currentTime = t;
      renderAt(t);
      updateLabel(t);
    });
  }
}

init().catch((err) => {
  console.error('Rajat Builds init failed:', err);
});
