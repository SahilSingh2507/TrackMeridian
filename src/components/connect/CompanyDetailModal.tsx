import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Compass,
  ExternalLink,
  FolderGit2,
  Globe,
  MapPin,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  ConnectCompany,
  ConnectCompanyMatch,
  ConnectOpportunity,
  ConnectProfile,
  ConnectUserCareerProfile,
  ModuleId,
} from '../../types/meridian';
import { ProgressBar, StateBanner } from '../ui/Primitives';
import { CompanyMonogram, TimingBadge, VerificationBadge, formatShortDate } from './connectHelpers';

interface CompanyDetailModalProps {
  companyId: string;
  onClose: () => void;
  onNavigateModule?: (module: ModuleId, roleId?: string) => void;
  onOpenOutreach: (company: ConnectCompany, opportunity?: ConnectOpportunity | null) => void;
  onTrackApplication: (company: ConnectCompany, opportunity?: ConnectOpportunity | null) => Promise<void>;
  onStatusChanged: () => Promise<void>;
}

export const CompanyDetailModal: React.FC<CompanyDetailModalProps> = ({
  companyId,
  onClose,
  onNavigateModule,
  onOpenOutreach,
  onTrackApplication,
  onStatusChanged,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<{
    company: ConnectCompany;
    match: ConnectCompanyMatch;
    sources: { id: string; sourceName: string; sourceType: string; sourceUrl: string; lastVerifiedAt: string }[];
    opportunities: ConnectOpportunity[];
    contacts: ConnectProfile[];
    profile: ConnectUserCareerProfile;
  } | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError('');
    meridianApi
      .getCompanyDetail(companyId)
      .then((res) => {
        if (mounted) setDetail(res);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : 'Unable to load company details.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [companyId]);

  const handleStatus = async (status: 'saved' | 'shortlisted' | 'dismissed' | 'matched') => {
    if (!detail) return;
    await meridianApi.updateCompanyMatchStatus(detail.company.id, status);
    setDetail({
      ...detail,
      match: { ...detail.match, status },
    });
    setNotice(`Company marked as "${status}".`);
    await onStatusChanged();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-xs">
      <div className="m-surface rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-[var(--shadow-elevated)] border border-[var(--border-strong)]">
        <div className="sticky top-0 z-10 px-6 py-4 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {detail && <CompanyMonogram name={detail.company.name} />}
            <div className="min-w-0">
              <h3 className="font-display text-[18px] font-semibold truncate">
                {detail ? detail.company.name : 'Company Intelligence'}
              </h3>
              {detail && (
                <div className="text-[12px] text-[var(--text-muted)] flex flex-wrap items-center gap-2">
                  <span>{detail.company.category}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {detail.company.location}
                  </span>
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Close company detail"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {loading && <StateBanner type="loading" title="Loading company profile" message="Computing tracker-based match and skill gap bridge..." />}
          {error && <StateBanner type="error" title="Could not load company" message={error} />}
          {notice && <StateBanner type="success" title="Updated" message={notice} actionLabel="Dismiss" onAction={() => setNotice('')} />}

          {detail && (
            <>
              {/* Header Overview & Actions */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <VerificationBadge status={detail.company.hiringSignalStatus} />
                    <TimingBadge status={detail.match.timingStatus} />
                    {detail.company.foundingYear && (
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
                        Founded {detail.company.foundingYear}
                      </span>
                    )}
                    {detail.company.fundingStage && detail.company.fundingStage !== 'Not disclosed' && (
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
                        {detail.company.fundingStage}
                      </span>
                    )}
                  </div>
                  <p className="text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                    {detail.company.description}
                  </p>
                  <div className="text-[12.5px] text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">Products &amp; Focus: </span>
                    {detail.company.productsFocus}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {detail.company.websiteUrl && (
                      <a
                        href={detail.company.websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                      >
                        <Globe className="w-3.5 h-3.5" /> Official Website <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {detail.company.careersUrl && (
                      <a
                        href={detail.company.careersUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] border border-[var(--accent-olive)]/30"
                      >
                        <Briefcase className="w-3.5 h-3.5" /> Careers Portal <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Transparent Compatibility Score */}
                <div className="lg:col-span-4 rounded-2xl p-4 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Compatibility Score
                    </span>
                    <span className="font-display text-[28px] font-semibold tabular-nums text-[var(--text-primary)]">
                      {detail.match.compatibilityScore}%
                    </span>
                  </div>
                  <ProgressBar value={detail.match.compatibilityScore} height="md" />
                  <div className="space-y-1.5 text-[11.5px] text-[var(--text-secondary)]">
                    <div className="flex justify-between">
                      <span>Domain Alignment</span>
                      <span className="tabular-nums font-medium">{detail.match.explanation.breakdown.domainAlignment}/30</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Demonstrated Proof</span>
                      <span className="tabular-nums font-medium">{detail.match.explanation.breakdown.demonstratedFit}/35</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Learning Trajectory</span>
                      <span className="tabular-nums font-medium">{detail.match.explanation.breakdown.learningTrajectory}/15</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Project Relevance</span>
                      <span className="tabular-nums font-medium">{detail.match.explanation.breakdown.projectRelevance}/20</span>
                    </div>
                  </div>
                  <p className="text-[10.5px] leading-snug text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
                    {detail.match.explanation.disclaimer}
                  </p>
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => onOpenOutreach(detail.company, detail.opportunities[0] || null)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Open in AI Outreach Studio
                </button>
                <button
                  type="button"
                  onClick={() => void handleStatus(detail.match.status === 'shortlisted' ? 'saved' : 'shortlisted')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] border border-[var(--accent-olive)]/30 cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  {detail.match.status === 'shortlisted' ? 'Shortlisted' : 'Shortlist Company'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleStatus('saved')}
                  className="px-3.5 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => void onTrackApplication(detail.company, detail.opportunities[0] || null).then(() => setNotice('Added to Opportunity Tracker.'))}
                  className="px-3.5 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                >
                  Track in Opportunity Pipeline
                </button>
              </div>

              {/* 8-Point Match Explanation */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl p-4 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-2.5">
                  <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                    <Sparkles className="w-3.5 h-3.5" />
                    Why This Company Matches
                  </div>
                  <ul className="space-y-1.5 text-[13px] text-[var(--text-secondary)]">
                    {detail.match.whyMatches.map((w, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 text-[var(--status-success)] shrink-0" />
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 border-t border-[var(--border-subtle)]">
                    <div className="text-[11.5px] font-semibold text-[var(--text-primary)] mb-1">
                      Skills You Already Possess
                    </div>
                    {detail.match.matchedSkills.length === 0 ? (
                      <p className="text-[12px] text-[var(--text-muted)]">No strong verified skill overlap yet — focus on the bridge plan.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {detail.match.matchedSkills.map((sk) => (
                          <span
                            key={sk.name}
                            title={sk.evidence}
                            className="text-[11.5px] px-2.5 py-1 rounded-lg bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success)]/20"
                          >
                            {sk.name} · {sk.demonstratedPct}% proof
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Eligibility & Outreach Approach */}
                <div className="rounded-2xl p-4 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-3">
                  <div>
                    <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-primary)] mb-1.5">
                      Eligibility &amp; Readiness Gaps
                    </div>
                    {detail.match.eligibilityGaps.length === 0 ? (
                      <p className="text-[12.5px] text-[var(--status-success)]">
                        Meets baseline domain, project, and skill readiness signals for student/entry-level outreach.
                      </p>
                    ) : (
                      <ul className="space-y-1 text-[12.5px] text-[var(--status-warning)]">
                        {detail.match.eligibilityGaps.map((g, i) => (
                          <li key={i}>• {g}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="pt-2 border-t border-[var(--border-subtle)]">
                    <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-primary)] mb-1">
                      Recommended Outreach Approach
                    </div>
                    <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                      {detail.match.outreachRecommendation}
                    </p>
                  </div>
                </div>
              </div>

              {/* Skill Gap to Opportunity Bridge */}
              {detail.match.missingSkills.length > 0 && (
                <div className="rounded-2xl p-5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display text-[15px] font-semibold">
                        Skill Gap to Opportunity Bridge
                      </h4>
                      <p className="text-[12px] text-[var(--text-muted)]">
                        Missing or developing skills linked directly to your existing MERIDIAN Career Roadmap modules.
                      </p>
                    </div>
                    {onNavigateModule && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigateModule('roadmap', detail.match.missingSkills[0]?.roadmapRoleId);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        Open Career Roadmap
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {detail.match.missingSkills.map((ms) => (
                      <div key={ms.name} className="rounded-xl p-3.5 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[var(--text-primary)]">{ms.name}</span>
                          <span className="text-[10.5px] uppercase px-2 py-0.5 rounded-full bg-[var(--status-warning-bg)] text-[var(--status-warning)] font-medium">
                            {ms.importance.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-[11.5px] text-[var(--text-muted)]">
                          Demonstrated: {ms.currentDemonstratedPct}% · Learning: {ms.currentLearningPct}% · Est. {ms.estimatedHours}h
                        </div>
                        <div className="text-[12px] text-[var(--text-secondary)]">
                          <span className="font-medium text-[var(--text-primary)]">Roadmap Module: </span>
                          {ms.roadmapModuleTitle}
                        </div>
                        {ms.learningResourceTitle && (
                          <div className="text-[11.5px] text-[var(--accent-olive-strong)]">
                            Resource: {ms.learningResourceTitle}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Suggested Portfolio Project */}
              <div className="rounded-2xl p-4 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--accent-olive-strong)]">
                    <FolderGit2 className="w-4 h-4" />
                    Suggested Portfolio Project
                  </div>
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                    {detail.match.suggestedProject.title}
                  </div>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    {detail.match.suggestedProject.description}
                  </p>
                </div>
                {onNavigateModule && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateModule('projects');
                    }}
                    className="shrink-0 px-3.5 py-2 rounded-xl text-[12px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
                  >
                    Log in Project Lab
                  </button>
                )}
              </div>

              {/* Public Leaders & Opportunities & Source Attribution */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl p-4 border border-[var(--border-subtle)] space-y-2.5">
                  <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <Users className="w-3.5 h-3.5" />
                    Public Leadership &amp; Contacts
                  </div>
                  {detail.company.publicLeaders.length === 0 && detail.contacts.length === 0 ? (
                    <p className="text-[12.5px] text-[var(--text-muted)]">
                      No verified public leadership profiles listed for this organization yet. Add real alumni or recruiter contacts in People &amp; Recruiters.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {detail.company.publicLeaders.map((l, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)] flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[13px] font-medium">{l.name}</div>
                            <div className="text-[11.5px] text-[var(--text-muted)]">{l.role} · {l.source}</div>
                          </div>
                          {l.profileUrl && (
                            <a href={l.profileUrl} target="_blank" rel="noreferrer" className="text-[11.5px] text-[var(--accent-olive-strong)] inline-flex items-center gap-1">
                              Source <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      ))}
                      {detail.contacts.map((c) => (
                        <div key={c.id} className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)] flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[13px] font-medium">{c.name}</div>
                            <div className="text-[11.5px] text-[var(--text-muted)]">{c.role} · {c.status}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl p-4 border border-[var(--border-subtle)] space-y-2.5">
                  <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verified Sources &amp; Portals
                  </div>
                  <div className="space-y-2">
                    {detail.sources.map((s) => (
                      <a
                        key={s.id}
                        href={s.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--bg-surface-muted)] hover:border-[var(--border-strong)] border border-transparent text-[12.5px]"
                      >
                        <span>{s.sourceName}</span>
                        <span className="text-[11px] text-[var(--text-muted)] inline-flex items-center gap-1">
                          {formatShortDate(s.lastVerifiedAt)} <ExternalLink className="w-3 h-3" />
                        </span>
                      </a>
                    ))}
                    {detail.opportunities.map((o) => (
                      <div key={o.id} className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)] space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12.5px] font-medium">{o.title}</span>
                          <VerificationBadge status={o.verificationStatus} isStale={o.isStale} />
                        </div>
                        <a href={o.sourceUrl} target="_blank" rel="noreferrer" className="text-[11.5px] text-[var(--accent-olive-strong)] inline-flex items-center gap-1">
                          {o.sourceName} <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
