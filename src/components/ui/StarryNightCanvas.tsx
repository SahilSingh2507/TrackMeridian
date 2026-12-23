import React, { useEffect, useRef } from 'react';

interface StarryNightCanvasProps {
  reducedMotion?: boolean;
  className?: string;
}

interface Star {
  x: number;
  y: number;
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  twinkleAmp: number;
  driftX: number;
  driftY: number;
  color: string;
  haloColor?: string;
  layer: 0 | 1 | 2;
  hasGleam?: boolean;
  canSparkleBurst?: boolean;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  age: number;
  maxAge: number;
  width: number;
}

function createSeededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Generates an offscreen backdrop containing the deep midnight-blue sky,
 * diagonal Milky Way sapphire/lavender cosmic clouds, and subtle horizon atmosphere.
 */
function buildCosmicBackdrop(width: number, height: number): HTMLCanvasElement {
  const offscreen = document.createElement('canvas');
  offscreen.width = Math.max(1, Math.floor(width));
  offscreen.height = Math.max(1, Math.floor(height));
  const ctx = offscreen.getContext('2d');
  if (!ctx) return offscreen;

  // 1. Deep midnight-blue & navy sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, width * 0.25, height);
  skyGrad.addColorStop(0, '#020614');
  skyGrad.addColorStop(0.32, '#05102B');
  skyGrad.addColorStop(0.68, '#0A1E47');
  skyGrad.addColorStop(0.92, '#102858');
  skyGrad.addColorStop(1, '#08132B');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle warm dusk glow low on the horizon (echoing twilight depth)
  const horizonGlow = ctx.createRadialGradient(
    width * 0.22,
    height * 0.98,
    0,
    width * 0.22,
    height * 0.98,
    Math.max(width, height) * 0.52
  );
  horizonGlow.addColorStop(0, 'rgba(182, 118, 138, 0.20)');
  horizonGlow.addColorStop(0.32, 'rgba(92, 114, 196, 0.14)');
  horizonGlow.addColorStop(0.7, 'rgba(20, 46, 102, 0.06)');
  horizonGlow.addColorStop(1, 'rgba(4, 10, 26, 0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 0, width, height);

  // 3. Soft diagonal Milky Way core glow & sapphire-indigo cosmic clouds
  const bandBlobs = [
    { x: 0.34, y: 0.84, rx: 0.28, ry: 0.16, rot: -0.68, color: 'rgba(116, 148, 245, 0.17)' },
    { x: 0.48, y: 0.66, rx: 0.32, ry: 0.17, rot: -0.66, color: 'rgba(154, 174, 255, 0.20)' },
    { x: 0.50, y: 0.64, rx: 0.16, ry: 0.09, rot: -0.64, color: 'rgba(218, 208, 255, 0.16)' },
    { x: 0.58, y: 0.48, rx: 0.34, ry: 0.19, rot: -0.70, color: 'rgba(72, 138, 242, 0.18)' },
    { x: 0.69, y: 0.30, rx: 0.30, ry: 0.16, rot: -0.66, color: 'rgba(92, 152, 250, 0.16)' },
    { x: 0.78, y: 0.14, rx: 0.22, ry: 0.12, rot: -0.65, color: 'rgba(130, 175, 255, 0.13)' },
    { x: 0.20, y: 0.36, rx: 0.30, ry: 0.20, rot: -0.25, color: 'rgba(38, 92, 198, 0.13)' },
    { x: 0.84, y: 0.72, rx: 0.28, ry: 0.22, rot: 0.30, color: 'rgba(28, 74, 168, 0.12)' },
  ];

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const blob of bandBlobs) {
    ctx.save();
    ctx.translate(width * blob.x, height * blob.y);
    ctx.rotate(blob.rot);
    ctx.scale(1, blob.ry / blob.rx);
    const radius = Math.max(width, height) * blob.rx;
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    grad.addColorStop(0, blob.color);
    grad.addColorStop(0.45, blob.color.replace(/[\d.]+\)$/, '0.07)'));
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 4. Subtle dark cosmic dust rifts inside the Milky Way band for organic depth
  const dustRifts = [
    { x: 0.45, y: 0.68, rx: 0.18, ry: 0.045, rot: -0.72 },
    { x: 0.56, y: 0.46, rx: 0.22, ry: 0.055, rot: -0.68 },
    { x: 0.66, y: 0.28, rx: 0.16, ry: 0.04, rot: -0.64 },
  ];
  for (const rift of dustRifts) {
    ctx.save();
    ctx.translate(width * rift.x, height * rift.y);
    ctx.rotate(rift.rot);
    ctx.scale(1, rift.ry / rift.rx);
    const radius = Math.max(width, height) * rift.rx;
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    grad.addColorStop(0, 'rgba(3, 8, 22, 0.36)');
    grad.addColorStop(0.6, 'rgba(4, 12, 32, 0.15)');
    grad.addColorStop(1, 'rgba(4, 12, 32, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return offscreen;
}

/**
 * Generates an offscreen softly drifting nebula overlay layer.
 */
function buildCloudVeil(width: number, height: number): HTMLCanvasElement {
  const veil = document.createElement('canvas');
  veil.width = Math.max(1, Math.floor(width));
  veil.height = Math.max(1, Math.floor(height));
  const ctx = veil.getContext('2d');
  if (!ctx) return veil;

  const rand = createSeededRandom(9421);
  ctx.globalCompositeOperation = 'screen';

  // Organic cosmic cloud puffs along the galaxy band and upper corners
  for (let i = 0; i < 28; i++) {
    const alongBand = i < 20;
    const t = rand();
    const cx = alongBand
      ? width * (0.28 + t * 0.54 + (rand() - 0.5) * 0.16)
      : width * rand();
    const cy = alongBand
      ? height * (0.88 - t * 0.78 + (rand() - 0.5) * 0.18)
      : height * rand();

    const r = Math.max(width, height) * (0.07 + rand() * 0.13);
    const isLavender = rand() > 0.65;
    const alpha = alongBand ? 0.045 + rand() * 0.04 : 0.025 + rand() * 0.025;
    const color = isLavender
      ? `rgba(176, 152, 255, ${alpha.toFixed(3)})`
      : `rgba(88, 158, 255, ${alpha.toFixed(3)})`;

    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    grad.addColorStop(0, color);
    grad.addColorStop(0.55, color.replace(/[\d.]+\)$/, `${(alpha * 0.35).toFixed(3)})`));
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return veil;
}

function buildStars(width: number, height: number): Star[] {
  const rand = createSeededRandom(42071);
  const isCompact = width < 768;
  const farCount = isCompact ? 170 : 280;
  const midCount = isCompact ? 75 : 125;
  const nearCount = isCompact ? 16 : 24;

  const stars: Star[] = [];
  const coolPalette = ['#FFFFFF', '#E6F0FF', '#CBE0FF', '#D9D6FF', '#FFF3DB'];

  const sampleGalaxyPos = (biasProbability: number): [number, number] => {
    if (rand() < biasProbability) {
      // Cluster naturally along the bottom-left -> top-right Milky Way corridor
      const t = rand();
      const spread = (rand() + rand() - 1) * 0.22;
      const x = ((0.28 + t * 0.54) + spread) * width;
      const y = ((0.90 - t * 0.80) + spread * 0.75) * height;
      return [
        ((x % width) + width) % width,
        ((y % height) + height) % height,
      ];
    }
    return [rand() * width, rand() * height];
  };

  // Layer 0: Tiny distant pinpoint stars
  for (let i = 0; i < farCount; i++) {
    const [x, y] = sampleGalaxyPos(0.45);
    stars.push({
      x,
      y,
      radius: 0.45 + rand() * 0.85,
      baseAlpha: 0.30 + rand() * 0.50,
      twinkleSpeed: 1.0 + rand() * 2.2,
      twinklePhase: rand() * Math.PI * 2,
      twinkleAmp: 0.28 + rand() * 0.42,
      driftX: (0.9 + rand() * 1.2) * 0.9,
      driftY: -(0.35 + rand() * 0.55) * 0.6,
      color: coolPalette[Math.floor(rand() * coolPalette.length)],
      layer: 0,
      canSparkleBurst: i % 5 === 0,
    });
  }

  // Layer 1: Mid-depth luminous stars
  for (let i = 0; i < midCount; i++) {
    const [x, y] = sampleGalaxyPos(0.35);
    const tintRoll = rand();
    const color =
      tintRoll > 0.82
        ? '#FFEBD2'
        : tintRoll > 0.45
          ? '#D6E8FF'
          : '#FFFFFF';
    stars.push({
      x,
      y,
      radius: 1.0 + rand() * 1.15,
      baseAlpha: 0.46 + rand() * 0.44,
      twinkleSpeed: 1.35 + rand() * 2.4,
      twinklePhase: rand() * Math.PI * 2,
      twinkleAmp: 0.32 + rand() * 0.44,
      driftX: 2.0 + rand() * 1.6,
      driftY: -(0.8 + rand() * 0.9),
      color,
      haloColor: tintRoll > 0.82 ? 'rgba(255, 224, 180, 0.36)' : 'rgba(130, 185, 255, 0.42)',
      layer: 1,
      canSparkleBurst: i % 3 === 0,
    });
  }

  // Layer 2: Prominent hero stars with soft glowing halos & gentle pulse
  for (let i = 0; i < nearCount; i++) {
    const [x, y] = sampleGalaxyPos(0.28);
    const warm = i % 5 === 0;
    const hasGleam = i < 16;
    stars.push({
      x,
      y,
      radius: hasGleam ? 1.85 + rand() * 1.05 : 1.55 + rand() * 0.85,
      baseAlpha: 0.72 + rand() * 0.25,
      twinkleSpeed: 1.15 + rand() * 1.65,
      twinklePhase: rand() * Math.PI * 2,
      twinkleAmp: 0.28 + rand() * 0.30,
      driftX: 3.1 + rand() * 2.1,
      driftY: -(1.2 + rand() * 1.1),
      color: warm ? '#FFF4DF' : '#F4F8FF',
      haloColor: warm ? 'rgba(255, 215, 165, 0.56)' : 'rgba(115, 182, 255, 0.62)',
      layer: 2,
      hasGleam,
      canSparkleBurst: true,
    });
  }

  return stars;
}

export const StarryNightCanvas: React.FC<StarryNightCanvasProps> = ({
  reducedMotion = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const mediaQuery =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    let isReduced = reducedMotion || Boolean(mediaQuery?.matches);
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    let backdrop = buildCosmicBackdrop(width, height);
    let cloudVeil = buildCloudVeil(width, height);
    let stars = buildStars(width, height);
    let shootingStars: ShootingStar[] = [];
    let nextShootDelay = 3.2;
    let shootTimer = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      backdrop = buildCosmicBackdrop(width, height);
      cloudVeil = buildCloudVeil(width, height);
      stars = buildStars(width, height);
    };

    const spawnShootingStar = () => {
      const startX = width * (0.12 + Math.random() * 0.72);
      const startY = height * (0.04 + Math.random() * 0.38);
      const angle = 0.42 + Math.random() * 0.35; // gentle downward diagonal
      const dir = Math.random() > 0.3 ? 1 : -1;
      const speed = 420 + Math.random() * 240;
      shootingStars.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed * dir,
        vy: Math.sin(angle) * speed,
        length: 85 + Math.random() * 75,
        age: 0,
        maxAge: 0.85 + Math.random() * 0.45,
        width: 1.4 + Math.random() * 0.7,
      });
    };

    const drawFrame = (elapsedSeconds: number, deltaSeconds: number) => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Paint deep cosmic backdrop
      ctx.drawImage(backdrop, 0, 0, width, height);

      // 2. Slowly drifting cosmic cloud veil
      const cloudOffsetX = Math.sin(elapsedSeconds * 0.045) * 22;
      const cloudOffsetY = Math.cos(elapsedSeconds * 0.036) * 14;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.86 + Math.sin(elapsedSeconds * 0.14) * 0.1;
      ctx.drawImage(
        cloudVeil,
        cloudOffsetX - 24,
        cloudOffsetY - 16,
        width + 48,
        height + 32
      );
      ctx.restore();

      // 3. Multi-depth twinkling & slowly drifting stars
      for (let i = 0; i < stars.length; i++) {
        const star = stars[i];
        if (!isReduced && deltaSeconds > 0) {
          star.x += star.driftX * deltaSeconds;
          star.y += star.driftY * deltaSeconds;
          if (star.x > width + 8) star.x -= width + 16;
          if (star.x < -8) star.x += width + 16;
          if (star.y < -8) star.y += height + 16;
          if (star.y > height + 8) star.y -= height + 16;
        }

        const primaryWave = isReduced
          ? 0
          : Math.sin(elapsedSeconds * star.twinkleSpeed + star.twinklePhase);
        const harmonicWave = isReduced
          ? 0
          : Math.sin(elapsedSeconds * star.twinkleSpeed * 1.73 + star.twinklePhase * 1.6);
        const twinkleWave = primaryWave * 0.68 + harmonicWave * 0.32;
        const sparklePeak =
          !isReduced && star.canSparkleBurst
            ? Math.pow(Math.max(0, harmonicWave * 0.55 + primaryWave * 0.45), 4)
            : 0;

        const alpha = Math.max(
          0.08,
          Math.min(1, star.baseAlpha + twinkleWave * star.twinkleAmp + sparklePeak * 0.38)
        );
        const renderRadius = star.radius * (1 + sparklePeak * 0.38);

        // Soft glowing halo for mid & hero stars (plus shimmering peaks)
        if (star.haloColor && (star.layer === 2 || star.radius > 1.18 || sparklePeak > 0.35)) {
          const haloRadius =
            (star.layer === 2 ? renderRadius * 7.8 : renderRadius * 4.6) *
            (1 + sparklePeak * 0.28);
          const grad = ctx.createRadialGradient(
            star.x,
            star.y,
            0,
            star.x,
            star.y,
            haloRadius
          );
          grad.addColorStop(0, star.haloColor);
          grad.addColorStop(0.45, star.haloColor.replace(/[\d.]+\)$/, '0.16)'));
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.save();
          ctx.globalAlpha = Math.min(1, alpha * (star.layer === 2 ? 0.96 : 0.68 + sparklePeak * 0.25));
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(star.x, star.y, haloRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Crisp star core
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(star.x, star.y, renderRadius, 0, Math.PI * 2);
        ctx.fill();

        // Delicate 4-point gleam on bright stars + crisp sparkle glints on shimmering stars
        if (star.hasGleam || (star.canSparkleBurst && sparklePeak > 0.28)) {
          const glintScale = star.hasGleam
            ? 3.8 + twinkleWave * 1.15 + sparklePeak * 2.4
            : 2.2 + sparklePeak * 2.6;
          const gleamLen = star.radius * glintScale;
          ctx.strokeStyle = star.color;
          ctx.lineWidth = star.hasGleam ? 0.85 : 0.65;
          ctx.globalAlpha = star.hasGleam
            ? Math.min(0.95, alpha * (0.58 + sparklePeak * 0.35))
            : Math.min(0.85, sparklePeak * 0.82);
          ctx.beginPath();
          ctx.moveTo(star.x - gleamLen, star.y);
          ctx.lineTo(star.x + gleamLen, star.y);
          ctx.moveTo(star.x, star.y - gleamLen);
          ctx.lineTo(star.x, star.y + gleamLen);
          ctx.stroke();

          // Subtle diagonal secondary shimmer rays on hero stars during sparkle peaks
          if (star.hasGleam && sparklePeak > 0.22) {
            const diagLen = gleamLen * 0.44;
            ctx.lineWidth = 0.6;
            ctx.globalAlpha = Math.min(0.65, sparklePeak * 0.68);
            ctx.beginPath();
            ctx.moveTo(star.x - diagLen, star.y - diagLen);
            ctx.lineTo(star.x + diagLen, star.y + diagLen);
            ctx.moveTo(star.x - diagLen, star.y + diagLen);
            ctx.lineTo(star.x + diagLen, star.y - diagLen);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 4. Subtle occasional shooting stars
      if (!isReduced && deltaSeconds > 0) {
        shootTimer += deltaSeconds;
        if (shootTimer >= nextShootDelay) {
          spawnShootingStar();
          shootTimer = 0;
          nextShootDelay = 5 + Math.random() * 5.5;
        }

        for (let i = shootingStars.length - 1; i >= 0; i--) {
          const s = shootingStars[i];
          s.age += deltaSeconds;
          if (s.age >= s.maxAge) {
            shootingStars.splice(i, 1);
            continue;
          }
          s.x += s.vx * deltaSeconds;
          s.y += s.vy * deltaSeconds;

          const progress = s.age / s.maxAge;
          const fade = Math.sin(progress * Math.PI);
          const speedMag = Math.hypot(s.vx, s.vy) || 1;
          const tailX = s.x - (s.vx / speedMag) * s.length;
          const tailY = s.y - (s.vy / speedMag) * s.length;

          const trailGrad = ctx.createLinearGradient(tailX, tailY, s.x, s.y);
          trailGrad.addColorStop(0, 'rgba(130, 185, 255, 0)');
          trailGrad.addColorStop(0.65, `rgba(180, 218, 255, ${(0.35 * fade).toFixed(3)})`);
          trailGrad.addColorStop(1, `rgba(255, 255, 255, ${(0.92 * fade).toFixed(3)})`);

          ctx.save();
          ctx.strokeStyle = trailGrad;
          ctx.lineWidth = s.width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 255, 255, ${(0.95 * fade).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.width * 1.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.restore();
    };

    resize();
    drawFrame(0, 0);

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const tick = (now: number) => {
      if (isReduced) return;
      if (document.visibilityState === 'hidden') {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const deltaSeconds = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      const elapsedSeconds = (now - startTime) / 1000;
      lastTime = now;

      drawFrame(elapsedSeconds, deltaSeconds);
      rafId = requestAnimationFrame(tick);
    };

    if (!isReduced) {
      rafId = requestAnimationFrame(tick);
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        lastTime = performance.now();
      }
    };

    const handleMotionPreference = (e: MediaQueryListEvent) => {
      isReduced = reducedMotion || e.matches;
      cancelAnimationFrame(rafId);
      if (isReduced) {
        drawFrame(0, 0);
      } else {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibility);
    mediaQuery?.addEventListener('change', handleMotionPreference);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      mediaQuery?.removeEventListener('change', handleMotionPreference);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 z-0 pointer-events-none select-none ${className}`}
    />
  );
};
