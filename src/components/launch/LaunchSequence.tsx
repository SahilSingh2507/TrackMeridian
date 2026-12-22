import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { MeridianLogo } from '../ui/MeridianLogo';
import { AmbientSpaceCanvas } from '../ui/AmbientSpaceCanvas';
import {
  CharacterId,
  drawGraduationCap,
  drawMeridianCharacter,
} from '../cartoon/meridianCharacters';
import { meridianAudio } from '../../audio/meridianAudio';

interface LaunchSequenceProps {
  audioEnabled: boolean;
  onToggleAudio: (enabled: boolean) => void;
  reducedMotionOverride: boolean;
  onComplete: () => void;
}

type LaunchPhase = 'arrival' | 'celebration' | 'reveal' | 'exit';

const GRADUATE_LINEUP: {
  id: CharacterId;
  xOffset: number;
  depthOffset: number;
  phaseShift: number;
  capSpreadX: number;
  capSpin: number;
}[] = [
  { id: 'meera', xOffset: -0.34, depthOffset: 0.02, phaseShift: 0.0, capSpreadX: -0.05, capSpin: -2.3 },
  { id: 'aarav', xOffset: -0.2, depthOffset: 0.0, phaseShift: 0.7, capSpreadX: -0.03, capSpin: 2.1 },
  { id: 'diya', xOffset: -0.07, depthOffset: 0.03, phaseShift: 1.4, capSpreadX: -0.01, capSpin: -1.9 },
  { id: 'kabir', xOffset: 0.07, depthOffset: 0.01, phaseShift: 0.4, capSpreadX: 0.015, capSpin: 2.4 },
  { id: 'ananya', xOffset: 0.2, depthOffset: 0.025, phaseShift: 1.1, capSpreadX: 0.035, capSpin: -2.2 },
  { id: 'rohan', xOffset: 0.34, depthOffset: 0.005, phaseShift: 1.8, capSpreadX: 0.055, capSpin: 1.9 },
];

