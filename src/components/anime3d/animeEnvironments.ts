import * as THREE from 'three';
import { FeatureVisualKind } from '../ui/FeatureVisualMotion';
import {
  AnimeCharacterRig,
  buildAnimeCharacterRig,
  poseAnimeCharacter,
} from './animeCharacterRig';

export interface FeatureSceneInstance {
  kind: FeatureVisualKind;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update: (tSec: number) => void;
  dispose: () => void;
}

function createStudioLighting(
  scene: THREE.Scene,
  options: {
    skyColor?: string;
    groundColor?: string;
    keyColor?: string;
    keyIntensity?: number;
    keyPos?: [number, number, number];
    rimColor?: string;
    rimIntensity?: number;
    fogColor?: string;
    fogNear?: number;
    fogFar?: number;
  } = {}
) {
  if (options.fogColor) {
    scene.background = new THREE.Color(options.fogColor);
    scene.fog = new THREE.Fog(
      options.fogColor,
      options.fogNear ?? 7,
      options.fogFar ?? 18
    );
  }

  const hemi = new THREE.HemisphereLight(
    options.skyColor ?? '#FFF8EB',
    options.groundColor ?? '#5A564D',
    0.88
  );
  scene.add(hemi);

  const key = new THREE.DirectionalLight(
    options.keyColor ?? '#FFF1D9',
    options.keyIntensity ?? 1.85
  );
  const [kx, ky, kz] = options.keyPos ?? [3.8, 5.4, 4.2];
  key.position.set(kx, ky, kz);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 16;
  key.shadow.camera.left = -3.8;
  key.shadow.camera.right = 3.8;
  key.shadow.camera.top = 3.8;
  key.shadow.camera.bottom = -1.5;
  key.shadow.bias = -0.0008;
  scene.add(key);

  // Subtle back-rim directional light for filmic anime hair & silhouette pop
  const rim = new THREE.DirectionalLight(
    options.rimColor ?? '#DDE8FF',
    options.rimIntensity ?? 1.05
  );
  rim.position.set(-3.2, 3.4, -3.5);
  scene.add(rim);
}

function createFloor(
  scene: THREE.Scene,
  color = '#EAE4D8',
  roughness = 0.85,
  size = 16
): THREE.Mesh {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  return floor;
}

function createWall(
  scene: THREE.Scene,
  color = '#F3EFE6',
  z = -2.2,
  width = 14,
  height = 6
): THREE.Mesh {
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ color, roughness: 0.92 })
  );
  wall.position.set(0, height * 0.5 - 0.1, z);
  wall.receiveShadow = true;
  scene.add(wall);
  return wall;
}

function createOakDesk(w = 1.45, d = 0.72, h = 0.74): THREE.Group {
  const desk = new THREE.Group();
  const oakMat = new THREE.MeshStandardMaterial({ color: '#C6A37D', roughness: 0.6 });
  const legMat = new THREE.MeshStandardMaterial({ color: '#2F3431', roughness: 0.45, metalness: 0.4 });

  const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, d), oakMat);
  top.position.y = h;
  top.castShadow = true;
  top.receiveShadow = true;
  desk.add(top);

  const offsets = [
    [-w * 0.44, -d * 0.4],
    [w * 0.44, -d * 0.4],
    [-w * 0.44, d * 0.4],
    [w * 0.44, d * 0.4],
  ];
  for (const [lx, lz] of offsets) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, h - 0.02, 12), legMat);
    leg.position.set(lx, (h - 0.02) * 0.5, lz);
    leg.castShadow = true;
    desk.add(leg);
  }
  return desk;
}

function createSculptedLaptop(screenTexture?: THREE.Texture, glowColor = '#78836B'): THREE.Group {
  const laptop = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#D4D2CB',
    roughness: 0.3,
    metalness: 0.65,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.014, 0.25), metalMat);
  base.castShadow = true;
  laptop.add(base);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.008, -0.12);
  lidPivot.rotation.x = -0.32;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.01), metalMat);
  lid.position.y = 0.12;
  lid.castShadow = true;

  const screenMat = screenTexture
    ? new THREE.MeshStandardMaterial({
        map: screenTexture,
        emissive: new THREE.Color('#ffffff'),
        emissiveMap: screenTexture,
        emissiveIntensity: 0.48,
        roughness: 0.25,
      })
    : new THREE.MeshStandardMaterial({
        color: '#202622',
        emissive: new THREE.Color(glowColor),
        emissiveIntensity: 0.35,
      });

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.21), screenMat);
  screen.position.set(0, 0.12, 0.006);
  lidPivot.add(lid, screen);
  laptop.add(lidPivot);
  return laptop;
}

