import * as THREE from 'three';

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutBack(t) {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/**
 * Deterministic DirectorTimeline for Rajat Builds.
 * Every timestamp `t` yields the exact same scene, camera, lighting, prop,
 * character pose, and caption state (forward or reverse seeking).
 */
export class DirectorTimeline {
  constructor({ sceneRoot, camera, stickman, scenes, lights, captions, timings }) {
    this.sceneRoot = sceneRoot;
    this.camera = camera;
    this.stickman = stickman;
    this.scenes = scenes;
    this.lights = lights;
    this.captions = captions;
    this.timings = timings;
    this.duration = timings.totalDuration || 58.5;
    this.activeSceneId = null;
    this.lookTarget = new THREE.Vector3(0, 1.8, 0);
  }

  _setCamera(pos, target, fov = 42, rollDeg = 0) {
    this.camera.position.set(pos[0], pos[1], pos[2]);
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.lookTarget.set(target[0], target[1], target[2]);
    this.camera.lookAt(this.lookTarget);
    if (rollDeg !== 0) {
      this.camera.rotateZ((rollDeg * Math.PI) / 180);
    }
  }

  _showOnly(sceneId) {
    this.activeSceneId = sceneId;
    for (const [id, s] of Object.entries(this.scenes)) {
      s.group.visible = id === sceneId;
    }
  }

  _animateParticles(particles, t) {
    if (!particles) return;
    particles.children.forEach((m) => {
      const { baseY, phase, speed } = m.userData;
      m.position.y = baseY + Math.sin(t * speed + phase) * 0.25;
      m.rotation.y = t * 0.7 + phase;
      m.rotation.x = t * 0.4 + phase;
    });
  }

  seek(rawT) {
    const t = Math.max(0, Math.min(this.duration, rawT));
    const list = this.timings.scenes || [];
    const sceneMeta =
      list.find((s) => t >= s.start && t < s.end) || list[list.length - 1];

    if (!sceneMeta) return;
    const id = sceneMeta.id;
    const localT = t - sceneMeta.start;
    const dur = Math.max(0.01, sceneMeta.end - sceneMeta.start);
    const p = clamp01(localT / dur);

    this._showOnly(id);
    this.stickman.reset();

    // Default warm-vs-cool lighting balance
    this.lights.key.color.setHex(0xffd08a);
    this.lights.key.intensity = 1.65;
    this.lights.rim.color.setHex(0x3882f6);
    this.lights.rim.intensity = 1.45;
    this.lights.hemi.intensity = 0.72;

    switch (id) {
      case 'hook': {
        const s = this.scenes.hook;
        s.monolith.position.set(0.65, 2.75 + Math.sin(t * 1.6) * 0.1, -2.6);
        s.monolith.rotation.y = -0.14 + Math.sin(p * Math.PI) * 0.12;
        s.ring.rotation.z = t * 0.35;
        this._animateParticles(s.particles, t);

        // Slight squash on second sentence ("pata")
        const shrug = easeOutBack(clamp01((p - 0.18) / 0.25));
        const blink = p > 0.78 && p < 0.82;
        this.stickman.setPose({
          t,
          expression: p < 0.5 ? 'confused' : 'neutral',
          position: [-0.88, 0, 0.25],
          rotationY: 0.2,
          headTiltZ: lerp(0.08, -0.14, shrug),
          leftArm: [-0.25, 0, lerp(-0.2, -0.95, shrug), -0.95 * shrug],
          rightArm: [-0.25, 0, lerp(0.2, 0.95, shrug), -0.95 * shrug],
          bounceY: Math.sin(p * Math.PI) * 0.04,
          squash: p > 0.72 && p < 0.88 ? 0.94 : 1.0,
          forceBlink: blink,
        });

        this._setCamera(
          [lerp(-0.25, 0.08, easeInOutCubic(p)), lerp(2.35, 2.22, p), lerp(10.6, 9.2, easeInOutCubic(p))],
          [-0.05, 1.95, -0.7],
          43,
          lerp(-2.5, -0.8, p)
        );
        break;
      }

      case 'setup': {
        const s = this.scenes.setup;
        this.lights.key.color.setHex(0xfff1d6);
        this.lights.key.intensity = 1.4;
        this.lights.rim.color.setHex(0x3882f6);
        this.lights.rim.intensity = 1.85;

        const xPop = easeOutBack(clamp01((p - 0.38) / 0.18));
        s.xGroup.scale.setScalar(Math.max(0.001, xPop));
        s.searchCard.position.set(0.62, 2.75 + Math.sin(t * 1.8) * 0.08, -1.65);
        s.searchCard.rotation.y = lerp(-0.18, 0.06, easeInOutCubic(p));

        const waveNo = p > 0.42 ? Math.sin((p - 0.42) * 18) * 0.38 : 0;
        this.stickman.setPose({
          t,
          expression: p < 0.45 ? 'curious' : 'neutral',
          position: [-1.05, 0, 0.25],
          rotationY: 0.32,
          headYawY: 0.22 + waveNo * 0.42,
          headTiltZ: -0.06,
          rightArm: [-0.95, 0.15, 0.25, -0.55 + Math.sin(t * 4) * 0.12],
          leftArm: [-0.15, 0, -0.24, -0.3],
        });

        this._setCamera(
          [lerp(-0.9, 0.45, easeInOutCubic(p)), 2.35, lerp(11.6, 10.6, p)],
          [0.0, 1.95, -0.8],
          44,
          0
        );
        break;
      }

      case 'mechanism': {
        const s = this.scenes.mechanism;
        const slide = easeInOutCubic(clamp01(p / 0.7));
        s.tokenBlocks.forEach((b, i) => {
          b.position.x = -2.4 + i * 1.38 + slide * 0.25;
        });

        s.bars.forEach((bar, i) => {
          const h = bar.userData.targetH * (0.45 + 0.55 * easeOutCubic(clamp01((p - i * 0.08) / 0.35)));
          const pulse = i === 0 ? 1 + Math.sin(t * 5) * 0.05 : 1;
          bar.scale.y = Math.max(0.1, (h / bar.userData.targetH) * pulse);
          bar.position.y = bar.userData.baseY + (h * pulse) / 2;
        });

        const drop = easeOutBack(clamp01((p - 0.56) / 0.26));
        s.winToken.position.y = lerp(4.1, 1.28, drop);
        s.winToken.position.x = 1.85;
        s.winToken.rotation.z = (1 - drop) * 0.22;

        this.stickman.setPose({
          t,
          expression: p < 0.55 ? 'curious' : 'excited',
          position: [-1.45, 0, 0.75],
          rotationY: 0.42,
          headTiltZ: -0.08,
          rightArm: [-0.85, -0.25, 0.85, -0.35],
          leftArm: [-0.15, 0, -0.28, -0.3],
          bounceY: drop > 0.8 ? Math.sin(drop * Math.PI * 2) * 0.08 : 0,
        });

        this._setCamera(
          [lerp(-0.9, 0.55, easeInOutCubic(p)), lerp(2.85, 2.5, p), lerp(12.8, 11.4, p)],
          [0.15, 1.85, -1.2],
          46,
          0
        );
        break;
      }

      case 'analogy': {
        const s = this.scenes.analogy;
        this.lights.key.color.setHex(0xffb347);
        this.lights.key.intensity = 2.0;

        s.sugStrips.forEach((st, i) => {
          const reveal = easeOutBack(clamp01((p - i * 0.14) / 0.3));
          st.scale.setScalar(Math.max(0.01, reveal));
          st.position.y = 2.6 + i * 1.85 + Math.sin(t * 2 + i) * 0.06;
        });

        this.stickman.setPose({
          t,
          expression: 'excited',
          position: [0, 0, 1.25],
          headPitchX: -0.42,
          torsoLeanX: -0.14,
          leftArm: [-0.45, 0, -1.25, -0.35],
          rightArm: [-0.45, 0, 1.25, -0.35],
          bounceY: Math.abs(Math.sin(p * Math.PI * 2)) * 0.08,
        });

        // Dramatic low-angle tilt-up emphasizing towering scale
        this._setCamera(
          [lerp(0.4, -0.25, p), lerp(1.35, 2.35, easeInOutCubic(p)), lerp(9.4, 11.2, easeInOutCubic(p))],
          [0, lerp(2.4, 4.1, easeInOutCubic(p)), -2.1],
          48,
          lerp(2, -1.2, p)
        );
        break;
      }

      case 'problem': {
        const s = this.scenes.problem;
        this.lights.key.color.setHex(0xffc97a);
        this.lights.key.intensity = 1.25;
        this.lights.rim.color.setHex(0x3882f6);
        this.lights.rim.intensity = 1.75;

        const blinkGlow = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 8.5));
        s.warnGlow.material.opacity = blinkGlow;
        s.ghosts.forEach((gh) => {
          gh.position.y = gh.userData.baseY + Math.sin(t * 2.2 + gh.userData.phase) * 0.16;
          gh.rotation.y = t * 0.8 + gh.userData.phase;
        });

        this.stickman.setPose({
          t,
          expression: 'confused',
          position: [-1.45, 0, -0.2],
          rotationY: 0.42,
          torsoLeanX: 0.22,
          headPitchX: 0.28,
          headTiltZ: 0.16,
          rightArm: [-1.55, 0, 0.35, -1.15], // scratching oversized head
          leftArm: [-0.2, 0, -0.35, -0.25],
        });

        this._setCamera(
          [lerp(-0.4, 0.35, easeInOutCubic(p)), lerp(2.55, 2.25, p), lerp(11.6, 10.2, easeInOutCubic(p))],
          [0.0, 1.45, -0.5],
          44,
          lerp(2.5, 4.0, p)
        );
        break;
      }

      case 'comedy': {
        const s = this.scenes.comedy;
        this.lights.key.color.setHex(0xffb347);
        this.lights.key.intensity = 2.15;

        // Deadpan pause, then slam button at p=0.46!
        const pressP = clamp01((p - 0.42) / 0.10);
        const releaseP = clamp01((p - 0.56) / 0.14);
        const btnDip = pressP * (1 - releaseP * 0.75);
        s.button.position.y = 1.32 - btnDip * 0.16;

        const rocketP = easeOutBack(clamp01((p - 0.50) / 0.24));
        s.rocketCard.scale.setScalar(Math.max(0.01, rocketP * 0.86));
        s.rocketCard.position.set(1.15, lerp(1.4, 3.35, rocketP), lerp(-0.5, -0.25, rocketP));
        s.rocketCard.rotation.z = lerp(-0.2, 0.06, rocketP);
        // Gently fade/recede the GENERATE! sign once card launches so they never clash
        s.sign.visible = p < 0.54;

        const armSlam = p < 0.36 ? 0 : pressP * (1 - releaseP * 0.4);
        const smug = p > 0.56;
        this.stickman.setPose({
          t,
          expression: smug ? 'confident' : 'neutral',
          position: [-0.82, 0, -0.05],
          rotationY: 0.42,
          torsoLeanZ: smug ? -0.05 : armSlam * -0.18,
          rightArm: [lerp(-0.25, -1.35, armSlam), -0.12, lerp(0.24, 0.48, armSlam), lerp(-0.25, -0.18, armSlam)],
          leftArm: smug ? [-0.35, 0, -0.65, -1.05] : [-0.12, 0, -0.22, -0.25],
          headTiltZ: smug ? -0.08 : 0.03,
          squash: pressP > 0.2 && pressP < 0.9 ? 0.92 : 1.0,
          forceBlink: p > 0.18 && p < 0.23,
        });

        // Quick comedic zoom on button slam, then pull back to reveal shiny card
        const zoomIn = p > 0.4 && p < 0.58 ? 1.0 : 0.0;
        this._setCamera(
          [lerp(0.2, 0.1, p), lerp(2.3, 2.25, p), lerp(10.0, 9.0, p) - zoomIn * 0.95],
          [0.2, lerp(1.85, 2.15, rocketP), -0.45],
          43,
          smug ? -1.8 : 0
        );
        break;
      }

      case 'proof': {
        const s = this.scenes.proof;
        // Flip the card cleanly from gold "100% SURE" → blank "?"
        const flipP = easeInOutCubic(clamp01((p - 0.34) / 0.22));
        s.flipCard.rotation.y = flipP * Math.PI;
        s.flipCard.position.set(0.75, 2.5 + Math.sin(t * 1.5) * 0.06, -0.45);
        s.flipCard.scale.setScalar(0.86);

        // Warm gold drains away to cool blue after flip
        this.lights.key.intensity = lerp(1.9, 1.05, flipP);
        this.lights.rim.intensity = lerp(1.2, 2.1, flipP);

        const blankStare = p > 0.54;
        this.stickman.setPose({
          t,
          expression: blankStare ? 'confused' : 'excited',
          position: [-1.05, 0, 0.25],
          rotationY: 0.24,
          headYawY: blankStare ? 0.0 : 0.28, // stares straight deadpan at viewer!
          headTiltZ: blankStare ? 0.0 : -0.1,
          rightArm: [-0.95, 0, 0.35, -0.55],
          leftArm: [-0.12, 0, -0.22, -0.2],
          forceBlink: p > 0.72 && p < 0.76,
        });

        this._setCamera(
          [lerp(0.05, -0.05, easeInOutCubic(p)), lerp(2.35, 2.28, p), lerp(10.6, 9.2, easeInOutCubic(p))],
          [-0.08, 2.05, -0.35],
          43,
          0
        );
        break;
      }

      case 'takeaway': {
        const s = this.scenes.takeaway;
        this.lights.key.color.setHex(0xffe0a8);
        this.lights.key.intensity = 1.9;
        this.lights.rim.color.setHex(0x22c55e);
        this.lights.rim.intensity = 1.5;

        const shieldPop = easeOutBack(clamp01(p / 0.28));
        s.shieldGroup.scale.setScalar(Math.max(0.01, shieldPop));
        s.shieldGroup.position.set(1.02, 2.58 + Math.sin(t * 2.1) * 0.08, -1.05);
        s.shieldGroup.rotation.y = Math.sin(t * 1.1) * 0.14;

        this.stickman.setPose({
          t,
          expression: 'confident',
          position: [-0.98, 0, 0.2],
          rotationY: 0.22,
          headTiltZ: -0.06,
          rightArm: [-0.95, -0.18, 0.75, -0.45],
          leftArm: [-0.18, 0, -0.24, -0.28],
          bounceY: Math.sin(p * Math.PI) * 0.05,
        });

        this._setCamera(
          [lerp(-0.25, 0.15, easeInOutCubic(p)), 2.35, lerp(10.4, 9.4, easeInOutCubic(p))],
          [0.05, 1.95, -0.6],
          43,
          0
        );
        break;
      }

      case 'outro': {
        const s = this.scenes.outro;
        this._animateParticles(s.particles, t);
        const pop = easeOutBack(clamp01(p / 0.24));
        s.badgeCard.scale.setScalar(Math.max(0.01, pop * 0.88));
        s.badgeCard.position.y = 3.55 + Math.sin(t * 1.6) * 0.06;

        const wave = Math.sin(t * 7.5) * 0.32;
        this.stickman.setPose({
          t,
          expression: 'confident',
          position: [0, 0, 0.5],
          headTiltZ: -0.05 + Math.sin(t * 2.4) * 0.04,
          rightArm: [-0.25, 0, 2.25 + wave, -0.45], // friendly wave!
          leftArm: [-0.2, 0, -0.28, -0.25],
          bounceY: Math.abs(Math.sin(t * 3.0)) * 0.05,
        });

        this._setCamera(
          [0, 2.4, lerp(8.6, 9.8, easeInOutCubic(p))],
          [0, 2.25, -0.6],
          44,
          0
        );
        break;
      }

      default:
        break;
    }

    if (this.captions) {
      this.captions.update(t);
    }
  }
}
