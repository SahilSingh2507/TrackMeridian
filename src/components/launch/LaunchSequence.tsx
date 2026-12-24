import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { TM_LOGO_SRC, TMLogoZoomModal } from '../ui/MeridianLogo';
import { StarryNightCanvas } from '../ui/StarryNightCanvas';
import { AnimeCharacterId } from '../anime3d/animeCast';
import {
  AnimeCharacterRig,
  buildAnimeCharacterRig,
  createStandAloneMortarboard,
  poseAnimeCharacter,
} from '../anime3d/animeCharacterRig';
import { meridianAudio } from '../../audio/meridianAudio';

interface LaunchSequenceProps {
  audioEnabled: boolean;
  onToggleAudio: (enabled: boolean) => void;
  reducedMotionOverride: boolean;
  onComplete: () => void;
}

type LaunchPhase = 'arrival' | 'celebration' | 'reveal' | 'exit';

const GRADUATE_LINEUP: {
  id: AnimeCharacterId;
  xPos: number;
  zStart: number;
  zEnd: number;
  phaseShift: number;
  capSpreadX: number;
  capSpreadZ: number;
  capSpin: [number, number, number];
}[] = [
  { id: 'meera', xPos: -1.65, zStart: -2.2, zEnd: 0.45, phaseShift: 0.0, capSpreadX: -0.55, capSpreadZ: 0.25, capSpin: [2.4, 1.8, -1.5] },
  { id: 'aarav', xPos: -0.98, zStart: -2.4, zEnd: 0.22, phaseShift: 0.7, capSpreadX: -0.32, capSpreadZ: 0.15, capSpin: [-2.1, 2.3, 1.2] },
  { id: 'diya', xPos: -0.32, zStart: -2.05, zEnd: 0.62, phaseShift: 1.4, capSpreadX: -0.1, capSpreadZ: 0.35, capSpin: [2.8, -1.9, 1.6] },
  { id: 'kabir', xPos: 0.34, zStart: -2.15, zEnd: 0.52, phaseShift: 0.4, capSpreadX: 0.14, capSpreadZ: 0.3, capSpin: [-2.6, 2.1, -1.4] },
  { id: 'ananya', xPos: 1.0, zStart: -2.35, zEnd: 0.28, phaseShift: 1.1, capSpreadX: 0.36, capSpreadZ: 0.18, capSpin: [2.2, -2.5, 1.3] },
  { id: 'rohan', xPos: 1.68, zStart: -2.25, zEnd: 0.42, phaseShift: 1.8, capSpreadX: 0.58, capSpreadZ: 0.26, capSpin: [-2.4, -1.7, 1.8] },
];

function buildCampusCourtyardScene(scene: THREE.Scene) {
  scene.background = new THREE.Color('#D8CFB8');
  scene.fog = new THREE.Fog('#E6DCC5', 11, 34);

  // Warm golden-hour sunlight + cool azure bounce light + rim sun
  const hemi = new THREE.HemisphereLight('#C9DFF4', '#8A836E', 0.92);
  scene.add(hemi);

  const sunKey = new THREE.DirectionalLight('#FFE4B8', 2.25);
  sunKey.position.set(6, 9, 7);
  sunKey.castShadow = true;
  sunKey.shadow.mapSize.set(1536, 1536);
  sunKey.shadow.camera.near = 1;
  sunKey.shadow.camera.far = 28;
  sunKey.shadow.camera.left = -6;
  sunKey.shadow.camera.right = 6;
  sunKey.shadow.camera.top = 6;
  sunKey.shadow.camera.bottom = -4;
  sunKey.shadow.bias = -0.0007;
  scene.add(sunKey);

  const goldenRim = new THREE.DirectionalLight('#FFD28A', 1.15);
  goldenRim.position.set(-4, 5, -6);
  scene.add(goldenRim);

  // Courtyard lawn & warm sandstone walkway promenade
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 36),
    new THREE.MeshStandardMaterial({ color: '#7D8E6B', roughness: 0.92 })
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.receiveShadow = true;
  scene.add(lawn);

  const walkway = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.03, 18),
    new THREE.MeshStandardMaterial({ color: '#E9E1CF', roughness: 0.78 })
  );
  walkway.position.set(0, 0.015, 1.5);
  walkway.receiveShadow = true;
  scene.add(walkway);

  // Architectural sandstone campus colonnade & central clock tower
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#D7CEB9', roughness: 0.85 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#5E6853', roughness: 0.72 });
  const archBackdrop = new THREE.Mesh(new THREE.BoxGeometry(14.5, 4.2, 0.9), stoneMat);
  archBackdrop.position.set(0, 2.1, -6.4);
  archBackdrop.castShadow = true;
  archBackdrop.receiveShadow = true;
  scene.add(archBackdrop);

  for (let i = -3; i <= 3; i++) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 3.8, 16), stoneMat);
    col.position.set(i * 2.0, 1.9, -5.65);
    col.castShadow = true;
    scene.add(col);
  }

  // Central spire tower rising cleanly in golden background
  const towerBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 6.2, 1.4), stoneMat);
  towerBody.position.set(0, 3.1, -6.6);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.4, 4), trimMat);
  spire.position.set(0, 7.35, -6.6);
  spire.rotation.y = Math.PI / 4;
  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.1, 24),
    new THREE.MeshStandardMaterial({ color: '#F9F4E8', emissive: '#FFE8B8', emissiveIntensity: 0.2 })
  );
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 5.2, -5.88);
  scene.add(towerBody, spire, clockFace);

  // Soft sunlit botanical trees framing the courtyard
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#644F3E', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#5E724F', roughness: 0.78 });
  const treeCoords: [number, number, number][] = [
    [-4.3, -4.4, 1.15],
    [4.3, -4.4, 1.2],
    [-3.7, -0.8, 0.92],
    [3.8, -0.9, 0.95],
  ];
  for (const [tx, tz, sc] of treeCoords) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * sc, 0.18 * sc, 1.9 * sc, 12), trunkMat);
    trunk.position.set(tx, 0.95 * sc, tz);
    trunk.castShadow = true;
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.95 * sc, 16, 14), leafMat);
    crown.position.set(tx, 2.25 * sc, tz);
    crown.scale.set(1.1, 0.95, 1.0);
    crown.castShadow = true;
    scene.add(trunk, crown);
  }
}

