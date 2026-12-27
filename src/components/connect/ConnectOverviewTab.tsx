import React from 'react';
import {
  ArrowRight,
  Briefcase,
  Clock,
  Compass,
  FolderGit2,
  Rocket,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  ConnectCompany,
  ConnectOpportunity,
  ConnectOverviewData,
  ConnectTabId,
  ModuleId,
} from '../../types/meridian';
import { MetricTile, ProgressBar, StateBanner } from '../ui/Primitives';
import { CompanyMonogram, TimingBadge, VerificationBadge, formatShortDate } from './connectHelpers';

interface ConnectOverviewTabProps {
  data: ConnectOverviewData;
  onSelectTab: (tab: ConnectTabId) => void;
  onOpenCompany: (companyId: string) => void;
  onOpenOutreach: (company: ConnectCompany, opportunity?: ConnectOpportunity | null) => void;
  onNavigateModule?: (module: ModuleId, roleId?: string) => void;
}

export const ConnectOverviewTab: React.FC<ConnectOverviewTabProps> = ({
  data,
  onSelectTab,
  onOpenCompany,
  onOpenOutreach,
  onNavigateModule,
}) => {
  const { profile, stats, topMatches, recentStartups, recommendedOpportunities, pendingFollowUps, topSkillGaps } = data;
  const firstName = profile.fullName.split(' ')[0] || 'there';

  return (
    <div className="space-y-6">
      {/* Personalized Intelligence Summary */}
      <div className="m-surface rounded-3xl p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
              Career Opportunity Intelligence
            </span>
            <TimingBadge status={profile.careerTimingStatus} />
          </div>
          <h3 className="font-display text-[22px] sm:text-[26px] font-semibold leading-tight text-[var(--text-primary)]">
            Welcome back, {firstName}. Here is where your {profile.detectedDomains[0]} profile stands.
          </h3>
          <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
            {profile.timingReasoning}
          </p>

          {/* 5 Core Vision Questions Quick Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div className="p-3 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[12px]">
              <div className="font-semibold text-[var(--text-primary)]">Best Fit Companies</div>
              <div className="text-[var(--text-secondary)] mt-0.5">
                {topMatches.slice(0, 2).map((m) => m.company.name).join(', ') || 'Explore Discovery'}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[12px]">
              <div className="font-semibold text-[var(--text-primary)]">Next Gate to Readiness</div>
              <div className="text-[var(--text-secondary)] mt-0.5">{profile.nextGateToReady}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onSelectTab('discover')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
            >
              <Target className="w-4 h-4" />
              Discover Companies
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('outreach')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] border border-[var(--accent-olive)]/30 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Open AI Outreach Studio
            </button>
          </div>
        </div>

        {/* Learning Progress vs Demonstrated Proficiency Separation */}
        <div className="lg:col-span-5 rounded-2xl p-5 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-4">
          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Learning Progress vs Demonstrated Proficiency
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[12.5px]">
              <span className="font-medium text-[var(--text-primary)]">Learning Progress (Roadmaps &amp; Resources)</span>
              <span className="tabular-nums font-semibold">{profile.learningProgressPct}%</span>
            </div>
            <ProgressBar value={profile.learningProgressPct} tone="graphite" />
            <p className="text-[11px] text-[var(--text-muted)]">
              Tracks lessons opened, roadmap milestones in progress, and saved study items.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-[12.5px]">
              <span className="font-medium text-[var(--text-primary)]">Demonstrated Proficiency (Verified Proof)</span>
              <span className="tabular-nums font-semibold text-[var(--accent-olive-strong)]">{profile.demonstratedProficiencyPct}%</span>
            </div>
            <ProgressBar value={profile.demonstratedProficiencyPct} tone="olive" />
            <p className="text-[11px] text-[var(--text-muted)]">
              Weighted from {profile.completedProjectsCount} project(s), {profile.solvedCodingCount} accepted code solve(s), and verified assessments.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
            {profile.skillsLedger.slice(0, 5).map((sk) => (
              <span
                key={sk.canonicalKey}
                className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
              >
                {sk.name}: {sk.demonstratedProficiencyPct}% proof
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricTile label="Companies Indexed" value={stats.companiesDiscovered} hint={`${stats.relevantMatches} strong matches (≥50%)`} />
        <MetricTile label="Saved / Shortlisted" value={stats.savedCompanies} tone="olive" hint="Active shortlist" />
        <MetricTile label="Verified Openings" value={stats.verifiedOpportunitiesFound} hint={`${stats.careerPortalsAvailable} total portals`} />
        <MetricTile label="Messages Sent" value={stats.messagesSent} hint={`${stats.draftsGenerated} saved drafts`} />
        <MetricTile label="Pending Follow-ups" value={stats.pendingFollowUps} tone={stats.pendingFollowUps > 0 ? 'warning' : 'neutral'} hint={`${stats.trackedApplications} tracked roles`} />
      </div>

      {/* Best Company Matches & Skill Gaps */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[16px] font-semibold">Best Company Matches for Your Profile</h3>
            <button
              type="button"
              onClick={() => onSelectTab('radar')}
              className="text-[12.5px] font-medium text-[var(--accent-olive-strong)] inline-flex items-center gap-1 cursor-pointer"
            >
              Open Match Radar <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-3">
            {topMatches.slice(0, 4).map(({ company, match }) => (
              <div
                key={company.id}
                className="m-surface rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <CompanyMonogram name={company.name} size="sm" />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenCompany(company.id)}
                        className="font-display text-[15px] font-semibold hover:underline text-left cursor-pointer"
                      >
                        {company.name}
                      </button>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
                        {company.category}
                      </span>
                      <TimingBadge status={match.timingStatus} />
                    </div>
                    <p className="text-[12.5px] text-[var(--text-secondary)] line-clamp-2">
                      {match.whyMatches[0] || company.description}
                    </p>
                  </div>
                </div>
                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                  <span className="font-display text-[20px] font-semibold tabular-nums text-[var(--accent-olive-strong)]">
                    {match.compatibilityScore}%
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenCompany(company.id)}
                      className="px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                    >
                      Inspect
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenOutreach(company)}
                      className="px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                    >
                      Outreach
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Skill Gaps Affecting Matches */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[16px] font-semibold">Skill Gaps Affecting Matches</h3>
            {onNavigateModule && (
              <button
                type="button"
                onClick={() => onNavigateModule('roadmap', topSkillGaps[0]?.roadmapRoleId)}
                className="text-[12.5px] font-medium text-[var(--accent-olive-strong)] inline-flex items-center gap-1 cursor-pointer"
              >
                Career Roadmap <Compass className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="m-surface rounded-2xl p-4 space-y-3">
            {topSkillGaps.length === 0 ? (
              <p className="text-[13px] text-[var(--text-muted)]">
                Your top matched companies show strong coverage across required skills.
              </p>
            ) : (
              topSkillGaps.map((gap) => (
                <div key={gap.skillName} className="p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-semibold">{gap.skillName}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--status-warning-bg)] text-[var(--status-warning)]">
                      Impacts {gap.affectedCompanies} matches
                    </span>
                  </div>
                  <div className="text-[12px] text-[var(--text-secondary)]">
                    Roadmap: {gap.roadmapModuleTitle} ({gap.estimatedHours}h est.)
                  </div>
                  {onNavigateModule && (
                    <button
                      type="button"
                      onClick={() => onNavigateModule('roadmap', gap.roadmapRoleId)}
                      className="text-[11.5px] font-medium text-[var(--accent-olive-strong)] inline-flex items-center gap-1 pt-0.5 cursor-pointer"
                    >
                      Open in Career Roadmap <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Startups, Opportunities & Pending Follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recently Discovered Startups */}
        <div className="m-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <Rocket className="w-4 h-4 text-[var(--accent-olive-strong)]" />
              Startup Radar Highlights
            </div>
            <button type="button" onClick={() => onSelectTab('startups')} className="text-[12px] text-[var(--accent-olive-strong)] cursor-pointer">
              View All
            </button>
          </div>
          <div className="space-y-2.5">
            {recentStartups.map(({ company, match }) => (
              <button
                key={company.id}
                type="button"
                onClick={() => onOpenCompany(company.id)}
                className="w-full text-left p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] space-y-1 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-semibold">{company.name}</span>
                  <span className="text-[12px] font-semibold tabular-nums text-[var(--accent-olive-strong)]">
                    {match.compatibilityScore}%
                  </span>
                </div>
                <div className="text-[11.5px] text-[var(--text-muted)]">
                  {company.fundingStage} · {company.location}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Recommended Opportunities */}
        <div className="m-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <Briefcase className="w-4 h-4 text-[var(--accent-olive-strong)]" />
              Opportunities &amp; Portals
            </div>
            <button type="button" onClick={() => onSelectTab('opportunities')} className="text-[12px] text-[var(--accent-olive-strong)] cursor-pointer">
              Explore
            </button>
          </div>
          <div className="space-y-2.5">
            {recommendedOpportunities.slice(0, 4).map((opp) => (
              <div key={opp.id} className="p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1.5">
                <div className="text-[13px] font-semibold leading-snug">{opp.title}</div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] text-[var(--text-secondary)]">{opp.companyName}</span>
                  <VerificationBadge status={opp.verificationStatus} isStale={opp.isStale} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Pending Follow-ups & Recent Outreach */}
        <div className="m-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <Clock className="w-4 h-4 text-[var(--accent-olive-strong)]" />
              Pending Follow-ups
            </div>
            <button type="button" onClick={() => onSelectTab('followups')} className="text-[12px] text-[var(--accent-olive-strong)] cursor-pointer">
              Manage
            </button>
          </div>
          {pendingFollowUps.length === 0 ? (
            <StateBanner
              type="empty"
              title="No pending follow-ups"
              message="When you confirm sending an outreach message, follow-up reminders and timing intelligence appear here."
            />
          ) : (
            <div className="space-y-2.5">
              {pendingFollowUps.map((fu) => (
                <div key={fu.id} className="p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold">{fu.recipientName}</span>
                    <span className="text-[11px] text-[var(--status-warning)] font-medium">
                      {fu.daysSinceSent}d ago
                    </span>
                  </div>
                  <div className="text-[11.5px] text-[var(--text-secondary)]">{fu.companyName} · Rec: {formatShortDate(fu.recommendedDate)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Transparency Footer */}
      <div className="rounded-2xl px-4 py-3 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--accent-olive-strong)] shrink-0" />
          <span>
            MERIDIAN CONNECT separates learning progress from verified proficiency, preserves source attribution, and never auto-sends emails or fabricates openings.
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1"><FolderGit2 className="w-3.5 h-3.5" /> {profile.projects.length} project(s)</span>
          <span className="inline-flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" /> {profile.detectedDomains.join(', ')}</span>
        </div>
      </div>
    </div>
  );
};
