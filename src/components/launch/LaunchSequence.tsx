import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Volume2, VolumeX, ArrowRight } from 'lucide-react';
import { MeridianLogo } from '../ui/MeridianLogo';
import { meridianAudio } from '../../audio/meridianAudio';

interface LaunchSequenceProps {
  audioEnabled: boolean;
  onToggleAudio: (enabled: boolean) => void;
  reducedMotionOverride: boolean;
  onComplete: () => void;
}

interface GraduateRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  cap: THREE.Group;
  tassel: THREE.Group;
  shadow: THREE.Mesh;
  baseX: number;
  phaseOffset: number;
  capStartPos: THREE.Vector3;
}

function createGraduateFigure(
  heightScale: number,
  baseX: number,
  phaseOffset: number
): GraduateRig {
  const root = new THREE.Group();
  root.position.set(baseX, 0, -5.2);
  root.scale.setScalar(heightScale);

  const gownMat = new THREE.MeshStandardMaterial({
    color: 0x181a19,
    roughness: 0.72,
    metalness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x2a2f2b,
    roughness: 0.52,
    metalness: 0.14,
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc9a388,
    roughness: 0.65,
    metalness: 0.04,
  });

  const capMat = new THREE.MeshStandardMaterial({
    color: 0x141615,
    roughness: 0.6,
    metalness: 0.12,
  });

  const tasselMat = new THREE.MeshStandardMaterial({
    color: 0x9aa385,
    roughness: 0.45,
    metalness: 0.25,
  });

  // Ground contact shadow
  const shadowGeo = new THREE.CircleGeometry(0.42, 32);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x202421,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  root.add(shadow);

  // Legs (partially visible beneath tailored academic gown hem)
  const createLeg = (x: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, 0.72, 0);
    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.045, 0.68, 16),
      trimMat
    );
    shin.position.y = -0.34;
    shin.castShadow = true;
    const shoe = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048, 0.11, 8, 12),
      capMat
    );
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.68, 0.045);
    shoe.castShadow = true;
    legGroup.add(shin, shoe);
    return legGroup;
  };

  const leftLeg = createLeg(-0.11);
  const rightLeg = createLeg(0.11);
  root.add(leftLeg, rightLeg);

  // Torso + Draped Academic Gown
  const torso = new THREE.Group();
  torso.position.set(0, 0.88, 0);

  // Lower flowing gown skirt
  const skirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.34, 0.88, 28, 1, false),
    gownMat
  );
  skirt.position.y = -0.18;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  torso.add(skirt);

  // Upper tailored chest & shoulders
  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.21, 0.44, 24),
    gownMat
  );
  chest.position.y = 0.36;
  chest.castShadow = true;
  torso.add(chest);

  // Academic stole / yoke detail in subtle charcoal-olive trim
  const stoleLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.56, 0.02),
    trimMat
  );
  stoleLeft.position.set(-0.085, 0.26, 0.18);
  stoleLeft.rotation.z = 0.06;
  const stoleRight = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.56, 0.02),
    trimMat
  );
  stoleRight.position.set(0.085, 0.26, 0.18);
  stoleRight.rotation.z = -0.06;
  torso.add(stoleLeft, stoleRight);

  // Shoulders bridge
  const shoulders = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.085, 0.26, 8, 16),
    gownMat
  );
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.y = 0.55;
  shoulders.castShadow = true;
  torso.add(shoulders);

  // Articulated Sleeves & Hands
  const createArm = (side: -1 | 1) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.23, 0.53, 0);

    const upperSleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.095, 0.34, 16),
      gownMat
    );
    upperSleeve.position.y = -0.15;
    upperSleeve.castShadow = true;

    const drapeSleeve = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.32, 16),
      gownMat
    );
    drapeSleeve.position.set(0, -0.31, -0.01);
    drapeSleeve.castShadow = true;

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.036, 0.25, 12),
      gownMat
    );
    forearm.position.set(0, -0.4, 0.03);
    forearm.rotation.x = -0.2;

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), skinMat);
    hand.position.set(0, -0.53, 0.055);

    armGroup.add(upperSleeve, drapeSleeve, forearm, hand);
    return armGroup;
  };

  const leftArm = createArm(-1);
  const rightArm = createArm(1);
  torso.add(leftArm, rightArm);

  // Neck & Head
  const head = new THREE.Group();
  head.position.set(0, 0.66, 0);

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.062, 0.1, 16),
    skinMat
  );
  neck.position.y = 0.02;

  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.122, 24, 24),
    skinMat
  );
  cranium.position.y = 0.14;
  cranium.scale.set(0.92, 1.08, 0.96);
  cranium.castShadow = true;

  // Minimalist sculptural hair cap for natural silhouette
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.126, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    capMat
  );
  hair.position.set(0, 0.15, -0.015);
  hair.rotation.x = -0.18;

  head.add(neck, cranium, hair);
  torso.add(head);
  root.add(torso);

  // Mortarboard Graduation Cap (detached from head so it can launch cleanly!)
  const cap = new THREE.Group();
  const skull = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.122, 0.075, 24),
    capMat
  );
  skull.position.y = 0.03;

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.016, 0.32),
    capMat
  );
  board.position.y = 0.075;
  board.rotation.y = Math.PI / 4;
  board.castShadow = true;

  const button = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.015, 12),
    tasselMat
  );
  button.position.y = 0.088;

  const tassel = new THREE.Group();
  tassel.position.set(0.13, 0.08, 0.02);
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.005, 0.005, 0.14, 8),
    tasselMat
  );
  cord.position.y = -0.07;
  const fringe = new THREE.Mesh(
    new THREE.ConeGeometry(0.018, 0.055, 10),
    tasselMat
  );
  fringe.position.y = -0.15;
  tassel.add(cord, fringe);

  cap.add(skull, board, button, tassel);
  const capStartPos = new THREE.Vector3(baseX, (0.88 + 0.66 + 0.24) * heightScale, -5.2);
  cap.position.copy(capStartPos);
  cap.scale.setScalar(heightScale);

  return {
    root,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    cap,
    tassel,
    shadow,
    baseX,
    phaseOffset,
    capStartPos,
  };
}

