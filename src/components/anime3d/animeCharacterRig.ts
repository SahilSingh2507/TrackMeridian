import * as THREE from 'three';
import {
  ANIME_CAST,
  AnimeCharacterId,
  FacialExpression,
  getAnimeFaceTexture,
  getAnimeToonGradient,
} from './animeCast';

export interface AnimeCharacterRig {
  charId: AnimeCharacterId;
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  headMesh: THREE.Mesh;
  hairSecondary: THREE.Group;
  gownHem?: THREE.Mesh;
  capGroup?: THREE.Group;
  capTassel?: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  skinMaterial: THREE.MeshToonMaterial;
  faceMaterial: THREE.MeshToonMaterial;
  currentExprKey: string;
}

export interface AnimePoseInput {
  x?: number;
  y?: number;
  z?: number;
  rotY?: number;
  walkPhase?: number;
  strideAmp?: number;
  seated?: boolean;
  torsoLeanX?: number;
  torsoTwistY?: number;
  headPitch?: number;
  headYaw?: number;
  headTilt?: number;
  leftShoulderX?: number;
  leftShoulderZ?: number;
  leftElbowX?: number;
  rightShoulderX?: number;
  rightShoulderZ?: number;
  rightElbowX?: number;
  expression?: FacialExpression;
  blink?: boolean;
  timeSec?: number;
  capDetached?: boolean;
  tasselSwing?: number;
}

/**
 * Builds an anatomical oval anime head mesh with tapered jawline, soft chin,
 * delicate nose bridge, and forward (+Z, u=0.5) UVs for the high-res face canvas.
 */
function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.138, 42, 34, -Math.PI / 2, Math.PI * 2);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);

    // Classic anime cranial elongation
    v.y *= 1.14;
    v.x *= 0.89;
    v.z *= 0.94;

    // Taper lower jawline smoothly toward a delicate chin
    if (v.y < -0.01) {
      const jawFactor = Math.min(1, (-v.y - 0.01) / 0.145);
      v.x *= 1 - jawFactor * 0.42;
      if (v.z > 0) {
        v.z *= 1 - jawFactor * 0.12;
        // Soft chin tip contour
        if (Math.abs(v.x) < 0.045 && v.y < -0.07) {
          v.z += (1 - Math.abs(v.x) / 0.045) * 0.012 * jawFactor;
        }
      }
    }

    // Gentle cheek fullness just below eyes
    if (v.z > 0.05 && v.y > -0.06 && v.y < 0.01 && Math.abs(v.x) > 0.03) {
      v.z += 0.008;
    }

    // Subtle nose bridge relief along center front
    if (v.z > 0.08 && Math.abs(v.x) < 0.022 && v.y > -0.065 && v.y < 0.0) {
      const noseProfile = Math.cos((v.x / 0.022) * (Math.PI / 2));
      const vertT = 1 - Math.abs(v.y + 0.042) / 0.038;
      if (vertT > 0) {
        v.z += 0.014 * noseProfile * vertT;
      }
    }

    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a tapered, smooth curved anime hair strand geometry along a 3D spline.
 */
