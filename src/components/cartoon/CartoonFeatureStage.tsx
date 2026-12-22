import React, { useEffect, useRef } from 'react';
import { FeatureVisualKind } from '../ui/FeatureVisualMotion';
import { drawMeridianCharacter } from './meridianCharacters';

interface CartoonFeatureStageProps {
  kind: FeatureVisualKind;
  variant?: 'card' | 'dashboard';
  active?: boolean;
  className?: string;
}

function drawDeskAndLaptop(
  ctx: CanvasRenderingContext2D,
  deskX: number,
  deskY: number,
  deskW: number,
  laptopX: number,
  facingRight = true,
  screenColor = '#232824'
) {
  // Warm oak desk top & legs
  ctx.fillStyle = '#C9A882';
  ctx.beginPath();
  ctx.roundRect(deskX, deskY, deskW, 10, 4);
  ctx.fill();
  ctx.fillStyle = '#8F7151';
  ctx.fillRect(deskX + 10, deskY + 10, 7, 36);
  ctx.fillRect(deskX + deskW - 17, deskY + 10, 7, 36);

  // Laptop base
  ctx.fillStyle = '#D6D4CD';
  ctx.beginPath();
  ctx.roundRect(laptopX - 18, deskY - 4, 36, 4, 2);
  ctx.fill();

  // Angled laptop lid/screen
  ctx.save();
  ctx.translate(laptopX + (facingRight ? 12 : -12), deskY - 4);
  ctx.rotate(facingRight ? -0.22 : 0.22);
  ctx.fillStyle = '#333834';
  ctx.beginPath();
  ctx.roundRect(facingRight ? -2 : -26, -28, 28, 28, 3);
  ctx.fill();
  ctx.fillStyle = screenColor;
  ctx.beginPath();
  ctx.roundRect(facingRight ? 0 : -24, -26, 24, 24, 2);
  ctx.fill();
  ctx.restore();
}

