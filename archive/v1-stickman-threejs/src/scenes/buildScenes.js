import * as THREE from 'three';
import { PALETTE } from '../palette.js';
import {
  addInkOutline,
  createGridFloorTexture,
  createPaintedMaterial,
} from '../utils/painted.js';
import {
  createCardTexture,
  createCheckShieldTexture,
  createGlowSprite,
} from '../utils/labelCanvas.js';

function makeBox(w, h, d, colorHex, opts = {}, outline = 1.045) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = createPaintedMaterial(colorHex, opts);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  addInkOutline(mesh, outline, true, 24);
  return mesh;
}

function makeFloor(y = 0, lineHex = '#3882F6', size = 28) {
  const tex = createGridFloorTexture('#0F172A', lineHex, 512);
  const mat = new THREE.MeshToonMaterial({ map: tex, color: 0xffffff });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = y;
  floor.receiveShadow = true;
  return floor;
}

function makeBackdropParticles(count = 26, color = PALETTE.blue, seedBase = 1) {
  const group = new THREE.Group();
  const geo = new THREE.OctahedronGeometry(0.11, 0);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7 });
  for (let i = 0; i < count; i++) {
    const a = ((i * 73 + seedBase * 17) % 360) * (Math.PI / 180);
    const r = 3.2 + ((i * 19) % 10) * 0.45;
    const y = 0.8 + ((i * 31) % 14) * 0.42;
    const m = new THREE.Mesh(geo, mat);
    m.position.set(Math.cos(a) * r, y, -1.8 - Math.abs(Math.sin(a)) * 3.8);
    const s = 0.6 + ((i * 13) % 7) * 0.18;
    m.scale.setScalar(s);
    m.userData = { baseY: y, phase: i * 0.7, speed: 0.7 + (i % 4) * 0.2 };
    group.add(m);
  }
  return group;
}

/**
 * Builds all 9 stylized, painted, ink-outlined 3D scenes for Episode 01:
 * "AI Jhooth Kyun Bolta Hai?"
 */