function createHairLockGeometry(
  points: [number, number, number][],
  baseRadius: number,
  tipRatio = 0.16,
  tubularSegments = 16,
  radialSegments = 8
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
  );
  const geo = new THREE.TubeGeometry(curve, tubularSegments, baseRadius, radialSegments, false);
  const pos = geo.attributes.position;
  const center = new THREE.Vector3();
  const vert = new THREE.Vector3();
  const ringVerts = radialSegments + 1;

  for (let seg = 0; seg <= tubularSegments; seg++) {
    const t = seg / tubularSegments;
    curve.getPointAt(t, center);
    // Smooth swell near root and graceful anime point at tip
    const scale =
      t < 0.25
        ? 0.82 + (t / 0.25) * 0.24
        : 1.06 * Math.pow(1 - (t - 0.25) / 0.75, 0.75) + tipRatio * t;
    for (let r = 0; r < ringVerts; r++) {
      const idx = seg * ringVerts + r;
      if (idx >= pos.count) continue;
      vert.fromBufferAttribute(pos, idx);
      vert.sub(center);
      // Slightly flatten lock cross-section for ribbon/strand quality
      vert.multiplyScalar(scale);
      vert.z *= 0.72;
      vert.add(center);
      pos.setXYZ(idx, vert.x, vert.y, vert.z);
    }
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted anatomical limb segment (smooth muscular taper rather than bare uniform cylinder).
 */
function createTaperedLimbGeometry(
  topR: number,
  midR: number,
  botR: number,
  length: number,
  radialSegs = 16
): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(topR * 0.7, 0),
    new THREE.Vector2(topR, -length * 0.08),
    new THREE.Vector2(midR, -length * 0.45),
    new THREE.Vector2(botR * 1.04, -length * 0.85),
    new THREE.Vector2(botR, -length),
    new THREE.Vector2(botR * 0.65, -length * 1.02),
  ];
  const geo = new THREE.LatheGeometry(profile, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted pleated black academic graduation gown lower robe.
 */
function createGraduationGownGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.155, 0.295, 0.88, 42, 14, true);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const angle = Math.atan2(v.z, v.x);
    const downT = Math.max(0, 0.44 - v.y) / 0.88; // 0 at chest, 1 at hem
    // Crisp tailored vertical pleats flaring cleanly downward
    const pleat = Math.sin(angle * 16) * (0.005 + downT * 0.014);
    const frontSplit = Math.abs(angle - Math.PI / 2) < 0.14 ? -0.006 : 0;
    const radial = Math.hypot(v.x, v.z) || 1;
    const scale = 1 + (pleat + frontSplit) / radial;
    v.x *= scale;
    v.z *= scale * 0.84; // Subtle torso depth oval
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCapsuleLimbHand(skinMat: THREE.Material): THREE.Group {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 12), skinMat);
  palm.scale.set(0.72, 1.15, 0.56);
  palm.position.y = -0.025;
  palm.castShadow = true;
  hand.add(palm);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.024, 6, 10), skinMat);
  thumb.position.set(0.014, -0.022, 0.016);
  thumb.rotation.z = -0.45;
  hand.add(thumb);

  const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.032, 6, 10), skinMat);
  fingers.scale.set(0.85, 1, 0.52);
  fingers.position.set(0, -0.055, 0.004);
  fingers.rotation.x = 0.16;
  hand.add(fingers);

  return hand;
}

function createMortarboardCap(): { capGroup: THREE.Group; tasselPivot: THREE.Group } {
  const capGroup = new THREE.Group();
  const fabricMat = new THREE.MeshStandardMaterial({
    color: '#171A18',
    roughness: 0.72,
    metalness: 0.05,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#D5BD6C',
    roughness: 0.34,
    metalness: 0.55,
  });

  // Fitted skullcap crown
  const skull = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.142, 0.078, 24), fabricMat);
  skull.scale.set(0.92, 1, 0.98);
  skull.position.y = 0.038;
  skull.castShadow = true;
  capGroup.add(skull);

  // Sharp square mortarboard
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.014, 0.35), fabricMat);
  board.position.y = 0.082;
  board.rotation.y = Math.PI / 4;
  board.castShadow = true;
  capGroup.add(board);

  // Center gold button
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.012, 16), goldMat);
  button.position.y = 0.092;
  capGroup.add(button);

  // Cord across board + articulated hanging tassel
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.18, 8), goldMat);
  cord.rotation.z = Math.PI / 2;
  cord.rotation.y = 0.35;
  cord.position.set(0.08, 0.091, 0.03);
  capGroup.add(cord);

  const tasselPivot = new THREE.Group();
  tasselPivot.position.set(0.165, 0.086, 0.055);
  const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.11, 8), goldMat);
  strand.position.y = -0.055;
  const fringe = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.055, 12), goldMat);
  fringe.position.y = -0.125;
  tasselPivot.add(strand, fringe);
  capGroup.add(tasselPivot);

  return { capGroup, tasselPivot };
}

