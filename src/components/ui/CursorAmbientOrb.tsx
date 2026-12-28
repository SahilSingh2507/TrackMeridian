import React, { useEffect, useRef, useState } from 'react';
import { ThemeMode } from '../../types/meridian';

interface CursorAmbientOrbProps {
  theme: ThemeMode;
  reducedMotion?: boolean;
}

const PRIMARY_SIZE = 360;
const SECONDARY_SIZE = 140;

export const CursorAmbientOrb: React.FC<CursorAmbientOrbProps> = ({
  theme,
  reducedMotion = false,
}) => {
  const primaryRef = useRef<HTMLDivElement | null>(null);
  const secondaryRef = useRef<HTMLDivElement | null>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const coarseQuery = window.matchMedia('(hover: none), (pointer: coarse)');

    const evaluateSupport = () => {
      const hasFinePointer = !coarseQuery.matches;
      const allowsMotion = !reducedMotion && !motionQuery.matches;
      setEnabled(hasFinePointer && allowsMotion);
    };

    evaluateSupport();
    motionQuery.addEventListener('change', evaluateSupport);
    coarseQuery.addEventListener('change', evaluateSupport);

    return () => {
      motionQuery.removeEventListener('change', evaluateSupport);
      coarseQuery.removeEventListener('change', evaluateSupport);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (!enabled) return;

    const primaryEl = primaryRef.current;
    const secondaryEl = secondaryRef.current;
    if (!primaryEl || !secondaryEl) return;

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let primaryX = targetX;
    let primaryY = targetY;
    let secondaryX = targetX;
    let secondaryY = targetY;
    let visible = false;
    let rafId: number | null = null;
    let hasMovedOnce = false;

    const setVisibility = (nextVisible: boolean) => {
      if (visible === nextVisible) return;
      visible = nextVisible;
      const opacity = nextVisible ? '1' : '0';
      primaryEl.style.opacity = opacity;
      secondaryEl.style.opacity = opacity;
    };

    const applyTransforms = () => {
      const px = primaryX - PRIMARY_SIZE / 2;
      const py = primaryY - PRIMARY_SIZE / 2;
      const sx = secondaryX - SECONDARY_SIZE / 2;
      const sy = secondaryY - SECONDARY_SIZE / 2;
      primaryEl.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0)`;
      secondaryEl.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`;
    };

    const tick = () => {
      primaryX += (targetX - primaryX) * 0.11;
      primaryY += (targetY - primaryY) * 0.11;
      secondaryX += (targetX - secondaryX) * 0.22;
      secondaryY += (targetY - secondaryY) * 0.22;

      applyTransforms();

      const settledPrimary =
        Math.abs(targetX - primaryX) < 0.15 && Math.abs(targetY - primaryY) < 0.15;
      const settledSecondary =
        Math.abs(targetX - secondaryX) < 0.15 && Math.abs(targetY - secondaryY) < 0.15;

      if (settledPrimary && settledSecondary) {
        primaryX = targetX;
        primaryY = targetY;
        secondaryX = targetX;
        secondaryY = targetY;
        applyTransforms();
        rafId = null;
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const ensureLoop = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        return;
      }
      targetX = e.clientX;
      targetY = e.clientY;
      if (!hasMovedOnce) {
        hasMovedOnce = true;
        primaryX = targetX;
        primaryY = targetY;
        secondaryX = targetX;
        secondaryY = targetY;
        applyTransforms();
      }
      setVisibility(true);
      ensureLoop();
    };

    const onMouseLeave = (e: MouseEvent) => {
      if (!e.relatedTarget) {
        setVisibility(false);
      }
    };

    const onWindowBlur = () => {
      setVisibility(false);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onMouseLeave);
    window.addEventListener('blur', onWindowBlur);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('mouseleave', onMouseLeave);
      window.removeEventListener('blur', onWindowBlur);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [enabled]);

  if (!enabled) return null;

  const isDark = theme === 'dark';

  const primaryBackground = isDark
    ? 'radial-gradient(circle, rgba(232, 224, 202, 0.13) 0%, rgba(143, 156, 128, 0.11) 34%, rgba(214, 184, 124, 0.05) 56%, rgba(143, 156, 128, 0) 74%)'
    : 'radial-gradient(circle, rgba(252, 251, 248, 0.34) 0%, rgba(218, 204, 174, 0.19) 34%, rgba(120, 131, 107, 0.11) 56%, rgba(120, 131, 107, 0) 74%)';

  const secondaryBackground = isDark
    ? 'radial-gradient(circle, rgba(245, 243, 238, 0.14) 0%, rgba(214, 184, 124, 0.08) 42%, rgba(214, 184, 124, 0) 72%)'
    : 'radial-gradient(circle, rgba(252, 251, 248, 0.42) 0%, rgba(226, 214, 186, 0.18) 42%, rgba(120, 131, 107, 0) 72%)';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[25] pointer-events-none overflow-hidden select-none"
    >
      <div
        ref={primaryRef}
        style={{
          width: `${PRIMARY_SIZE}px`,
          height: `${PRIMARY_SIZE}px`,
          opacity: 0,
          background: primaryBackground,
          mixBlendMode: isDark ? 'screen' : 'soft-light',
          transition: 'opacity 320ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform, opacity',
        }}
        className="absolute top-0 left-0 rounded-full"
      />
      <div
        ref={secondaryRef}
        style={{
          width: `${SECONDARY_SIZE}px`,
          height: `${SECONDARY_SIZE}px`,
          opacity: 0,
          background: secondaryBackground,
          mixBlendMode: isDark ? 'screen' : 'normal',
          transition: 'opacity 260ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform, opacity',
        }}
        className="absolute top-0 left-0 rounded-full"
      />
    </div>
  );
};
