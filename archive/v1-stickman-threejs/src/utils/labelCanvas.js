import * as THREE from 'three';
import { PALETTE } from '../palette.js';

/**
 * Generates crisp, bold, ink-framed 2D signage textures for 3D props.
 * Keeps every on-screen prop readable — zero fake gibberish UI text.
 */
export function createCardTexture({
  width = 512,
  height = 640,
  bg = '#FFF8E8',
  border = '#151515',
  borderWidth = 20,
  title = '',
  subtitle = '',
  accent = '#FFB347',
  titleColor = '#151515',
  subtitleColor = '#334155',
  titleSize = 96,
  subtitleSize = 44,
  drawExtra = null,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Background fill
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle corner accent stripe
  if (accent) {
    ctx.fillStyle = accent;
    ctx.fillRect(borderWidth, borderWidth, width - borderWidth * 2, 26);
  }

  // Ink frame border
  ctx.strokeStyle = border;
  ctx.lineWidth = borderWidth;
  ctx.strokeRect(borderWidth / 2, borderWidth / 2, width - borderWidth, height - borderWidth);

  if (drawExtra) {
    drawExtra(ctx, width, height);
  }

  if (title) {
    ctx.fillStyle = titleColor;
    ctx.font = `800 ${titleSize}px "Space Grotesk", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = title.split('\n');
    const lineH = titleSize * 1.08;
    const baseY = subtitle ? height * 0.44 : height * 0.52;
    const startY = baseY - ((lines.length - 1) * lineH) / 2;
    lines.forEach((line, i) => {
      ctx.fillText(line, width / 2, startY + i * lineH);
    });
  }

  if (subtitle) {
    ctx.fillStyle = subtitleColor;
    ctx.font = `700 ${subtitleSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(subtitle, width / 2, height * 0.68);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createGlowSprite(hexColor = '#FFB347', size = 256, opacity = 0.55) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, hexColor);
  g.addColorStop(0.42, `${hexColor}66`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Sprite(mat);
}

export function createCheckShieldTexture() {
  return createCardTexture({
    width: 384,
    height: 384,
    bg: '#22C55E',
    border: PALETTE.inkHex,
    borderWidth: 22,
    accent: '#FFF8E8',
    drawExtra: (ctx, w, h) => {
      ctx.strokeStyle = '#FFF8E8';
      ctx.lineWidth = 40;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.25, h * 0.54);
      ctx.lineTo(w * 0.43, h * 0.72);
      ctx.lineTo(w * 0.76, h * 0.34);
      ctx.stroke();
    },
  });
}
