import React, { useEffect, useState } from 'react';
import { Activity, Plus, RefreshCw } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { SkillMetric } from '../../types/meridian';
import {
  MetricTile,
  ModuleSkeleton,
  ProgressBar,
  StateBanner,
  SubNavTabs,
} from '../ui/Primitives';

export const SkillIntelligenceDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [skills, setSkills] = useState<SkillMetric[]>([]);
  const [activeTab, setActiveTab] = useState<'radar' | 'gaps' | 'add'>('radar');
  const [selectedId, setSelectedId] = useState<string>('');
  const [newName, setNewName] = useState('');
  const [newDomain, setNewDomain] = useState('Architecture');
  const [newScore, setNewScore] = useState(50);
  const [newTarget, setNewTarget] = useState(85);
  const [banner, setBanner] = useState<string | null>(null);

  const loadSkills = async () => {
    try {
      const res = await meridianApi.getSkills();
      setSkills(res.skills);
      if (res.skills.length && !selectedId) {
        setSelectedId(res.skills[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSkills();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <ModuleSkeleton />;

  const avgScore = skills.length
    ? Math.round(skills.reduce((acc, s) => acc + s.current, 0) / skills.length)
    : 0;
  const avgGap = skills.length
    ? (
        skills.reduce((acc, s) => acc + Math.max(0, s.target - s.current), 0) /
        skills.length
      ).toFixed(1)
    : '0.0';

  const selectedSkill = skills.find((s) => s.id === selectedId) ?? skills[0] ?? null;

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await meridianApi.createSkill({
      name: newName.trim(),
      domain: newDomain,
      current: newScore,
      target: newTarget,
    });
    setNewName('');
    setBanner('Skill added to your Skill Intelligence profile.');
    setActiveTab('radar');
    await loadSkills();
  };

  const handleBumpScore = async (skill: SkillMetric, delta: number) => {
    const next = Math.max(0, Math.min(100, skill.current + delta));
    await meridianApi.updateSkillScore(skill.id, next);
    setBanner(`${skill.name} calibrated to ${next}%.`);
    await loadSkills();
  };

  const cx = 150;
  const cy = 150;
  const maxR = 104;
  const radarSkills = skills.slice(0, 6);
  const angleFor = (idx: number) =>
    -Math.PI / 2 + (idx * 2 * Math.PI) / Math.max(3, radarSkills.length);

  const polygonPoints = (key: 'current' | 'target') =>
    radarSkills
      .map((s, idx) => {
        const ratio = s[key] / 100;
        const a = angleFor(idx);
        return `${(cx + Math.cos(a) * maxR * ratio).toFixed(1)},${(
          cy +
          Math.sin(a) * maxR * ratio
        ).toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="m-surface rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
              Skill Intelligence Engine
            </div>
            <h2 className="font-display text-[24px] sm:text-[28px] font-semibold leading-tight">
              Capability Telemetry &amp; Personal Skill Calibration
            </h2>
            <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
              Track your real verified competencies across engineering domains, identify gaps against target proficiency, and update calibration as you complete milestones.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => setActiveTab('add')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Skill Benchmark
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[200px] lg:min-h-[230px] bg-[var(--bg-surface-muted)] flex items-center justify-center overflow-hidden">
          <img
            src="/images/skill-intelligence.gif"
            alt="Animated MERIDIAN Skill Intelligence evaluation"
            loading="eager"
            className="w-full h-full object-contain block"
          />
        </div>
      </div>

      {banner && (
        <StateBanner
          type="success"
          title="Skill Updated"
          message={banner}
          actionLabel="Dismiss"
          onAction={() => setBanner(null)}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Composite Proficiency"
          value={skills.length ? `${avgScore}%` : '—'}
          tone="olive"
          hint={skills.length ? `Across ${skills.length} tracked skills` : 'Add skills to compute'}
        />
        <MetricTile label="Mean Target Gap" value={`${avgGap} pts`} hint="Distance to your targets" />
        <MetricTile label="Tracked Skills" value={skills.length} hint="Persisted in your profile" />
        <MetricTile
          label="Target Met"
          value={skills.filter((s) => s.current >= s.target).length}
          tone="olive"
          hint="At or above target benchmark"
        />
      </div>

      <SubNavTabs
        tabs={[
          { id: 'radar', label: 'Capability Radar', count: skills.length },
          { id: 'gaps', label: 'Gap Breakdown' },
          { id: 'add', label: 'Add Skill' },
        ]}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
      />

      {activeTab === 'add' ? (
        <form onSubmit={handleAddSkill} className="m-surface rounded-3xl p-6 max-w-xl space-y-4">
          <h3 className="font-display text-[17px] font-semibold">Track a New Skill</h3>
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
              Skill Name
            </label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. PyTorch, SystemVerilog, Structural Analysis, Go"
              className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[var(--text-secondary)]">Domain</label>
              <select
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              >
                <option>Architecture</option>
                <option>Systems</option>
                <option>Algorithms</option>
                <option>AI &amp; Data</option>
                <option>Core Engineering</option>
                <option>Communication</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Current %
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={newScore}
                onChange={(e) => setNewScore(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Target %
              </label>
              <input
                type="number"
                min={10}
                max={100}
                value={newTarget}
                onChange={(e) => setNewTarget(Number(e.target.value) || 85)}
                className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
            </div>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
          >
            Save Skill Benchmark
          </button>
        </form>
      ) : skills.length === 0 ? (
        <StateBanner
          type="empty"
          title="No skills recorded yet"
          message="Add your current or target engineering skills to visualize your radar and calibrate gaps."
          actionLabel="Add First Skill"
          onAction={() => setActiveTab('add')}
        />
      ) : activeTab === 'radar' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 m-surface rounded-3xl p-6 flex flex-col items-center gap-4">
            <div className="w-full flex items-center justify-between">
              <h3 className="font-display text-[16px] font-semibold">Proficiency Radar</h3>
              <Activity className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            </div>

            {radarSkills.length >= 3 ? (
              <svg viewBox="0 0 300 300" className="w-full max-w-[290px]">
                {[0.25, 0.5, 0.75, 1].map((r) => (
                  <polygon
                    key={r}
                    points={radarSkills
                      .map((_, i) => {
                        const a = angleFor(i);
                        return `${(cx + Math.cos(a) * maxR * r).toFixed(1)},${(
                          cy +
                          Math.sin(a) * maxR * r
                        ).toFixed(1)}`;
                      })
                      .join(' ')}
                    fill="none"
                    stroke="var(--border-subtle)"
                    strokeWidth="1"
                  />
                ))}
                <polygon
                  points={polygonPoints('target')}
                  fill="none"
                  stroke="var(--border-strong)"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                />
                <polygon
                  points={polygonPoints('current')}
                  fill="rgba(120, 131, 107, 0.22)"
                  stroke="#78836B"
                  strokeWidth="2.2"
                />
                {radarSkills.map((sk, i) => {
                  const a = angleFor(i);
                  const lx = cx + Math.cos(a) * (maxR + 24);
                  const ly = cy + Math.sin(a) * (maxR + 24);
                  return (
                    <text
                      key={sk.id}
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="fill-[var(--text-secondary)] text-[10px] font-medium"
                    >
                      {sk.name.slice(0, 14)}
                    </text>
                  );
                })}
              </svg>
            ) : (
              <p className="text-[13px] text-[var(--text-muted)] py-12 text-center">
                Add at least 3 skills to render the multi-axis radar polygon.
              </p>
            )}
          </div>

          <div className="lg:col-span-7 space-y-3">
            {skills.map((sk) => {
              const isSel = selectedSkill?.id === sk.id;
              return (
                <div
                  key={sk.id}
                  onClick={() => setSelectedId(sk.id)}
                  className={`m-surface rounded-2xl p-4 sm:p-5 cursor-pointer space-y-2.5 ${
                    isSel ? 'border-[var(--accent-olive)]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-[var(--accent-olive-strong)] font-semibold">
                        {sk.domain}
                      </span>
                      <h4 className="font-display text-[15.5px] font-semibold">{sk.name}</h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-[18px] font-semibold tabular-nums">
                        {sk.current}%
                      </span>
                      <span className="text-[12px] text-[var(--text-muted)]">/ {sk.target}%</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleBumpScore(sk, 5);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        +5%
                      </button>
                    </div>
                  </div>
                  <ProgressBar value={sk.current} />
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {skills.map((sk) => {
            const gap = Math.max(0, sk.target - sk.current);
            return (
              <div key={sk.id} className="m-surface rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-[16px] font-semibold">{sk.name}</h4>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${
                      gap === 0
                        ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                        : 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                    }`}
                  >
                    {gap === 0 ? 'Target Reached' : `${gap} pts gap`}
                  </span>
                </div>
                <ProgressBar value={sk.current} height="md" />
                <p className="text-[12.5px] text-[var(--text-muted)]">{sk.recommendation}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