function buildAnimeHair(
  charId: AnimeCharacterId,
  hairMat: THREE.Material,
  accentMat: THREE.Material
): { headHair: THREE.Group; secondaryHair: THREE.Group } {
  const spec = ANIME_CAST[charId];
  const headHair = new THREE.Group();
  const secondaryHair = new THREE.Group();

  // Inner sculpted scalp volume (covers cranium crown & back seamlessly)
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.146, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  cap.scale.set(0.93, 1.13, 0.99);
  cap.rotation.x = -0.22;
  cap.position.set(0, 0.016, -0.012);
  cap.castShadow = true;
  headHair.add(cap);

  const addLock = (
    target: THREE.Group,
    pts: [number, number, number][],
    r: number,
    tip = 0.14
  ) => {
    const mesh = new THREE.Mesh(createHairLockGeometry(pts, r, tip), hairMat);
    mesh.castShadow = true;
    target.add(mesh);
  };

  if (spec.hairStyle === 'parted') {
    // Aarav: sweeping side-parted front locks & layered crown
    addLock(headHair, [[-0.03, 0.15, 0.02], [-0.075, 0.11, 0.115], [-0.095, 0.03, 0.135]], 0.032);
    addLock(headHair, [[-0.01, 0.155, 0.03], [0.025, 0.105, 0.13], [0.055, 0.02, 0.138]], 0.034);
    addLock(headHair, [[0.03, 0.15, 0.02], [0.088, 0.095, 0.11], [0.118, 0.005, 0.105]], 0.03);
    addLock(headHair, [[-0.08, 0.12, 0.04], [-0.125, 0.05, 0.06], [-0.128, -0.03, 0.03]], 0.025);
    addLock(headHair, [[0.08, 0.12, 0.04], [0.125, 0.05, 0.06], [0.128, -0.03, 0.03]], 0.025);
    addLock(headHair, [[0, 0.13, -0.06], [0, 0.02, -0.145], [0, -0.11, -0.115]], 0.075, 0.4);
  } else if (spec.hairStyle === 'braid') {
    // Meera: parted face-framing locks + woven hanging braid
    addLock(headHair, [[0, 0.155, 0.04], [-0.065, 0.115, 0.115], [-0.105, 0.025, 0.125], [-0.108, -0.085, 0.08]], 0.028);
    addLock(headHair, [[0, 0.155, 0.04], [0.065, 0.115, 0.115], [0.105, 0.025, 0.125], [0.108, -0.085, 0.08]], 0.028);
    addLock(headHair, [[-0.035, 0.145, 0.05], [-0.055, 0.075, 0.132], [-0.04, 0.025, 0.138]], 0.02);
    addLock(headHair, [[0.035, 0.145, 0.05], [0.055, 0.075, 0.132], [0.04, 0.025, 0.138]], 0.02);

    // Woven back braid segment attached to secondary sway pivot
    secondaryHair.position.set(0.03, -0.06, -0.125);
    for (let b = 0; b < 5; b++) {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.032 - b * 0.003, 14, 12), hairMat);
      bead.scale.set(0.95, 1.25, 0.85);
      bead.position.set(b * 0.012, -b * 0.052, b * 0.01);
      bead.castShadow = true;
      secondaryHair.add(bead);
    }
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 16), accentMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.set(0.052, -0.23, 0.042);
    secondaryHair.add(tie);
  } else if (spec.hairStyle === 'curly') {
    // Kabir: textured curly top crown & temple curls
    const curlCoords: [number, number, number, number][] = [
      [0, 0.155, 0.06, 0.045],
      [-0.055, 0.148, 0.08, 0.042],
      [0.055, 0.145, 0.078, 0.042],
      [-0.095, 0.115, 0.05, 0.038],
      [0.095, 0.115, 0.05, 0.038],
      [-0.045, 0.165, -0.01, 0.048],
      [0.045, 0.165, -0.01, 0.048],
      [0, 0.14, -0.075, 0.052],
      [-0.085, 0.09, -0.08, 0.045],
      [0.085, 0.09, -0.08, 0.045],
    ];
    for (const [cx, cy, cz, cr] of curlCoords) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(cr, 14, 12), hairMat);
      m.position.set(cx, cy, cz);
      m.scale.set(1.05, 0.9, 1.05);
      m.castShadow = true;
      headHair.add(m);
    }
    addLock(headHair, [[-0.02, 0.14, 0.09], [-0.045, 0.08, 0.135], [-0.035, 0.035, 0.14]], 0.022);
    addLock(headHair, [[0.03, 0.14, 0.09], [0.055, 0.08, 0.135], [0.05, 0.04, 0.138]], 0.021);
  } else if (spec.hairStyle === 'layered') {
    // Ananya: flowing shoulder-length layered strands + delicate side clip
    addLock(headHair, [[0, 0.155, 0.04], [-0.05, 0.11, 0.12], [-0.095, 0.04, 0.125], [-0.085, -0.05, 0.11]], 0.025);
    addLock(headHair, [[0, 0.155, 0.04], [0.055, 0.105, 0.12], [0.098, 0.03, 0.12], [0.092, -0.06, 0.1]], 0.026);
    addLock(headHair, [[0.01, 0.15, 0.055], [-0.015, 0.09, 0.138], [-0.005, 0.035, 0.142]], 0.019);

    secondaryHair.position.set(0, 0.05, -0.06);
    addLock(secondaryHair, [[-0.1, 0.04, 0.03], [-0.135, -0.08, 0.01], [-0.12, -0.24, 0.02]], 0.036, 0.25);
    addLock(secondaryHair, [[0.1, 0.04, 0.03], [0.135, -0.08, 0.01], [0.12, -0.24, 0.02]], 0.036, 0.25);
    addLock(secondaryHair, [[-0.045, 0.04, -0.06], [-0.055, -0.1, -0.08], [-0.05, -0.26, -0.06]], 0.05, 0.35);
    addLock(secondaryHair, [[0.045, 0.04, -0.06], [0.055, -0.1, -0.08], [0.05, -0.26, -0.06]], 0.05, 0.35);
    addLock(secondaryHair, [[0, 0.05, -0.07], [0, -0.11, -0.09], [0, -0.27, -0.07]], 0.052, 0.35);
  } else if (spec.hairStyle === 'fade') {
    // Rohan: textured modern quiff + tapered sides
    addLock(headHair, [[-0.02, 0.14, 0.05], [-0.015, 0.155, 0.11], [-0.01, 0.095, 0.135]], 0.034);
    addLock(headHair, [[0.02, 0.14, 0.05], [0.035, 0.15, 0.11], [0.045, 0.09, 0.132]], 0.032);
    addLock(headHair, [[0, 0.165, 0.01], [0.01, 0.17, 0.08], [0.015, 0.115, 0.125]], 0.035);
  } else {
    // Diya: swept forehead locks + dynamic high ponytail
    addLock(headHair, [[0, 0.152, 0.04], [-0.065, 0.105, 0.122], [-0.102, 0.025, 0.122], [-0.095, -0.06, 0.09]], 0.026);
    addLock(headHair, [[0, 0.152, 0.04], [0.062, 0.108, 0.122], [0.102, 0.02, 0.122], [0.095, -0.06, 0.09]], 0.026);
    addLock(headHair, [[-0.02, 0.145, 0.065], [0.015, 0.09, 0.135], [0.045, 0.04, 0.134]], 0.02);

    secondaryHair.position.set(0, 0.09, -0.135);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 10, 18), accentMat);
    band.rotation.x = Math.PI / 2;
    secondaryHair.add(band);
    addLock(secondaryHair, [[0, 0, 0], [0.01, -0.08, -0.08], [0.02, -0.24, -0.06], [0.01, -0.34, -0.02]], 0.042, 0.14);
    addLock(secondaryHair, [[-0.015, 0, 0], [-0.045, -0.09, -0.065], [-0.055, -0.25, -0.04]], 0.03, 0.15);
    addLock(secondaryHair, [[0.015, 0, 0], [0.048, -0.09, -0.065], [0.052, -0.24, -0.035]], 0.03, 0.15);
  }

  if (spec.hairPin) {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.008, 0.012), accentMat);
    clip.position.set(0.088, 0.065, 0.112);
    clip.rotation.set(0.15, -0.55, -0.35);
    headHair.add(clip);
  }

  return { headHair, secondaryHair };
}

