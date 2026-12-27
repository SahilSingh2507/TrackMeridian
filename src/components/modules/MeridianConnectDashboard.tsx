import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Building2,
  ClipboardList,
  Clock,
  Compass,
  LayoutGrid,
  Radar,
  Rocket,
  Send,
  Users,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  ConnectCompany,
  ConnectOpportunity,
  ConnectOverviewData,
  ConnectProfile,
  ConnectTabId,
  ModuleId,
} from '../../types/meridian';
import { ModuleSkeleton, StateBanner } from '../ui/Primitives';
import { ConnectOverviewTab } from '../connect/ConnectOverviewTab';
import { CompanyDiscoveryTab } from '../connect/CompanyDiscoveryTab';
import { MatchRadarTab } from '../connect/MatchRadarTab';
import { StartupRadarTab } from '../connect/StartupRadarTab';
import { HiringOpportunitiesTab } from '../connect/HiringOpportunitiesTab';
import { OutreachStudioTab } from '../connect/OutreachStudioTab';
import { PeopleRecruitersTab } from '../connect/PeopleRecruitersTab';
import { OpportunityTrackerTab } from '../connect/OpportunityTrackerTab';
import { FollowUpIntelligenceTab } from '../connect/FollowUpIntelligenceTab';
import { NetworkingAnalyticsTab } from '../connect/NetworkingAnalyticsTab';
import { CompanyDetailModal } from '../connect/CompanyDetailModal';

interface MeridianConnectDashboardProps {
  onSelectModule?: (module: ModuleId, roleId?: string) => void;
}

const CONNECT_TABS: {
  id: ConnectTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'discover', label: 'Discover Companies', icon: Building2 },
  { id: 'radar', label: 'My Match Radar', icon: Radar },
  { id: 'startups', label: 'Startup Radar', icon: Rocket },
  { id: 'opportunities', label: 'Hiring Opportunities', icon: Briefcase },
  { id: 'outreach', label: 'AI Outreach Studio', icon: Send },
  { id: 'people', label: 'People & Recruiters', icon: Users },
  { id: 'tracker', label: 'Opportunity Tracker', icon: ClipboardList },
  { id: 'followups', label: 'Follow-up Intelligence', icon: Clock },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

