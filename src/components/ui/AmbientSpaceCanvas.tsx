import React, { useEffect, useRef } from 'react';

export type SpaceAmbienceMode =
  | 'hero'
  | 'auth'
  | 'dashboard'
  | 'roadmap'
  | 'skills'
  | 'practice'
  | 'developer'
  | 'minimal';

interface AmbientSpaceCanvasProps {
  mode?: SpaceAmbienceMode;
  theme?: 'light' | 'dark';
  reducedMotion?: boolean;
  className?: string;
}

interface StarParticle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  depth: number;
}

const MODE_CONFIG: Record<
  SpaceAmbienceMode,
  { count: number; speed: number; showPlanet: boolean; showOrbits: boolean; showConstellation: boolean; baseOpacity: number }
> = {
  hero: { count: 110, speed: 0.24, showPlanet: true, showOrbits: true, showConstellation: true, baseOpacity: 0.9 },
  auth: { count: 55, speed: 0.16, showPlanet: true, showOrbits: true, showConstellation: false, baseOpacity: 0.55 },
  dashboard: { count: 38, speed: 0.11, showPlanet: false, showOrbits: true, showConstellation: false, baseOpacity: 0.34 },
  roadmap: { count: 48, speed: 0.13, showPlanet: true, showOrbits: true, showConstellation: true, baseOpacity: 0.42 },
  skills: { count: 45, speed: 0.14, showPlanet: false, showOrbits: true, showConstellation: true, baseOpacity: 0.4 },
  practice: { count: 34, speed: 0.1, showPlanet: false, showOrbits: true, showConstellation: false, baseOpacity: 0.3 },
  developer: { count: 52, speed: 0.15, showPlanet: false, showOrbits: true, showConstellation: true, baseOpacity: 0.44 },
  minimal: { count: 16, speed: 0.06, showPlanet: false, showOrbits: false, showConstellation: false, baseOpacity: 0.2 },
};