export const LaunchSequence: React.FC<LaunchSequenceProps> = ({
  audioEnabled,
  onToggleAudio,
  reducedMotionOverride,
  onComplete,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const audioEnabledRef = useRef(audioEnabled);
  audioEnabledRef.current = audioEnabled;

  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<'walk' | 'toss' | 'reveal' | 'exit'>('walk');
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const prefersReducedMotion =
    reducedMotionOverride ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        meridianAudio.stopAll();
        onComplete();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onComplete]);

  // Reduced-motion or non-WebGL accessible 2.4s sequence
  useEffect(() => {
    if (!prefersReducedMotion && !webglUnavailable) return;

    const start = performance.now();
    const total = 2400;
    let voicePlayed = false;

    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const pct = Math.min(1, elapsed / total);
      setProgress(pct);

      if (pct >= 0.25 && !voicePlayed) {
        voicePlayed = true;
        setPhase('reveal');
        if (audioEnabledRef.current) {
          meridianAudio.playSignatureAndVoice(true);
        }
      }
      if (pct >= 0.85) {
        setPhase('exit');
      }
      if (pct >= 1) {
        window.clearInterval(timer);
        onComplete();
      }
    }, 50);

    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, webglUnavailable, onComplete]);

  // Main Three.js 5.6s cinematic launch animation
  useEffect(() => {
    if (prefersReducedMotion || webglUnavailable) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const ivoryBg = new THREE.Color(0xf5f3ee);
    scene.background = ivoryBg;
    scene.fog = new THREE.Fog(0xf5f3ee, 7.5, 22);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.set(0, 1.48, 3.6);
    camera.lookAt(0, 1.25, -3.5);

    // Architectural sunlit sky dome & lighting
    const hemiLight = new THREE.HemisphereLight(0xfffdf8, 0xcac5b9, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.2);
    keyLight.position.set(3.8, 6.8, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd9dfd0, 0.85);
    rimLight.position.set(-4.2, 3.5, -6.0);
    scene.add(rimLight);

    // Warm limestone architectural promenade floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshStandardMaterial({
        color: 0xedeae2,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Subtle architectural stone paver lines for spatial depth
    const lineMat = new THREE.MeshBasicMaterial({
      color: 0xdcd8ce,
      transparent: true,
      opacity: 0.65,
    });
    for (let z = -12; z <= 4; z += 1.6) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(18, 0.015), lineMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.002, z);
      scene.add(strip);
    }

    // Two graduates walking together naturally
    const gradLeft = createGraduateFigure(1.0, -0.54, 0.0);
    const gradRight = createGraduateFigure(0.96, 0.54, Math.PI * 0.42);
    scene.add(gradLeft.root, gradLeft.cap, gradRight.root, gradRight.cap);

    // Subtle sunlit atmospheric dust motes rising softly
    const moteCount = 48;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 7;
      motePos[i * 3 + 1] = 0.4 + Math.random() * 4.5;
      motePos[i * 3 + 2] = -6 + Math.random() * 8;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0x78836b,
      size: 0.026,
      transparent: true,
      opacity: 0.25,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    const TOTAL_MS = 5600;
    const startTime = performance.now();
    let rafId = 0;
    let capLiftTriggered = false;
    let revealTriggered = false;
    let exitTriggered = false;
    let lastPhase: 'walk' | 'toss' | 'reveal' | 'exit' = 'walk';

    const updateGraduate = (grad: GraduateRig, tSec: number, walkEndZ: number) => {
      // 0.0s -> 2.35s: natural stride towards camera
      const walkDuration = 2.35;
      const walkT = Math.min(1, tSec / walkDuration);
      const easedWalk = 1 - Math.pow(1 - walkT, 1.35);
      const curZ = THREE.MathUtils.lerp(-5.2, walkEndZ, easedWalk);
      grad.root.position.z = curZ;

      // Stride amplitude tapers smoothly to stop before cap toss
      const strideEnv = walkT < 0.85 ? 1 : Math.max(0, 1 - (walkT - 0.85) / 0.15);
      const gait = tSec * 5.2 + grad.phaseOffset;
      const swing = Math.sin(gait) * 0.42 * strideEnv;

      grad.leftLeg.rotation.x = swing;
      grad.rightLeg.rotation.x = -swing;
      grad.torso.position.y = 0.88 + Math.abs(Math.cos(gait)) * 0.024 * strideEnv;
      grad.torso.rotation.y = Math.sin(gait) * 0.03 * strideEnv;

      // Arm motion: natural counter-swing during walk, then celebratory lift at 2.15s -> 2.95s
      const tossPrep = THREE.MathUtils.clamp((tSec - 2.05) / 0.45, 0, 1);
      const tossFollow = THREE.MathUtils.clamp((tSec - 2.5) / 0.55, 0, 1);
      const armLift =
        THREE.MathUtils.smoothstep(tossPrep, 0, 1) * 2.15 -
        THREE.MathUtils.smoothstep(tossFollow, 0, 1) * 0.35;

      grad.leftArm.rotation.x = -swing * 0.72 - armLift * 0.35;
      grad.rightArm.rotation.x = swing * 0.72 - armLift;
      grad.rightArm.rotation.z = -0.06 - armLift * 0.14;
      grad.leftArm.rotation.z = 0.06 + armLift * 0.08;

      // Head looks slightly up as caps ascend
      const lookUp = THREE.MathUtils.smoothstep(
        THREE.MathUtils.clamp((tSec - 2.3) / 0.9, 0, 1),
        0,
        1
      );
      grad.head.rotation.x = -lookUp * 0.38;

      // Cap kinematics: sits on head until t = 2.35s, then launches upward with realistic parabola
      const headCapY = (0.88 + 0.66 + 0.24) * grad.root.scale.y;
      if (tSec < 2.35) {
        grad.cap.position.set(
          grad.baseX,
          headCapY + Math.abs(Math.cos(gait)) * 0.024 * strideEnv,
          curZ
        );
        grad.cap.rotation.set(-0.04, 0, 0);
        grad.tassel.rotation.z = Math.sin(gait) * 0.09 * strideEnv;
      } else {
        const flyT = tSec - 2.35;
        // Parabolic flight: v0 = 4.55 m/s, g = 2.35 m/s^2 for dreamy cinematic rise
        const yOffset = 4.55 * flyT - 0.5 * 2.2 * flyT * flyT;
        const spreadX = grad.baseX < 0 ? -0.22 * flyT : 0.22 * flyT;
        const driftZ = 0.52 * flyT;

        grad.cap.position.set(
          grad.baseX + spreadX,
          headCapY + Math.max(0, yOffset),
          curZ + driftZ
        );
        grad.cap.rotation.x = -0.04 - flyT * 1.45;
        grad.cap.rotation.y = flyT * (grad.baseX < 0 ? 1.8 : -1.8);
        grad.cap.rotation.z = flyT * (grad.baseX < 0 ? 0.55 : -0.55);
        grad.tassel.rotation.z = Math.sin(flyT * 7) * 0.35;
      }
    };

    const animate = (now: number) => {
      const elapsedMs = now - startTime;
      const tSec = elapsedMs / 1000;
      const pct = Math.min(1, elapsedMs / TOTAL_MS);
      setProgress(pct);

      // Update phase transitions cleanly
      if (tSec >= 2.25 && lastPhase === 'walk') {
        lastPhase = 'toss';
        setPhase('toss');
      }
      if (tSec >= 2.36 && !capLiftTriggered) {
        capLiftTriggered = true;
        if (audioEnabledRef.current) {
          meridianAudio.playCapLift(true);
        }
      }
      if (tSec >= 3.55 && !revealTriggered) {
        revealTriggered = true;
        lastPhase = 'reveal';
        setPhase('reveal');
        if (audioEnabledRef.current) {
          meridianAudio.playSignatureAndVoice(true);
        }
      }
      if (tSec >= 4.95 && !exitTriggered) {
        exitTriggered = true;
        lastPhase = 'exit';
        setPhase('exit');
      }

      updateGraduate(gradLeft, tSec, -0.45);
      updateGraduate(gradRight, tSec, -0.35);

      // Smooth camera dolly & upward tilt to track rising graduation caps
      const dollyT = THREE.MathUtils.smoothstep(
        THREE.MathUtils.clamp(tSec / 2.6, 0, 1),
        0,
        1
      );
      const tiltT = THREE.MathUtils.smoothstep(
        THREE.MathUtils.clamp((tSec - 2.35) / 1.5, 0, 1),
        0,
        1
      );

      camera.position.z = THREE.MathUtils.lerp(3.6, 2.35, dollyT);
      camera.position.y = THREE.MathUtils.lerp(1.48, 1.56, dollyT) + tiltT * 0.35;
      const lookY = THREE.MathUtils.lerp(1.25, 1.38, dollyT) + tiltT * 2.55;
      const lookZ = THREE.MathUtils.lerp(-3.5, -1.2, dollyT);
      camera.lookAt(0, lookY, lookZ);

      // Gentle atmospheric mote float
      motes.rotation.y = tSec * 0.04;
      motes.position.y = tSec * 0.08;

      renderer?.render(scene, camera);

      if (elapsedMs < TOTAL_MS) {
        rafId = requestAnimationFrame(animate);
      } else {
        onComplete();
      }
    };

    const handleResize = () => {
      if (!container || !renderer) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [prefersReducedMotion, webglUnavailable, onComplete]);

  const handleAudioToggle = async () => {
    const next = !audioEnabled;
    if (next) {
      await meridianAudio.unlock();
      onToggleAudio(true);
      if (phase === 'reveal' || phase === 'exit') {
        meridianAudio.playSignatureAndVoice(true);
      } else {
        meridianAudio.playSubtleTap(true);
      }
    } else {
      meridianAudio.stopAll();
      onToggleAudio(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 overflow-hidden bg-[#F5F3EE] text-[#202421] transition-opacity duration-700 ${
        phase === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="MERIDIAN Launch Experience"
    >
      {/* 3D WebGL Stage or Reduced-Motion Architectural Backdrop */}
      {!prefersReducedMotion && !webglUnavailable ? (
        <div ref={containerRef} className="absolute inset-0 w-full h-full" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-b from-[#F5F3EE] via-[#EFECE4] to-[#E6E2D7] flex items-center justify-center">
          <div className="w-[420px] h-[420px] rounded-full border border-[#78836B]/20 animate-pulse-ring" />
        </div>
      )}

      {/* Subtle warm sunlight vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 24%, rgba(255,253,246,0.45) 0%, rgba(245,243,238,0) 58%, rgba(226,224,217,0.35) 100%)',
        }}
      />

      {/* Top Subtle Header */}
      <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 pt-6">
        <div className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#777B73]">
          Class of 2026 · Beginning of Trajectory
        </div>
        <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#777B73] hidden sm:block">
          {phase === 'walk' && 'Approaching'}
          {phase === 'toss' && 'Ascent'}
          {(phase === 'reveal' || phase === 'exit') && 'Meridian'}
        </div>
      </div>

      {/* Peak Logo Reveal Overlay */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6 transition-all duration-700 ease-out ${
          phase === 'reveal' || phase === 'exit'
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-95 translate-y-3'
        }`}
      >
        <div className="rounded-3xl px-9 py-7 bg-[#F5F3EE]/82 backdrop-blur-md border border-[#E2E0D9]/90 shadow-[0_24px_64px_rgba(32,36,33,0.08)] flex flex-col items-center gap-3 text-center">
          <MeridianLogo
            size="hero"
            variant="light"
            withShine={phase === 'reveal' || phase === 'exit'}
          />
          <p className="text-[12.5px] sm:text-[13.5px] tracking-[0.16em] uppercase text-[#5B6059] font-medium">
            Clarity · Craft · Progression
          </p>
          <p className="text-[12px] text-[#777B73]">
            Preparing your TrackMeridian access gateway...
          </p>
        </div>
      </div>

      {/* Bottom Controls: Audio Opt-In + Skip Intro + Precision Progress Hairline */}
      <div className="absolute inset-x-0 bottom-0 z-20 px-6 sm:px-10 pb-7 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleAudioToggle}
            className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-[13px] font-medium bg-[#FCFBF8]/90 text-[#202421] border border-[#E2E0D9] hover:border-[#78836B] shadow-xs transition-all cursor-pointer"
            aria-pressed={audioEnabled}
          >
            {audioEnabled ? (
              <Volume2 className="w-4 h-4 text-[#5E6853]" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#777B73]" />
            )}
            <span>
              {audioEnabled
                ? 'Welcome Voice: On'
                : 'Welcome Voice: Off · Enable Audio'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              meridianAudio.stopAll();
              onComplete();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-medium bg-[#202421] text-[#F5F3EE] hover:bg-[#313632] shadow-xs transition-colors cursor-pointer"
          >
            <span>Skip intro</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="w-full h-[2px] rounded-full bg-[#E2E0D9] overflow-hidden">
          <div
            className="h-full bg-[#78836B] transition-[width] duration-75 ease-linear"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
};
