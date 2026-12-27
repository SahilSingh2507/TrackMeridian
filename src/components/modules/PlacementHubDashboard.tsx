import React, { useEffect, useState } from 'react';
import { ArrowRight, Building2, Calendar, MapPin, Plus } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { PlacementOpportunity } from '../../types/meridian';
import {
  MetricTile,
  ModuleSkeleton,
  StateBanner,
  SubNavTabs,
} from '../ui/Primitives';

const STAGES: PlacementOpportunity['stage'][] = [
  'Saved',
  'Applied',
  'Technical Screen',
  'Final Loop',
  'Offer',
];

export const PlacementHubDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<PlacementOpportunity[]>([]);
  const [activeTab, setActiveTab] = useState<'roles' | 'pipeline' | 'add'>('roles');
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('Bengaluru / Remote');
  const [deadline, setDeadline] = useState('');
  const [actionToast, setActionToast] = useState<string | null>(null);

  const loadRoles = async () => {
    try {
      const res = await meridianApi.getPlacements();
      setRoles(res.placements);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRoles();
  }, []);

  if (loading) return <ModuleSkeleton />;

  const filtered = roles.filter((r) =>
    stageFilter === 'All' ? true : r.stage === stageFilter
  );

  const advanceStage = async (item: PlacementOpportunity) => {
    const idx = STAGES.indexOf(item.stage);
    const nextStage = STAGES[Math.min(STAGES.length - 1, idx + 1)];
    setRoles((prev) =>
      prev.map((r) => (r.id === item.id ? { ...r, stage: nextStage } : r))
    );
    await meridianApi.updatePlacementStage(item.id, nextStage);
    setActionToast(`${item.company} moved to ${nextStage}.`);
  };

  const handleAddRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    await meridianApi.createPlacement({
      company: company.trim(),
      role: role.trim(),
      location: location.trim(),
      fitScore: 85,
      stage: 'Saved',
      deadline: deadline.trim() || 'Open',
    });
    setCompany('');
    setRole('');
    setDeadline('');
    setActionToast('Application tracked in your pipeline.');
    setActiveTab('roles');
    await loadRoles();
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="m-surface rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
                Internship &amp; Placement Hub
              </span>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                Personal Application Tracker
              </span>
            </div>
            <h2 className="font-display text-[24px] sm:text-[28px] font-semibold leading-tight text-[var(--text-primary)]">
              Track real internships, placement applications, and interview loops.
            </h2>
            <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)] max-w-xl">
              Log the roles you are targeting or interviewing for, advance application stages, and keep deadlines organized alongside your Career Roadmap.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('add')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Track Application
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[210px] lg:min-h-[250px] bg-[var(--bg-surface-muted)] flex items-center justify-center overflow-hidden">
          <img
            src="/images/placement-hub.gif"
            alt="Animated MERIDIAN Internship and Placement Hub miniature diorama"
            loading="eager"
            className="w-full h-full object-contain block"
          />
        </div>
      </div>

      {actionToast && (
        <StateBanner
          type="success"
          title="Pipeline Updated"
          message={actionToast}
          actionLabel="Dismiss"
          onAction={() => setActionToast(null)}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile label="Tracked Roles" value={roles.length} />
        <MetricTile
          label="Active Interviews"
          value={
            roles.filter((r) => r.stage === 'Technical Screen' || r.stage === 'Final Loop')
              .length
          }
          tone="olive"
        />
        <MetricTile label="Offers" value={roles.filter((r) => r.stage === 'Offer').length} tone="olive" />
        <MetricTile label="Applied" value={roles.filter((r) => r.stage !== 'Saved').length} />
      </div>

      <SubNavTabs
        tabs={[
          { id: 'roles', label: 'Tracked Roles', count: roles.length },
          { id: 'pipeline', label: 'Stage Pipeline' },
          { id: 'add', label: 'Add Application' },
        ]}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
      />

      {activeTab === 'add' ? (
        <form onSubmit={handleAddRole} className="m-surface rounded-3xl p-6 max-w-xl space-y-4">
          <h3 className="font-display text-[17px] font-semibold">Track New Role or Internship</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Organization / Company *
              </label>
              <input
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Company name"
                className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Role Title *
              </label>
              <input
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. ML Engineer Intern"
                className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Deadline
              </label>
              <input
                type="text"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                placeholder="e.g. Jan 31, 2027"
                className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
          >
            Save to Pipeline
          </button>
        </form>
      ) : roles.length === 0 ? (
        <StateBanner
          type="empty"
          title="No applications tracked yet"
          message="Add real internships or full-time opportunities you are preparing for or applying to."
          actionLabel="Track First Application"
          onAction={() => setActiveTab('add')}
        />
      ) : activeTab === 'roles' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['All', ...STAGES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium border cursor-pointer ${
                  stageFilter === st
                    ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((item) => (
              <div key={item.id} className="m-surface rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[12px] text-[var(--accent-olive-strong)] font-semibold">
                      <Building2 className="w-3.5 h-3.5" />
                      {item.company}
                    </div>
                    <h4 className="font-display text-[17px] font-semibold mt-0.5">{item.role}</h4>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-[var(--bg-surface-muted)]">
                    {item.stage}
                  </span>
                </div>
                <div className="flex flex-wrap gap-4 text-[12px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {item.location}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {item.deadline}
                  </span>
                </div>
                {item.stage !== 'Offer' && (
                  <button
                    type="button"
                    onClick={() => void advanceStage(item)}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--accent-olive-strong)] hover:underline cursor-pointer"
                  >
                    Advance Stage
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {STAGES.map((st) => {
            const list = roles.filter((r) => r.stage === st);
            return (
              <div key={st} className="m-surface rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between text-[12px] font-semibold">
                  <span>{st}</span>
                  <span className="font-mono-tech text-[var(--text-muted)]">{list.length}</span>
                </div>
                <div className="space-y-2">
                  {list.map((r) => (
                    <div
                      key={r.id}
                      className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)] text-[12px]"
                    >
                      <div className="font-semibold">{r.company}</div>
                      <div className="text-[var(--text-muted)] truncate">{r.role}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