export const AmbientSpaceCanvas: React.FC<AmbientSpaceCanvasProps> = ({
  mode = 'dashboard',
  theme = 'light',
  reducedMotion = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const systemReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isReduced = reducedMotion || systemReduced;
    const cfg = MODE_CONFIG[mode];

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let particles: StarParticle[] = [];
    let pointerX = 0;
    let pointerY = 0;

    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const particleCount = isMobile ? Math.round(cfg.count * 0.55) : cfg.count;

    const initParticles = () => {
      particles = Array.from({ length: particleCount }, () => {
        const depth = 0.35 + Math.random() * 0.65;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          r: (0.7 + Math.random() * 1.45) * depth,
          vx: (Math.random() - 0.5) * cfg.speed * depth,
          vy: -(0.06 + Math.random() * cfg.speed) * depth,
          alpha: (0.2 + Math.random() * 0.55) * depth,
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.008 + Math.random() * 0.015,
          depth,
        };
      });
    };

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      width = rect?.width || window.innerWidth;
      height = rect?.height || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particles.length === 0) initParticles();
    };

    resize();
    window.addEventListener('resize', resize);

    const onPointerMove = (e: PointerEvent) => {
      if (isReduced || isMobile) return;
      pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 14;
      pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 10;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let t = 0;

    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);

      const isDark = theme === 'dark' || mode === 'hero';
      const starRgb = isDark ? '245, 243, 238' : '74, 83, 66';
      const oliveRgb = isDark ? '154, 168, 134' : '110, 122, 97';
      const opacityScale = cfg.baseOpacity * (isDark ? 1 : 0.72);

      // Soft cosmic dust nebula wash
      if (mode === 'hero' || mode === 'auth' || mode === 'roadmap') {
        const nebGrad = ctx.createRadialGradient(
          width * 0.72 + pointerX * 0.8,
          height * 0.24 + pointerY * 0.8,
          10,
          width * 0.72,
          height * 0.24,
          Math.max(width, height) * 0.55
        );
        nebGrad.addColorStop(0, `rgba(${oliveRgb}, ${0.14 * opacityScale})`);
        nebGrad.addColorStop(0.55, `rgba(${starRgb}, ${0.03 * opacityScale})`);
        nebGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = nebGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Subtle distant celestial body & atmospheric rim
      if (cfg.showPlanet && width > 420) {
        const px = width * 0.82 + pointerX * 0.5;
        const py = height * 0.22 + pointerY * 0.5;
        const pr = Math.min(width, height) * (mode === 'hero' ? 0.14 : 0.1);

        const bodyGrad = ctx.createRadialGradient(
          px - pr * 0.35,
          py - pr * 0.35,
          pr * 0.08,
          px,
          py,
          pr
        );
        bodyGrad.addColorStop(0, `rgba(${starRgb}, ${0.22 * opacityScale})`);
        bodyGrad.addColorStop(0.6, `rgba(${oliveRgb}, ${0.11 * opacityScale})`);
        bodyGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // Atmospheric crescent highlight
        ctx.beginPath();
        ctx.arc(px, py, pr * 0.99, -Math.PI * 0.82, -Math.PI * 0.12);
        ctx.strokeStyle = `rgba(${starRgb}, ${0.24 * opacityScale})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Tilted planetary ring & orbiting moon
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.28);
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.55, pr * 0.36, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${oliveRgb}, ${0.24 * opacityScale})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        const moonA = t * 0.006;
        ctx.beginPath();
        ctx.arc(Math.cos(moonA) * pr * 1.55, Math.sin(moonA) * pr * 0.36, 3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${starRgb}, ${0.42 * opacityScale})`;
        ctx.fill();
        ctx.restore();
      }

      // Elliptical orbital trajectories
      if (cfg.showOrbits) {
        const cx = width * 0.54 + pointerX * 0.35;
        const cy = height * 0.48 + pointerY * 0.35;
        const rx = Math.max(width, height) * 0.38;
        const ry = rx * 0.32;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.22 + t * 0.00018);

        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${oliveRgb}, ${0.16 * opacityScale})`;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Orbiting celestial satellite node
        const satAngle = t * 0.0032;
        const sx = Math.cos(satAngle) * rx;
        const sy = Math.sin(satAngle) * ry;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${starRgb}, ${0.55 * opacityScale})`;
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.68, ry * 0.68, 0.38, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${starRgb}, ${0.09 * opacityScale})`;
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.restore();
      }

      // Drifting stars & dust particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!isReduced) {
          p.x += p.vx;
          p.y += p.vy;
          p.twinklePhase += p.twinkleSpeed;
          if (p.y < -8) {
            p.y = height + 8;
            p.x = Math.random() * width;
          }
          if (p.x < -8) p.x = width + 8;
          if (p.x > width + 8) p.x = -8;
        }

        const drawX = p.x + pointerX * p.depth * 0.45;
        const drawY = p.y + pointerY * p.depth * 0.45;
        const twinkle = 0.68 + 0.32 * Math.sin(p.twinklePhase);
        const alpha = p.alpha * twinkle * opacityScale;

        ctx.beginPath();
        ctx.arc(drawX, drawY, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${i % 5 === 0 ? oliveRgb : starRgb}, ${alpha})`;
        ctx.fill();
      }

      // Moving constellation links (subtle nearest-neighbor filaments)
      if (cfg.showConstellation && !isMobile) {
        const limit = Math.min(particles.length, 32);
        ctx.lineWidth = 0.65;
        for (let i = 0; i < limit; i++) {
          for (let j = i + 1; j < limit; j++) {
            const dx = particles[i].x - particles[j].x;
            const dy = particles[i].y - particles[j].y;
            const distSq = dx * dx + dy * dy;
            if (distSq < 135 * 135) {
              const fade = (1 - Math.sqrt(distSq) / 135) * 0.14 * opacityScale;
              ctx.strokeStyle = `rgba(${oliveRgb}, ${fade})`;
              ctx.beginPath();
              ctx.moveTo(
                particles[i].x + pointerX * particles[i].depth * 0.45,
                particles[i].y + pointerY * particles[i].depth * 0.45
              );
              ctx.lineTo(
                particles[j].x + pointerX * particles[j].depth * 0.45,
                particles[j].y + pointerY * particles[j].depth * 0.45
              );
              ctx.stroke();
            }
          }
        }
      }
    };

    if (isReduced) {
      renderFrame();
      return () => {
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', onPointerMove);
      };
    }

    let lastTick = performance.now();
    const loop = (now: number) => {
      // Throttle cleanly when tab is hidden
      if (!document.hidden && now - lastTick >= 28) {
        lastTick = now;
        t += 1;
        renderFrame();
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [mode, theme, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
};
