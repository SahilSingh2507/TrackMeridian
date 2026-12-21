import React from 'react';

export type LogoVariant = 'auto' | 'light' | 'dark';

interface MeridianSymbolProps {
  size?: number;
  variant?: LogoVariant;
  withShine?: boolean;
  className?: string;
}

function getPalette(variant: LogoVariant) {
  if (variant === 'light') {
    return {
      fg: '#202421',
      accent: '#68745B',
      muted: 'rgba(32, 36, 33, 0.24)',
      appBg: '#202421',
      appFg: '#F5F3EE',
      appAccent: '#99A788',
    };
  }
  if (variant === 'dark') {
    return {
      fg: '#F5F3EE',
      accent: '#99A788',
      muted: 'rgba(245, 243, 238, 0.24)',
      appBg: '#F5F3EE',
      appFg: '#202421',
      appAccent: '#68745B',
    };
  }
  return {
    fg: 'var(--text-primary)',
    accent: 'var(--accent-olive-strong)',
    muted: 'var(--border-strong)',
    appBg: 'var(--text-primary)',
    appFg: 'var(--bg-canvas)',
    appAccent: 'var(--accent-olive)',
  };
}

/**
 * Core geometric MERIDIAN brand symbol:
 * Precision prime-meridian arc intersecting an architectural M-axis and North-Zenith marker.
 * Engineered for crisp silhouette legibility from 16px icons to 96px hero marks.
 */
export const MeridianSymbol: React.FC<MeridianSymbolProps> = ({
  size = 32,
  variant = 'auto',
  withShine = false,
  className = '',
}) => {
  const palette = getPalette(variant);

  return (
    <div
      className={`relative inline-flex items-center justify-center overflow-hidden rounded-full shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Architectural prime-meridian ring with precision top opening */}
        <path
          d="M23.5 9.8C13.6 13.4 7 22.9 7 34C7 48.359 18.641 60 33 60C47.359 60 59 48.359 59 34C59 22.9 52.4 13.4 42.5 9.8"
          stroke={palette.fg}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Equatorial horizon chord */}
        <path
          d="M12.5 44.5H51.5"
          stroke={palette.muted}
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Bold geometric M-crest & directional trajectory */}
        <path
          d="M19.5 44.5V24.5L32 37.5L44.5 24.5V44.5"
          stroke={palette.fg}
          strokeWidth="3.6"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        {/* Prime Meridian North axis & Zenith Point */}
        <path
          d="M32 6V21.5"
          stroke={palette.accent}
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="32" cy="14" r="3.4" fill={palette.accent} />
      </svg>

      {withShine && (
        <div
          className="pointer-events-none absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent animate-shine"
          aria-hidden="true"
        />
      )}
    </div>
  );
};

/**
 * Simplified square-rounded Application Icon variant for mobile docks, ID cards, and badges.
 */
export const MeridianAppIcon: React.FC<{
  size?: number;
  variant?: LogoVariant;
  className?: string;
}> = ({ size = 36, variant = 'auto', className = '' }) => {
  const palette = getPalette(variant);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="MERIDIAN App Icon"
    >
      <rect width="64" height="64" rx="16" fill={palette.appBg} />
      <circle cx="32" cy="33" r="20.5" stroke={palette.appFg} strokeWidth="2.8" />
      <path
        d="M19.5 43.5V24.5L32 37L44.5 24.5V43.5"
        stroke={palette.appFg}
        strokeWidth="3.4"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path
        d="M32 9.5V20"
        stroke={palette.appAccent}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="32" cy="16.5" r="3" fill={palette.appAccent} />
    </svg>
  );
};

interface MeridianLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  variant?: LogoVariant;
  showWordmark?: boolean;
  subtitle?: string;
  withShine?: boolean;
  className?: string;
}

export const MeridianLogo: React.FC<MeridianLogoProps> = ({
  size = 'md',
  variant = 'auto',
  showWordmark = true,
  subtitle,
  withShine = false,
  className = '',
}) => {
  const dim = size === 'sm' ? 26 : size === 'md' ? 34 : size === 'lg' ? 46 : 68;
  const palette = getPalette(variant);

  const textClass =
    size === 'sm'
      ? 'text-[13px] tracking-[0.24em]'
      : size === 'md'
        ? 'text-[15.5px] tracking-[0.26em]'
        : size === 'lg'
          ? 'text-[22px] tracking-[0.28em]'
          : 'text-[32px] sm:text-[42px] tracking-[0.34em]';

  return (
    <div className={`relative inline-flex items-center gap-3 select-none ${className}`}>
      <MeridianSymbol size={dim} variant={variant} withShine={withShine} />

      {showWordmark && (
        <div className="relative overflow-hidden flex flex-col">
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
      )}
    </div>
  );
};
