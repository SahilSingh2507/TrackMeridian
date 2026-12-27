import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CareerTimingStatus, ConnectCompany, ConnectOpportunity } from '../../types/meridian';

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export const TimingBadge: React.FC<{ status: CareerTimingStatus }> = ({ status }) => {
  const cfg =
    status === 'ready_to_apply'
      ? {
          label: 'Ready to Apply',
          cls: 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success)]/25',
          icon: <CheckCircle2 className="w-3 h-3" />,
        }
      : status === 'nearly_ready'
        ? {
            label: 'Nearly Ready',
            cls: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning)]/25',
            icon: <Clock className="w-3 h-3" />,
          }
        : {
            label: 'Developing Skills',
            cls: 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
            icon: <Compass className="w-3 h-3" />,
          };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${cfg.cls}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
};

export const VerificationBadge: React.FC<{
  status: ConnectOpportunity['verificationStatus'] | ConnectCompany['hiringSignalStatus'] | 'verified_active_vacancy' | 'startup_with_careers_page' | 'speculative_outreach_candidate';
  isStale?: boolean;
}> = ({ status, isStale }) => {
  if (isStale) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning)]/25">
        <AlertTriangle className="w-3 h-3" />
        Stale Listing — Re-verify
      </span>
    );
  }
  if (status === 'verified_active' || status === 'verified_opening' || status === 'verified_active_vacancy') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success)]/25">
        <ShieldCheck className="w-3 h-3" />
        Verified Active Opening
      </span>
    );
  }
  if (status === 'careers_link_only' || status === 'careers_portal' || status === 'startup_with_careers_page') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] border border-[var(--accent-olive)]/25">
        <CheckCircle2 className="w-3 h-3" />
        Official Careers Page
      </span>
    );
  }
  if (status === 'unverified_signal') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning)]/25">
        <Sparkles className="w-3 h-3" />
        Unverified Public Signal
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
      Speculative Outreach
    </span>
  );
};

export const CompanyMonogram: React.FC<{ name: string; size?: 'sm' | 'md' }> = ({ name, size = 'md' }) => {
  const letters = name
    .replace(/[^A-Za-z0-9 ]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || 'CO';
  const dim = size === 'sm' ? 'w-9 h-9 text-[12px]' : 'w-11 h-11 text-[14px]';
  return (
    <div
      className={`${dim} rounded-xl bg-[var(--accent-olive-soft)] border border-[var(--accent-olive)]/30 text-[var(--accent-olive-strong)] font-display font-semibold flex items-center justify-center shrink-0`}
    >
      {letters}
    </div>
  );
};