export function buildAnimeCharacterRig(
  charId: AnimeCharacterId,
  options: { graduationGown?: boolean; hasCap?: boolean } = {}
): AnimeCharacterRig {
  const spec = ANIME_CAST[charId];
  const toonMap = getAnimeToonGradient();

  const skinMaterial = new THREE.MeshToonMaterial({
    color: spec.skinBase,
    gradientMap: toonMap,
  });

  const initialFaceTex = getAnimeFaceTexture(charId, 'smile', false);
  const faceMaterial = new THREE.MeshToonMaterial({
    map: initialFaceTex,
    gradientMap: toonMap,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: spec.hairBase,
    roughness: 0.36,
    metalness: 0.1,
  });

  const topMat = new THREE.MeshToonMaterial({
    color: options.graduationGown ? '#1A1D1B' : spec.outfitTop,
    gradientMap: toonMap,
  });
  const layerMat = new THREE.MeshToonMaterial({
    color: spec.outfitLayer,
    gradientMap: toonMap,
  });
  const pantsMat = new THREE.MeshToonMaterial({
    color: spec.outfitPants,
    gradientMap: toonMap,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: spec.shoeColor,
    roughness: 0.55,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: '#FAF8F2',
    roughness: 0.72,
  });
  const oliveGoldMat = new THREE.MeshStandardMaterial({
    color: '#8E9C78',
    roughness: 0.38,
    metalness: 0.25,
  });

  const root = new THREE.Group();
  root.scale.setScalar(spec.heightScale);

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.88;
  root.add(pelvis);

  // Sculpted pelvis / hip bridge
  const hipGeo = new THREE.SphereGeometry(0.125, 22, 16);
  const hipMesh = new THREE.Mesh(hipGeo, options.graduationGown ? topMat : pantsMat);
  hipMesh.scale.set(1.06 * spec.shoulderScale, 0.78, 0.78);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  // Torso group
  const torso = new THREE.Group();
  torso.position.y = 0.04;
  pelvis.add(torso);

  // Sculpted Lathe torso (shoulder-to-waist taper)
  const wScale = spec.shoulderScale;
  const torsoProfile = [
    new THREE.Vector2(0.108 * wScale, 0.0),
    new THREE.Vector2(0.102 * wScale, 0.14),
    new THREE.Vector2(0.128 * wScale, 0.30),
    new THREE.Vector2(0.142 * wScale, 0.42),
    new THREE.Vector2(0.068, 0.49),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 26);
  torsoGeo.scale(1.08, 1.0, 0.76);
  torsoGeo.computeVertexNormals();
  const torsoMesh = new THREE.Mesh(torsoGeo, topMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torso.add(torsoMesh);

  // Inner collar / tee layer V-panel on chest
  const chestV = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.14, 16), layerMat);
  chestV.rotation.x = Math.PI;
  chestV.scale.set(1, 1, 0.32);
  chestV.position.set(0, 0.39, 0.092);
  torso.add(chestV);

  // Graduation gown stole & flared pleated skirt
  let gownHem: THREE.Mesh | undefined;
  if (options.graduationGown) {
    const stoleMat = new THREE.MeshStandardMaterial({
      color: '#6A775C',
      roughness: 0.44,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: '#D5C27D',
      roughness: 0.35,
      metalness: 0.35,
    });
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.018), stoleMat);
      strip.position.set(side * 0.068, 0.27, 0.105);
      strip.rotation.set(-0.08, side * 0.12, side * 0.08);
      strip.castShadow = true;
      torso.add(strip);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.057, 0.025, 0.021), goldTrimMat);
      trim.position.set(side * 0.084, 0.07, 0.12);
      torso.add(trim);
    }

    gownHem = new THREE.Mesh(createGraduationGownGeometry(), topMat);
    gownHem.position.y = -0.34;
    gownHem.castShadow = true;
    gownHem.receiveShadow = true;
    pelvis.add(gownHem);
  }

  // Neck & Collarbone bridge
  const neck = new THREE.Group();
  neck.position.y = 0.47;
  torso.add(neck);

  const neckMesh = new THREE.Mesh(createTaperedLimbGeometry(0.044, 0.042, 0.047, 0.11, 18), skinMaterial);
  neckMesh.position.y = 0.1;
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  // Head pivot
  const head = new THREE.Group();
  head.position.y = 0.205;
  neck.add(head);

  const headMesh = new THREE.Mesh(createSculptedHeadGeometry(), faceMaterial);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  head.add(headMesh);

  // Sculpted ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), skinMaterial);
    ear.scale.set(0.45, 0.92, 0.68);
    ear.position.set(side * 0.122, -0.02, -0.008);
    ear.rotation.y = side * 0.35;
    head.add(ear);
  }

  // Optional crisp wire-frame anime glasses (Kabir)
  if (spec.glasses) {
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#2B3034',
      roughness: 0.25,
      metalness: 0.8,
    });
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0032, 8, 20), frameMat);
      rim.scale.set(1.15, 0.85, 1);
      rim.position.set(side * 0.044, -0.015, 0.132);
      head.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.003, 0.003), frameMat);
    bridge.position.set(0, -0.012, 0.134);
    head.add(bridge);
  }

  // Hair system
  const { headHair, secondaryHair } = buildAnimeHair(charId, hairMat, oliveGoldMat);
  head.add(headHair);
  head.add(secondaryHair);

  // Optional mortarboard graduation cap
  let capGroup: THREE.Group | undefined;
  let capTassel: THREE.Group | undefined;
  if (options.hasCap) {
    const built = createMortarboardCap();
    capGroup = built.capGroup;
    capTassel = built.tasselPivot;
    capGroup.position.set(0, 0.128, -0.008);
    capGroup.rotation.x = -0.08;
    head.add(capGroup);
  }

  // Arms (left = +X, right = -X)
  const buildArm = (side: 1 | -1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.165 * wScale, 0.41, 0);
    torso.add(shoulder);

    const upperMat = options.graduationGown ? topMat : topMat;
    const upperGeo = createTaperedLimbGeometry(
      options.graduationGown ? 0.068 : 0.046,
      options.graduationGown ? 0.072 : 0.042,
      options.graduationGown ? 0.082 : 0.036,
      0.27
    );
    const upper = new THREE.Mesh(upperGeo, upperMat);
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.265;
    shoulder.add(elbow);

    const foreGeo = createTaperedLimbGeometry(
      options.graduationGown ? 0.085 : 0.036,
      options.graduationGown ? 0.105 : 0.032,
      options.graduationGown ? 0.112 : 0.025,
      0.24
    );
    const fore = new THREE.Mesh(foreGeo, options.graduationGown ? topMat : skinMaterial);
    fore.castShadow = true;
    elbow.add(fore);

    const hand = createCapsuleLimbHand(skinMaterial);
    hand.position.y = -0.245;
    hand.scale.x = side;
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // Legs
  const buildLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.076 * wScale, -0.04, 0);
    pelvis.add(hip);

    const thighGeo = createTaperedLimbGeometry(0.064, 0.056, 0.046, 0.42);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.415;
    hip.add(knee);

    const shinGeo = createTaperedLimbGeometry(0.046, 0.043, 0.032, 0.39);
    const shin = new THREE.Mesh(shinGeo, pantsMat);
    shin.castShadow = true;
    knee.add(shin);

    // Sculpted modern sneaker
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.395, 0.028);
    const upperShoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.088, 6, 12), shoeMat);
    upperShoe.rotation.x = Math.PI / 2;
    upperShoe.scale.set(1.0, 1.0, 0.72);
    upperShoe.position.y = 0.01;
    upperShoe.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.018, 0.16), soleMat);
    sole.position.set(0, -0.014, 0.004);
    shoeGroup.add(upperShoe, sole);
    knee.add(shoeGroup);

    return { hip, knee };
  };

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  return {
    charId,
    root,
    pelvis,
    torso,
    neck,
    head,
    headMesh,
    hairSecondary: secondaryHair,
    gownHem,
    capGroup,
    capTassel,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    skinMaterial,
    faceMaterial,
    currentExprKey: `${charId}:smile:0`,
  };
}

