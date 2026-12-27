import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckSquare,
  Compass,
  FolderGit2,
  GitCompare,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  ConnectCompany,
  ConnectCompanyListItem,
  ConnectFitSimulation,
  ConnectOpportunity,
  ConnectUserCareerProfile,
  ModuleId,
} from '../../types/meridian';
import { ProgressBar, StateBanner, SubNavTabs } from '../ui/Primitives';
import { CompanyMonogram, TimingBadge, VerificationBadge } from './connectHelpers';

interface MatchRadarTabProps {
  onOpenCompany: (companyId: string) => void;
  onOpenOutreach: (company: ConnectCompany, opportunity?: ConnectOpportunity | null) => void;
  onNavigateModule?: (module: ModuleId, roleId?: string) => void;
}

type RadarBucketKey =
  | 'bestMatched'
  | 'recentlyDiscovered'
  | 'verifiedOpenings'
  | 'meetsEligibility'
  | 'hasSkillGaps'
  | 'internshipTargets'
  | 'collaborationTargets'
  | 'savedOrShortlisted';

export const MatchRadarTab: React.FC<MatchRadarTabProps> = ({
  onOpenCompany,
  onOpenOutreach,
  onNavigateModule,
}) => {
  const [loading, setLoading] = useState(true);
  const [bucket, setBucket] = useState<RadarBucketKey>('bestMatched');
  const [radarData, setRadarData] = useState<{
    profile: ConnectUserCareerProfile;
    buckets: Record<RadarBucketKey, ConnectCompanyListItem[]>;
    projectMatches: {
      project: ConnectUserCareerProfile['projects'][number];
      matchedCompanies: {
        companyId: string;
        companyName: string;
        category: string;
        compatibilityScore: number;
        matchedTech: string[];
        reason: string;
      }[];
    }[];
  } | null>(null);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [jdText, setJdText] = useState('');
  const [simulating, setSimulating] = useState(false);
  const [simulation, setSimulation] = useState<ConnectFitSimulation | null>(null);

  const loadRadar = async () => {
    setLoading(true);
    try {
      const res = await meridianApi.getMatchRadar();
      setRadarData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRadar();
  }, []);

  const handleStatusChange = async (
    companyId: string,
    status: 'saved' | 'shortlisted' | 'dismissed' | 'matched'
  ) => {
    await meridianApi.updateCompanyMatchStatus(companyId, status);
    await loadRadar();
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : [...prev.slice(1), id]
    );
  };

  const handleSimulate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jdText.trim()) return;
    setSimulating(true);
    try {
      const res = await meridianApi.simulateCompanyFit({ jobDescription: jdText });
      setSimulation(res.simulation);
    } finally {
      setSimulating(false);
    }
  };

  if (loading || !radarData) {
    return <StateBanner type="loading" title="Building My Match Radar" message="Correlating Career Roadmap, Practice Arena, and Projects..." />;
  }

  const allItems = radarData.buckets.bestMatched.concat(
    radarData.buckets.hasSkillGaps,
    radarData.buckets.savedOrShortlisted
  );
  const uniqueMap = new Map(allItems.map((i) => [i.company.id, i]));
  const comparedItems = compareIds.map((id) => uniqueMap.get(id)).filter(Boolean) as ConnectCompanyListItem[];
  const activeList = radarData.buckets[bucket] || [];

  return (
    <div className="space-y-6">
      {/* Bucket Tabs */}
      <div className="space-y-3">
        <SubNavTabs
          tabs={[
            { id: 'bestMatched', label: 'Best Matched', count: radarData.buckets.bestMatched.length },
            { id: 'verifiedOpenings', label: 'Verified Openings', count: radarData.buckets.verifiedOpenings.length },
            { id: 'meetsEligibility', label: 'Meets Eligibility', count: radarData.buckets.meetsEligibility.length },
            { id: 'hasSkillGaps', label: 'Has Skill Gaps', count: radarData.buckets.hasSkillGaps.length },
            { id: 'internshipTargets', label: 'Internships', count: radarData.buckets.internshipTargets.length },
            { id: 'collaborationTargets', label: 'Collaboration', count: radarData.buckets.collaborationTargets.length },
            { id: 'recentlyDiscovered', label: 'Recently Verified', count: radarData.buckets.recentlyDiscovered.length },
            { id: 'savedOrShortlisted', label: 'Saved & Shortlisted', count: radarData.buckets.savedOrShortlisted.length },
          ]}
          activeTab={bucket}
          onChange={(id) => setBucket(id as RadarBucketKey)}
        />
      </div>

      {/* Matched Companies Grid */}
      {activeList.length === 0 ? (
        <StateBanner
          type="empty"
          title="No companies in this radar segment yet"
          message="Sync live public opportunities or complete more roadmap milestones and projects to expand this view."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {activeList.map(({ company, match, hasVerifiedOpening }) => {
            const isComparing = compareIds.includes(company.id);
            return (
              <div key={company.id} className="m-surface rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <CompanyMonogram name={company.name} size="sm" />
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenCompany(company.id)}
                        className="font-display text-[15.5px] font-semibold hover:underline text-left cursor-pointer"
                      >
                        {company.name}
                      </button>
                      <div className="text-[12px] text-[var(--text-muted)]">
                        {company.category} · {company.location}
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
                  <VerificationBadge status={hasVerifiedOpening ? 'verified_opening' : company.hiringSignalStatus} />
                  {match.matchedSkills.slice(0, 3).map((sk) => (
                    <span key={sk.name} className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--status-success-bg)] text-[var(--status-success)]">
                      ✓ {sk.name} ({sk.demonstratedPct}%)
                    </span>
                  ))}
                  {match.missingSkills.slice(0, 2).map((ms) => (
                    <span key={ms.name} className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--status-warning-bg)] text-[var(--status-warning)]">
                      Gap: {ms.name}
                    </span>
                  ))}
                </div>

                <p className="text-[12.5px] text-[var(--text-secondary)]">
                  {match.explanation.summary}
                </p>

                <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(company.id, match.status === 'shortlisted' ? 'saved' : 'shortlisted')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium border cursor-pointer ${
                        match.status === 'shortlisted'
                          ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)]/40 text-[var(--accent-olive-strong)]'
                          : 'bg-[var(--bg-surface-muted)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <Bookmark className="w-3 h-3" />
                      {match.status === 'shortlisted' ? 'Shortlisted' : 'Shortlist'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(company.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium border cursor-pointer ${
                        isComparing
                          ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-transparent'
                          : 'bg-[var(--bg-surface-muted)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <GitCompare className="w-3 h-3" />
                      {isComparing ? 'Comparing' : 'Compare'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(company.id, 'dismissed')}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--status-error)] cursor-pointer"
                      title="Dismiss company"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenCompany(company.id)}
                      className="px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                    >
                      Full Match Report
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
            );
          })}
        </div>
      )}

      {/* Side-by-Side Company Comparison */}
      {comparedItems.length > 0 && (
        <div className="m-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-[var(--accent-olive-strong)]" />
              <h3 className="font-display text-[16px] font-semibold">Side-by-Side Company Comparison ({comparedItems.length}/3)</h3>
            </div>
            <button type="button" onClick={() => setCompareIds([])} className="text-[12px] text-[var(--text-muted)] cursor-pointer">
              Clear Comparison
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12.5px] border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 pr-4">Dimension</th>
                  {comparedItems.map(({ company }) => (
                    <th key={company.id} className="py-2 px-3 font-semibold text-[var(--text-primary)]">{company.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                <tr>
                  <td className="py-2.5 pr-4 font-medium">Compatibility</td>
                  {comparedItems.map(({ company, match }) => (
                    <td key={company.id} className="py-2.5 px-3 font-semibold tabular-nums">{match.compatibilityScore}%</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-medium">Timing</td>
                  {comparedItems.map(({ company, match }) => (
                    <td key={company.id} className="py-2.5 px-3"><TimingBadge status={match.timingStatus} /></td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-medium">Category &amp; Size</td>
                  {comparedItems.map(({ company }) => (
                    <td key={company.id} className="py-2.5 px-3">{company.category} ({company.sizeBand})</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-medium">Matched Skills</td>
                  {comparedItems.map(({ company, match }) => (
                    <td key={company.id} className="py-2.5 px-3">{match.matchedSkills.map((m) => m.name).join(', ') || 'None yet'}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-medium">Missing Skills</td>
                  {comparedItems.map(({ company, match }) => (
                    <td key={company.id} className="py-2.5 px-3">{match.missingSkills.map((m) => m.name).join(', ') || 'None'}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Project-to-Company Matching & Company Fit Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Project-to-Company Matching */}
        <div className="lg:col-span-6 m-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-[var(--accent-olive-strong)]" />
              <h3 className="font-display text-[16px] font-semibold">Project-to-Company Matching</h3>
            </div>
            {onNavigateModule && (
              <button type="button" onClick={() => onNavigateModule('projects')} className="text-[12px] text-[var(--accent-olive-strong)] cursor-pointer">
                Project Lab
              </button>
            )}
          </div>

          {radarData.projectMatches.length === 0 ? (
            <StateBanner
              type="empty"
              title="No completed projects recorded yet"
              message="Add your engineering builds in Project Intelligence Lab to unlock project-to-company matching."
              actionLabel={onNavigateModule ? 'Open Project Lab' : undefined}
              onAction={onNavigateModule ? () => onNavigateModule('projects') : undefined}
            />
          ) : (
            <div className="space-y-3">
              {radarData.projectMatches.map((pm) => (
                <div key={pm.project.id} className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold">{pm.project.name}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--bg-surface)]">
                      {pm.project.readiness}% readiness
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)]">{pm.project.tagline}</p>
                  {pm.matchedCompanies.length === 0 ? (
                    <p className="text-[11.5px] text-[var(--text-muted)]">No direct stack match in catalog yet.</p>
                  ) : (
                    <div className="space-y-1.5 pt-1">
                      {pm.matchedCompanies.map((mc) => (
                        <div key={mc.companyId} className="flex items-center justify-between text-[12px] p-2 rounded-xl bg-[var(--bg-surface)]">
                          <div>
                            <button
                              type="button"
                              onClick={() => onOpenCompany(mc.companyId)}
                              className="font-semibold hover:underline cursor-pointer"
                            >
                              {mc.companyName}
                            </button>
                            <div className="text-[11px] text-[var(--text-muted)]">{mc.reason}</div>
                          </div>
                          <span className="font-semibold tabular-nums text-[var(--accent-olive-strong)]">
                            {mc.compatibilityScore}%
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Company Fit Simulator */}
        <div className="lg:col-span-6 m-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <h3 className="font-display text-[16px] font-semibold">Company Fit Simulator</h3>
          </div>
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            Paste any job description below to compare its requirements against your real MERIDIAN skills, assessments, and projects.
          </p>
          <form onSubmit={handleSimulate} className="space-y-3">
            <textarea
              rows={4}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste a role description (e.g., ML Intern requiring Python, PyTorch, SQL, Docker, 0-1 years experience)..."
              className="w-full p-3.5 rounded-2xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
            <button
              type="submit"
              disabled={simulating || !jdText.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] disabled:opacity-50 cursor-pointer"
            >
              <CheckSquare className="w-4 h-4" />
              {simulating ? 'Simulating Fit...' : 'Simulate Fit Against MERIDIAN Profile'}
            </button>
          </form>

          {simulation && (
            <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-display text-[22px] font-semibold tabular-nums">{simulation.fitScore}%</span>
                  <span className="text-[12px] text-[var(--text-muted)]">Estimated Fit</span>
                </div>
                <TimingBadge status={simulation.timingVerdict} />
              </div>
              <div className="text-[12px] space-y-1.5">
                <div>
                  <strong className="text-[var(--status-success)]">Matching Skills: </strong>
                  {simulation.matchedSkills.map((m) => `${m.name} (${m.demonstratedPct}%)`).join(', ') || 'None detected'}
                </div>
                <div>
                  <strong className="text-[var(--status-warning)]">Missing Skills: </strong>
                  {simulation.missingSkills.map((m) => m.name).join(', ') || 'None'}
                </div>
                {simulation.eligibilityGaps.length > 0 && (
                  <div className="text-[var(--status-warning)]">
                    <strong>Eligibility Notes: </strong>{simulation.eligibilityGaps.join(' ')}
                  </div>
                )}
                {simulation.prepRecommendations.length > 0 && (
                  <div>
                    <strong>Preparation Plan: </strong>
                    <ul className="mt-1 space-y-0.5 text-[var(--text-secondary)]">
                      {simulation.prepRecommendations.map((r, i) => (
                        <li key={i}>• {r}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              {onNavigateModule && simulation.missingSkills[0] && (
                <button
                  type="button"
                  onClick={() => onNavigateModule('roadmap', simulation.missingSkills[0].roadmapRoleId)}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--accent-olive-strong)] cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Bridge "{simulation.missingSkills[0].name}" in Career Roadmap
                </button>
              )}
              <p className="text-[11px] text-[var(--text-muted)]">{simulation.disclaimer}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