export function buildAllScenes() {
  const scenes = {};

  // ── SCENE 1: HOOK (Question Monolith + Digital Void) ───────────────────────
  {
    const g = new THREE.Group();
    g.name = 'scene_hook';
    g.add(makeFloor(0, '#3882F6', 32));

    const monolith = makeBox(2.2, 3.6, 0.52, '#1E293B', { accentHex: '#3882F6', seed: 11 }, 1.04);
    monolith.position.set(0, 2.35, -2.5);
    g.add(monolith);

    const qTex = createCardTexture({
      width: 512,
      height: 768,
      bg: '#FFF8E8',
      accent: '#FFB347',
      title: '?',
      titleSize: 390,
      titleColor: '#151515',
      subtitle: 'SACH YA GUESS?',
      subtitleSize: 44,
    });
    const qPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 3.15),
      new THREE.MeshBasicMaterial({ map: qTex })
    );
    qPlane.position.set(0, 0, 0.275);
    monolith.add(qPlane);

    const glow = createGlowSprite('#FFB347', 256, 0.48);
    glow.scale.set(6.5, 6.5, 1);
    glow.position.set(0, 2.6, -3.2);
    g.add(glow);

    const blueGlow = createGlowSprite('#3882F6', 256, 0.4);
    blueGlow.scale.set(7.2, 7.2, 1);
    blueGlow.position.set(-2.2, 3.8, -4.0);
    g.add(blueGlow);

    const particles = makeBackdropParticles(28, PALETTE.blue, 1);
    g.add(particles);

    // Floating subtle floor ring
    const ringGeo = new THREE.TorusGeometry(1.75, 0.06, 12, 48);
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: PALETTE.gold })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.04;
    g.add(ring);

    scenes.hook = { group: g, monolith, particles, ring };
  }

  // ── SCENE 2: SETUP (Painted Neural Library + Crossed-out Search Card) ──────
  {
    const g = new THREE.Group();
    g.name = 'scene_setup';
    g.add(makeFloor(0, '#3882F6', 32));

    // Curved library shelves flanking the stage
    const shelfGroup = new THREE.Group();
    const shelfColors = ['#1E293B', '#253349', '#1A2538'];
    for (let side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const shelf = makeBox(1.8, 4.8, 0.65, shelfColors[i % 3], { accentHex: '#3882F6', seed: 20 + i }, 1.03);
        const angle = side * (0.45 + i * 0.35);
        shelf.position.set(side * (2.6 + i * 1.15), 2.4, -1.6 - i * 1.1);
        shelf.rotation.y = -angle * 0.55;
        shelfGroup.add(shelf);

        // Glowing blue accent bar
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 0.09, 0.08),
          new THREE.MeshBasicMaterial({ color: PALETTE.blue })
        );
        strip.position.set(0, 1.3 - i * 0.7, 0.34);
        shelf.add(strip);

        // Painted book blocks on shelves
        for (let b = 0; b < 3; b++) {
          const bk = makeBox(
            0.35,
            0.55 + (b % 2) * 0.16,
            0.42,
            b === 1 ? '#FFB347' : b === 0 ? '#FFF8E8' : '#3882F6',
            { seed: 30 + b * 7 },
            1.05
          );
          bk.position.set(-0.45 + b * 0.46, 0.35 - i * 0.3, 0.18);
          shelf.add(bk);
        }
      }
    }
    g.add(shelfGroup);

    // Floating Search Card ("GOOGLE?")
    const searchCard = new THREE.Group();
    const cardBody = makeBox(2.55, 1.35, 0.18, '#FFF8E8', { seed: 44 }, 1.04);
    searchCard.add(cardBody);
    const searchTex = createCardTexture({
      width: 640,
      height: 340,
      bg: '#FFF8E8',
      accent: '#3882F6',
      title: 'GOOGLE?',
      subtitle: 'Searching the web...',
      titleSize: 100,
      subtitleSize: 40,
    });
    const sFace = new THREE.Mesh(
      new THREE.PlaneGeometry(2.42, 1.24),
      new THREE.MeshBasicMaterial({ map: searchTex })
    );
    sFace.position.z = 0.098;
    cardBody.add(sFace);

    // Animated bold red-ink X crossing out the search card
    const xGroup = new THREE.Group();
    const barGeo = new THREE.BoxGeometry(2.15, 0.22, 0.09);
    const barMat = new THREE.MeshBasicMaterial({ color: PALETTE.coral });
    const b1 = new THREE.Mesh(barGeo, barMat);
    b1.rotation.z = Math.PI / 5;
    addInkOutline(b1, 1.09, false);
    const b2 = new THREE.Mesh(barGeo, barMat);
    b2.rotation.z = -Math.PI / 5;
    addInkOutline(b2, 1.09, false);
    xGroup.add(b1, b2);
    xGroup.position.z = 0.22;
    searchCard.add(xGroup);

    searchCard.position.set(0.35, 2.55, -1.65);
    g.add(searchCard);

    const glow = createGlowSprite('#3882F6', 256, 0.45);
    glow.scale.set(6.5, 6.5, 1);
    glow.position.set(0, 2.6, -3.4);
    g.add(glow);

    scenes.setup = { group: g, searchCard, xGroup, shelfGroup };
  }

  // ── SCENE 3: MECHANISM (Token Conveyor + Probability Bars) ─────────────────
  {
    const g = new THREE.Group();
    g.name = 'scene_mechanism';
    g.add(makeFloor(0, '#3882F6', 32));

    // Conveyor deck
    const belt = makeBox(8.5, 0.36, 1.55, '#1E293B', { accentHex: '#3882F6', seed: 55 }, 1.025);
    belt.position.set(0, 0.72, -1.65);
    g.add(belt);

    // Glowing rail along front of conveyor
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 0.08, 0.08),
      new THREE.MeshBasicMaterial({ color: PALETTE.blue })
    );
    rail.position.set(0, 0.92, -0.88);
    g.add(rail);

    // Previous context tokens
    const words = ['"AI', 'KA', 'AGLA..."'];
    const tokenBlocks = [];
    words.forEach((w, i) => {
      const blk = makeBox(1.25, 0.68, 0.95, '#FFF8E8', { seed: 60 + i }, 1.045);
      const tTex = createCardTexture({
        width: 320,
        height: 180,
        bg: '#FFF8E8',
        accent: '#3882F6',
        title: w,
        titleSize: 70,
        borderWidth: 16,
      });
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(1.16, 0.60),
        new THREE.MeshBasicMaterial({ map: tTex })
      );
      face.position.z = 0.49;
      blk.add(face);
      blk.position.set(-2.3 + i * 1.45, 1.24, -1.65);
      g.add(blk);
      tokenBlocks.push(blk);
    });

    // Candidate probability bars hovering above the next slot
    const candGroup = new THREE.Group();
    const candidates = [
      { label: 'WORD', h: 1.95, color: '#FFB347', x: 1.9 },
      { label: 'FACT', h: 0.95, color: '#3882F6', x: 2.85 },
      { label: 'JOKE', h: 0.55, color: '#334155', x: 3.75 },
    ];
    const bars = [];
    candidates.forEach((c, i) => {
      const bar = makeBox(0.68, c.h, 0.42, c.color, { seed: 70 + i }, 1.055);
      bar.position.set(c.x, 1.15 + c.h / 2, -1.65);
      bar.userData = { targetH: c.h, baseY: 1.15 };
      candGroup.add(bar);
      bars.push(bar);
    });
    g.add(candGroup);

    // Winning golden token that snaps onto the belt
    const winToken = makeBox(1.38, 0.78, 0.98, '#FFB347', { seed: 80 }, 1.05);
    const wTex = createCardTexture({
      width: 360,
      height: 200,
      bg: '#FFB347',
      accent: '#FFF8E8',
      title: 'LIKELY!',
      titleSize: 72,
      borderWidth: 16,
    });
    const wFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.28, 0.70),
      new THREE.MeshBasicMaterial({ map: wTex })
    );
    wFace.position.z = 0.505;
    winToken.add(wFace);
    winToken.position.set(1.9, 3.6, -1.65);
    g.add(winToken);

    const glow = createGlowSprite('#FFB347', 256, 0.5);
    glow.scale.set(5.5, 5.5, 1);
    glow.position.set(1.9, 2.2, -2.5);
    g.add(glow);

    scenes.mechanism = { group: g, tokenBlocks, bars, winToken, glow };
  }

  // ── SCENE 4: ANALOGY (Giant Autocomplete Skyscraper) ───────────────────────
  {
    const g = new THREE.Group();
    g.name = 'scene_analogy';
    g.add(makeFloor(0, '#FFB347', 32));

    // Towering smartphone keyboard / autocomplete monolith rising dramatically
    const tower = makeBox(3.6, 8.8, 1.1, '#1E293B', { accentHex: '#3882F6', seed: 91 }, 1.025);
    tower.position.set(0, 4.4, -3.2);
    g.add(tower);

    // Three giant autocomplete suggestion strips stacked upward
    const sugLabels = ['AUTOCOMPLETE', '× 1,000,000', '× TRILLION'];
    const sugStrips = [];
    sugLabels.forEach((lbl, i) => {
      const strip = makeBox(
        3.2,
        1.05,
        0.35,
        i === 2 ? '#FFB347' : '#FFF8E8',
        { seed: 100 + i },
        1.04
      );
      const tex = createCardTexture({
        width: 720,
        height: 220,
        bg: i === 2 ? '#FFB347' : '#FFF8E8',
        accent: i === 2 ? '#FFF8E8' : '#3882F6',
        title: lbl,
        titleSize: 72,
        borderWidth: 16,
      });
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(3.05, 0.94),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      face.position.z = 0.19;
      strip.add(face);
      strip.position.set(0, 2.1 + i * 1.95, -2.55);
      g.add(strip);
      sugStrips.push(strip);
    });

    // Stylized keyboard key grid near base
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const key = makeBox(0.62, 0.36, 0.24, '#334155', { seed: 120 + r * 4 + c }, 1.06);
        key.position.set(-1.12 + c * 0.75, 0.65 + r * 0.5, -2.55);
        g.add(key);
      }
    }

    const zenithGlow = createGlowSprite('#FFB347', 256, 0.62);
    zenithGlow.scale.set(9.5, 9.5, 1);
    zenithGlow.position.set(0, 7.6, -4.4);
    g.add(zenithGlow);

    scenes.analogy = { group: g, tower, sugStrips, zenithGlow };
  }

  // ── SCENE 5: PROBLEM (Broken Gap in Track + Warning Beacon) ────────────────
  {
    const g = new THREE.Group();
    g.name = 'scene_problem';
    g.add(makeFloor(-1.1, '#3882F6', 32));

    // Left track ending abruptly
    const leftTrack = makeBox(3.4, 0.48, 1.8, '#1E293B', { accentHex: '#3882F6', seed: 131 }, 1.03);
    leftTrack.position.set(-2.35, -0.24, -0.4);
    g.add(leftTrack);

    // Right track far across the gap
    const rightTrack = makeBox(3.2, 0.48, 1.8, '#1E293B', { accentHex: '#FFB347', seed: 132 }, 1.03);
    rightTrack.position.set(3.2, -0.24, -0.4);
    g.add(rightTrack);

    // Dashed glowing warning silhouettes floating over the gap
    const ghosts = [];
    for (let i = 0; i < 3; i++) {
      const gh = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.9, 0.16),
        new THREE.MeshBasicMaterial({
          color: i === 1 ? PALETTE.gold : PALETTE.blue,
          transparent: true,
          opacity: 0.35,
          wireframe: true,
        })
      );
      gh.position.set(0.35 + i * 0.42, 1.7 + (i % 2) * 0.45, -1.2 - i * 0.25);
      gh.userData = { baseY: gh.position.y, phase: i * 1.4 };
      g.add(gh);
      ghosts.push(gh);
    }

    // Blinking amber beacon cone on edge of left track
    const beacon = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.72, 14),
      new THREE.MeshBasicMaterial({ color: PALETTE.gold })
    );
    beacon.position.set(-0.92, 0.36, 0.22);
    addInkOutline(beacon, 1.08, true);
    g.add(beacon);

    const warnGlow = createGlowSprite('#FFB347', 256, 0.55);
    warnGlow.scale.set(3.2, 3.2, 1);
    warnGlow.position.set(-0.92, 0.65, 0.25);
    g.add(warnGlow);

    scenes.problem = { group: g, ghosts, beacon, warnGlow };
  }

  // ── SCENE 6: COMEDY (Golden Pedestal + Giant "GENERATE" Button) ────────────
  {
    const g = new THREE.Group();
    g.name = 'scene_comedy';
    g.add(makeFloor(0, '#FFB347', 32));

    const pedestal = makeBox(1.55, 1.15, 1.35, '#1E293B', { accentHex: '#FFB347', seed: 141 }, 1.04);
    pedestal.position.set(1.15, 0.575, -0.35);
    g.add(pedestal);

    const btnGeo = new THREE.CylinderGeometry(0.56, 0.64, 0.34, 24);
    const btnMat = createPaintedMaterial('#FFB347', {
      accentHex: '#FFF8E8',
      seed: 142,
      emissive: 0x663800,
      emissiveIntensity: 0.35,
    });
    const button = new THREE.Mesh(btnGeo, btnMat);
    button.position.set(1.15, 1.32, -0.35);
    addInkOutline(button, 1.06, true);
    g.add(button);

    // Floating crisp label sign behind button
    const signTex = createCardTexture({
      width: 520,
      height: 170,
      bg: '#FFB347',
      accent: '#FFF8E8',
      title: 'GENERATE!',
      titleSize: 76,
      borderWidth: 16,
    });
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 0.7),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(1.15, 2.45, -1.2);
    g.add(sign);

    // Shiny flying golden card that rockets up when button is slammed
    const rocketCard = makeBox(1.65, 2.1, 0.14, '#FFB347', { seed: 148 }, 1.045);
    const frontTex = createCardTexture({
      width: 440,
      height: 560,
      bg: '#FFB347',
      accent: '#FFF8E8',
      title: '100%\nSURE',
      subtitle: 'TRUST ME BRO',
      titleSize: 96,
      subtitleSize: 38,
    });
    const rf = new THREE.Mesh(
      new THREE.PlaneGeometry(1.56, 2.0),
      new THREE.MeshBasicMaterial({ map: frontTex })
    );
    rf.position.z = 0.08;
    rocketCard.add(rf);
    rocketCard.position.set(1.15, 1.2, -0.5);
    rocketCard.scale.setScalar(0.01);
    g.add(rocketCard);

    const spotGlow = createGlowSprite('#FFB347', 256, 0.56);
    spotGlow.scale.set(6.5, 6.5, 1);
    spotGlow.position.set(0.4, 2.8, -1.8);
    g.add(spotGlow);

    scenes.comedy = { group: g, button, sign, rocketCard, spotGlow };
  }

  // ── SCENE 7: PROOF (Hero Card Flip: "100% SURE" → BLANK!) ──────────────────
  {
    const g = new THREE.Group();
    g.name = 'scene_proof';
    g.add(makeFloor(0, '#3882F6', 32));

    const flipCard = new THREE.Group();
    const body = makeBox(2.25, 2.95, 0.16, '#FFF8E8', { seed: 155 }, 1.04);
    flipCard.add(body);

    const frontTex = createCardTexture({
      width: 512,
      height: 672,
      bg: '#FFB347',
      accent: '#FFF8E8',
      title: '100%\nSURE',
      subtitle: 'EXPERT TONE',
      titleSize: 118,
      subtitleSize: 44,
    });
    const front = new THREE.Mesh(
      new THREE.PlaneGeometry(2.14, 2.82),
      new THREE.MeshBasicMaterial({ map: frontTex })
    );
    front.position.z = 0.09;
    flipCard.add(front);

    const backTex = createCardTexture({
      width: 512,
      height: 672,
      bg: '#FFFFFF',
      accent: '#E2E8F0',
      title: '?',
      subtitle: '(no fact here)',
      titleSize: 140,
      titleColor: '#94A3B8',
      subtitleColor: '#64748B',
      subtitleSize: 40,
    });
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(2.14, 2.82),
      new THREE.MeshBasicMaterial({ map: backTex })
    );
    back.position.z = -0.09;
    back.rotation.y = Math.PI;
    flipCard.add(back);

    flipCard.position.set(0.62, 2.38, -0.35);
    g.add(flipCard);

    const coolGlow = createGlowSprite('#3882F6', 256, 0.45);
    coolGlow.scale.set(6.8, 6.8, 1);
    coolGlow.position.set(0.3, 2.4, -2.5);
    g.add(coolGlow);

    scenes.proof = { group: g, flipCard, coolGlow };
  }

  // ── SCENE 8: TAKEAWAY (Warm Creator Desk + Green Verify Shield) ────────────
  {
    const g = new THREE.Group();
    g.name = 'scene_takeaway';
    g.add(makeFloor(0, '#22C55E', 32));

    // Clean warm wooden/cream desk
    const desk = makeBox(4.8, 0.28, 1.9, '#FFF8E8', { accentHex: '#FFB347', seed: 161 }, 1.03);
    desk.position.set(0.2, 0.95, -1.25);
    g.add(desk);

    // Desk legs
    for (const lx of [-1.9, 2.3]) {
      const leg = makeBox(0.22, 0.95, 0.22, '#334155', { seed: 162 }, 1.05);
      leg.position.set(lx, 0.475, -1.25);
      g.add(leg);
    }

    // Warm golden desk lamp
    const lampBase = makeBox(0.48, 0.14, 0.48, '#334155', { seed: 165 }, 1.06);
    lampBase.position.set(-1.35, 1.16, -1.35);
    g.add(lampBase);
    const lampStem = makeBox(0.09, 0.95, 0.09, '#334155', { seed: 166 }, 1.08);
    lampStem.position.set(-1.35, 1.68, -1.35);
    g.add(lampStem);
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.44, 16),
      new THREE.MeshBasicMaterial({ color: PALETTE.gold })
    );
    lampShade.position.set(-1.12, 2.12, -1.25);
    lampShade.rotation.z = -0.35;
    addInkOutline(lampShade, 1.07, true);
    g.add(lampShade);

    // Floating Green Verified Check Shield
    const shieldGroup = new THREE.Group();
    const sBox = makeBox(1.55, 1.55, 0.24, '#22C55E', { seed: 170 }, 1.05);
    shieldGroup.add(sBox);
    const shieldTex = createCheckShieldTexture();
    const sFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 1.42),
      new THREE.MeshBasicMaterial({ map: shieldTex })
    );
    sFace.position.z = 0.13;
    shieldGroup.add(sFace);
    shieldGroup.position.set(1.05, 2.55, -1.05);
    g.add(shieldGroup);

    const greenGlow = createGlowSprite('#22C55E', 256, 0.5);
    greenGlow.scale.set(5.2, 5.2, 1);
    greenGlow.position.set(1.05, 2.55, -1.8);
    g.add(greenGlow);

    const warmGlow = createGlowSprite('#FFB347', 256, 0.45);
    warmGlow.scale.set(4.5, 4.5, 1);
    warmGlow.position.set(-1.1, 2.2, -1.6);
    g.add(warmGlow);

    scenes.takeaway = { group: g, shieldGroup, greenGlow, warmGlow };
  }

  // ── SCENE 9: OUTRO (Rajat Builds Hero Stage) ───────────────────────────────
  {
    const g = new THREE.Group();
    g.name = 'scene_outro';
    g.add(makeFloor(0, '#3882F6', 32));

    const badgeCard = makeBox(4.3, 1.6, 0.28, '#0F172A', { accentHex: '#FFB347', seed: 181 }, 1.03);
    badgeCard.position.set(0, 3.35, -2.1);
    g.add(badgeCard);

    const logoTex = createCardTexture({
      width: 960,
      height: 360,
      bg: '#0F172A',
      border: '#FFB347',
      borderWidth: 20,
      accent: '#3882F6',
      title: 'RAJAT BUILDS',
      subtitle: 'Make Technology Interesting',
      titleSize: 108,
      titleColor: '#FFF8E8',
      subtitleSize: 44,
      subtitleColor: '#FFB347',
    });
    const logoFace = new THREE.Mesh(
      new THREE.PlaneGeometry(4.12, 1.44),
      new THREE.MeshBasicMaterial({ map: logoTex })
    );
    logoFace.position.z = 0.155;
    badgeCard.add(logoFace);

    const goldGlow = createGlowSprite('#FFB347', 256, 0.5);
    goldGlow.scale.set(7.5, 7.5, 1);
    goldGlow.position.set(1.8, 3.0, -3.1);
    g.add(goldGlow);

    const blueGlow = createGlowSprite('#3882F6', 256, 0.5);
    blueGlow.scale.set(7.5, 7.5, 1);
    blueGlow.position.set(-1.8, 3.0, -3.1);
    g.add(blueGlow);

    const particles = makeBackdropParticles(22, PALETTE.gold, 9);
    g.add(particles);

    scenes.outro = { group: g, badgeCard, particles };
  }

  return scenes;
}
