import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, MapPin, Rocket, Send, Users } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { ConnectCompany, ConnectCompanyListItem, ConnectOpportunity } from '../../types/meridian';
import { ProgressBar, StateBanner } from '../ui/Primitives';
import { CompanyMonogram, TimingBadge, VerificationBadge } from './connectHelpers';

interface StartupRadarTabProps {
  onOpenCompany: (companyId: string) => void;
  onOpenOutreach: (
    company: ConnectCompany,
    opportunity?: ConnectOpportunity | null,
    override?: { recipientName?: string; recipientRole?: string; mode?: 'founder' | 'recruiter' | 'mentor' }
  ) => void;
}

export const StartupRadarTab: React.FC<StartupRadarTabProps> = ({
  onOpenCompany,
  onOpenOutreach,
}) => {
  const [loading, setLoading] = useState(true);
  const [startups, setStartups] = useState<
    (ConnectCompanyListItem & {
      classification: 'verified_active_vacancy' | 'startup_with_careers_page' | 'speculative_outreach_candidate';
      hasVerifiedVacancy: boolean;
      opportunities: { company_id: string; title: string; source_url: string; verification_status: string }[];
    })[]
  >([]);
  const [filterClass, setFilterClass] = useState<string>('all');

  useEffect(() => {
    let mounted = true;
    meridianApi
      .getStartupRadar()
      .then((res) => {
        if (mounted) setStartups(res.startups);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return <StateBanner type="loading" title="Loading Startup Radar" message="Indexing verified early-stage and funded startups..." />;
  }

  const filtered = startups.filter((s) => filterClass === 'all' || s.classification === filterClass);

  return (
    <div className="space-y-5">
      <div className="m-surface rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
            <Rocket className="w-3.5 h-3.5" />
            Startup Radar &amp; Founder Connect
          </div>
          <h3 className="font-display text-[18px] font-semibold">
            Emerging &amp; Funded Startups Matched to Your Stack
          </h3>
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            Distinguishes startups with verified active vacancies, startups with public careers portals, and startups relevant for speculative founder outreach.
          </p>
        </div>

        <select
          value={filterClass}
          onChange={(e) => setFilterClass(e.target.value)}
          className="px-3.5 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
        >
          <option value="all">All Startups ({startups.length})</option>
          <option value="verified_active_vacancy">
            Verified Active Vacancy ({startups.filter((s) => s.classification === 'verified_active_vacancy').length})
          </option>
          <option value="startup_with_careers_page">
            Official Careers Portal ({startups.filter((s) => s.classification === 'startup_with_careers_page').length})
          </option>
          <option value="speculative_outreach_candidate">
            Speculative Outreach ({startups.filter((s) => s.classification === 'speculative_outreach_candidate').length})
          </option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <StateBanner
          type="empty"
          title="No startups in this classification"
          message="Try viewing all startups or sync live public job APIs in Hiring Opportunities to check for active startup vacancies."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map(({ company, match, classification }) => (
            <div key={company.id} className="m-surface rounded-2xl p-5 space-y-3.5 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <CompanyMonogram name={company.name} />
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenCompany(company.id)}
                        className="font-display text-[16px] font-semibold hover:underline text-left cursor-pointer"
                      >
                        {company.name}
                      </button>
                      <div className="text-[12px] text-[var(--text-secondary)]">
                        {company.domains.join(' · ')}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)] flex flex-wrap items-center gap-2 mt-0.5">
                        <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" /> {company.location}</span>
                        {company.foundingYear && <span>· Founded {company.foundingYear}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-[20px] font-semibold tabular-nums text-[var(--accent-olive-strong)]">
                      {match.compatibilityScore}%
                    </div>
                    <TimingBadge status={match.timingStatus} />
                  </div>
                </div>

                <ProgressBar value={match.compatibilityScore} />

                <div className="flex flex-wrap gap-1.5">
                  <VerificationBadge status={classification} />
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
                    {company.fundingStage}
                  </span>
                </div>

                <div className="text-[12.5px] text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Products &amp; Focus: </strong>
                  {company.productsFocus}
                </div>

                <p className="text-[12.5px] text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Why it matches: </strong>
                  {match.whyMatches[0] || company.description}
                </p>

                {/* Founder Connect */}
                {company.publicLeaders.length > 0 && (
                  <div className="p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                      <Users className="w-3.5 h-3.5" />
                      Founder &amp; Leadership Connect (Public Profiles)
                    </div>
                    {company.publicLeaders.map((leader, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-[12px]">
                        <div>
                          <span className="font-medium text-[var(--text-primary)]">{leader.name}</span>
                          <span className="text-[var(--text-muted)]"> · {leader.role}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {leader.profileUrl && (
                            <a href={leader.profileUrl} target="_blank" rel="noreferrer" className="text-[11px] text-[var(--accent-olive-strong)] inline-flex items-center gap-0.5">
                              Source <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onOpenOutreach(company, null, {
                                recipientName: leader.name,
                                recipientRole: leader.role,
                                mode: 'founder',
                              })
                            }
                            className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                          >
                            Draft Founder Note
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 text-[12px]">
                  <a href={company.websiteUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    <Globe className="w-3.5 h-3.5" /> Website <ExternalLink className="w-3 h-3" />
                  </a>
                  {company.careersUrl && (
                    <a href={company.careersUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[var(--accent-olive-strong)]">
                      Careers <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenCompany(company.id)}
                    className="px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                  >
                    Match Details
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenOutreach(company, null, { mode: 'founder' })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                  >
                    <Send className="w-3 h-3" /> Founder Outreach
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
