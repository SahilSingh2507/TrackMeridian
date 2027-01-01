import React, { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Code2, Compass, Layers, Target } from 'lucide-react';
import { meridianApi } from '../../../services/api';
import { DomainCoverageEntry, PracticeOverviewData } from '../../../types/meridian';
import { MetricTile, ModuleSkeleton, ProgressBar, StateBanner } from '../../ui/Primitives';

interface DomainCoverageViewProps {
  onLaunchTheoryDomain: (categoryId: string, domainId: string) => void;
  onLaunchCodingDomain: (domainId: string) => void;
}

const STATUS_BADGE: Record<string, string> = {
  'Not Started': 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]',
  'In Progress': 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  Assessed: 'bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]',
  'Needs Improvement': 'bg-[var(--status-error-bg)] text-[var(--status-error)]',
  'Strong Performance': 'bg-[var(--status-success-bg)] text-[var(--status-success)]',
  'Not Applicable': 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]',
};

export const DomainCoverageView: React.FC<DomainCoverageViewProps> = ({
  onLaunchTheoryDomain,
  onLaunchCodingDomain,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [primaryRoadmap, setPrimaryRoadmap] =
    useState<PracticeOverviewData['personalization']['primaryRoadmap']>(null);
  const [completedMilestonesCount, setCompletedMilestonesCount] = useState(0);
  const [entries, setEntries] = useState<DomainCoverageEntry[]>([]);
  const [filterMode, setFilterMode] = useState<'all' | 'roadmap' | 'needs_work' | 'assessed'>(
    'all'
  );

  useEffect(() => {
    let mounted = true;
    meridianApi
      .getDomainCoverage()
      .then((res) => {
        if (!mounted) return;
        setPrimaryRoadmap(res.primaryRoadmap);
        setCompletedMilestonesCount(res.completedMilestonesCount);
        setEntries(res.entries);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : 'Unable to load Domain Coverage.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) return <ModuleSkeleton />;
  if (error) return <StateBanner type="error" title="Coverage Load Error" message={error} />;

  const strongCount = entries.filter((e) => e.overallStatus === 'Strong Performance').length;
  const assessedCount = entries.filter(
    (e) => e.overallStatus !== 'Not Started' && e.overallStatus !== 'In Progress'
  ).length;
  const needsWorkCount = entries.filter((e) => e.overallStatus === 'Needs Improvement').length;

  const filtered = entries.filter((e) => {
    if (filterMode === 'roadmap') return e.isRoadmapAligned;
    if (filterMode === 'needs_work') return e.overallStatus === 'Needs Improvement';
    if (filterMode === 'assessed') {
      return e.overallStatus !== 'Not Started' && e.overallStatus !== 'In Progress';
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="m-surface rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
            <Compass className="w-3.5 h-3.5" />
            <span>Domain Coverage &amp; Assessment Tracker</span>
          </div>
          <h2 className="font-display text-[24px] font-semibold">
            {primaryRoadmap
              ? `Synced with ${primaryRoadmap.title}`
              : 'Multidisciplinary Concept & Skill Coverage'}
          </h2>
          <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
            Theory and coding proficiency are tracked independently. Domains require sustained evidence (at least 3 theory questions or a solved coding challenge) before being marked Assessed.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `All Domains (${entries.length})` },
            { id: 'roadmap', label: 'Roadmap Aligned' },
            { id: 'needs_work', label: `Needs Improvement (${needsWorkCount})` },
            { id: 'assessed', label: `Assessed (${assessedCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id as typeof filterMode)}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium border transition-colors cursor-pointer ${
                filterMode === tab.id
                  ? 'practice-btn-primary'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-gold)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Domains Assessed"
          value={`${assessedCount} / ${entries.length}`}
          tone="olive"
          hint="Verified by >= 3 questions or coding solve"
        />
        <MetricTile label="Strong Performance" value={strongCount} hint=">= 75% combined mastery" />
        <MetricTile
          label="Needs Improvement"
          value={needsWorkCount}
          tone={needsWorkCount > 0 ? 'warning' : 'neutral'}
          hint="Recommended for targeted review"
        />
        <MetricTile
          label="Roadmap Milestones Done"
          value={completedMilestonesCount}
          hint={primaryRoadmap ? primaryRoadmap.targetRole : 'Create a roadmap to sync'}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((entry) => {
          const pct = entry.theoryLatestScore ?? entry.codingBestScore ?? 0;
          return (
            <div
              key={entry.domainId}
              className="m-surface rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-[var(--border-gold)] transition-colors"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                      <span>{entry.categoryName}</span>
                      {entry.isRoadmapAligned && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] font-medium">
                          Roadmap
                        </span>
                      )}
                      {entry.hasCompletedMilestone && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--status-success-bg)] text-[var(--status-success)] font-medium">
                          <CheckCircle2 className="w-3 h-3" /> Milestone Done
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-[17px] font-semibold mt-1">
                      {entry.domainName}
                    </h3>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold ${
                      STATUS_BADGE[entry.overallStatus] || STATUS_BADGE['Not Started']
                    }`}
                  >
                    {entry.overallStatus}
                  </span>
                </div>

                {/* Independent Theory vs Coding rows */}
                <div className="grid grid-cols-2 gap-2.5 text-[12px]">
                  <div className="p-3 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-muted)] flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5" /> Theory
                      </span>
                      <span className="font-semibold">{entry.theoryStatus}</span>
                    </div>
                    <div className="font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
                      {entry.theoryAttempts} Qs · Latest:{' '}
                      {entry.theoryLatestScore !== null ? `${entry.theoryLatestScore}%` : '—'} · Best:{' '}
                      {entry.theoryBestScore !== null ? `${entry.theoryBestScore}%` : '—'}
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[var(--text-muted)] flex items-center gap-1">
                        <Code2 className="w-3.5 h-3.5" /> Coding
                      </span>
                      <span className="font-semibold">{entry.codingStatus}</span>
                    </div>
                    <div className="font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
                      {entry.hasCodingProblems
                        ? `${entry.codingSolved} solved · ${entry.codingAttempts} runs`
                        : 'Theory-focused domain'}
                    </div>
                  </div>
                </div>

                <ProgressBar value={pct} />

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--text-muted)]">
                  <span>Difficulty: {entry.highestDifficulty}</span>
                  <span>
                    Last assessed:{' '}
                    {entry.lastAssessedAt
                      ? new Date(entry.lastAssessedAt).toLocaleDateString()
                      : 'Never'}
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                <div className="text-[12px] text-[var(--text-secondary)]">
                  <span className="font-medium text-[var(--text-primary)]">Next: </span>
                  {entry.recommendedAction}
                </div>

                <div className="flex items-center gap-2">
                  {entry.recommendedResource && entry.overallStatus === 'Needs Improvement' && (
                    <a
                      href={entry.recommendedResource.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11.5px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                    >
                      <span>Study Resource</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </a>
                  )}
                  {entry.availableQuestions > 0 && (
                    <button
                      type="button"
                      onClick={() => onLaunchTheoryDomain(entry.categoryId, entry.domainId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12px] font-medium practice-btn-primary cursor-pointer"
                    >
                      <Target className="w-3.5 h-3.5" />
                      <span>Assess</span>
                    </button>
                  )}
                  {entry.hasCodingProblems && (
                    <button
                      type="button"
                      onClick={() => onLaunchCodingDomain(entry.domainId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--accent-olive)] border border-[var(--border-gold)] text-[#FCFBF8] hover:opacity-95 cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>Code</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
