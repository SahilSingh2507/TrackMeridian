import React from 'react';
import { CalendarClock, CheckCircle2, Info, ShieldCheck, Target } from 'lucide-react';
import { IndustryRoleProgression } from '../../types/meridian';
import { ProgressBar } from '../ui/Primitives';

interface JobReadinessTrackerProps {
  progression: IndustryRoleProgression;
  onCompleteRevision: (topicId: string) => Promise<void>;
  onOpenTopic: (topicId: string) => void;
}

export const JobReadinessTracker: React.FC<JobReadinessTrackerProps> = ({
  progression,
  onCompleteRevision,
  onOpenTopic,
}) => {
  return (
    <div className="space-y-6">
      {/* Transparent Job-Readiness Score Summary */}
      <section className="m-surface rounded-3xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
              <Target className="w-3.5 h-3.5" />
              <span>JobReadinessTracker · Evidence-Based Scoring</span>
            </div>
            <h3 className="font-display text-[22px] font-semibold">
              {progression.roleTitle} Readiness: {progression.overallReadiness}%
            </h3>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Current Tier: <strong>{progression.readinessTier}</strong> · Mastered {progression.stats.masteredCount}/{progression.stats.totalTopics} topics · Tools {progression.stats.doneToolTasks}/{progression.stats.totalToolTasks} · Projects {progression.stats.completedProjectsCount}/{progression.stats.totalProjectsCount}
            </p>
          </div>

          <div className="w-24 h-24 rounded-full border-4 border-[var(--accent-olive)] flex flex-col items-center justify-center bg-[var(--bg-surface-muted)]">
            <span className="font-display text-[24px] font-bold tabular-nums">
              {progression.overallReadiness}%
            </span>
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Ready
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {progression.criteriaBreakdown.map((c) => (
            <div
              key={c.key}
              className="p-4 rounded-2xl bg-[var(--bg-canvas)]/70 border border-[var(--border-subtle)] space-y-2"
            >
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-medium text-[var(--text-primary)]">{c.label}</span>
                <span className="font-mono-tech text-[12px] text-[var(--accent-olive-strong)]">
                  {c.scorePercent}% (Weight {c.weightPercent}%)
                </span>
              </div>
              <ProgressBar value={c.scorePercent} height="md" />
            </div>
          ))}
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-start gap-2.5 text-[12px] text-[var(--text-muted)]">
          <Info className="w-4 h-4 text-[var(--accent-olive-strong)] shrink-0 mt-0.5" />
          <span>{progression.disclaimer}</span>
        </div>
      </section>

      {/* Spaced-Repetition Revision Schedule */}
      <section className="m-surface rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-[var(--accent-olive-strong)]" />
          <h4 className="font-display text-[17px] font-semibold">
            Personalized Revision Schedule
          </h4>
        </div>

        {progression.revisionDue.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] text-[13px] text-[var(--text-secondary)] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <span>
              No overdue revisions right now. As you pass topic verification quizzes (&ge;70%), MERIDIAN schedules 3-day, 7-day, and 21-day revisions automatically.
            </span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {progression.revisionDue.map((rev) => (
              <div
                key={rev.topicId}
                className="p-4 rounded-2xl bg-[var(--status-warning-bg)]/50 border border-[var(--status-warning)]/30 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                    {rev.topicTitle}
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)]">
                    Due since {new Date(rev.nextRevisionAt).toLocaleDateString()} · Status: {rev.masteryStatus}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenTopic(rev.topicId)}
                    className="px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] cursor-pointer"
                  >
                    Review Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => void onCompleteRevision(rev.topicId)}
                    className="px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                  >
                    Mark Revised ✓
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Essential Skills Gap Snapshot */}
      <section className="m-surface rounded-3xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--accent-olive-strong)]" />
          <h4 className="font-display text-[17px] font-semibold">
            Essential Role Skills Gap Summary
          </h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {progression.skillGapAnalysis.map((g) => (
            <div
              key={g.skillName}
              className="p-3 rounded-xl bg-[var(--bg-canvas)]/70 border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[12.5px]"
            >
              <span className="font-medium text-[var(--text-primary)]">{g.skillName}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0 ${
                  g.status.startsWith('Covered')
                    ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                    : 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                }`}
              >
                {g.status.startsWith('Covered') ? 'Covered' : 'Gap'}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
