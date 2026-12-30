import * as THREE from 'three';
import { PALETTE } from '../palette.js';

/**
 * Deterministic seeded PRNG so procedural brush textures always look identical.
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cachedToonRamp = null;

/**
 * Stylized 4-step painted toon gradient map for cohesive hand-crafted shading.
 */
export function getToonRamp() {
  if (cachedToonRamp) return cachedToonRamp;
  const data = new Uint8Array([
    72, 72, 72, 255,
    138, 138, 138, 255,
    208, 208, 208, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonRamp = tex;
  return tex;
}

/**
 * Procedural painted brush-stroke CanvasTexture with subtle grain & warmth.
 */
export function createPaintedTexture(baseHex, accentHex = '#ffffff', seed = 101, size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Broad painterly wash strokes
  for (let i = 0; i < 65; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 24 + rng() * 90;
    const h = 8 + rng() * 24;
    const angle = (rng() - 0.5) * 0.35;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.025 + rng() * 0.045;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }

  // Subtle dark ink speckles / paper tooth
  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 0.6 + rng() * 1.8;
    ctx.fillStyle = PALETTE.inkHex;
    ctx.globalAlpha = 0.025 + rng() * 0.03;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Painted blueprint/studio floor grid texture.
 */
export function createGridFloorTexture(baseHex = '#0F172A', lineHex = '#3882F6', size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(404);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle painted variation
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = lineHex;
    ctx.globalAlpha = 0.03 + rng() * 0.03;
    ctx.fillRect(rng() * size, rng() * size, 60 + rng() * 120, 40 + rng() * 80);
  }

  ctx.strokeStyle = lineHex;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = 3;
  const step = size / 4;
  for (let i = 0; i <= 4; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a painted toon material with subtle brush texture.
 */
export function createPaintedMaterial(colorHex, opts = {}) {
  const {
    accentHex = '#ffffff',
    seed = 77,
    emissive = 0x000000,
    emissiveIntensity = 0,
    doubleSide = false,
  } = opts;

  const map = createPaintedTexture(colorHex, accentHex, seed);
  return new THREE.MeshToonMaterial({
    color: 0xffffff,
    map,
    gradientMap: getToonRamp(),
    emissive,
    emissiveIntensity,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

/**
 * Shared ink-outline material (inverted hull BackSide).
 */
const inkHullMat = new THREE.MeshBasicMaterial({
  color: PALETTE.ink,
  side: THREE.BackSide,
});

const creaseLineMat = new THREE.LineBasicMaterial({
  color: PALETTE.ink,
  transparent: true,
  opacity: 0.72,
});

/**
 * Adds a bold comic ink outline + optional subtle crease lines to any Mesh.
 */
export function addInkOutline(mesh, thickness = 1.055, addCreases = true, creaseAngle = 28) {
  const outline = new THREE.Mesh(mesh.geometry, inkHullMat);
  outline.scale.setScalar(thickness);
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);

  if (addCreases) {
    const edges = new THREE.EdgesGeometry(mesh.geometry, creaseAngle);
    const lines = new THREE.LineSegments(edges, creaseLineMat);
    lines.scale.setScalar(1.002);
    mesh.add(lines);
  }
  return mesh;
}
