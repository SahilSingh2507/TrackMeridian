import React, { useEffect, useState } from 'react';
import { Award, Briefcase, Clock, Loader2, Play } from 'lucide-react';
import { meridianApi } from '../../../services/api';
import { AptitudeDashboardData, ArenaSession } from '../../../types/meridian';
import { MetricTile, ModuleSkeleton, ProgressBar, StateBanner } from '../../ui/Primitives';

interface AptitudeArenaViewProps {
  onSessionStarted: (session: ArenaSession) => void;
}

const APTITUDE_SECTIONS = [
  { id: 'dom-apt-quant', label: 'Quantitative Aptitude' },
  { id: 'dom-apt-lr', label: 'Logical Reasoning' },
  { id: 'dom-apt-verbal', label: 'Verbal Ability' },
  { id: 'dom-apt-di', label: 'Data Interpretation' },
];

export const AptitudeArenaView: React.FC<AptitudeArenaViewProps> = ({ onSessionStarted }) => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AptitudeDashboardData | null>(null);
  const [selectedDomains, setSelectedDomains] = useState<string[]>([
    'dom-apt-quant',
    'dom-apt-lr',
    'dom-apt-verbal',
    'dom-apt-di',
  ]);
  const [difficulty, setDifficulty] = useState('All');
  const [questionCount, setQuestionCount] = useState(12);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(20);
  const [negativeMarking, setNegativeMarking] = useState(0.25);
  const [cutoffPercent, setCutoffPercent] = useState(65);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    meridianApi
      .getAptitudeDashboard()
      .then((res) => {
        if (mounted) setData(res);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : 'Unable to load Aptitude Arena.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const toggleSection = (id: string) => {
    setSelectedDomains((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((d) => d !== id) : prev) : [...prev, id]
    );
  };

  const launchPreset = async (presetId: string) => {
    setError('');
    setLaunching(true);
    try {
      const res = await meridianApi.createPracticeSession({
        sessionType: 'aptitude',
        mode: 'placement_simulation',
        presetId,
      });
      onSessionStarted(res.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start simulation.');
    } finally {
      setLaunching(false);
    }
  };

  const launchCustomAptitude = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLaunching(true);
    try {
      const res = await meridianApi.createPracticeSession({
        sessionType: 'aptitude',
        mode: 'custom_placement',
        title: 'Custom Placement & Aptitude Assessment',
        domainIds: selectedDomains,
        difficulty,
        questionCount,
        timeLimitMinutes,
        negativeMarking,
        cutoffPercent,
      });
      onSessionStarted(res.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start custom aptitude test.');
    } finally {
      setLaunching(false);
    }
  };

  if (loading) return <ModuleSkeleton />;

  const m = data?.metrics;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Aptitude KPI Dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Overall Aptitude Score"
          value={m?.overallScore !== null && m?.overallScore !== undefined ? `${m.overallScore}%` : '—'}
          tone="olive"
          hint={`${m?.totalCorrect ?? 0} / ${m?.totalAttempted ?? 0} questions solved`}
        />
        <MetricTile
          label="Quant & DI Accuracy"
          value={`${m?.quantitativeAccuracy ?? '—'}% / ${m?.diAccuracy ?? '—'}%`}
          hint="Quantitative · Data Interpretation"
        />
        <MetricTile
          label="Logical & Verbal"
          value={`${m?.logicalAccuracy ?? '—'}% / ${m?.verbalAccuracy ?? '—'}%`}
          hint="Reasoning · Verbal Ability"
        />
        <MetricTile
          label="Avg Time / Question"
          value={
            m?.avgTimePerQuestionSec !== null && m?.avgTimePerQuestionSec !== undefined
              ? `${m.avgTimePerQuestionSec}s`
              : '—'
          }
          hint="Measured from active sessions"
        />
      </div>

      {data && data.weakAreas.length > 0 && (
        <StateBanner
          type="error"
          title="Placement Weak Areas Detected"
          message={`Focus recommended in: ${data.weakAreas
            .map((w) => `${w.name} (${w.accuracy}%)`)
            .join(', ')}.`}
        />
      )}

      {error && <StateBanner type="error" title="Simulation Notice" message={error} />}

      {/* Placement Simulation Presets */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-[19px] font-semibold text-[#F4F7FF] drop-shadow-sm">
              Placement Simulation Environment
            </h3>
            <p className="text-[13px] text-[#B8CBE8]">
              MERIDIAN-authored simulations are clearly distinguished from configurable campus screening pattern references.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data?.presets.map((preset) => (
            <div
              key={preset.id}
              className="m-surface rounded-3xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    preset.originType === 'meridian_simulation'
                      ? 'bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]'
                      : 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                  }`}
                >
                  <Briefcase className="w-3 h-3" />
                  {preset.badge}
                </span>
                <h4 className="font-display text-[17px] font-semibold">{preset.title}</h4>
                <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                  {preset.description}
                </p>
                <div className="flex flex-wrap gap-2 text-[11.5px] font-mono-tech text-[var(--text-muted)]">
                  <span>{preset.totalQuestions} Qs</span>
                  <span>·</span>
                  <span>{preset.timeLimitMinutes} min</span>
                  <span>·</span>
                  <span>{preset.negativeMarking > 0 ? `-${preset.negativeMarking} neg` : 'No negative'}</span>
                  <span>·</span>
                  <span>Cutoff {preset.cutoffPercent}%</span>
                </div>
              </div>

              <button
                type="button"
                disabled={launching}
                onClick={() => void launchPreset(preset.id)}
                className="w-full py-2.5 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {launching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                <span>Launch Simulation</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Custom Configurable Placement Test + History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={launchCustomAptitude}
          className="lg:col-span-7 m-surface rounded-3xl p-6 space-y-5"
        >
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
            <Award className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <h3 className="font-display text-[17px] font-semibold">
              Configurable Aptitude &amp; Reasoning Builder
            </h3>
          </div>

          <div className="space-y-2">
            <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
              Include Sections (Quant, Logical Reasoning, Verbal, Data Interpretation)
            </label>
            <div className="flex flex-wrap gap-2">
              {APTITUDE_SECTIONS.map((sec) => {
                const active = selectedDomains.includes(sec.id);
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => toggleSection(sec.id)}
                    className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium border cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-olive)] border-[var(--accent-olive)] text-[#FCFBF8]'
                        : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {sec.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="block text-[12px] text-[var(--text-secondary)]">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              >
                <option value="All">Mixed</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[12px] text-[var(--text-secondary)]">Questions</label>
              <input
                type="number"
                min={3}
                max={25}
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value) || 10)}
                className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[12px] text-[var(--text-secondary)]">Time (min)</label>
              <input
                type="number"
                min={5}
                max={90}
                value={timeLimitMinutes}
                onChange={(e) => setTimeLimitMinutes(Number(e.target.value) || 15)}
                className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[12px] text-[var(--text-secondary)]">Negative Mark</label>
              <select
                value={negativeMarking}
                onChange={(e) => setNegativeMarking(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              >
                <option value={0}>None (0)</option>
                <option value={0.25}>-0.25 per wrong</option>
                <option value={0.33}>-0.33 per wrong</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2 text-[12.5px] text-[var(--text-secondary)]">
              <span>Target Cutoff %:</span>
              <input
                type="number"
                min={0}
                max={100}
                value={cutoffPercent}
                onChange={(e) => setCutoffPercent(Number(e.target.value) || 60)}
                className="w-16 px-2.5 py-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[12.5px]"
              />
            </div>

            <button
              type="submit"
              disabled={launching}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {launching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
              <span>Start Placement Test</span>
            </button>
          </div>
        </form>

        {/* Aptitude History */}
        <div className="lg:col-span-5 m-surface rounded-3xl p-6 space-y-4">
          <h3 className="font-display text-[17px] font-semibold">Aptitude Assessment History</h3>
          {!data?.history.length ? (
            <p className="text-[13px] text-[var(--text-muted)]">
              Complete an aptitude or placement simulation to see your real score trend here.
            </p>
          ) : (
            <div className="space-y-3">
              {data.history.map((h) => (
                <div
                  key={h.id}
                  className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="font-semibold truncate">{h.title}</span>
                    <span className="font-mono-tech font-semibold">{h.scorePercent}%</span>
                  </div>
                  <ProgressBar value={h.scorePercent} />
                  <div className="flex justify-between text-[11.5px] text-[var(--text-muted)]">
                    <span>
                      {h.correctCount}/{h.totalQuestions} correct · {h.earnedPoints} pts
                    </span>
                    <span>{new Date(h.submittedAt).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