function createChair(seatColor = '#464F48'): THREE.Group {
  const chair = new THREE.Group();
  const cushionMat = new THREE.MeshStandardMaterial({ color: seatColor, roughness: 0.72 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#282C29', roughness: 0.4, metalness: 0.5 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.42), cushionMat);
  seat.position.y = 0.46;
  seat.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.42, 0.05), cushionMat);
  back.position.set(0, 0.7, -0.19);
  back.rotation.x = -0.08;
  back.castShadow = true;

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.44, 12), frameMat);
  stem.position.y = 0.22;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.03, 18), frameMat);
  foot.position.y = 0.02;

  chair.add(seat, back, stem, foot);
  return chair;
}

function createPottedPlant(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.10, 0.24, 18),
    new THREE.MeshStandardMaterial({ color: '#D7D0C2', roughness: 0.8 })
  );
  pot.position.y = 0.12;
  pot.castShadow = true;
  g.add(pot);

  const leafMat = new THREE.MeshStandardMaterial({ color: '#5A704E', roughness: 0.6 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), leafMat);
    leaf.scale.set(0.65, 1.4, 0.35);
    leaf.position.set(Math.cos(a) * 0.09, 0.34 + (i % 2) * 0.08, Math.sin(a) * 0.09);
    leaf.rotation.set(0.45, a, 0.25);
    leaf.castShadow = true;
    g.add(leaf);
  }
  g.scale.setScalar(scale);
  return g;
}

function createBookshelf(x: number, y: number, z: number): THREE.Group {
  const shelf = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#8F6A47', roughness: 0.72 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.2, 0.34), woodMat);
  frame.position.y = 1.1;
  frame.castShadow = true;
  frame.receiveShadow = true;
  shelf.add(frame);

  const bookColors = ['#6C7A5E', '#A85C4C', '#3F5669', '#C89B54', '#ECE5D6', '#56614A'];
  for (let row = 0; row < 4; row++) {
    const sy = 0.38 + row * 0.48;
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.03, 0.36), woodMat);
    ledge.position.set(0, sy, 0.01);
    shelf.add(ledge);

    for (let b = 0; b < 8; b++) {
      const bh = 0.24 + ((b * 7 + row * 3) % 5) * 0.02;
      const bw = 0.065 + ((b + row) % 3) * 0.015;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, 0.22),
        new THREE.MeshStandardMaterial({
          color: bookColors[(b + row * 2) % bookColors.length],
          roughness: 0.65,
        })
      );
      book.position.set(-0.42 + b * 0.115, sy + bh * 0.5 + 0.015, 0.06);
      if (b === 6 && row % 2 === 0) book.rotation.z = -0.14;
      shelf.add(book);
    }
  }
  shelf.position.set(x, y, z);
  return shelf;
}

function makeScreenTexture(drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');
  if (ctx) drawFn(ctx, 512, 320);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function disposeSceneResources(scene: THREE.Scene) {
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        if ('map' in m && m.map && !(m.map instanceof THREE.DataTexture)) {
          // Keep face texture cache reusable, only dispose scene-local CanvasTextures if needed
        }
        m.dispose();
      }
    }
  });
}