export const MeridianConnectDashboard: React.FC<MeridianConnectDashboardProps> = ({
  onSelectModule,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<ConnectTabId>('overview');
  const [overview, setOverview] = useState<ConnectOverviewData | null>(null);
  const [detailCompanyId, setDetailCompanyId] = useState<string | null>(null);

  const [outreachContext, setOutreachContext] = useState<{
    company?: ConnectCompany | null;
    opportunity?: ConnectOpportunity | null;
    contact?: ConnectProfile | null;
    override?: {
      recipientName?: string;
      recipientRole?: string;
      mode?: 'recruiter' | 'founder' | 'mentor';
    } | null;
  }>({});

  const loadOverview = async () => {
    try {
      const res = await meridianApi.getConnectOverview();
      setOverview(res);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load MERIDIAN CONNECT.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const handleOpenOutreach = (
    company: ConnectCompany | null,
    opportunity: ConnectOpportunity | null = null,
    override?: {
      recipientName?: string;
      recipientRole?: string;
      mode?: 'recruiter' | 'founder' | 'mentor';
    }
  ) => {
    setOutreachContext({ company, opportunity, contact: null, override: override || null });
    setDetailCompanyId(null);
    setActiveTab('outreach');
  };

  const handleOpenOutreachFromContact = (
    company: ConnectCompany | null,
    contact?: ConnectProfile | null,
    mode?: 'recruiter' | 'founder' | 'mentor'
  ) => {
    setOutreachContext({
      company,
      opportunity: null,
      contact: contact || null,
      override: mode ? { mode } : null,
    });
    setActiveTab('outreach');
  };

  const handleTrackCompany = async (company: ConnectCompany, opp?: ConnectOpportunity | null) => {
    await meridianApi.createConnectApplication({
      companyId: company.id,
      opportunityId: opp?.id || null,
      companyName: company.name,
      roleTitle: opp?.title || overview?.profile.primaryRoadmap?.targetRole || 'Engineering Opportunity',
      opportunityType: opp?.roleType || 'internship',
      sourceType:
        opp?.verificationStatus === 'verified_active'
          ? 'verified_opening'
          : company.hiringSignalStatus === 'speculative_outreach'
            ? 'speculative_outreach'
            : 'careers_portal',
      sourceUrl: opp?.sourceUrl || company.careersUrl || company.websiteUrl,
      lastVerifiedAt: opp?.lastVerifiedAt || company.lastVerifiedAt,
      status: opp ? 'Opportunity Found' : 'Shortlisted',
    });
    await loadOverview();
  };

  const handleTrackOpportunity = async (opp: ConnectOpportunity) => {
    await meridianApi.createConnectApplication({
      companyId: opp.companyId,
      opportunityId: opp.id,
      companyName: opp.companyName,
      roleTitle: opp.title,
      opportunityType: opp.roleType,
      sourceType:
        opp.verificationStatus === 'verified_active'
          ? 'verified_opening'
          : opp.verificationStatus === 'careers_link_only'
            ? 'careers_portal'
            : 'speculative_outreach',
      sourceUrl: opp.sourceUrl,
      lastVerifiedAt: opp.lastVerifiedAt,
      status: opp.verificationStatus === 'verified_active' ? 'Opportunity Found' : 'Discovered',
    });
    await loadOverview();
  };

  if (loading) return <ModuleSkeleton />;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="m-surface rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
                MERIDIAN CONNECT
              </span>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                AI Career Opportunity Intelligence
              </span>
            </div>
            <h2 className="font-display text-[24px] sm:text-[28px] font-semibold leading-tight text-[var(--text-primary)]">
              Connect your verified MERIDIAN progress with the right companies, startups, and people.
            </h2>
            <p className="text-[14px] leading-relaxed text-[var(--text-secondary)] max-w-xl">
              Discover organizations matched to your demonstrated skills and projects, inspect transparent skill-gap bridges, and craft grounded outreach without fabricated openings or automatic emails.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('radar')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
            >
              <Radar className="w-4 h-4" />
              My Match Radar
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('outreach')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
            >
              <Send className="w-4 h-4" />
              AI Outreach Studio
            </button>
            {onSelectModule && (
              <button
                type="button"
                onClick={() => onSelectModule('roadmap')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-medium text-[var(--accent-olive-strong)] bg-[var(--accent-olive-soft)] cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                Career Roadmap
              </button>
            )}
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[200px] lg:min-h-[240px] bg-[var(--bg-surface-muted)] flex items-center justify-center overflow-hidden">
          <img
            src="/images/meridian-connect-hero.jpg"
            alt="MERIDIAN Connect — career opportunity intelligence across companies, startups, mentors, and recruiters"
            loading="eager"
            className="w-full h-full object-contain block"
          />
        </div>
      </div>

      {error && (
        <StateBanner
          type="error"
          title="Connection Error"
          message={error}
          actionLabel="Retry"
          onAction={() => void loadOverview()}
        />
      )}

      <nav
        aria-label="MERIDIAN CONNECT Modules"
        className="m-surface rounded-2xl p-1.5 flex flex-wrap items-center gap-1"
      >
        {CONNECT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-medium transition-all cursor-pointer ${
                active
                  ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.id === 'followups' && overview && overview.stats.pendingFollowUps > 0 && (
                <span className="text-[10.5px] px-1.5 py-0.2 rounded-full bg-[var(--status-warning-bg)] text-[var(--status-warning)] tabular-nums">
                  {overview.stats.pendingFollowUps}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {activeTab === 'overview' && overview && (
        <ConnectOverviewTab
          data={overview}
          onSelectTab={setActiveTab}
          onOpenCompany={(id) => setDetailCompanyId(id)}
          onOpenOutreach={(c, o) => handleOpenOutreach(c, o || null)}
          onNavigateModule={onSelectModule}
        />
      )}

      {activeTab === 'discover' && (
        <CompanyDiscoveryTab
          onOpenCompany={(id) => setDetailCompanyId(id)}
          onOpenOutreach={(c, o) => handleOpenOutreach(c, o || null)}
        />
      )}

      {activeTab === 'radar' && (
        <MatchRadarTab
          onOpenCompany={(id) => setDetailCompanyId(id)}
          onOpenOutreach={(c, o) => handleOpenOutreach(c, o || null)}
          onNavigateModule={onSelectModule}
        />
      )}

      {activeTab === 'startups' && (
        <StartupRadarTab
          onOpenCompany={(id) => setDetailCompanyId(id)}
          onOpenOutreach={(c, o, ov) => handleOpenOutreach(c, o || null, ov)}
        />
      )}

      {activeTab === 'opportunities' && (
        <HiringOpportunitiesTab
          onOpenCompany={(id) => setDetailCompanyId(id)}
          onOpenOutreach={(c, o) => handleOpenOutreach(c, o)}
          onTrackOpportunity={handleTrackOpportunity}
        />
      )}

      {activeTab === 'outreach' && (
        <OutreachStudioTab
          initialCompany={outreachContext.company}
          initialOpportunity={outreachContext.opportunity}
          initialContact={outreachContext.contact}
          initialOverride={outreachContext.override}
        />
      )}

      {activeTab === 'people' && (
        <PeopleRecruitersTab onOpenOutreach={handleOpenOutreachFromContact} />
      )}

      {activeTab === 'tracker' && <OpportunityTrackerTab />}

      {activeTab === 'followups' && <FollowUpIntelligenceTab />}

      {activeTab === 'analytics' && <NetworkingAnalyticsTab />}

      {detailCompanyId && (
        <CompanyDetailModal
          companyId={detailCompanyId}
          onClose={() => setDetailCompanyId(null)}
          onNavigateModule={onSelectModule}
          onOpenOutreach={(c, o) => handleOpenOutreach(c, o || null)}
          onTrackApplication={handleTrackCompany}
          onStatusChanged={loadOverview}
        />
      )}
    </div>
  );
};
