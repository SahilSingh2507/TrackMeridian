import React, { useEffect, useState } from 'react';
import { BarChart3, ShieldCheck } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { ConnectAnalyticsData } from '../../types/meridian';
import { MetricTile, StateBanner } from '../ui/Primitives';
import { formatShortDate } from './connectHelpers';

export const NetworkingAnalyticsTab: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ConnectAnalyticsData | null>(null);

  useEffect(() => {
    let mounted = true;
    meridianApi
      .getConnectAnalytics()
      .then((res) => {
        if (mounted) setData(res);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading || !data) {
    return <StateBanner type="loading" title="Computing Networking Analytics" message="Aggregating verified outreach, drafts, replies, and application progress..." />;
  }

  const { metrics, weeklyProgress, applicationFunnel, recentActivities } = data;
  const maxWeekly = Math.max(1, ...weeklyProgress.map((w) => Math.max(w.sent, w.draftsCreated, w.replies)));

  return (
    <div className="space-y-6">
      <div className="rounded-2xl px-4 py-3 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
        <ShieldCheck className="w-4 h-4 text-[var(--accent-olive-strong)] shrink-0" />
        <span>
          Strict metric integrity: <strong>Outreach Drafts Generated</strong> ({metrics.outreachDraftsGenerated}) are never counted as <strong>Messages Sent</strong> ({metrics.messagesSent}).
        </span>
      </div>

      {/* All 11 Requested Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        <MetricTile label="Companies Discovered" value={metrics.companiesDiscovered} />
        <MetricTile label="Relevant Matches" value={metrics.relevantCompanyMatches} tone="olive" hint="Score ≥ 50%" />
        <MetricTile label="Saved Companies" value={metrics.savedCompanies} />
        <MetricTile label="Verified Openings" value={metrics.verifiedOpportunitiesFound} />
        <MetricTile label="Drafts Generated" value={metrics.outreachDraftsGenerated} hint="Not counted as sent" />
        <MetricTile label="Messages Sent" value={metrics.messagesSent} tone="olive" hint="User-confirmed only" />
        <MetricTile label="Replies Received" value={metrics.repliesReceived} />
        <MetricTile label="Successful Connections" value={metrics.successfulConnections} />
        <MetricTile label="Interviews" value={metrics.interviews} tone="olive" />
        <MetricTile label="Pending Follow-Ups" value={metrics.followUpsPending} tone={metrics.followUpsPending > 0 ? 'warning' : 'neutral'} />
        <MetricTile label="Response Rate" value={`${metrics.responseRate}%`} hint={metrics.messagesSent ? `${metrics.repliesReceived}/${metrics.messagesSent} replies` : 'Send outreach to measure'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Weekly Progress */}
        <div className="lg:col-span-6 m-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <h3 className="font-display text-[15.5px] font-semibold">Weekly Outreach &amp; Draft Activity</h3>
          </div>
          <div className="space-y-3">
            {weeklyProgress.map((w) => (
              <div key={w.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium">{w.label}</span>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    {w.draftsCreated} drafts · {w.sent} sent · {w.replies} replies
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="h-2 rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
                    <div className="h-full bg-[var(--text-muted)]" style={{ width: `${Math.round((w.draftsCreated / maxWeekly) * 100)}%` }} />
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
                    <div className="h-full bg-[var(--accent-olive)]" style={{ width: `${Math.round((w.sent / maxWeekly) * 100)}%` }} />
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-surface-muted)] overflow-hidden">
                    <div className="h-full bg-[var(--status-success)]" style={{ width: `${Math.round((w.replies / maxWeekly) * 100)}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 11-Stage Funnel */}
        <div className="lg:col-span-6 m-surface rounded-3xl p-5 space-y-4">
          <h3 className="font-display text-[15.5px] font-semibold">Opportunity Tracker Funnel</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {applicationFunnel.map((item) => (
              <div key={item.status} className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-center justify-between text-[12px]">
                <span className="truncate text-[var(--text-secondary)]">{item.status}</span>
                <span className="font-semibold tabular-nums">{item.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Activity Feed */}
      <div className="m-surface rounded-3xl p-5 space-y-3">
        <h3 className="font-display text-[15.5px] font-semibold">Recent Networking Telemetry</h3>
        {recentActivities.length === 0 ? (
          <p className="text-[12.5px] text-[var(--text-muted)]">No networking activity recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {recentActivities.map((act) => (
              <div key={act.id} className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[var(--bg-surface-muted)] text-[12.5px]">
                <span>{act.summary}</span>
                <span className="text-[11px] text-[var(--text-muted)] shrink-0">{formatShortDate(act.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