export function createFeatureEnvironment(kind: FeatureVisualKind): FeatureSceneInstance {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 45);
  let update: (tSec: number) => void = () => {};

  const isBlink = (t: number, shift = 0) => Math.sin(t * 1.45 + shift) > 0.965;

  if (kind === 'roadmap') {
    createStudioLighting(scene, {
      fogColor: '#E8E4DA',
      keyColor: '#FFF3DC',
      rimColor: '#C5D8C0',
      keyPos: [3, 6, 4],
    });
    createFloor(scene, '#DFDAD0', 0.8);

    // Architectural distant arches
    const archMat = new THREE.MeshStandardMaterial({ color: '#CFC9BC', roughness: 0.85 });
    for (let i = -2; i <= 2; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 3.2, 16), archMat);
      col.position.set(i * 1.65, 1.6, -2.5);
      col.castShadow = true;
      scene.add(col);
    }

    // Glowing pathway strip & 4 Milestone Pillars
    const pathMesh = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.04, 0.72),
      new THREE.MeshStandardMaterial({ color: '#CFC8B7', roughness: 0.7 })
    );
    pathMesh.position.set(0.2, 0.02, 0.1);
    pathMesh.receiveShadow = true;
    scene.add(pathMesh);

    const pillars: { orb: THREE.Mesh; ring: THREE.Mesh; x: number }[] = [];
    const pillarXs = [-1.45, -0.35, 0.75, 1.85];
    for (let i = 0; i < pillarXs.length; i++) {
      const px = pillarXs[i];
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.16, 0.55 + i * 0.14, 18),
        new THREE.MeshStandardMaterial({ color: '#E9E4D8', roughness: 0.6 })
      );
      ped.position.set(px, (0.55 + i * 0.14) * 0.5, -0.55);
      ped.castShadow = true;
      scene.add(ped);

      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.13, 1),
        new THREE.MeshStandardMaterial({
          color: '#78836B',
          emissive: '#78836B',
          emissiveIntensity: 0.35,
          roughness: 0.25,
          metalness: 0.35,
        })
      );
      orb.position.set(px, 0.85 + i * 0.14, -0.55);
      scene.add(orb);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.012, 10, 28),
        new THREE.MeshStandardMaterial({ color: '#C6B06C', emissive: '#C6B06C', emissiveIntensity: 0.2 })
      );
      ring.position.copy(orb.position);
      ring.rotation.x = Math.PI / 2.6;
      scene.add(ring);

      pillars.push({ orb, ring, x: px });
    }

    const meera: AnimeCharacterRig = buildAnimeCharacterRig('meera');
    scene.add(meera.root);

    camera.position.set(0.35, 1.55, 4.15);
    camera.lookAt(0.15, 1.05, -0.15);

    update = (t) => {
      const walkPos = Math.sin(t * 0.55);
      const x = walkPos * 1.15;
      const facingRight = Math.cos(t * 0.55) >= 0;
      const speed = Math.abs(Math.cos(t * 0.55));
      poseAnimeCharacter(meera, {
        x,
        z: 0.12,
        rotY: facingRight ? 0.65 : -0.65,
        walkPhase: t * 5.2,
        strideAmp: 0.45 + speed * 0.45,
        rightShoulderX: -0.75 + Math.sin(t * 2.2) * 0.14,
        rightElbowX: -0.55,
        headYaw: facingRight ? -0.18 : 0.18,
        headPitch: -0.08,
        expression: 'smile',
        blink: isBlink(t),
        timeSec: t,
      });

      pillars.forEach((p, idx) => {
        const lit = x + 1.55 >= idx * 0.85;
        p.orb.rotation.y = t * 1.1 + idx;
        p.orb.position.y = 0.85 + idx * 0.14 + Math.sin(t * 2 + idx) * 0.04;
        p.ring.position.y = p.orb.position.y;
        p.ring.rotation.z = t * 0.9;
        const mat = p.orb.material as THREE.MeshStandardMaterial;
        mat.emissive.set(lit ? '#8AA66E' : '#8C887D');
        mat.emissiveIntensity = lit ? 0.85 + Math.sin(t * 3) * 0.2 : 0.15;
      });
    };
  } else if (kind === 'skills') {
    createStudioLighting(scene, {
      fogColor: '#E6E9E3',
      keyColor: '#FFF5E4',
      rimColor: '#B8D4C2',
    });
    createFloor(scene, '#DBDCD6');
    createWall(scene, '#EDEBE4');

    // Pedestal + rotating 3D hexagonal Skill Radar Mesh
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.54, 0.72, 24),
      new THREE.MeshStandardMaterial({ color: '#CFCBC2', roughness: 0.45 })
    );
    pedestal.position.set(0.55, 0.36, -0.1);
    pedestal.castShadow = true;
    scene.add(pedestal);

    const radarGroup = new THREE.Group();
    radarGroup.position.set(0.55, 1.32, -0.1);
    scene.add(radarGroup);

    for (let r = 1; r <= 3; r++) {
      const hexRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.2 * r, 0.008, 8, 6),
        new THREE.MeshStandardMaterial({
          color: '#78836B',
          emissive: '#78836B',
          emissiveIntensity: 0.35,
        })
      );
      radarGroup.add(hexRing);
    }

    const radarCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38, 0),
      new THREE.MeshStandardMaterial({
        color: '#6A8360',
        emissive: '#8CA87E',
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.78,
        roughness: 0.2,
      })
    );
    radarGroup.add(radarCore);

    const weakNode = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 16, 14),
      new THREE.MeshStandardMaterial({
        color: '#D49446',
        emissive: '#E6A04B',
        emissiveIntensity: 0.85,
      })
    );
    radarGroup.add(weakNode);

    const tablet = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.30, 0.014),
      new THREE.MeshStandardMaterial({
        color: '#2B312E',
        emissive: '#6E8062',
        emissiveIntensity: 0.3,
      })
    );
    const aarav = buildAnimeCharacterRig('aarav');
    aarav.leftElbow.add(tablet);
    tablet.position.set(-0.04, -0.25, 0.09);
    tablet.rotation.x = -1.1;
    scene.add(aarav.root);

    camera.position.set(0.15, 1.48, 3.35);
    camera.lookAt(0.15, 1.15, -0.1);

    update = (t) => {
      poseAnimeCharacter(aarav, {
        x: -0.62,
        z: 0.15,
        rotY: 0.58,
        leftShoulderX: -0.55,
        leftElbowX: -0.95,
        rightShoulderX: -0.82 + Math.sin(t * 2.1) * 0.12,
        rightElbowX: -0.58,
        headYaw: 0.22,
        headPitch: 0.05 + Math.sin(t * 1.4) * 0.04,
        expression: 'focused',
        blink: isBlink(t, 1.2),
        timeSec: t,
      });

      radarGroup.rotation.y = Math.sin(t * 0.6) * 0.45;
      radarCore.scale.set(
        0.92 + Math.sin(t * 1.6) * 0.14,
        0.88 + Math.cos(t * 1.3) * 0.16,
        0.75 + Math.sin(t * 1.9) * 0.12
      );
      const boost = (Math.sin(t * 1.4) + 1) * 0.5;
      weakNode.position.set(0.32 + boost * 0.18, 0.18 + boost * 0.14, 0.12);
    };
  } else if (kind === 'learning') {
    createStudioLighting(scene, {
      fogColor: '#EFE7D8',
      keyColor: '#FFE8C2',
      keyIntensity: 2.05,
      rimColor: '#FFF3DC',
    });
    createFloor(scene, '#D8C3A5', 0.72);
    createWall(scene, '#EDE3D2');
    scene.add(createBookshelf(-1.55, 0, -1.65));
    scene.add(createBookshelf(1.55, 0, -1.65));
    const plant = createPottedPlant(1.1);
    plant.position.set(-1.35, 0, 0.1);
    scene.add(plant);

    const desk = createOakDesk(1.5, 0.76, 0.72);
    desk.position.set(0.12, 0, 0.15);
    scene.add(desk);

    const chair = createChair('#5D6954');
    chair.position.set(-0.18, 0, 0.68);
    chair.rotation.y = Math.PI;
    scene.add(chair);

    const screenTex = makeScreenTexture((ctx, w, h) => {
      ctx.fillStyle = '#FCFBF8';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#5E6853';
      ctx.fillRect(0, 0, w, 46);
      ctx.fillStyle = '#ECEAE2';
      ctx.fillRect(28, 72, 200, 140);
      ctx.fillStyle = '#78836B';
      ctx.fillRect(250, 76, 220, 22);
      ctx.fillStyle = '#CFCBC0';
      ctx.fillRect(250, 114, 190, 16);
      ctx.fillRect(250, 144, 210, 16);
    });
    const laptop = createSculptedLaptop(screenTex);
    laptop.position.set(-0.12, 0.75, 0.15);
    laptop.rotation.y = Math.PI + 0.12;
    scene.add(laptop);

    // Open textbook with turning 3D page
    const bookGroup = new THREE.Group();
    bookGroup.position.set(0.36, 0.755, 0.22);
    bookGroup.rotation.y = -0.25;
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.015, 0.24),
      new THREE.MeshStandardMaterial({ color: '#6E4C36', roughness: 0.7 })
    );
    const pageL = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.022, 0.22),
      new THREE.MeshStandardMaterial({ color: '#FAF7EE', roughness: 0.9 })
    );
    pageL.position.set(-0.075, 0.014, 0);
    const pageR = pageL.clone();
    pageR.position.set(0.075, 0.014, 0);

    const turnPivot = new THREE.Group();
    turnPivot.position.set(0, 0.026, 0);
    const turnPage = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.004, 0.215),
      new THREE.MeshStandardMaterial({ color: '#FFFDF7', roughness: 0.85 })
    );
    turnPage.position.x = 0.07;
    turnPivot.add(turnPage);
    bookGroup.add(cover, pageL, pageR, turnPivot);
    scene.add(bookGroup);

    const ananya = buildAnimeCharacterRig('ananya');
    scene.add(ananya.root);

    camera.position.set(0.85, 1.55, 2.85);
    camera.lookAt(0.08, 0.95, 0.15);

    update = (t) => {
      const turnPhase = (t * 0.45) % 1;
      turnPivot.rotation.z = turnPhase * Math.PI * 0.96;

      poseAnimeCharacter(ananya, {
        x: -0.18,
        z: 0.56,
        rotY: Math.PI - 0.18,
        seated: true,
        torsoLeanX: 0.12,
        leftShoulderX: -0.78,
        leftElbowX: -0.82 + Math.sin(t * 4.5) * 0.06,
        rightShoulderX: -0.85,
        rightElbowX: -0.75 + Math.cos(t * 5.2) * 0.08,
        headPitch: 0.24,
        headYaw: Math.sin(t * 0.7) * 0.16,
        expression: 'focused',
        blink: isBlink(t, 0.5),
        timeSec: t,
      });
    };
  } else if (kind === 'practice') {
    createStudioLighting(scene, {
      fogColor: '#E4E7E0',
      keyColor: '#FFF5E0',
      rimColor: '#C2D4C6',
    });
    createFloor(scene, '#D8DDD4');
    createWall(scene, '#ECEEE8');

    const desk = createOakDesk(2.2, 0.76, 0.72);
    desk.position.set(0, 0, -0.1);
    scene.add(desk);

    const codeTex = makeScreenTexture((ctx, w, h) => {
      ctx.fillStyle = '#1E2421';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#8EA67B';
      for (let i = 0; i < 8; i++) {
        ctx.fillRect(36 + (i % 2) * 28, 42 + i * 30, 140 + ((i * 53) % 210), 14);
      }
    });
    const laptop = createSculptedLaptop(codeTex);
    laptop.position.set(-0.58, 0.75, -0.1);
    laptop.rotation.y = Math.PI;
    scene.add(laptop);

    // Multidisciplinary 3D Mechanical Gear Assembly on right station
    const gearGroup = new THREE.Group();
    gearGroup.position.set(0.65, 1.05, -0.1);
    const gearMat = new THREE.MeshStandardMaterial({
      color: '#B58D4E',
      roughness: 0.32,
      metalness: 0.7,
    });
    const gearBody = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 12, 24), gearMat);
    const gearInner = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 16), gearMat);
    gearInner.rotation.x = Math.PI / 2;
    gearGroup.add(gearBody, gearInner);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.065, 0.055), gearMat);
      tooth.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0);
      tooth.rotation.z = a;
      gearGroup.add(tooth);
    }
    scene.add(gearGroup);

    const kabir = buildAnimeCharacterRig('kabir');
    const diya = buildAnimeCharacterRig('diya');
    scene.add(kabir.root, diya.root);

    camera.position.set(0.0, 1.56, 3.35);
    camera.lookAt(0, 1.05, -0.1);

    update = (t) => {
      gearGroup.rotation.z = t * 0.9;
      poseAnimeCharacter(kabir, {
        x: -0.6,
        z: 0.36,
        rotY: Math.PI - 0.12,
        seated: true,
        torsoLeanX: 0.14,
        leftShoulderX: -0.82,
        leftElbowX: -0.85 + Math.sin(t * 7.5) * 0.07,
        rightShoulderX: -0.82,
        rightElbowX: -0.85 + Math.cos(t * 8.1) * 0.07,
        headPitch: 0.22,
        expression: 'focused',
        blink: isBlink(t, 0.8),
        timeSec: t,
      });
      poseAnimeCharacter(diya, {
        x: 0.62,
        z: 0.42,
        rotY: Math.PI + 0.18,
        rightShoulderX: -0.88 + Math.sin(t * 2.1) * 0.12,
        rightElbowX: -0.65,
        leftShoulderX: -0.35,
        headYaw: -0.15,
        headPitch: 0.06,
        expression: 'smile',
        blink: isBlink(t, 2.2),
        timeSec: t,
      });
    };
  } else if (kind === 'coding') {
    createStudioLighting(scene, {
      fogColor: '#1E2421',
      skyColor: '#C5D4C2',
      groundColor: '#171C19',
      keyColor: '#FCECD2',
      rimColor: '#9BB694',
    });
    createFloor(scene, '#1F2622');
    createWall(scene, '#252C28');

    const desk = createOakDesk(1.75, 0.8, 0.72);
    desk.position.set(0, 0, 0);
    scene.add(desk);

    const ideTex = makeScreenTexture((ctx, w, h) => {
      ctx.fillStyle = '#141917';
      ctx.fillRect(0, 0, w, h);
      const colors = ['#98B088', '#D8C184', '#E6E2D8', '#89AEC9'];
      for (let i = 0; i < 11; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(28 + (i % 3) * 24, 28 + i * 24, 90 + ((i * 61) % 240), 11);
      }
      ctx.fillStyle = '#2B5338';
      ctx.fillRect(28, 286, 456, 20);
    });
    const monitor = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.62, 0.03),
      new THREE.MeshStandardMaterial({ color: '#181C1A', roughness: 0.4 })
    );
    monitor.position.set(0, 1.15, -0.28);
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 0.56),
      new THREE.MeshStandardMaterial({
        map: ideTex,
        emissive: '#FFFFFF',
        emissiveMap: ideTex,
        emissiveIntensity: 0.65,
      })
    );
    screen.position.set(0, 1.15, -0.262);
    scene.add(monitor, screen);

    const kabir = buildAnimeCharacterRig('kabir');
    scene.add(kabir.root);

    camera.position.set(0.95, 1.48, 2.35);
    camera.lookAt(0, 1.04, -0.05);

    update = (t) => {
      poseAnimeCharacter(kabir, {
        x: 0,
        z: 0.45,
        rotY: Math.PI - 0.1,
        seated: true,
        torsoLeanX: 0.16,
        leftShoulderX: -0.82,
        leftElbowX: -0.86 + Math.sin(t * 9.5) * 0.08,
        rightShoulderX: -0.82,
        rightElbowX: -0.86 + Math.cos(t * 8.8) * 0.08,
        headPitch: 0.12,
        headYaw: Math.sin(t * 1.1) * 0.12,
        expression: 'focused',
        blink: isBlink(t),
        timeSec: t,
      });
    };
  } else if (kind === 'interview') {
    createStudioLighting(scene, {
      fogColor: '#ECE6DA',
      keyColor: '#FFEAD0',
      rimColor: '#C5D3BE',
    });
    createFloor(scene, '#D7CEBE');
    createWall(scene, '#E4DDD0');

    // Acoustic wood slats on back wall
    const slatMat = new THREE.MeshStandardMaterial({ color: '#9D7A58', roughness: 0.68 });
    for (let s = -10; s <= 10; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.2, 0.04), slatMat);
      slat.position.set(s * 0.14, 1.5, -2.14);
      scene.add(slat);
    }

    const desk = createOakDesk(1.55, 0.78, 0.72);
    desk.position.set(0, 0, -0.15);
    scene.add(desk);

    const chair = createChair('#4F5B48');
    chair.position.set(-0.42, 0, 0.42);
    chair.rotation.y = Math.PI + 0.35;
    scene.add(chair);

    // Large architectural AI Interviewer screen facing Diya
    const aiTex = makeScreenTexture((ctx, w, h) => {
      ctx.fillStyle = '#1B221E';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#99AD88';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 30; x < w - 30; x += 12) {
        const y = h * 0.46 + Math.sin(x * 0.08) * 32;
        if (x === 30) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = '#78836B';
      ctx.fillRect(48, 224, 320, 14);
      ctx.fillStyle = '#C9B374';
      ctx.fillRect(48, 252, 260, 14);
    });
    const screenFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.62, 0.03),
      new THREE.MeshStandardMaterial({ color: '#242926', roughness: 0.4 })
    );
    screenFrame.position.set(0.42, 1.24, -0.45);
    screenFrame.rotation.y = -0.28;
    const screenFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.89, 0.56),
      new THREE.MeshStandardMaterial({
        map: aiTex,
        emissive: '#FFFFFF',
        emissiveMap: aiTex,
        emissiveIntensity: 0.55,
      })
    );
    screenFace.position.set(0.41, 1.24, -0.432);
    screenFace.rotation.y = -0.28;
    scene.add(screenFrame, screenFace);

    const diya = buildAnimeCharacterRig('diya');
    scene.add(diya.root);

    camera.position.set(-0.2, 1.48, 2.58);
    camera.lookAt(0.05, 1.05, -0.15);

    update = (t) => {
      const speaking = Math.sin(t * 1.1) > -0.15;
      poseAnimeCharacter(diya, {
        x: -0.42,
        z: 0.34,
        rotY: 2.35,
        seated: true,
        torsoLeanX: 0.08,
        rightShoulderX: speaking ? -0.78 + Math.sin(t * 4.2) * 0.16 : -0.5,
        rightElbowX: speaking ? -0.92 + Math.cos(t * 3.8) * 0.14 : -0.6,
        leftShoulderX: -0.65,
        leftElbowX: -0.78,
        headYaw: 0.18 + Math.sin(t * 1.2) * 0.06,
        headPitch: -0.04 + Math.sin(t * 2.5) * 0.04,
        expression: speaking ? 'speaking' : 'thoughtful',
        blink: isBlink(t, 1.4),
        timeSec: t,
      });
    };
  } else if (kind === 'projects') {
    createStudioLighting(scene, {
      fogColor: '#E5E7E2',
      keyColor: '#FFF3DA',
      rimColor: '#B8D4C2',
    });
    createFloor(scene, '#D4D6CE');
    createWall(scene, '#E7E9E2');

    // Central Assembly Pad + Animated 3D Drone Prototype
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.72, 0.7, 28),
      new THREE.MeshStandardMaterial({ color: '#303632', roughness: 0.45 })
    );
    pad.position.set(0, 0.35, 0);
    pad.castShadow = true;
    scene.add(pad);

    const drone = new THREE.Group();
    drone.position.set(0, 1.12, 0);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#EAE5D8',
      roughness: 0.35,
      metalness: 0.35,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: '#78836B',
      emissive: '#78836B',
      emissiveIntensity: 0.4,
    });
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.24), bodyMat);
    drone.add(core);
    const rotors: THREE.Mesh[] = [];
    for (const [rx, rz] of [
      [-0.22, -0.18],
      [0.22, -0.18],
      [-0.22, 0.18],
      [0.22, 0.18],
    ]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.025), accentMat);
      arm.position.set(rx * 0.55, 0, rz * 0.55);
      arm.rotation.y = Math.atan2(rz, rx);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.008, 0.024), bodyMat);
      blade.position.set(rx, 0.035, rz);
      drone.add(arm, blade);
      rotors.push(blade);
    }
    scene.add(drone);

    const rohan = buildAnimeCharacterRig('rohan');
    const ananya = buildAnimeCharacterRig('ananya');
    scene.add(rohan.root, ananya.root);

    camera.position.set(0, 1.62, 3.4);
    camera.lookAt(0, 1.08, 0);

    update = (t) => {
      drone.rotation.y = t * 0.75;
      drone.position.y = 1.12 + Math.sin(t * 2.2) * 0.06;
      rotors.forEach((b) => {
        b.rotation.y = t * 18;
      });

      poseAnimeCharacter(rohan, {
        x: -0.82,
        z: 0.12,
        rotY: 1.05,
        rightShoulderX: -0.82 + Math.sin(t * 2.3) * 0.14,
        rightElbowX: -0.6,
        expression: 'focused',
        blink: isBlink(t, 0.4),
        timeSec: t,
      });
      poseAnimeCharacter(ananya, {
        x: 0.84,
        z: 0.15,
        rotY: -1.05,
        leftShoulderX: -0.78 + Math.cos(t * 2) * 0.12,
        leftElbowX: -0.58,
        expression: 'smile',
        blink: isBlink(t, 1.9),
        timeSec: t,
      });
    };
  } else if (kind === 'placements') {
    createStudioLighting(scene, {
      fogColor: '#ECE7DC',
      keyColor: '#FFF1D4',
      rimColor: '#CBD8CB',
    });
    createFloor(scene, '#DDD6C7');

    // Architectural window skyline backdrop
    const windowFrame = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 5),
      new THREE.MeshStandardMaterial({ color: '#DDE5EC', roughness: 0.9 })
    );
    windowFrame.position.set(0, 2.2, -2.5);
    scene.add(windowFrame);

    const desk = createOakDesk(1.5, 0.72, 0.72);
    desk.position.set(-0.2, 0, 0.05);
    scene.add(desk);

    const laptop = createSculptedLaptop(undefined, '#8FA87C');
    laptop.position.set(-0.28, 0.75, 0.05);
    laptop.rotation.y = Math.PI + 0.18;
    scene.add(laptop);

    // Floating Verified Offer Letter Card
    const offerCard = new THREE.Group();
    offerCard.position.set(0.55, 1.15, 0.0);
    const cardBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.30, 0.02),
      new THREE.MeshStandardMaterial({ color: '#FCFBF8', roughness: 0.4 })
    );
    const seal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.025, 20),
      new THREE.MeshStandardMaterial({
        color: '#D4B665',
        emissive: '#D4B665',
        emissiveIntensity: 0.45,
        metalness: 0.6,
        roughness: 0.3,
      })
    );
    seal.rotation.x = Math.PI / 2;
    seal.position.set(0.14, -0.07, 0.015);
    offerCard.add(cardBody, seal);
    scene.add(offerCard);

    const meera = buildAnimeCharacterRig('meera');
    scene.add(meera.root);

    camera.position.set(0.45, 1.48, 2.95);
    camera.lookAt(0.05, 1.05, 0.0);

    update = (t) => {
      offerCard.position.y = 1.15 + Math.sin(t * 2.1) * 0.05;
      offerCard.rotation.y = -0.25 + Math.sin(t * 1.1) * 0.14;

      poseAnimeCharacter(meera, {
        x: -0.35,
        z: 0.48,
        rotY: Math.PI - 0.3,
        seated: true,
        torsoLeanX: 0.08,
        rightShoulderX: -0.82,
        rightElbowX: -0.68 + Math.sin(t * 2.8) * 0.08,
        leftShoulderX: -0.65,
        leftElbowX: -0.78,
        headYaw: -0.2,
        expression: 'excited',
        blink: isBlink(t, 0.7),
        timeSec: t,
      });
    };
  } else if (kind === 'passport') {
    createStudioLighting(scene, {
      fogColor: '#EBE8DF',
      keyColor: '#FFF3DA',
      rimColor: '#D4DFC9',
    });
    createFloor(scene, '#DFDAD0');
    createWall(scene, '#F2EFE6');

    const cardGroup = new THREE.Group();
    cardGroup.position.set(0.52, 1.18, -0.05);
    const cardMat = new THREE.MeshStandardMaterial({
      color: '#252D28',
      roughness: 0.28,
      metalness: 0.45,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#D5BD6C',
      emissive: '#C2A858',
      emissiveIntensity: 0.3,
      roughness: 0.3,
      metalness: 0.75,
    });
    const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.86, 0.036), cardMat);
    const crestRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.014, 12, 28), goldMat);
    crestRing.position.set(0, 0.16, 0.024);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.01), goldMat);
    stripe.position.set(0, -0.14, 0.024);
    cardGroup.add(monolith, crestRing, stripe);
    scene.add(cardGroup);

    const aarav = buildAnimeCharacterRig('aarav');
    scene.add(aarav.root);

    camera.position.set(0.15, 1.48, 3.15);
    camera.lookAt(0.05, 1.12, 0);

    update = (t) => {
      cardGroup.rotation.y = -0.35 + Math.sin(t * 0.9) * 0.24;
      cardGroup.position.y = 1.18 + Math.sin(t * 1.7) * 0.035;
      crestRing.rotation.z = t * 0.8;

      poseAnimeCharacter(aarav, {
        x: -0.52,
        z: 0.15,
        rotY: 0.45,
        rightShoulderX: -0.68 + Math.sin(t * 1.6) * 0.08,
        rightElbowX: -0.52,
        headYaw: 0.22,
        expression: 'smile',
        blink: isBlink(t, 1.1),
        timeSec: t,
      });
    };
  } else if (kind === 'connect') {
    createStudioLighting(scene, {
      fogColor: '#EFEAE0',
      keyColor: '#FFEED5',
      rimColor: '#D0DFC8',
    });
    createFloor(scene, '#DECBB3', 0.78);
    createWall(scene, '#F2ECE1');
    const plant = createPottedPlant(1.15);
    plant.position.set(0, 0, -1.2);
    scene.add(plant);

    // Floating holographic link arc between mentor & student
    const linkArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.012, 10, 32, Math.PI),
      new THREE.MeshStandardMaterial({
        color: '#8DA37A',
        emissive: '#8DA37A',
        emissiveIntensity: 0.55,
      })
    );
    linkArc.position.set(0, 1.42, 0);
    scene.add(linkArc);

    const diya = buildAnimeCharacterRig('diya');
    const meera = buildAnimeCharacterRig('meera');
    scene.add(diya.root, meera.root);

    camera.position.set(0, 1.48, 3.05);
    camera.lookAt(0, 1.08, 0);

    update = (t) => {
      const handshakePulse = (Math.sin(t * 1.4) + 1) * 0.5;
      linkArc.scale.setScalar(0.95 + handshakePulse * 0.08);

      poseAnimeCharacter(diya, {
        x: -0.42,
        z: 0.04,
        rotY: 1.38,
        rightShoulderX: -0.78 - handshakePulse * 0.12,
        rightElbowX: -0.45,
        headYaw: -0.15,
        expression: 'smile',
        blink: isBlink(t, 0.3),
        timeSec: t,
      });

      poseAnimeCharacter(meera, {
        x: 0.42,
        z: 0.04,
        rotY: -1.38,
        rightShoulderX: -0.78 - handshakePulse * 0.12,
        rightElbowX: -0.45,
        headYaw: 0.15,
        expression: 'smile',
        blink: isBlink(t, 2.1),
        timeSec: t,
      });
    };
  } else {
    // 'developers': Multi-developer engineering studio & release pipeline
    createStudioLighting(scene, {
      fogColor: '#1C221F',
      skyColor: '#CFDDC9',
      groundColor: '#161B18',
      keyColor: '#FCECD2',
      rimColor: '#98B28F',
    });
    createFloor(scene, '#202623');
    createWall(scene, '#262D29');

    const desk = createOakDesk(2.25, 0.78, 0.72);
    desk.position.set(0, 0, -0.2);
    scene.add(desk);

    const screenA = createSculptedLaptop(undefined, '#8FA87C');
    screenA.position.set(-0.68, 0.75, -0.2);
    screenA.rotation.y = Math.PI;
    scene.add(screenA);

    // Floating deployment pipeline rail & traveling release beacon
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.025, 0.025),
      new THREE.MeshStandardMaterial({ color: '#455249' })
    );
    rail.position.set(0, 1.55, -0.4);
    const packet = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 16, 14),
      new THREE.MeshStandardMaterial({
        color: '#A6C48A',
        emissive: '#A6C48A',
        emissiveIntensity: 0.9,
      })
    );
    packet.position.set(0, 1.55, -0.4);
    scene.add(rail, packet);

    const kabir = buildAnimeCharacterRig('kabir');
    const rohan = buildAnimeCharacterRig('rohan');
    const meera = buildAnimeCharacterRig('meera');
    scene.add(kabir.root, rohan.root, meera.root);

    camera.position.set(0, 1.56, 3.45);
    camera.lookAt(0, 1.06, -0.1);

    update = (t) => {
      const p = (t * 0.45) % 1;
      packet.position.x = -0.75 + p * 1.5;

      poseAnimeCharacter(kabir, {
        x: -0.72,
        z: 0.25,
        rotY: Math.PI - 0.12,
        seated: true,
        torsoLeanX: 0.14,
        leftShoulderX: -0.82,
        leftElbowX: -0.86 + Math.sin(t * 8.5) * 0.08,
        rightShoulderX: -0.82,
        rightElbowX: -0.86 + Math.cos(t * 8.2) * 0.08,
        expression: 'focused',
        blink: isBlink(t, 0.5),
        timeSec: t,
      });

      poseAnimeCharacter(rohan, {
        x: 0.05,
        z: 0.18,
        rotY: 0.28,
        rightShoulderX: -0.85 + Math.sin(t * 1.8) * 0.1,
        rightElbowX: -0.62,
        expression: 'smile',
        blink: isBlink(t, 1.4),
        timeSec: t,
      });

      poseAnimeCharacter(meera, {
        x: 0.78,
        z: 0.15,
        rotY: -0.52,
        leftShoulderX: -0.78 + Math.cos(t * 2.1) * 0.12,
        leftElbowX: -0.58,
        expression: 'smile',
        blink: isBlink(t, 2.5),
        timeSec: t,
      });
    };
  }

  return {
    kind,
    scene,
    camera,
    update,
    dispose: () => disposeSceneResources(scene),
  };
}