export function poseAnimeCharacter(rig: AnimeCharacterRig, p: AnimePoseInput): void {
  const t = p.timeSec ?? 0;

  if (p.x !== undefined || p.y !== undefined || p.z !== undefined) {
    rig.root.position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
  }
  if (p.rotY !== undefined) {
    rig.root.rotation.y = p.rotY;
  }

  // Facial expression + blink texture swap (only assigns when key changes)
  const expr = p.expression ?? 'smile';
  const blink = p.blink ?? false;
  const exprKey = `${rig.charId}:${expr}:${blink ? '1' : '0'}`;
  if (exprKey !== rig.currentExprKey) {
    rig.currentExprKey = exprKey;
    rig.faceMaterial.map = getAnimeFaceTexture(rig.charId, expr, blink);
    rig.faceMaterial.needsUpdate = true;
  }

  const walk = p.walkPhase ?? 0;
  const stride = p.strideAmp ?? 0;
  const breath = Math.sin(t * 2.1) * 0.012;

  if (p.seated) {
    rig.pelvis.position.y = 0.56;
    rig.torso.rotation.x = p.torsoLeanX ?? 0.08;
    rig.torso.rotation.y = p.torsoTwistY ?? 0;
    rig.leftHip.rotation.x = -1.42;
    rig.leftKnee.rotation.x = 1.48;
    rig.rightHip.rotation.x = -1.42;
    rig.rightKnee.rotation.x = 1.48;
  } else {
    const bob = stride > 0.05 ? Math.abs(Math.sin(walk)) * 0.028 * stride : 0;
    rig.pelvis.position.y = 0.88 + bob + breath * 0.4;
    rig.torso.rotation.x = (p.torsoLeanX ?? 0.02) + stride * 0.05 + breath;
    rig.torso.rotation.y = (p.torsoTwistY ?? 0) + Math.sin(walk) * 0.08 * stride;

    const legSwing = Math.sin(walk) * 0.46 * stride;
    rig.leftHip.rotation.x = legSwing;
    rig.rightHip.rotation.x = -legSwing;
    rig.leftKnee.rotation.x = Math.max(0.04, -Math.cos(walk) * 0.52 * stride + 0.08 * stride);
    rig.rightKnee.rotation.x = Math.max(0.04, Math.cos(walk) * 0.52 * stride + 0.08 * stride);
  }

  // Arms
  const armWalk = Math.sin(walk) * 0.38 * stride;
  rig.leftShoulder.rotation.set(
    (p.leftShoulderX ?? -armWalk) + breath * 0.5,
    0,
    p.leftShoulderZ ?? 0.1
  );
  rig.leftElbow.rotation.x = p.leftElbowX ?? (-0.18 - Math.max(0, armWalk) * 0.35);

  rig.rightShoulder.rotation.set(
    (p.rightShoulderX ?? armWalk) + breath * 0.5,
    0,
    p.rightShoulderZ ?? -0.1
  );
  rig.rightElbow.rotation.x = p.rightElbowX ?? (-0.18 - Math.max(0, -armWalk) * 0.35);

  // Head & Neck
  rig.head.rotation.set(p.headPitch ?? 0, p.headYaw ?? 0, p.headTilt ?? 0);

  // Secondary spring motion on hair & gown
  rig.hairSecondary.rotation.x = 0.06 + stride * 0.12 + Math.sin(t * 2.6 + walk) * (0.04 + 0.06 * stride);
  rig.hairSecondary.rotation.z = Math.cos(t * 1.9 + walk) * (0.025 + 0.04 * stride);

  if (rig.gownHem) {
    rig.gownHem.rotation.x = -0.02 - stride * 0.08;
    rig.gownHem.rotation.z = Math.sin(walk) * 0.03 * stride;
  }

  if (rig.capGroup) {
    rig.capGroup.visible = !p.capDetached;
  }
  if (rig.capTassel) {
    rig.capTassel.rotation.z = p.tasselSwing ?? Math.sin(t * 2.4 + walk) * 0.12;
  }
}

export function createStandAloneMortarboard(): { cap: THREE.Group; tassel: THREE.Group } {
  const { capGroup, tasselPivot } = createMortarboardCap();
  return { cap: capGroup, tassel: tasselPivot };
}
