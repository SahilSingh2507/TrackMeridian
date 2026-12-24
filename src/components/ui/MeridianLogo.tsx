import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

export type LogoVariant = 'auto' | 'light' | 'dark';

export const TM_LOGO_SRC = '/images/tm-logo.jpg';

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.5;

interface TMLogoZoomModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Interactive fullscreen lightbox allowing users to inspect and zoom into
 * the exact uploaded TrackMeridian TM logo via click/tap, wheel, or pinch.
 */
export const TMLogoZoomModal: React.FC<TMLogoZoomModalProps> = ({ open, onClose }) => {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const pinchDistRef = useRef<number | null>(null);
  const pinchScaleRef = useRef<number>(1);
  const movedRef = useRef(false);

  const resetView = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!open) {
      resetView();
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        setScale((s) => Math.min(MAX_ZOOM, Number((s + ZOOM_STEP).toFixed(2))));
      } else if (e.key === '-') {
        setScale((s) => {
          const next = Math.max(MIN_ZOOM, Number((s - ZOOM_STEP).toFixed(2)));
          if (next === 1) setOffset({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === '0') {
        resetView();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [open, onClose, resetView]);

  if (!open || typeof document === 'undefined') return null;

  const updateScale = (next: number) => {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(next.toFixed(2))));
    setScale(clamped);
    if (clamped <= 1) {
      setOffset({ x: 0, y: 0 });
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    updateScale(scale + delta);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    movedRef.current = false;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
    if (scale > 1) {
      setDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) > 4) {
      movedRef.current = true;
    }
    if (scale > 1) {
      setOffset({
        x: start.ox + dx,
        y: start.oy + dy,
      });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      setDragging(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    dragStartRef.current = null;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchDistRef.current = Math.hypot(dx, dy);
      pinchScaleRef.current = scale;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pinchDistRef.current;
      updateScale(pinchScaleRef.current * ratio);
    }
  };

  const handleTouchEnd = () => {
    pinchDistRef.current = null;
  };

  const handleImageClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (movedRef.current) return;
    if (scale < 2) {
      updateScale(2);
    } else {
      resetView();
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#040B1A]/90 backdrop-blur-xl p-4 sm:p-8 animate-fade-up"
      role="dialog"
      aria-modal="true"
      aria-label="TrackMeridian TM Logo Zoom View"
      onClick={onClose}
    >
      {/* Top Toolbar */}
      <div
        className="relative z-10 w-full max-w-[960px] flex items-center justify-between gap-3 mb-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 text-[12px] sm:text-[13px] font-medium text-[#DCE3F2]">
          <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15">
            TrackMeridian TM Logo · {Math.round(scale * 100)}%
          </span>
          <span className="hidden sm:inline text-[#A4B3CE]">
            Click logo, scroll, or pinch to zoom {scale > 1 ? '· Drag to pan' : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => updateScale(scale - ZOOM_STEP)}
            disabled={scale <= MIN_ZOOM}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white border border-white/15 transition-colors cursor-pointer disabled:cursor-not-allowed"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => updateScale(scale + ZOOM_STEP)}
            disabled={scale >= MAX_ZOOM}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white border border-white/15 transition-colors cursor-pointer disabled:cursor-not-allowed"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            disabled={scale === 1 && offset.x === 0 && offset.y === 0}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white border border-white/15 transition-colors cursor-pointer disabled:cursor-not-allowed"
            aria-label="Reset zoom"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ml-1 p-2 rounded-full bg-white text-[#0B142B] hover:bg-[#EDE9FE] shadow-md transition-colors cursor-pointer"
            aria-label="Close zoom view"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive Zoom Viewport */}
      <div
        className="relative w-full max-w-[960px] max-h-[78vh] flex items-center justify-center overflow-hidden rounded-3xl border border-[#C8DAFA]/25 bg-[#0B142B]/80 shadow-[0_28px_90px_rgba(0,0,0,0.65)] p-3 sm:p-6 touch-none"
        onClick={(e) => e.stopPropagation()}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <img
          src={TM_LOGO_SRC}
          alt="TrackMeridian TM Logo Zoomed"
          draggable={false}
          onClick={handleImageClick}
          className={`max-w-full max-h-[70vh] w-auto h-auto object-contain rounded-2xl select-none transition-transform ${
            dragging ? 'duration-0' : 'duration-200 ease-out'
          } ${scale > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'}`}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            transformOrigin: 'center center',
          }}
        />
      </div>
    </div>,
    document.body
  );
};

interface MeridianSymbolProps {
  size?: number;
  variant?: LogoVariant;
  withShine?: boolean;
  zoomable?: boolean;
  className?: string;
}

function getPalette(variant: LogoVariant) {
  if (variant === 'light') {
    return {
      fg: '#202421',
      accent: '#68745B',
      frameBorder: 'rgba(32, 36, 33, 0.14)',
    };
  }
  if (variant === 'dark') {
    return {
      fg: '#F5F3EE',
      accent: '#99A788',
      frameBorder: 'rgba(245, 243, 238, 0.22)',
    };
  }
  return {
    fg: 'var(--text-primary)',
    accent: 'var(--accent-olive-strong)',
    frameBorder: 'var(--border-subtle)',
  };
}

/**
 * TM brand mark rendered directly from the uploaded TrackMeridian TM logo image
 * with preserved 2:1 proportions, zero cropping, optional shine, and click/tap zoom.
 */
