import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  ConnectCompany,
  ConnectFitSimulation,
  ConnectOpportunity,
} from '../../types/meridian';
import { StateBanner } from '../ui/Primitives';
import { TimingBadge, VerificationBadge, formatShortDate } from './connectHelpers';

interface HiringOpportunitiesTabProps {
  onOpenCompany: (companyId: string) => void;
  onOpenOutreach: (company: ConnectCompany | null, opportunity: ConnectOpportunity) => void;
  onTrackOpportunity: (opp: ConnectOpportunity) => Promise<void>;
}

export const HiringOpportunitiesTab: React.FC<HiringOpportunitiesTabProps> = ({
  onOpenCompany,
  onOpenOutreach,
  onTrackOpportunity,
}) => {
  const [loading, setLoading] = useState(true);
  const [opportunities, setOpportunities] = useState<ConnectOpportunity[]>([]);
  const [filterType, setFilterType] = useState<'all' | 'verified_active' | 'careers_link_only' | 'unverified_signal'>('all');
  const [domainFilter, setDomainFilter] = useState('All');
  const [syncing, setSyncing] = useState(false);
  const [syncQuery, setSyncQuery] = useState('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; title: string; message: string } | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Add Verified Opportunity form
  const [title, setTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [roleType, setRoleType] = useState('internship');
  const [engineeringDomain, setEngineeringDomain] = useState('AI & Machine Learning');
  const [skillsInput, setSkillsInput] = useState('');
  const [description, setDescription] = useState('');

  // Quick fit simulation
  const [simResult, setSimResult] = useState<{ oppId: string; sim: ConnectFitSimulation } | null>(null);

  const loadOpportunities = async () => {
    setLoading(true);
    try {
      const res = await meridianApi.getConnectOpportunities();
      setOpportunities(res.opportunities);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOpportunities();
  }, []);

  const handleSyncLive = async () => {
    setSyncing(true);
    setBanner(null);
    try {
      const res = await meridianApi.syncPublicOpportunities(syncQuery);
      if (res.status === 'synced') {
        setBanner({
          type: 'success',
          title: `Synced ${res.syncedCount} public listing(s)`,
          message: res.errors.length
            ? `Partial warnings: ${res.errors.join(' · ')}`
            : 'All listings include official source links and verification timestamps.',
        });
      } else {
        setBanner({
          type: 'error',
          title: 'Live public job APIs unavailable right now',
          message: `${res.errors.join(' · ')}. Showing verified official career portals and saved postings instead — no fake openings were generated.`,
        });
      }
      await loadOpportunities();
    } finally {
      setSyncing(false);
    }
  };

  const handleAddPosting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !companyName.trim() || !sourceUrl.trim()) return;
    await meridianApi.createConnectOpportunity({
      title: title.trim(),
      companyName: companyName.trim(),
      sourceUrl: sourceUrl.trim(),
      roleType,
      engineeringDomain,
      requiredSkills: skillsInput,
      description,
      sourceName: 'User-Verified Official Posting',
    });
    setTitle('');
    setCompanyName('');
    setSourceUrl('');
    setSkillsInput('');
    setDescription('');
    setShowAddForm(false);
    setBanner({
      type: 'success',
      title: 'Verified Opportunity Saved',
      message: 'Your posting with source attribution has been added and matched against your MERIDIAN profile.',
    });
    await loadOpportunities();
  };

  const handleSimulateOpp = async (opp: ConnectOpportunity) => {
    const res = await meridianApi.simulateCompanyFit({ opportunityId: opp.id });
    setSimResult({ oppId: opp.id, sim: res.simulation });
  };

  const filtered = opportunities.filter((o) => {
    if (filterType !== 'all' && o.verificationStatus !== filterType) return false;
    if (domainFilter !== 'All' && o.engineeringDomain !== domainFilter) return false;
    return true;
  });

  const uniqueDomains = Array.from(new Set(opportunities.map((o) => o.engineeringDomain).filter(Boolean)));

  return (
    <div className="space-y-5">
      {/* Header & Live Sync Controls */}
      <div className="m-surface rounded-3xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
              <Briefcase className="w-3.5 h-3.5" />
              Live Hiring &amp; Hidden Opportunity Finder
            </div>
            <h3 className="font-display text-[18px] font-semibold">
              Verified Openings, Official Career Portals &amp; Public Opportunity Signals
            </h3>
            <p className="text-[12.5px] text-[var(--text-secondary)]">
              Every listing states its source, verification status, and last-verified timestamp. Unverified public signals are explicitly labeled.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={syncQuery}
              onChange={(e) => setSyncQuery(e.target.value)}
              placeholder="Optional role keyword (e.g. python)"
              className="px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
            <button
              type="button"
              onClick={() => void handleSyncLive()}
              disabled={syncing}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Syncing Public APIs...' : 'Sync Public Job Feeds'}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] border border-[var(--accent-olive)]/30 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Attach Verified Posting
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `All (${opportunities.length})` },
              { id: 'verified_active', label: `Verified Active (${opportunities.filter((o) => o.verificationStatus === 'verified_active').length})` },
              { id: 'careers_link_only', label: `Official Career Portals (${opportunities.filter((o) => o.verificationStatus === 'careers_link_only').length})` },
              { id: 'unverified_signal', label: `Hidden / Public Signals (${opportunities.filter((o) => o.verificationStatus === 'unverified_signal').length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterType(t.id as typeof filterType)}
                className={`px-3 py-1.5 rounded-xl text-[12px] font-medium border cursor-pointer ${
                  filterType === t.id
                    ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-transparent'
                    : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
          >
            <option value="All">All Engineering Domains</option>
            {uniqueDomains.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      </div>

      {banner && (
        <StateBanner
          type={banner.type}
          title={banner.title}
          message={banner.message}
          actionLabel="Dismiss"
          onAction={() => setBanner(null)}
        />
      )}

      {showAddForm && (
        <form onSubmit={handleAddPosting} className="m-surface rounded-3xl p-5 space-y-3">
          <h4 className="font-display text-[15px] font-semibold">Attach Official Job or Internship Posting</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Company Name *"
              className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Role Title *"
              className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
            <input
              type="url"
              required
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="Official Posting URL (https://...) *"
              className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
            <select
              value={roleType}
              onChange={(e) => setRoleType(e.target.value)}
              className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            >
              <option value="internship">Internship</option>
              <option value="full_time">Full-Time</option>
              <option value="research">Research</option>
              <option value="collaboration">Collaboration</option>
            </select>
            <input
              type="text"
              value={engineeringDomain}
              onChange={(e) => setEngineeringDomain(e.target.value)}
              placeholder="Engineering Domain"
              className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
            <input
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="Required skills (comma separated)"
              className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
          </div>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Job description notes or eligibility details..."
            className="w-full p-3 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
          />
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer">
              Save Verified Posting
            </button>
            <button type="button" onClick={() => setShowAddForm(false)} className="px-4 py-2 rounded-xl text-[13px] bg-[var(--bg-surface-muted)] cursor-pointer">
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <StateBanner type="loading" title="Loading opportunities" message="Checking verification timestamps and profile fit..." />
      ) : filtered.length === 0 ? (
        <StateBanner
          type="empty"
          title="No opportunities match this filter"
          message="Try syncing live public job feeds, attaching an official posting URL, or switching to All."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((opp) => (
            <div key={opp.id} className="m-surface rounded-2xl p-5 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-display text-[15.5px] font-semibold">{opp.title}</h4>
                    <VerificationBadge status={opp.verificationStatus} isStale={opp.isStale} />
                    {opp.fitPreview && <TimingBadge status={opp.fitPreview.timingVerdict} />}
                  </div>
                  <div className="text-[12.5px] text-[var(--text-secondary)] flex flex-wrap items-center gap-2">
                    {opp.companyId ? (
                      <button
                        type="button"
                        onClick={() => onOpenCompany(opp.companyId!)}
                        className="font-semibold text-[var(--text-primary)] hover:underline cursor-pointer"
                      >
                        {opp.companyName}
                      </button>
                    ) : (
                      <span className="font-semibold text-[var(--text-primary)]">{opp.companyName}</span>
                    )}
                    <span>·</span>
                    <span>{opp.engineeringDomain}</span>
                    <span>·</span>
                    <span>{opp.workMode} ({opp.location})</span>
                    <span>·</span>
                    <span>{opp.experienceLevel}</span>
                  </div>
                  <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                    {opp.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {opp.requiredSkills.map((sk) => (
                      <span key={sk} className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]">
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>

                {opp.fitPreview && (
                  <div className="shrink-0 rounded-2xl p-3 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-right min-w-[140px]">
                    <div className="text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">Profile Fit</div>
                    <div className="font-display text-[22px] font-semibold tabular-nums text-[var(--accent-olive-strong)]">
                      {opp.fitPreview.fitScore}%
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {opp.fitPreview.matchedCount} matched · {opp.fitPreview.missingCount} gap(s)
                    </div>
                  </div>
                )}
              </div>

              {simResult?.oppId === opp.id && (
                <div className="p-3.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[12px] space-y-1.5">
                  <div className="font-semibold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
                    Role Fit Breakdown ({simResult.sim.fitScore}%)
                  </div>
                  <div>
                    <strong className="text-[var(--status-success)]">Matched: </strong>
                    {simResult.sim.matchedSkills.map((m) => m.name).join(', ') || 'None yet'}
                  </div>
                  <div>
                    <strong className="text-[var(--status-warning)]">Missing: </strong>
                    {simResult.sim.missingSkills.map((m) => m.name).join(', ') || 'None'}
                  </div>
                  {simResult.sim.eligibilityGaps.length > 0 && (
                    <div className="text-[var(--status-warning)] flex items-start gap-1">
                      <ShieldAlert className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>{simResult.sim.eligibilityGaps.join(' ')}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <div className="flex flex-wrap items-center gap-3 text-[var(--text-muted)]">
                  <a href={opp.sourceUrl} target="_blank" rel="noreferrer" className="text-[var(--accent-olive-strong)] font-medium inline-flex items-center gap-1">
                    Source: {opp.sourceName} <ExternalLink className="w-3 h-3" />
                  </a>
                  <span>Verified: {formatShortDate(opp.lastVerifiedAt)}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSimulateOpp(opp)}
                    className="px-3 py-1.5 rounded-lg font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                  >
                    Simulate Fit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onTrackOpportunity(opp).then(() =>
                        setBanner({
                          type: 'success',
                          title: 'Added to Opportunity Tracker',
                          message: `${opp.title} at ${opp.companyName} is now tracked.`,
                        })
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Track
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenOutreach(opp.company || null, opp)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                  >
                    <Send className="w-3 h-3" /> Draft Outreach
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