export const LaunchSequence: React.FC<LaunchSequenceProps> = ({
  audioEnabled,
  onToggleAudio,
  reducedMotionOverride,
  onComplete,
}) => {
  const audioEnabledRef = useRef(audioEnabled);
  audioEnabledRef.current = audioEnabled;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<LaunchPhase>('arrival');
  const [logoZoomOpen, setLogoZoomOpen] = useState(false);
  const logoZoomOpenRef = useRef(false);
  logoZoomOpenRef.current = logoZoomOpen;

  const prefersReducedMotion =
    reducedMotionOverride ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    void meridianAudio.preload();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !logoZoomOpenRef.current) {
        meridianAudio.stopAll();
        onComplete();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onComplete]);

  // Accessible 2.2s reduced-motion sequence
  useEffect(() => {
    if (!prefersReducedMotion) return;
    let lastTick = performance.now();
    let elapsed = 0;
    const total = 2200;
    let voicePlayed = false;

    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = now - lastTick;
      lastTick = now;
      if (logoZoomOpenRef.current) return;
      elapsed += dt;
      const pct = Math.min(1, elapsed / total);
      setProgress(pct);
      if (pct >= 0.22 && !voicePlayed) {
        voicePlayed = true;
        setPhase('reveal');
        if (audioEnabledRef.current) meridianAudio.playSignatureAndVoice(true);
      }
      if (pct >= 0.85) setPhase('exit');
      if (pct >= 1) {
        window.clearInterval(timer);
        onComplete();
      }
    }, 45);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion, onComplete]);

  // Full-screen 6.0s 3D Anime-Inspired Cinematic Graduation Film Opening
  useEffect(() => {
    if (prefersReducedMotion) return;
    const host = containerRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      // Fallback straight to logo reveal timing if WebGL unavailable
      const t = window.setTimeout(() => onComplete(), 2000);
      return () => window.clearTimeout(t);
    }

    const r = renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.domElement.className = 'w-full h-full block';
    host.innerHTML = '';
    host.appendChild(r.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 60);
    buildCampusCourtyardScene(scene);

    // Build all 6 original Indian graduates in academic gowns & mortarboards
    const graduates: {
      rig: AnimeCharacterRig;
      spec: (typeof GRADUATE_LINEUP)[number];
      flyingCap: { cap: THREE.Group; tassel: THREE.Group };
    }[] = GRADUATE_LINEUP.map((spec) => {
      const rig = buildAnimeCharacterRig(spec.id, {
        graduationGown: true,
        hasCap: true,
      });
      scene.add(rig.root);

      const flyingCap = createStandAloneMortarboard();
      flyingCap.cap.visible = false;
      scene.add(flyingCap.cap);

      return { rig, spec, flyingCap };
    });

    const handleResize = () => {
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      r.setSize(w, h, false);
      camera.aspect = w / h;
      // Slightly wider field-of-view on portrait/mobile screens so all 6 graduates frame cleanly
      camera.fov = w < 640 ? 54 : 38;
      camera.updateProjectionMatrix();
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    const TOTAL_MS = 6000;
    let lastNow = performance.now();
    let elapsedMs = 0;
    let rafId = 0;
    let capLiftPlayed = false;
    let revealPlayed = false;

    const renderFrame = (now: number) => {
      const dt = now - lastNow;
      lastNow = now;
      if (!logoZoomOpenRef.current) {
        elapsedMs += dt;
      }
      const tSec = elapsedMs / 1000;
      const pct = Math.min(1, elapsedMs / TOTAL_MS);
      setProgress(pct);

      if (tSec >= 2.85 && tSec < 4.25) {
        setPhase((prev) => (prev === 'arrival' ? 'celebration' : prev));
        if (!capLiftPlayed) {
          capLiftPlayed = true;
          if (audioEnabledRef.current) meridianAudio.playCapLift(true);
        }
      } else if (tSec >= 4.25 && tSec < 5.45) {
        setPhase((prev) => (prev !== 'reveal' && prev !== 'exit' ? 'reveal' : prev));
        if (!revealPlayed) {
          revealPlayed = true;
          if (audioEnabledRef.current) meridianAudio.playSignatureAndVoice(true);
        }
      } else if (tSec >= 5.45) {
        setPhase('exit');
      }

      // Camera progression:
      // 0 - 1.5s: cinematic dolly in on standing cohort
      // 1.5 - 3.1s: subtle tracking as graduates walk forward
      // 3.1 - 4.4s: smooth tilt upward following caps soaring skyward
      const dollyT = Math.min(1, tSec / 3.1);
      const tiltT = Math.max(0, Math.min(1, (tSec - 3.15) / 1.1));
      const smoothTilt = tiltT * tiltT * (3 - 2 * tiltT);

      camera.position.set(
        Math.sin(tSec * 0.45) * 0.12,
        1.48 - dollyT * 0.1 + smoothTilt * 0.25,
        6.2 - dollyT * 1.35
      );
      camera.lookAt(0, 1.25 + smoothTilt * 2.55, 0.2);

      // Character & cap animation
      const walkT = Math.min(1, tSec / 2.85);
      const walkEase = 1 - Math.pow(1 - walkT, 1.25);
      const isTossing = tSec >= 3.0;
      const tossTime = Math.max(0, tSec - 3.0);

      for (const { rig, spec, flyingCap } of graduates) {
        const z = spec.zStart + (spec.zEnd - spec.zStart) * walkEase;
        const stride = walkT < 0.88 ? 0.92 : Math.max(0, (1 - walkT) / 0.12);
        const blink = Math.sin(tSec * 1.7 + spec.phaseShift * 2) > 0.965;

        // Anticipation crouch & smooth upward throw of mortarboards
        const prep = Math.max(0, Math.min(1, (tSec - 2.7) / 0.3));
        const throwUp = Math.max(0, Math.min(1, (tSec - 2.95) / 0.32));
        const rightShoulderX = isTossing
          ? -2.55 * throwUp
          : -0.15 + prep * 0.35;
        const leftShoulderX = isTossing ? -2.05 * throwUp : undefined;

        poseAnimeCharacter(rig, {
          x: spec.xPos,
          z,
          rotY: -spec.xPos * 0.08,
          walkPhase: tSec * 6.4 + spec.phaseShift,
          strideAmp: stride,
          rightShoulderX,
          rightElbowX: isTossing ? -0.25 : undefined,
          leftShoulderX,
          headPitch: isTossing ? -0.38 * throwUp : 0,
          expression: isTossing ? 'excited' : 'smile',
          blink,
          timeSec: tSec,
          capDetached: isTossing,
          tasselSwing: Math.sin(tSec * 5 + spec.phaseShift) * 0.14 * stride,
        });

        if (isTossing) {
          flyingCap.cap.visible = true;
          const capStartY = 1.74;
          const vy = 4.65;
          const g = 3.6;
          flyingCap.cap.position.set(
            spec.xPos + spec.capSpreadX * tossTime,
            capStartY + vy * tossTime - 0.5 * g * tossTime * tossTime,
            z + spec.capSpreadZ * tossTime
          );
          flyingCap.cap.rotation.set(
            spec.capSpin[0] * tossTime,
            spec.capSpin[1] * tossTime,
            spec.capSpin[2] * tossTime
          );
          flyingCap.tassel.rotation.z = Math.sin(tossTime * 12) * 0.65;
        }
      }

      r.render(scene, camera);

      if (elapsedMs < TOTAL_MS) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        onComplete();
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m?.dispose();
        }
      });
      r.dispose();
    };
  }, [prefersReducedMotion, onComplete]);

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

  const isRevealPhase = phase === 'reveal' || phase === 'exit' || prefersReducedMotion;

  return (
    <div
      className={`fixed inset-0 z-50 overflow-hidden bg-[#040B1A] text-[#F5F3EE] transition-opacity duration-700 ${
        phase === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="MERIDIAN 3D Launch Experience"
    >
      {/* Scene 1–3: Full-Screen 3D Anime University Courtyard Ceremony */}
      {!prefersReducedMotion && (
        <div
          ref={containerRef}
          className={`absolute inset-0 w-full h-full transition-opacity duration-900 ease-out ${
            isRevealPhase ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        />
      )}

      {/* Scene 4–6: Starry Zenith Logo Reveal Backdrop */}
      <div
        className={`absolute inset-0 transition-opacity duration-900 ease-out ${
          isRevealPhase ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <StarryNightCanvas reducedMotion={prefersReducedMotion} />
      </div>

      {/* Top Subtle Cinematic Header */}
      <div className="relative z-20 flex items-center justify-between px-6 sm:px-10 pt-6">
        <div
          className={`text-[11px] font-medium uppercase tracking-[0.22em] transition-colors ${
            isRevealPhase ? 'text-[#F5F3EE]/85' : 'text-[#202421]/85'
          }`}
        >
          Class of 2026 · Beginning of Trajectory
        </div>
        <div
          className={`text-[11px] font-medium uppercase tracking-[0.18em] hidden sm:block ${
            isRevealPhase ? 'text-[#F5F3EE]/75' : 'text-[#202421]/75'
          }`}
        >
          {phase === 'arrival' && 'Courtyard Arrival'}
          {phase === 'celebration' && 'Celebration'}
          {isRevealPhase && 'TrackMeridian'}
        </div>
      </div>

      {/* Scene 4: Illuminated TM Logo Reveal */}
      <div
        className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-6 transition-all duration-700 ease-out ${
          isRevealPhase
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-95 translate-y-4'
        }`}
      >
        <div className="relative rounded-3xl px-6 sm:px-10 py-7 sm:py-8 bg-[#0B142B]/72 backdrop-blur-xl border border-[#C8DAFA]/20 shadow-[0_28px_80px_rgba(0,0,0,0.52)] flex flex-col items-center gap-4 text-center overflow-hidden max-w-[92vw] sm:max-w-[540px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 w-72 h-72 rounded-full bg-[#A6B397]/22 blur-3xl"
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-opacity duration-1000 ${
              isRevealPhase ? 'opacity-100' : 'opacity-0'
            } bg-[radial-gradient(circle_at_50%_42%,rgba(196,181,253,0.22),transparent_65%)]`}
          />
          <button
            type="button"
            onClick={() => setLogoZoomOpen(true)}
            title="Click or tap to zoom logo"
            aria-label="Click or tap to zoom TM logo"
            className={`pointer-events-auto cursor-zoom-in relative overflow-hidden rounded-2xl border border-[#E5DFFF]/35 shadow-[0_0_45px_rgba(167,139,250,0.32)] transition-all duration-700 ease-out hover:scale-[1.02] active:scale-[0.99] ${
              isRevealPhase ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'
            }`}
          >
            <img
              src={TM_LOGO_SRC}
              alt="TrackMeridian TM Logo"
              className="w-[290px] sm:w-[400px] md:w-[440px] max-w-full h-auto aspect-[2/1] object-contain block select-none"
              draggable={false}
            />
            {isRevealPhase && (
              <div
                className="pointer-events-none absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent animate-shine"
                aria-hidden="true"
              />
            )}
          </button>
          <p className="relative text-[12.5px] sm:text-[13.5px] tracking-[0.18em] uppercase text-[#DCE3F2] font-medium">
            Learn · Build · Connect · Advance
          </p>
          <p className="relative text-[12px] text-[#A4B3CE]">
            Preparing your TrackMeridian workspace...
          </p>
        </div>
      </div>

      {/* Bottom Controls: Audio Opt-In + Skip Intro + Timeline */}
      <div className="absolute inset-x-0 bottom-0 z-30 px-6 sm:px-10 pb-7 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleAudioToggle}
            className="inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-[13px] font-medium bg-[#FCFBF8]/92 text-[#202421] border border-[#E2E0D9] hover:border-[#78836B] shadow-sm transition-all cursor-pointer"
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
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-medium bg-[#F5F3EE] text-[#202421] hover:bg-white shadow-sm transition-colors cursor-pointer"
          >
            <span>Skip intro</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="w-full h-[2px] rounded-full bg-[#F5F3EE]/25 overflow-hidden">
          <div
            className="h-full bg-[#A6B397] transition-[width] duration-75 ease-linear"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </div>
      <TMLogoZoomModal open={logoZoomOpen} onClose={() => setLogoZoomOpen(false)} />
    </div>
  );
};