function drawCampusCourtyard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tSec: number,
  cameraPanY: number
) {
  // Golden-hour cartoon sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  sky.addColorStop(0, '#9EC4DB');
  sky.addColorStop(0.5, '#E8DFC8');
  sky.addColorStop(1, '#F7E7C4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit glow orb
  const sunX = w * 0.78;
  const sunY = h * 0.22 + cameraPanY * 0.35;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, Math.max(w, h) * 0.38);
  sunGrad.addColorStop(0, 'rgba(255, 248, 222, 0.95)');
  sunGrad.addColorStop(0.3, 'rgba(255, 232, 179, 0.45)');
  sunGrad.addColorStop(1, 'rgba(255, 232, 179, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft drifting clouds
  const drawCloud = (cx: number, cy: number, cw: number) => {
    ctx.fillStyle = 'rgba(255, 252, 244, 0.78)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw * 0.45, cw * 0.16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - cw * 0.2, cy + 4, cw * 0.28, cw * 0.13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + cw * 0.22, cy + 5, cw * 0.26, cw * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCloud(((w * 0.22 + tSec * 12) % (w + 220)) - 110, h * 0.16 + cameraPanY * 0.4, 150);
  drawCloud(((w * 0.64 + tSec * 9) % (w + 240)) - 120, h * 0.11 + cameraPanY * 0.3, 180);

  ctx.save();
  ctx.translate(0, cameraPanY);

  // Distant university clock tower & warm limestone facade
  const horizonY = h * 0.63;
  ctx.fillStyle = '#DDD4C2';
  ctx.fillRect(w * 0.08, horizonY - h * 0.26, w * 0.84, h * 0.26);

  // Roofline & central spire
  ctx.fillStyle = '#6A755E';
  ctx.beginPath();
  ctx.moveTo(w * 0.43, horizonY - h * 0.26);
  ctx.lineTo(w * 0.5, horizonY - h * 0.42);
  ctx.lineTo(w * 0.57, horizonY - h * 0.26);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#EAE2D2';
  ctx.fillRect(w * 0.455, horizonY - h * 0.26, w * 0.09, h * 0.12);
  ctx.fillStyle = '#5E6853';
  ctx.beginPath();
  ctx.arc(w * 0.5, horizonY - h * 0.21, Math.min(w, h) * 0.022, 0, Math.PI * 2);
  ctx.fill();

  // Arched limestone colonnade
  const archCount = 7;
  const startX = w * 0.11;
  const spanW = w * 0.78;
  const archW = spanW / archCount;
  for (let i = 0; i < archCount; i++) {
    const ax = startX + i * archW + archW * 0.5;
    ctx.fillStyle = '#B8AF9C';
    ctx.beginPath();
    ctx.roundRect(ax - archW * 0.3, horizonY - h * 0.17, archW * 0.6, h * 0.17, [24, 24, 0, 0]);
    ctx.fill();
  }

  // Lush cartoon campus trees framing courtyard
  const drawTree = (tx: number, ty: number, r: number) => {
    ctx.fillStyle = '#6E5A49';
    ctx.fillRect(tx - r * 0.14, ty - r * 0.4, r * 0.28, r * 0.85);
    ctx.fillStyle = '#6D7F5C';
    ctx.beginPath();
    ctx.arc(tx, ty - r * 0.55, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#82956F';
    ctx.beginPath();
    ctx.arc(tx - r * 0.35, ty - r * 0.45, r * 0.55, 0, Math.PI * 2);
    ctx.arc(tx + r * 0.38, ty - r * 0.42, r * 0.52, 0, Math.PI * 2);
    ctx.fill();
  };
  drawTree(w * 0.08, horizonY + 12, Math.min(w, h) * 0.11);
  drawTree(w * 0.92, horizonY + 10, Math.min(w, h) * 0.12);

  // Courtyard lawn & warm limestone walkway
  ctx.fillStyle = '#9AA886';
  ctx.fillRect(0, horizonY, w, h * 0.45);

  const walkGrad = ctx.createLinearGradient(0, horizonY, 0, h * 1.1);
  walkGrad.addColorStop(0, '#EFE9DC');
  walkGrad.addColorStop(1, '#DDD6C5');
  ctx.fillStyle = walkGrad;
  ctx.beginPath();
  ctx.moveTo(w * 0.24, horizonY);
  ctx.lineTo(w * 0.76, horizonY);
  ctx.lineTo(w * 1.06, h * 1.12);
  ctx.lineTo(-w * 0.06, h * 1.12);
  ctx.closePath();
  ctx.fill();

  // Paver lines
  ctx.strokeStyle = 'rgba(130, 122, 106, 0.24)';
  ctx.lineWidth = 1.2;
  for (let row = 1; row <= 5; row++) {
    const py = horizonY + row * (h * 0.08);
    ctx.beginPath();
    ctx.moveTo(w * 0.05, py);
    ctx.lineTo(w * 0.95, py);
    ctx.stroke();
  }

  ctx.restore();
}

export const LaunchSequence: React.FC<LaunchSequenceProps> = ({
  audioEnabled,
  onToggleAudio,
  reducedMotionOverride,
  onComplete,
}) => {
  const audioEnabledRef = useRef(audioEnabled);
  audioEnabledRef.current = audioEnabled;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<LaunchPhase>('arrival');

  const prefersReducedMotion =
    reducedMotionOverride ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    void meridianAudio.preload();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        meridianAudio.stopAll();
        onComplete();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onComplete]);

  // Reduced-motion 2.2s accessible sequence
  useEffect(() => {
    if (!prefersReducedMotion) return;
    const start = performance.now();
    const total = 2200;
    let voicePlayed = false;

    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const pct = Math.min(1, elapsed / total);
      setProgress(pct);
      if (pct >= 0.2 && !voicePlayed) {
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

  // Main 5.6s Cartoon Graduation Animation Loop
  useEffect(() => {
    if (prefersReducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const TOTAL_MS = 5600;
    const start = performance.now();
    let rafId = 0;
    let capLiftPlayed = false;
    let revealPlayed = false;

    const render = (now: number) => {
      const elapsedMs = now - start;
      const tSec = elapsedMs / 1000;
      const pct = Math.min(1, elapsedMs / TOTAL_MS);
      setProgress(pct);

      if (tSec >= 2.15 && tSec < 3.65) {
        setPhase((prev) => (prev === 'arrival' ? 'celebration' : prev));
        if (!capLiftPlayed) {
          capLiftPlayed = true;
          if (audioEnabledRef.current) meridianAudio.playCapLift(true);
        }
      } else if (tSec >= 3.65 && tSec < 5.05) {
        setPhase((prev) => (prev !== 'reveal' && prev !== 'exit' ? 'reveal' : prev));
        if (!revealPlayed) {
          revealPlayed = true;
          if (audioEnabledRef.current) meridianAudio.playSignatureAndVoice(true);
        }
      } else if (tSec >= 5.05) {
        setPhase('exit');
      }

      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Camera pans gently downward from courtyard as we tilt up to the sky during cap toss
      const tiltProgress = Math.max(0, Math.min(1, (tSec - 2.35) / 1.35));
      const easedTilt = tiltProgress * tiltProgress * (3 - 2 * tiltProgress);
      const cameraPanY = easedTilt * h * 0.42;

      drawCampusCourtyard(ctx, w, h, tSec, cameraPanY);

      // Draw all 6 graduates walking forward then throwing caps
      const walkProgress = Math.min(1, tSec / 2.1);
      const walkEase = 1 - Math.pow(1 - walkProgress, 1.4);
      const baseScale = Math.min(1.45, Math.max(0.75, Math.min(w / 920, h / 640) * 1.32));

      const isMobile = w < 640;
      const spreadFactor = isMobile ? 1.18 : 1.0;

      for (const grad of GRADUATE_LINEUP) {
        const startY = h * 0.69;
        const endY = h * (0.83 + grad.depthOffset);
        const charY = startY + (endY - startY) * walkEase + cameraPanY;
        const charX = w * 0.5 + grad.xOffset * w * spreadFactor * (0.58 + 0.42 * walkEase);
        const charScale = baseScale * (0.72 + 0.32 * walkEase);

        // Stride eases smoothly to stop at 2.1s
        const strideEnv = walkProgress < 0.85 ? 1 : Math.max(0, 1 - (walkProgress - 0.85) / 0.15);
        const walkPhase = tSec * 7.2 + grad.phaseShift;

        // Arm toss animation (2.1s -> 2.7s)
        const tossPrep = Math.max(0, Math.min(1, (tSec - 1.95) / 0.35));
        const tossUp = Math.max(0, Math.min(1, (tSec - 2.25) / 0.35));
        const rightArmAngle =
          strideEnv * Math.sin(walkPhase) * 0.45 -
          tossPrep * 0.35 -
          tossUp * 2.45;
        const leftArmAngle =
          -strideEnv * Math.sin(walkPhase) * 0.45 - tossUp * 1.95;

        const isTossing = tSec >= 2.25;
        const blink = Math.sin(tSec * 1.8 + grad.phaseShift * 2) > 0.96;

        drawMeridianCharacter(ctx, grad.id, {
          x: charX,
          y: charY,
          scale: charScale,
          walkPhase,
          strideAmp: strideEnv,
          leftArmAngle,
          rightArmAngle,
          lookUp: isTossing ? Math.min(1, (tSec - 2.25) * 2.2) : 0,
          expression: isTossing ? 'excited' : 'smile',
          blink,
          graduationGown: true,
          wearingCap: !isTossing,
          tasselSwing: Math.sin(walkPhase) * 0.15 * strideEnv,
        });

        // Detached ascending graduation cap after t = 2.25s
        if (isTossing) {
          const flyT = tSec - 2.25;
          const capOriginY = charY - 128 * charScale;
          // Parabolic skyward arc
          const capY = capOriginY - (h * 0.56 * flyT - h * 0.1 * flyT * flyT);
          const capX = charX + grad.capSpreadX * w * flyT;
          drawGraduationCap(
            ctx,
            capX,
            capY,
            charScale * 0.95,
            flyT * grad.capSpin,
            Math.sin(flyT * 9 + grad.phaseShift) * 0.55
          );
        }
      }

      if (elapsedMs < TOTAL_MS) {
        rafId = requestAnimationFrame(render);
      } else {
        onComplete();
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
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
      className={`fixed inset-0 z-50 overflow-hidden bg-[#171B18] text-[#F5F3EE] transition-opacity duration-700 ${
        phase === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="MERIDIAN Cartoon Launch Experience"
    >
      {/* Scene 1 & 2: Full-Bleed 60fps Cartoon Graduation Ceremony */}
      {!prefersReducedMotion && (
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 w-full h-full transition-opacity duration-900 ease-out ${
            isRevealPhase ? 'opacity-0' : 'opacity-100'
          }`}
        />
      )}

      {/* Scene 3: Space-Cartoon Orbital Universe for Logo Reveal */}
      <div
        className="absolute inset-0 transition-opacity duration-900 ease-out"
        style={{
          opacity: isRevealPhase ? 1 : 0,
          background:
            'radial-gradient(circle at 52% 28%, #28302A 0%, #1B201D 48%, #121513 100%)',
        }}
      >
        <AmbientSpaceCanvas
          mode="hero"
          theme="dark"
          reducedMotion={prefersReducedMotion}
          className="absolute inset-0 w-full h-full"
        />
      </div>

      {/* Top Subtle Header */}
      <div className="relative z-20 flex items-center justify-between px-6 sm:px-10 pt-6">
        <div
          className={`text-[11px] font-medium uppercase tracking-[0.22em] transition-colors ${
            isRevealPhase ? 'text-[#F5F3EE]/80' : 'text-[#202421]/85'
          }`}
        >
          Class of 2026 · Beginning of Trajectory
        </div>
        <div
          className={`text-[11px] font-medium uppercase tracking-[0.18em] hidden sm:block ${
            isRevealPhase ? 'text-[#F5F3EE]/70' : 'text-[#202421]/75'
          }`}
        >
          {phase === 'arrival' && 'Arrival'}
          {phase === 'celebration' && 'Celebration'}
          {isRevealPhase && 'Meridian'}
        </div>
      </div>

      {/* Scene 3 & 4: Illuminated MERIDIAN Logo Reveal */}
      <div
        className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center px-6 transition-all duration-700 ease-out ${
          isRevealPhase
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-95 translate-y-4'
        }`}
      >
        <div className="relative rounded-3xl px-8 sm:px-11 py-8 bg-[#1B201D]/74 backdrop-blur-xl border border-[#F5F3EE]/16 shadow-[0_28px_80px_rgba(0,0,0,0.48)] flex flex-col items-center gap-3.5 text-center overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 w-72 h-72 rounded-full bg-[#99A788]/22 blur-3xl"
          />
          <MeridianLogo size="hero" variant="dark" withShine={isRevealPhase} />
          <p className="text-[12.5px] sm:text-[13.5px] tracking-[0.18em] uppercase text-[#C8C8C0] font-medium">
            Learn · Build · Connect · Advance
          </p>
          <p className="text-[12px] text-[#989C94]">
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
    </div>
  );
};
