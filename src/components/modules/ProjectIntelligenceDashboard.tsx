import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, GitBranch, Plus, ShieldCheck } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { EngineeringProject } from '../../types/meridian';
import {
  MetricTile,
  ModuleSkeleton,
  ProgressBar,
  StateBanner,
  SubNavTabs,
} from '../ui/Primitives';

export const ProjectIntelligenceDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<EngineeringProject[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'portfolio' | 'architecture' | 'new'>('portfolio');
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [stackInput, setStackInput] = useState('TypeScript, React, SQLite');
  const [notice, setNotice] = useState('');

  const loadProjects = async () => {
    try {
      const res = await meridianApi.getProjects();
      setProjects(res.projects);
      if (res.projects.length && !selectedId) setSelectedId(res.projects[0].id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <ModuleSkeleton />;

  const selected = projects.find((p) => p.id === selectedId) ?? projects[0] ?? null;

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !tagline.trim()) return;
    await meridianApi.createProject({
      name: name.trim(),
      tagline: tagline.trim(),
      status: 'Active Build',
      readiness: 65,
      repoUrl: repoUrl.trim(),
      stack: stackInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setName('');
    setTagline('');
    setRepoUrl('');
    setNotice('Project saved to your portfolio.');
    setActiveTab('portfolio');
    await loadProjects();
  };

  const togglePassportFeature = async (p: EngineeringProject) => {
    const next = !p.featuredInPassport;
    setProjects((prev) =>
      prev.map((item) => (item.id === p.id ? { ...item, featuredInPassport: next } : item))
    );
    await meridianApi.updateProject(p.id, { featuredInPassport: next });
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="m-surface rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
                Project Intelligence Lab
              </span>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                Portfolio Telemetry
              </span>
            </div>
            <h2 className="font-display text-[24px] sm:text-[28px] font-semibold leading-tight text-[var(--text-primary)]">
              Manage your engineering builds, architecture notes, and Career Passport features.
            </h2>
            <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)] max-w-xl">
              Add real projects you have built or are actively developing, and choose which verified builds appear on your MERIDIAN Career Passport.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('new')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Engineering Project
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[210px] lg:min-h-[250px] bg-[var(--bg-surface-muted)] flex items-center justify-center overflow-hidden">
          <img
            src="/images/project-intelligence-lab.gif"
            alt="Animated MERIDIAN Project Intelligence Lab students and engineering builds"
            loading="eager"
            className="w-full h-full object-contain block"
          />
        </div>
      </div>

      {notice && (
        <StateBanner
          type="success"
          title="Portfolio Updated"
          message={notice}
          actionLabel="Dismiss"
          onAction={() => setNotice('')}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile label="Your Projects" value={projects.length} />
        <MetricTile
          label="Featured in Passport"
          value={projects.filter((p) => p.featuredInPassport).length}
          tone="olive"
        />
        <MetricTile
          label="Mean Readiness"
          value={
            projects.length
              ? `${Math.round(
                  projects.reduce((s, p) => s + p.readiness, 0) / projects.length
                )}%`
              : '—'
          }
          tone="olive"
        />
        <MetricTile label="Architecture Maps" value={projects.length} />
      </div>

      <SubNavTabs
        tabs={[
          { id: 'portfolio', label: 'Portfolio Builds', count: projects.length },
          { id: 'architecture', label: 'Architecture Inspector' },
          { id: 'new', label: 'Add Project' },
        ]}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
      />

      {activeTab === 'new' ? (
        <form onSubmit={handleCreateProject} className="m-surface rounded-3xl p-6 max-w-xl space-y-4">
          <h3 className="font-display text-[17px] font-semibold">Register an Engineering Project</h3>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
              Project Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Autonomous Drone Flight Controller"
              className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
              Technical Summary *
            </label>
            <textarea
              rows={3}
              required
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Describe the core engineering problem, approach, and measurable outcome..."
              className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Tech Stack / Tools (comma separated)
              </label>
              <input
                type="text"
                value={stackInput}
                onChange={(e) => setStackInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Repository / Spec URL
              </label>
              <input
                type="text"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full px-3.5 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
          >
            Save Project
          </button>
        </form>
      ) : projects.length === 0 ? (
        <StateBanner
          type="empty"
          title="No projects added yet"
          message="Your portfolio starts clean. Add your real software, hardware, or design projects to track readiness and feature them on your Career Passport."
          actionLabel="Add First Project"
          onAction={() => setActiveTab('new')}
        />
      ) : activeTab === 'portfolio' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((p) => (
            <div
              key={p.id}
              onClick={() => setSelectedId(p.id)}
              className={`m-surface rounded-2xl p-6 space-y-4 cursor-pointer ${
                selected?.id === p.id ? 'border-[var(--accent-olive)]' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                    {p.status}
                  </span>
                  <h4 className="font-display text-[18px] font-semibold mt-0.5">{p.name}</h4>
                </div>
                <span className="font-mono-tech text-[12px] text-[var(--accent-olive-strong)]">
                  {p.readiness}%
                </span>
              </div>
              <p className="text-[13px] text-[var(--text-secondary)]">{p.tagline}</p>
              <ProgressBar value={p.readiness} />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <div className="flex flex-wrap gap-1.5">
                  {p.stack.map((st) => (
                    <span
                      key={st.name}
                      className="px-2.5 py-0.5 rounded-full text-[11px] bg-[var(--bg-surface-muted)]"
                    >
                      {st.name}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void togglePassportFeature(p);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-medium cursor-pointer ${
                    p.featuredInPassport
                      ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                      : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {p.featuredInPassport ? 'Featured' : 'Feature'}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        selected && (
          <div className="m-surface rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 text-[11.5px] font-mono-tech text-[var(--accent-olive-strong)]">
                  <GitBranch className="w-4 h-4" />
                  <span>{selected.repoUrl || 'Local Workspace Build'}</span>
                </div>
                <h3 className="font-display text-[22px] font-semibold mt-1">{selected.name}</h3>
              </div>
              <ShieldCheck className="w-5 h-5 text-[var(--accent-olive-strong)]" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {selected.architectureNodes.map((node, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-center gap-3"
                >
                  <Cpu className="w-4 h-4 text-[var(--accent-olive-strong)] shrink-0" />
                  <span className="text-[13.5px] font-medium">{node}</span>
                </div>
              ))}
            </div>
          </div>
        )
      )}
    </div>
  );
};
