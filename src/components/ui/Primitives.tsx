import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Inbox,
  Loader2,
  RefreshCw,
} from 'lucide-react';

export const SubNavTabs: React.FC<{
  tabs: { id: string; label: string; count?: number }[];
  activeTab: string;
  onChange: (id: string) => void;
}> = ({ tabs, activeTab, onChange }) => (
  <div
    role="tablist"
    className="inline-flex flex-wrap items-center gap-1 rounded-xl p-1 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]"
  >
    {tabs.map((tab) => {
      const active = tab.id === activeTab;
      return (
        <button
          key={tab.id}
          role="tab"
          aria-selected={active}
          onClick={() => onChange(tab.id)}
          className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium transition-all duration-200 flex items-center gap-2 cursor-pointer ${
            active
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent'
          }`}
        >
          <span>{tab.label}</span>
          {typeof tab.count === 'number' && (
            <span
              className={`text-[11px] tabular-nums px-1.5 py-0.2 rounded-full ${
                active
                  ? 'bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]'
                  : 'bg-[var(--bg-surface-hover)] text-[var(--text-muted)]'
              }`}
            >
              {tab.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);

export const MetricTile: React.FC<{
  label: string;
  value: string | number;
  hint?: string;
  delta?: string;
  tone?: 'neutral' | 'olive' | 'warning';
}> = ({ label, value, hint, delta, tone = 'neutral' }) => {
  const deltaStyle =
    tone === 'olive'
      ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
      : tone === 'warning'
        ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
        : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]';

  return (
    <div className="m-surface rounded-2xl p-5 flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium tracking-wide uppercase text-[var(--text-muted)]">
          {label}
        </span>
        {delta && (
          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full tabular-nums ${deltaStyle}`}>
            {delta}
          </span>
        )}
      </div>
      <div>
        <div className="font-display text-[28px] leading-tight font-semibold text-[var(--text-primary)] tabular-nums">
          {value}
        </div>
        {hint && (
          <p className="mt-1 text-[12.5px] text-[var(--text-muted)] leading-snug">{hint}</p>
        )}
      </div>
    </div>
  );
};

export const ProgressBar: React.FC<{
  value: number;
  height?: 'sm' | 'md';
  tone?: 'olive' | 'graphite';
}> = ({ value, height = 'sm', tone = 'olive' }) => {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      className={`w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)] ${
        height === 'sm' ? 'h-1.5' : 'h-2.5'
      }`}
    >
      <div
        className={`h-full rounded-full transition-all duration-500 ease-out ${
          tone === 'olive' ? 'bg-[var(--accent-olive)]' : 'bg-[var(--text-primary)]'
        }`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};

export const EditorialBanner: React.FC<{
  imageSrc: string;
  imageAlt: string;
  eyebrow: string;
  title: string;
  description: string;
  badge?: string;
  actions?: React.ReactNode;
}> = ({ imageSrc, imageAlt, eyebrow, title, description, badge, actions }) => (
  <div className="m-surface rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
    <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
            {eyebrow}
          </span>
          {badge && (
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
              {badge}
            </span>
          )}
        </div>
        <h2 className="font-display text-[24px] sm:text-[28px] font-semibold leading-tight text-[var(--text-primary)]">
          {title}
        </h2>
        <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)] max-w-xl">
          {description}
        </p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
    <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-[240px] bg-[var(--bg-surface-muted)]">
      <img
        src={imageSrc}
        alt={imageAlt}
        className="w-full h-full object-cover object-center"
        loading="lazy"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/15 via-transparent to-transparent"
        aria-hidden="true"
      />
    </div>
  </div>
);

export const StateBanner: React.FC<{
  type: 'loading' | 'success' | 'error' | 'empty';
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ type, title, message, actionLabel, onAction }) => {
  const config = {
    loading: {
      wrapper: 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)]',
      icon: <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-olive)]" />,
    },
    success: {
      wrapper: 'bg-[var(--status-success-bg)] border-[var(--status-success)]/25 text-[var(--status-success)]',
      icon: <CheckCircle2 className="w-4 h-4" />,
    },
    error: {
      wrapper: 'bg-[var(--status-error-bg)] border-[var(--status-error)]/30 text-[var(--status-error)]',
      icon: <AlertCircle className="w-4 h-4" />,
    },
    empty: {
      wrapper: 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]',
      icon: <Inbox className="w-5 h-5 text-[var(--text-muted)]" />,
    },
  }[type];

  if (type === 'empty') {
    return (
      <div className={`rounded-2xl border p-10 text-center flex flex-col items-center gap-3 ${config.wrapper}`}>
        <div className="w-11 h-11 rounded-full bg-[var(--bg-surface-muted)] flex items-center justify-center">
          {config.icon}
        </div>
        <div className="space-y-1 max-w-md">
          <h4 className="font-display text-[16px] font-semibold text-[var(--text-primary)]">{title}</h4>
          <p className="text-[13.5px] text-[var(--text-muted)]">{message}</p>
        </div>
        {actionLabel && onAction && (
          <button
            onClick={onAction}
            className="mt-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity cursor-pointer"
          >
            {actionLabel}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border px-4 py-3.5 flex items-center justify-between gap-4 ${config.wrapper}`}>
      <div className="flex items-start sm:items-center gap-3">
        <div className="mt-0.5 sm:mt-0 shrink-0">{config.icon}</div>
        <div>
          <p className="text-[13.5px] font-semibold leading-snug">{title}</p>
          <p className="text-[12.5px] opacity-85 leading-snug">{message}</p>
        </div>
      </div>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
        >
          {type === 'error' && <RefreshCw className="w-3.5 h-3.5" />}
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export const ModuleSkeleton: React.FC = () => (
  <div className="space-y-6 animate-fade-up" aria-busy="true" aria-label="Loading module">
    <div className="m-surface rounded-3xl p-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-4">
        <div className="h-3 w-28 rounded-full skeleton-line" />
        <div className="h-8 w-3/4 rounded-xl skeleton-line" />
        <div className="h-4 w-full rounded-lg skeleton-line" />
        <div className="h-4 w-2/3 rounded-lg skeleton-line" />
      </div>
      <div className="lg:col-span-5 h-44 rounded-2xl skeleton-line" />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[0, 1, 2, 3].map((idx) => (
        <div key={idx} className="m-surface rounded-2xl p-5 space-y-3">
          <div className="h-3 w-20 rounded-full skeleton-line" />
          <div className="h-7 w-16 rounded-lg skeleton-line" />
          <div className="h-3 w-32 rounded-full skeleton-line" />
        </div>
      ))}
    </div>
  </div>
);
