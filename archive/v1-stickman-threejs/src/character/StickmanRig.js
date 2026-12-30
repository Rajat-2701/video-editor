import * as THREE from 'three';
import { PALETTE } from '../palette.js';

/**
 * Rajat Builds — Signature 2D-in-3D StickmanRig.
 *
 * Proportions (locked across every scene):
 *   - Total standing height: ~2.65 units (feet at y = 0)
 *   - Oversized rounded white head: radius 0.48
 *   - Bold #151515 ink outline around head, torso, and noodle limbs
 *   - 6 expressions: neutral, curious, confused, excited, overwhelmed, confident
 *   - Deterministic blinking & squash-and-stretch
 */
export class StickmanRig {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'StickmanRig';

    this.bodyPivot = new THREE.Group();
    this.bodyPivot.position.set(0, 0, 0);
    this.root.add(this.bodyPivot);

    this.whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.inkMat = new THREE.MeshBasicMaterial({
      color: PALETTE.ink,
      side: THREE.BackSide,
    });
    this.inkSolidMat = new THREE.MeshBasicMaterial({ color: PALETTE.ink });

    // Torso (slim rounded vertical capsule from hip y=0.95 to shoulder y=1.78)
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.96, 0);
    this.bodyPivot.add(this.torsoGroup);

    const torsoGeo = new THREE.CapsuleGeometry(0.115, 0.62, 10, 18);
    this.torsoMesh = new THREE.Mesh(torsoGeo, this.whiteMat);
    this.torsoMesh.position.y = 0.42;
    this.torsoMesh.castShadow = true;
    const torsoOutline = new THREE.Mesh(torsoGeo, this.inkMat);
    torsoOutline.scale.set(1.28, 1.07, 1.28);
    this.torsoMesh.add(torsoOutline);
    this.torsoGroup.add(this.torsoMesh);

    // Subtle neck collar
    const neckGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.14, 12);
    this.neckMesh = new THREE.Mesh(neckGeo, this.whiteMat);
    this.neckMesh.position.y = 0.86;
    const neckOutline = new THREE.Mesh(neckGeo, this.inkMat);
    neckOutline.scale.set(1.32, 1.04, 1.32);
    this.neckMesh.add(neckOutline);
    this.torsoGroup.add(this.neckMesh);

    // Oversized rounded white head
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.38, 0); // relative to torsoGroup -> y ~2.34 world
    this.torsoGroup.add(this.headGroup);

    const headGeo = new THREE.SphereGeometry(0.49, 28, 22);
    headGeo.scale(1.04, 0.98, 0.92);
    this.headMesh = new THREE.Mesh(headGeo, this.whiteMat);
    this.headMesh.castShadow = true;
    const headOutline = new THREE.Mesh(headGeo, this.inkMat);
    headOutline.scale.set(1.085, 1.085, 1.085);
    this.headMesh.add(headOutline);
    this.headGroup.add(this.headMesh);

    // Expressive face canvas plane slightly in front of head sphere
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = 256;
    this.faceCanvas.height = 256;
    this.faceCtx = this.faceCanvas.getContext('2d');
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    const faceMat = new THREE.MeshBasicMaterial({
      map: this.faceTex,
      transparent: true,
      depthWrite: false,
    });
    const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.72), faceMat);
    facePlane.position.set(0, -0.01, 0.458);
    this.headGroup.add(facePlane);

    // Hand prop mount (right hand)
    this.propMount = new THREE.Group();
    this.torsoGroup.add(this.propMount);

    // Flexible noodle limbs (2-segment capsules with spherical joints for clean bends)
    this.leftArm = this._createLimb(0.44, 0.40, 0.068);
    this.rightArm = this._createLimb(0.44, 0.40, 0.068);
    this.leftLeg = this._createLimb(0.48, 0.46, 0.075);
    this.rightLeg = this._createLimb(0.48, 0.46, 0.075);

    this.leftArm.root.position.set(-0.14, 0.76, 0);
    this.rightArm.root.position.set(0.14, 0.76, 0);
    this.leftLeg.root.position.set(-0.11, 0.94, 0);
    this.rightLeg.root.position.set(0.11, 0.94, 0);

    this.torsoGroup.add(this.leftArm.root, this.rightArm.root);
    this.bodyPivot.add(this.leftLeg.root, this.rightLeg.root);

    // Soft grounded ink contact shadow disc
    const shadowGeo = new THREE.CircleGeometry(0.46, 24);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: PALETTE.ink,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.012;
    this.root.add(this.contactShadow);

    this._lastFaceKey = '';
    this.reset();
  }

  _createLimb(upperLen, lowerLen, radius) {
    const root = new THREE.Group();
    const upperGeo = new THREE.CapsuleGeometry(radius, upperLen, 8, 12);
    const upperMesh = new THREE.Mesh(upperGeo, this.whiteMat);
    upperMesh.position.y = -upperLen * 0.5;
    upperMesh.castShadow = true;
    const uOut = new THREE.Mesh(upperGeo, this.inkMat);
    uOut.scale.set(1.42, 1.12, 1.42);
    upperMesh.add(uOut);
    root.add(upperMesh);

    const elbow = new THREE.Group();
    elbow.position.y = -upperLen - radius * 0.4;
    root.add(elbow);

    const lowerGeo = new THREE.CapsuleGeometry(radius * 0.96, lowerLen, 8, 12);
    const lowerMesh = new THREE.Mesh(lowerGeo, this.whiteMat);
    lowerMesh.position.y = -lowerLen * 0.5;
    lowerMesh.castShadow = true;
    const lOut = new THREE.Mesh(lowerGeo, this.inkMat);
    lOut.scale.set(1.42, 1.12, 1.42);
    lowerMesh.add(lOut);
    elbow.add(lowerMesh);

    // Round comic mitten / foot tip
    const tipGeo = new THREE.SphereGeometry(radius * 1.32, 12, 10);
    const tipMesh = new THREE.Mesh(tipGeo, this.whiteMat);
    tipMesh.position.y = -lowerLen - radius * 0.35;
    const tOut = new THREE.Mesh(tipGeo, this.inkMat);
    tOut.scale.setScalar(1.36);
    tipMesh.add(tOut);
    elbow.add(tipMesh);

    return { root, elbow, tip: tipMesh };
  }

  _drawFace(expression, blink) {
    const key = `${expression}:${blink ? 1 : 0}`;
    if (key === this._lastFaceKey) return;
    this._lastFaceKey = key;

    const ctx = this.faceCtx;
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = PALETTE.inkHex;
    ctx.fillStyle = PALETTE.inkHex;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const eyeY = 114;
    const lx = 88;
    const rx = 168;

    // Eyes
    if (blink) {
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(lx - 18, eyeY);
      ctx.lineTo(lx + 18, eyeY);
      ctx.moveTo(rx - 18, eyeY);
      ctx.lineTo(rx + 18, eyeY);
      ctx.stroke();
    } else if (expression === 'excited') {
      ctx.beginPath();
      ctx.arc(lx, eyeY - 2, 15, 0, Math.PI * 2);
      ctx.arc(rx, eyeY - 2, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(lx - 5, eyeY - 7, 5, 0, Math.PI * 2);
      ctx.arc(rx - 5, eyeY - 7, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.inkHex;
    } else if (expression === 'overwhelmed') {
      ctx.lineWidth = 8;
      // Spiral/dizzy X-ish eyes
      for (const ex of [lx, rx]) {
        ctx.beginPath();
        ctx.moveTo(ex - 14, eyeY - 12);
        ctx.lineTo(ex + 14, eyeY + 12);
        ctx.moveTo(ex + 14, eyeY - 12);
        ctx.lineTo(ex - 14, eyeY + 12);
        ctx.stroke();
      }
    } else if (expression === 'confused') {
      ctx.beginPath();
      ctx.ellipse(lx, eyeY, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(rx, eyeY - 4, 13, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (expression === 'confident') {
      ctx.beginPath();
      ctx.ellipse(lx, eyeY + 2, 12, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(rx, eyeY + 2, 12, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // neutral / curious
      ctx.beginPath();
      ctx.ellipse(lx, eyeY, 11, expression === 'curious' ? 14 : 12, 0, 0, Math.PI * 2);
      ctx.ellipse(rx, eyeY, 11, expression === 'curious' ? 14 : 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyebrows
    ctx.lineWidth = 9;
    if (expression === 'confused') {
      ctx.beginPath();
      ctx.moveTo(lx - 20, eyeY - 26);
      ctx.lineTo(lx + 16, eyeY - 34);
      ctx.moveTo(rx - 18, eyeY - 38);
      ctx.lineTo(rx + 20, eyeY - 24);
      ctx.stroke();
    } else if (expression === 'curious') {
      ctx.beginPath();
      ctx.moveTo(lx - 18, eyeY - 30);
      ctx.lineTo(lx + 16, eyeY - 34);
      ctx.moveTo(rx - 18, eyeY - 42);
      ctx.quadraticCurveTo(rx, eyeY - 50, rx + 18, eyeY - 38);
      ctx.stroke();
    } else if (expression === 'confident') {
      ctx.beginPath();
      ctx.moveTo(lx - 18, eyeY - 26);
      ctx.lineTo(lx + 18, eyeY - 22);
      ctx.moveTo(rx - 18, eyeY - 22);
      ctx.lineTo(rx + 18, eyeY - 26);
      ctx.stroke();
    } else if (expression === 'overwhelmed') {
      ctx.beginPath();
      ctx.moveTo(lx - 18, eyeY - 36);
      ctx.lineTo(lx + 16, eyeY - 26);
      ctx.moveTo(rx - 16, eyeY - 26);
      ctx.lineTo(rx + 18, eyeY - 36);
      ctx.stroke();
    } else if (expression === 'excited') {
      ctx.beginPath();
      ctx.moveTo(lx - 18, eyeY - 34);
      ctx.quadraticCurveTo(lx, eyeY - 46, lx + 18, eyeY - 34);
      ctx.moveTo(rx - 18, eyeY - 34);
      ctx.quadraticCurveTo(rx, eyeY - 46, rx + 18, eyeY - 34);
      ctx.stroke();
    }

    // Mouth
    ctx.lineWidth = 9;
    const my = 166;
    if (expression === 'excited') {
      ctx.beginPath();
      ctx.arc(128, my - 4, 28, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.closePath();
      ctx.fill();
    } else if (expression === 'confident') {
      ctx.beginPath();
      ctx.moveTo(100, my);
      ctx.quadraticCurveTo(132, my + 20, 162, my - 8);
      ctx.stroke();
    } else if (expression === 'confused') {
      ctx.beginPath();
      ctx.moveTo(104, my + 6);
      ctx.quadraticCurveTo(120, my - 8, 134, my + 6);
      ctx.quadraticCurveTo(146, my + 16, 156, my);
      ctx.stroke();
    } else if (expression === 'curious') {
      ctx.beginPath();
      ctx.ellipse(128, my + 2, 11, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (expression === 'overwhelmed') {
      ctx.beginPath();
      ctx.ellipse(128, my + 4, 18, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // deadpan neutral line
      ctx.beginPath();
      ctx.moveTo(104, my + 2);
      ctx.lineTo(152, my + 2);
      ctx.stroke();
    }

    this.faceTex.needsUpdate = true;
  }

  reset() {
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.root.scale.setScalar(1);
    this.bodyPivot.position.set(0, 0, 0);
    this.bodyPivot.scale.set(1, 1, 1);
    this.torsoGroup.rotation.set(0, 0, 0);
    this.headGroup.rotation.set(0, 0, 0);
    this.leftArm.root.rotation.set(0, 0, -0.18);
    this.leftArm.elbow.rotation.set(-0.15, 0, 0);
    this.rightArm.root.rotation.set(0, 0, 0.18);
    this.rightArm.elbow.rotation.set(-0.15, 0, 0);
    this.leftLeg.root.rotation.set(0, 0, -0.05);
    this.leftLeg.elbow.rotation.set(0, 0, 0);
    this.rightLeg.root.rotation.set(0, 0, 0.05);
    this.rightLeg.elbow.rotation.set(0, 0, 0);
    this._drawFace('neutral', false);
  }

  /**
   * Deterministic pose setter called every frame with exact timeline state.
   */
  setPose({
    t = 0,
    expression = 'neutral',
    position = [0, 0, 0],
    rotationY = 0,
    torsoLeanX = 0,
    torsoLeanZ = 0,
    headTiltZ = 0,
    headYawY = 0,
    headPitchX = 0,
    leftArm = [-0.15, 0, -0.22, -0.25],
    rightArm = [-0.15, 0, 0.22, -0.25],
    leftLeg = [0, 0, -0.05, 0.05],
    rightLeg = [0, 0, 0.05, 0.05],
    bounceY = 0,
    squash = 1.0,
    forceBlink = false,
  }) {
    const breath = Math.sin(t * 2.2) * 0.015;
    // Deterministic blink every ~3.4 seconds lasting 0.13s
    const cycle = t % 3.4;
    const blink = forceBlink || (cycle > 3.16 && cycle < 3.29);

    this.root.position.set(position[0], position[1], position[2]);
    this.root.rotation.set(0, rotationY, 0);

    const sxz = 1 / Math.sqrt(Math.max(0.7, squash));
    this.bodyPivot.scale.set(sxz, squash, sxz);
    this.bodyPivot.position.y = bounceY + breath;

    this.torsoGroup.rotation.set(torsoLeanX, 0, torsoLeanZ);
    this.headGroup.rotation.set(
      headPitchX + Math.sin(t * 1.9) * 0.02,
      headYawY,
      headTiltZ
    );

    this.leftArm.root.rotation.set(leftArm[0], leftArm[1], leftArm[2]);
    this.leftArm.elbow.rotation.set(leftArm[3], 0, 0);
    this.rightArm.root.rotation.set(rightArm[0], rightArm[1], rightArm[2]);
    this.rightArm.elbow.rotation.set(rightArm[3], 0, 0);

    this.leftLeg.root.rotation.set(leftLeg[0], leftLeg[1], leftLeg[2]);
    this.leftLeg.elbow.rotation.set(leftLeg[3], 0, 0);
    this.rightLeg.root.rotation.set(rightLeg[0], rightLeg[1], rightLeg[2]);
    this.rightLeg.elbow.rotation.set(rightLeg[3], 0, 0);

    // Subtle grounded shadow scaling with height
    const shadowScale = Math.max(0.55, 1.0 - bounceY * 0.25);
    this.contactShadow.scale.setScalar(shadowScale);
    this.contactShadow.position.y = 0.012 - position[1] * 0.001;

    this._drawFace(expression, blink);
  }
}
