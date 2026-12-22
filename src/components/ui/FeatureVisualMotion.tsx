import React, { useEffect, useRef, useState } from 'react';
import { MEDIA_ASSET_MANIFEST, MediaAssetId } from '../../assets/mediaManifest';
import { CartoonFeatureStage } from '../cartoon/CartoonFeatureStage';

export type FeatureVisualKind = Exclude<MediaAssetId, 'launch'>;

interface FeatureVisualMotionProps {
  kind: FeatureVisualKind;
  variant?: 'card' | 'dashboard';
  imageSrc?: string;
  imageAlt?: string;
  className?: string;
  priority?: boolean;
  children?: React.ReactNode;
}

export const FeatureVisualMotion: React.FC<FeatureVisualMotionProps> = ({
  kind,
  variant = 'card',
  imageSrc,
  imageAlt,
  className = '',
  priority = false,
  children,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [inView, setInView] = useState(priority);
  const [videoFailed, setVideoFailed] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  const spec = MEDIA_ASSET_MANIFEST[kind];
  const resolvedPoster = imageSrc || spec.posterSrc || undefined;
  const canAttemptVideo = spec.liveActionAvailable && !videoFailed;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    setIsMobileViewport(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || priority) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((e) => e.isIntersecting));
      },
      { rootMargin: '100px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [priority]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !canAttemptVideo) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !inView || document.hidden) {
      video.pause();
    } else {
      void video.play().catch(() => {});
    }
  }, [inView, canAttemptVideo]);

  const videoSrc = isMobileViewport ? spec.mobileMp4 : spec.desktopMp4;

  return (
    <div
      ref={wrapRef}
      aria-label={imageAlt || spec.featureName}
      className={`relative overflow-hidden bg-[var(--bg-surface-muted)] ${className}`}
    >
      {/* Restored Feature Environment Image Backdrop */}
      {resolvedPoster && (
        <img
          src={resolvedPoster}
          alt={imageAlt || spec.featureName}
          loading={priority ? 'eager' : 'lazy'}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-35 transition-transform duration-700 ease-out group-hover:scale-[1.045]"
        />
      )}

      {/* Soft atmospheric wash so cartoon characters read crisply over the environment */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[var(--bg-canvas)]/65 via-[var(--bg-canvas)]/20 to-transparent"
      />

      {/* Optional Licensed Video Layer when available */}
      {canAttemptVideo && inView && (
        <video
          ref={videoRef}
          autoPlay
          loop
          muted
          playsInline
          preload="none"
          poster={resolvedPoster}
          onError={() => setVideoFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.045]"
        >
          {!isMobileViewport && <source src={spec.webm} type="video/webm" />}
          <source src={videoSrc} type="video/mp4" />
        </video>
      )}

      {/* Live 60fps Original MERIDIAN Cartoon Storyboard Animation */}
      {!canAttemptVideo && (
        <CartoonFeatureStage
          kind={kind}
          variant={variant}
          active={inView}
          className="absolute inset-0 w-full h-full transition-transform duration-700 ease-out group-hover:scale-[1.025]"
        />
      )}

      {children}
    </div>
  );
};