export const CartoonFeatureStage: React.FC<CartoonFeatureStageProps> = ({
  kind,
  variant = 'card',
  active = true,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let rafId = 0;

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      w = rect?.width || 360;
      h = rect?.height || 170;
      dpr = Math.min(window.devicePixelRatio || 1, 1.6);
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const drawScene = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const sc = Math.min(1.12, Math.max(0.68, h / 170)) * (variant === 'dashboard' ? 1.04 : 0.94);
      const floorY = h * 0.9;
      const blink = Math.sin(t * 1.4) > 0.96;

      // Soft warm floor strip
      ctx.fillStyle = isDark ? 'rgba(28, 32, 29, 0.55)' : 'rgba(236, 232, 222, 0.62)';
      ctx.fillRect(0, floorY - 6, w, h - floorY + 6);

      if (kind === 'roadmap') {
        // Meera at laptop exploring animated orbital checkpoints
        drawDeskAndLaptop(ctx, w * 0.14, floorY - 36, 110, w * 0.31, true);
        drawMeridianCharacter(ctx, 'meera', {
          x: w * 0.21,
          y: floorY - 4,
          scale: sc * 0.88,
          seated: true,
          rightArmAngle: -0.95 + Math.sin(t * 3) * 0.12,
          leftArmAngle: -0.75,
          expression: 'smile',
          blink,
        });

        // Floating roadmap panel with illuminating milestones
        const panelX = w * 0.48;
        const panelY = h * 0.16;
        const panelW = w * 0.44;
        const panelH = h * 0.56;
        ctx.fillStyle = isDark ? 'rgba(34, 39, 35, 0.9)' : 'rgba(252, 251, 248, 0.92)';
        ctx.strokeStyle = 'rgba(120, 131, 107, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(panelX, panelY, panelW, panelH, 12);
        ctx.fill();
        ctx.stroke();

        // Winding path & 4 checkpoints
        const progress = (t * 0.25) % 1;
        const pts = [
          { x: panelX + panelW * 0.14, y: panelY + panelH * 0.68 },
          { x: panelX + panelW * 0.38, y: panelY + panelH * 0.36 },
          { x: panelX + panelW * 0.64, y: panelY + panelH * 0.62 },
          { x: panelX + panelW * 0.86, y: panelY + panelH * 0.28 },
        ];
        ctx.strokeStyle = 'rgba(120, 131, 107, 0.38)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();

        pts.forEach((p, idx) => {
          const lit = idx / (pts.length - 1) <= progress + 0.08;
          ctx.beginPath();
          ctx.arc(p.x, p.y, lit ? 6.5 : 5, 0, Math.PI * 2);
          ctx.fillStyle = lit ? '#78836B' : '#B7B5AD';
          ctx.fill();
          if (lit) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(120, 131, 107, 0.32)';
            ctx.stroke();
          }
        });
      } else if (kind === 'skills') {
        // Aarav analyzing animated proficiency bars & skill improvement
        drawMeridianCharacter(ctx, 'aarav', {
          x: w * 0.24,
          y: floorY,
          scale: sc * 0.86,
          rightArmAngle: -1.1 + Math.sin(t * 2.1) * 0.08,
          leftArmAngle: 0.2,
          expression: 'smile',
          blink,
        });

        const bx = w * 0.42;
        const by = h * 0.14;
        const bw = w * 0.5;
        const bh = h * 0.66;
        ctx.fillStyle = isDark ? 'rgba(34, 39, 35, 0.92)' : 'rgba(252, 251, 248, 0.92)';
        ctx.strokeStyle = 'rgba(120, 131, 107, 0.4)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 12);
        ctx.fill();
        ctx.stroke();

        const bars = [
          { label: 'Systems', base: 0.72, color: '#6E7F5C' },
          { label: 'Algorithms', base: 0.84, color: '#536B4E' },
          { label: 'Weak Area ↑', base: 0.48 + Math.abs(Math.sin(t * 0.8)) * 0.32, color: '#C58F4B' },
        ];
        bars.forEach((b, i) => {
          const ry = by + 18 + i * (bh * 0.26);
          ctx.fillStyle = isDark ? '#D5D4CC' : '#3C403B';
          ctx.font = '600 10px -apple-system, sans-serif';
          ctx.fillText(b.label, bx + 12, ry);
          ctx.fillStyle = 'rgba(120, 131, 107, 0.18)';
          ctx.beginPath();
          ctx.roundRect(bx + 12, ry + 5, bw - 24, 7, 4);
          ctx.fill();
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.roundRect(bx + 12, ry + 5, (bw - 24) * b.base, 7, 4);
          ctx.fill();
        });
      } else if (kind === 'learning') {
        // Ananya in warm library with turning book pages & laptop course UI
        drawDeskAndLaptop(ctx, w * 0.18, floorY - 36, w * 0.64, w * 0.44, true, '#536B4E');
        drawMeridianCharacter(ctx, 'ananya', {
          x: w * 0.26,
          y: floorY - 4,
          scale: sc * 0.88,
          seated: true,
          rightArmAngle: -0.9 + Math.sin(t * 2.6) * 0.1,
          leftArmAngle: -0.7,
          expression: 'focused',
          blink,
        });

        // Open animated book with fluttering page
        const bookX = w * 0.64;
        const bookY = floorY - 42;
        ctx.fillStyle = '#FCFBF8';
        ctx.strokeStyle = '#8F6D42';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bookX - 24, bookY - 6, 48, 12, 3);
        ctx.fill();
        ctx.stroke();

        // Animated turning page arc
        const pageFlip = (t * 0.9) % 1;
        const pageAngle = -Math.PI * pageFlip;
        ctx.save();
        ctx.translate(bookX, bookY - 2);
        ctx.rotate(pageAngle);
        ctx.fillStyle = '#F7F3E8';
        ctx.fillRect(0, -1, 20, 2);
        ctx.restore();

        // Floating knowledge dots rising
        for (let i = 0; i < 4; i++) {
          const fy = bookY - 18 - ((t * 18 + i * 16) % 44);
          const fx = bookX - 18 + i * 12 + Math.sin(t * 2 + i) * 4;
          ctx.beginPath();
          ctx.arc(fx, fy, 3, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(120, 131, 107, 0.72)';
          ctx.fill();
        }
      } else if (kind === 'practice') {
        // Multidisciplinary trio: Kabir (coding), Rohan (electronics wave), Diya (mechanical gears)
        drawMeridianCharacter(ctx, 'kabir', {
          x: w * 0.22,
          y: floorY,
          scale: sc * 0.78,
          rightArmAngle: -0.9 + Math.sin(t * 4) * 0.08,
          expression: 'focused',
          blink,
        });
        drawMeridianCharacter(ctx, 'rohan', {
          x: w * 0.5,
          y: floorY,
          scale: sc * 0.78,
          rightArmAngle: -1.1 + Math.cos(t * 2.4) * 0.14,
          expression: 'smile',
          blink: !blink && Math.sin(t * 1.1) > 0.96,
        });
        drawMeridianCharacter(ctx, 'diya', {
          x: w * 0.78,
          y: floorY,
          scale: sc * 0.78,
          leftArmAngle: -0.85 + Math.sin(t * 2.2) * 0.1,
          expression: 'excited',
          blink,
        });

        // Floating electronics sine wave + rotating gear above
        ctx.strokeStyle = '#6E7F5C';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = w * 0.38; x <= w * 0.62; x += 4) {
          const y = h * 0.22 + Math.sin(x * 0.12 - t * 4) * 9;
          if (x === w * 0.38) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Rotating gear above Diya
        ctx.save();
        ctx.translate(w * 0.8, h * 0.22);
        ctx.rotate(t * 1.2);
        ctx.strokeStyle = '#8F6D42';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.stroke();
        for (let a = 0; a < 6; a++) {
          const ang = (a * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * 11, Math.sin(ang) * 11);
          ctx.lineTo(Math.cos(ang) * 16, Math.sin(ang) * 16);
          ctx.stroke();
        }
        ctx.restore();
      } else if (kind === 'coding') {
        // Kabir coding -> error -> debug -> green test pass
        drawDeskAndLaptop(ctx, w * 0.14, floorY - 36, 110, w * 0.32, true, '#1D221F');
        const cycle = (t * 0.35) % 3; // 0-1 coding, 1-2 debug, 2-3 green pass
        const isPass = cycle >= 2;
        const isErr = cycle >= 1 && cycle < 2;

        drawMeridianCharacter(ctx, 'kabir', {
          x: w * 0.21,
          y: floorY - 4,
          scale: sc * 0.88,
          seated: true,
          rightArmAngle: -0.95 + Math.sin(t * 8) * 0.08,
          leftArmAngle: -0.95 - Math.sin(t * 8) * 0.08,
          expression: isPass ? 'excited' : isErr ? 'focused' : 'smile',
          blink,
        });

        // Code terminal window
        const tx = w * 0.48;
        const ty = h * 0.14;
        const tw = w * 0.45;
        const th = h * 0.64;
        ctx.fillStyle = '#1E2320';
        ctx.beginPath();
        ctx.roundRect(tx, ty, tw, th, 10);
        ctx.fill();

        // Animated code lines
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = i === 2 && isErr ? '#D97B6C' : '#96A684';
          const lw = tw * (0.45 + ((i * 19) % 35) / 100);
          ctx.beginPath();
          ctx.roundRect(tx + 12, ty + 16 + i * 14, lw, 5, 2);
          ctx.fill();
        }

        // Status pill
        ctx.fillStyle = isPass ? '#536B4E' : isErr ? '#8F4A44' : '#6A755E';
        ctx.beginPath();
        ctx.roundRect(tx + 12, ty + th - 26, tw - 24, 16, 6);
        ctx.fill();
        ctx.fillStyle = '#FCFBF8';
        ctx.font = '600 9.5px ui-monospace, monospace';
        ctx.fillText(
          isPass ? '✓ All Tests Passed' : isErr ? '! Fixing Edge Case' : '> Running Suite...',
          tx + 18,
          ty + th - 14.5
        );
      } else if (kind === 'interview') {
        // Diya in structured AI Interview UI room (no robot!)
        drawDeskAndLaptop(ctx, w * 0.12, floorY - 36, 104, w * 0.3, true, '#252B27');
        const speak = Math.sin(t * 2.5) > -0.2;
        drawMeridianCharacter(ctx, 'diya', {
          x: w * 0.2,
          y: floorY - 4,
          scale: sc * 0.88,
          seated: true,
          rightArmAngle: speak ? -0.95 + Math.sin(t * 3) * 0.15 : -0.85,
          leftArmAngle: -0.75,
          expression: speak ? 'speaking' : 'smile',
          speakPhase: t * 9,
          blink,
        });

        // AI Interviewer Software UI Panel
        const ix = w * 0.47;
        const iy = h * 0.14;
        const iw = w * 0.46;
        const ih = h * 0.66;
        ctx.fillStyle = isDark ? 'rgba(34, 39, 35, 0.94)' : 'rgba(252, 251, 248, 0.95)';
        ctx.strokeStyle = 'rgba(120, 131, 107, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(ix, iy, iw, ih, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#5E6853';
        ctx.font = '600 9.5px -apple-system, sans-serif';
        ctx.fillText('INTERVIEW PROMPT', ix + 12, iy + 18);

        // Animated audio waveform
        ctx.strokeStyle = '#78836B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = ix + 12; x <= ix + iw - 12; x += 4) {
          const env = Math.sin(((x - (ix + 12)) / (iw - 24)) * Math.PI);
          const y = iy + ih * 0.54 + Math.sin(x * 0.14 - t * 6) * (speak ? 10 : 3) * env;
          if (x === ix + 12) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Rubric feedback bar
        ctx.fillStyle = 'rgba(83, 107, 78, 0.18)';
        ctx.beginPath();
        ctx.roundRect(ix + 12, iy + ih - 24, iw - 24, 12, 6);
        ctx.fill();
        ctx.fillStyle = '#536B4E';
        ctx.beginPath();
        ctx.roundRect(ix + 12, iy + ih - 24, (iw - 24) * (0.65 + Math.sin(t * 0.7) * 0.18), 12, 6);
        ctx.fill();
      } else if (kind === 'projects') {
        // Rohan building, testing & deploying project
        drawDeskAndLaptop(ctx, w * 0.13, floorY - 36, 106, w * 0.3, true, '#202622');
        drawMeridianCharacter(ctx, 'rohan', {
          x: w * 0.2,
          y: floorY - 4,
          scale: sc * 0.88,
          seated: true,
          rightArmAngle: -0.95 + Math.sin(t * 4.5) * 0.1,
          expression: 'smile',
          blink,
        });

        // Build -> Test -> Deploy pipeline nodes
        const px = w * 0.48;
        const py = h * 0.26;
        const pw = w * 0.44;
        const steps = ['Design', 'Test', 'Deploy'];
        const activeIdx = Math.floor((t * 0.7) % 3);
        ctx.strokeStyle = 'rgba(120, 131, 107, 0.35)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(px + 18, py + 24);
        ctx.lineTo(px + pw - 18, py + 24);
        ctx.stroke();

        steps.forEach((st, idx) => {
          const sx = px + 18 + idx * ((pw - 36) / 2);
          const done = idx <= activeIdx;
          ctx.beginPath();
          ctx.arc(sx, py + 24, 11, 0, Math.PI * 2);
          ctx.fillStyle = done ? '#536B4E' : '#CFCBC1';
          ctx.fill();
          ctx.fillStyle = isDark ? '#F5F3EE' : '#202421';
          ctx.font = '600 10px -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(st, sx, py + 48);
        });
        ctx.textAlign = 'left';
      } else if (kind === 'placements') {
        // Meera preparing applications & advancing pipeline
        drawMeridianCharacter(ctx, 'meera', {
          x: w * 0.24,
          y: floorY,
          scale: sc * 0.86,
          rightArmAngle: -0.9 + Math.sin(t * 1.8) * 0.12,
          expression: 'excited',
          blink,
        });

        const stages = ['Applied', 'Screen', 'Offer ✓'];
        const activeStage = Math.floor((t * 0.65) % 3);
        stages.forEach((label, idx) => {
          const cx = w * 0.45 + idx * (w * 0.17);
          const cy = h * (0.58 - idx * 0.12);
          ctx.fillStyle = idx <= activeStage ? '#536B4E' : isDark ? '#303531' : '#FCFBF8';
          ctx.strokeStyle = '#78836B';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.roundRect(cx, cy, w * 0.15, 32, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = idx <= activeStage ? '#FCFBF8' : isDark ? '#F5F3EE' : '#202421';
          ctx.font = '600 9.5px -apple-system, sans-serif';
          ctx.fillText(label, cx + 8, cy + 19);
        });
      } else if (kind === 'passport') {
        // Aarav presenting verified Career Passport folio
        drawMeridianCharacter(ctx, 'aarav', {
          x: w * 0.28,
          y: floorY,
          scale: sc * 0.86,
          rightArmAngle: -0.75,
          expression: 'smile',
          blink,
        });

        const fx = w * 0.48;
        const fy = h * 0.15;
        const fw = w * 0.42;
        const fh = h * 0.66;
        ctx.fillStyle = isDark ? 'rgba(34, 39, 35, 0.94)' : 'rgba(252, 251, 248, 0.95)';
        ctx.strokeStyle = '#78836B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(fx, fy, fw, fh, 12);
        ctx.fill();
        ctx.stroke();

        // Gold-olive seal rotating gently
        ctx.save();
        ctx.translate(fx + fw - 26, fy + 26);
        ctx.rotate(t * 0.5);
        ctx.fillStyle = '#8B9A6E';
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Credential stripes
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i === 0 ? '#536B4E' : 'rgba(120, 131, 107, 0.25)';
          ctx.beginPath();
          ctx.roundRect(fx + 14, fy + 22 + i * 18, fw * (0.45 + i * 0.12), 7, 3);
          ctx.fill();
        }
      } else if (kind === 'connect') {
        // Diya (student) and Meera (mentor) sending & discussing message
        drawMeridianCharacter(ctx, 'diya', {
          x: w * 0.24,
          y: floorY,
          scale: sc * 0.82,
          rightArmAngle: -0.95,
          expression: 'speaking',
          speakPhase: t * 6,
          blink,
        });
        drawMeridianCharacter(ctx, 'meera', {
          x: w * 0.76,
          y: floorY,
          scale: sc * 0.82,
          facing: -1,
          rightArmAngle: -0.85,
          expression: 'smile',
          blink,
        });

        // Animated connection arc & travelling message dot
        ctx.strokeStyle = 'rgba(120, 131, 107, 0.45)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(w * 0.31, h * 0.42);
        ctx.quadraticCurveTo(w * 0.5, h * 0.15, w * 0.69, h * 0.42);
        ctx.stroke();
        ctx.setLineDash([]);

        const mt = (t * 0.55) % 1;
        const u = 1 - mt;
        const mx = u * u * (w * 0.31) + 2 * u * mt * (w * 0.5) + mt * mt * (w * 0.69);
        const my = u * u * (h * 0.42) + 2 * u * mt * (h * 0.15) + mt * mt * (h * 0.42);
        ctx.fillStyle = '#5E6853';
        ctx.beginPath();
        ctx.roundRect(mx - 10, my - 7, 20, 14, 4);
        ctx.fill();
      } else if (kind === 'developers') {
        // Core team collaboration: Kabir, Ananya, Aarav, Rohan
        const team: { id: 'kabir' | 'ananya' | 'aarav' | 'rohan'; x: number }[] = [
          { id: 'kabir', x: 0.18 },
          { id: 'ananya', x: 0.39 },
          { id: 'aarav', x: 0.61 },
          { id: 'rohan', x: 0.82 },
        ];
        team.forEach((member, idx) => {
          drawMeridianCharacter(ctx, member.id, {
            x: w * member.x,
            y: floorY,
            scale: sc * 0.72,
            rightArmAngle: -0.9 + Math.sin(t * 2.4 + idx) * 0.18,
            expression: idx % 2 === 0 ? 'smile' : 'focused',
            blink: (idx + Math.floor(t)) % 5 === 0 && blink,
          });
        });

        // Shared sprint progress bar overhead
        const barW = w * 0.66;
        const barX = w * 0.17;
        ctx.fillStyle = isDark ? 'rgba(34, 39, 35, 0.9)' : 'rgba(252, 251, 248, 0.9)';
        ctx.beginPath();
        ctx.roundRect(barX, h * 0.12, barW, 18, 9);
        ctx.fill();
        ctx.fillStyle = '#536B4E';
        ctx.beginPath();
        ctx.roundRect(barX + 3, h * 0.12 + 3, (barW - 6) * (0.4 + ((t * 0.2) % 0.55)), 12, 6);
        ctx.fill();
      }
    };

    if (reduced) {
      drawScene(0.8);
      return () => window.removeEventListener('resize', resize);
    }

    const start = performance.now();
    let last = 0;
    const loop = (now: number) => {
      if (!document.hidden && now - last >= 30) {
        last = now;
        drawScene((now - start) / 1000);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [kind, variant, active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
};