export const MeridianSymbol: React.FC<MeridianSymbolProps> = ({
  size = 32,
  variant = 'auto',
  withShine = false,
  zoomable = true,
  className = '',
}) => {
  const [zoomOpen, setZoomOpen] = useState(false);
  const palette = getPalette(variant);
  const width = Math.round(size * 2);

  const handleOpenZoom = (e: React.MouseEvent | React.KeyboardEvent) => {
    if (!zoomable) return;
    e.stopPropagation();
    setZoomOpen(true);
  };

  return (
    <>
      <div
        role={zoomable ? 'button' : undefined}
        tabIndex={zoomable ? 0 : undefined}
        aria-label={zoomable ? 'Click or tap to zoom TM logo' : undefined}
        title={zoomable ? 'Click to zoom logo' : undefined}
        onClick={zoomable ? handleOpenZoom : undefined}
        onKeyDown={
          zoomable
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenZoom(e);
                }
              }
            : undefined
        }
        className={`relative inline-flex items-center justify-center overflow-hidden rounded-lg shrink-0 shadow-xs ${
          zoomable ? 'cursor-zoom-in transition-transform duration-200 hover:scale-[1.04] active:scale-[0.98]' : ''
        } ${className}`}
        style={{
          width,
          height: size,
          border: `1px solid ${palette.frameBorder}`,
        }}
      >
        <img
          src={TM_LOGO_SRC}
          alt="TrackMeridian TM Logo"
          className="w-full h-full object-contain block select-none"
          draggable={false}
        />

        {withShine && (
          <div
            className="pointer-events-none absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent animate-shine"
            aria-hidden="true"
          />
        )}
      </div>

      {zoomable && <TMLogoZoomModal open={zoomOpen} onClose={() => setZoomOpen(false)} />}
    </>
  );
};

/**
 * Application Icon variant displaying the uploaded TM logo for developer cards and badges.
 */
export const MeridianAppIcon: React.FC<{
  size?: number;
  variant?: LogoVariant;
  zoomable?: boolean;
  className?: string;
}> = ({ size = 36, variant = 'auto', zoomable = true, className = '' }) => {
  const [zoomOpen, setZoomOpen] = useState(false);
  const palette = getPalette(variant);
  const width = Math.round(size * 2);

  return (
    <>
      <button
        type="button"
        onClick={zoomable ? () => setZoomOpen(true) : undefined}
        title={zoomable ? 'Click to zoom logo' : undefined}
        aria-label={zoomable ? 'Click or tap to zoom TM logo' : 'TrackMeridian TM App Icon'}
        className={`relative inline-flex items-center justify-center overflow-hidden rounded-xl shrink-0 shadow-xs ${
          zoomable ? 'cursor-zoom-in transition-transform duration-200 hover:scale-[1.04] active:scale-[0.98]' : ''
        } ${className}`}
        style={{
          width,
          height: size,
          border: `1px solid ${palette.frameBorder}`,
        }}
      >
        <img
          src={TM_LOGO_SRC}
          alt="TrackMeridian TM App Icon"
          className="w-full h-full object-contain block select-none"
          draggable={false}
        />
      </button>

      {zoomable && <TMLogoZoomModal open={zoomOpen} onClose={() => setZoomOpen(false)} />}
    </>
  );
};

interface MeridianLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  variant?: LogoVariant;
  showWordmark?: boolean;
  subtitle?: string;
  withShine?: boolean;
  zoomable?: boolean;
  onWordmarkClick?: () => void;
  className?: string;
}

export const MeridianLogo: React.FC<MeridianLogoProps> = ({
  size = 'md',
  variant = 'auto',
  showWordmark = true,
  subtitle,
  withShine = false,
  zoomable = true,
  onWordmarkClick,
  className = '',
}) => {
  const dim = size === 'sm' ? 26 : size === 'md' ? 34 : size === 'lg' ? 46 : 72;
  const palette = getPalette(variant);

  const textClass =
    size === 'sm'
      ? 'text-[13px] tracking-[0.22em]'
      : size === 'md'
        ? 'text-[15.5px] tracking-[0.24em]'
        : size === 'lg'
          ? 'text-[22px] tracking-[0.26em]'
          : 'text-[30px] sm:text-[40px] tracking-[0.3em]';

  const wordmarkInner = (
    <div className="relative overflow-hidden flex flex-col text-left">
      <span
        className={`font-display font-bold uppercase leading-none ${textClass}`}
        style={{ color: palette.fg }}
      >
        MERIDIAN
      </span>
      {subtitle && (
        <span
          className="mt-1 text-[10px] font-medium uppercase tracking-[0.2em]"
          style={{ color: palette.accent }}
        >
          {subtitle}
        </span>
      )}
      {withShine && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/75 to-transparent animate-shine"
          aria-hidden="true"
        />
      )}
    </div>
  );

  return (
    <div className={`relative inline-flex items-center gap-3 select-none ${className}`}>
      <MeridianSymbol size={dim} variant={variant} withShine={withShine} zoomable={zoomable} />

      {showWordmark &&
        (onWordmarkClick ? (
          <button
            type="button"
            onClick={onWordmarkClick}
            className="cursor-pointer text-left focus:outline-none"
          >
            {wordmarkInner}
          </button>
        ) : (
          wordmarkInner
        ))}
    </div>
  );
};
