import React, { useEffect, useState } from 'react';
import { Mic, MicOff, Send } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { InterviewSession } from '../../types/meridian';
import {
  MetricTile,
  ModuleSkeleton,
  ProgressBar,
  StateBanner,
  SubNavTabs,
} from '../ui/Primitives';

const STUDIO_PROMPTS: Record<InterviewSession['mode'], string> = {
  'System Design':
    'Design a multi-region notification dispatch pipeline supporting 2M events/minute with strict per-tenant ordering and bounded p99 latency under 180ms.',
  'Behavioral Leadership':
    'Tell me about a time an architectural or design decision you proposed faced credible pushback. How did you reconcile constraints and reach clarity?',
  'Architecture Review':
    'Walk through the primary failure domains and verification strategy of your flagship engineering project.',
  'ML Systems':
    'How would you structure continuous online evaluation, drift detection, and fallback routing for an inference endpoint without inflating tail latency?',
};

export const AIInterviewStudioDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [activeTab, setActiveTab] = useState<'studio' | 'history'>('studio');
  const [mode, setMode] = useState<InterviewSession['mode']>('System Design');
  const [micActive, setMicActive] = useState(false);
  const [draftResponse, setDraftResponse] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let mounted = true;
    meridianApi
      .getInterviews()
      .then((res) => {
        if (mounted) setSessions(res.sessions);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) return <ModuleSkeleton />;

  const avgScore = sessions.length
    ? Math.round(sessions.reduce((acc, s) => acc + s.overallScore, 0) / sessions.length)
    : 0;

  const handleEvaluateSession = async () => {
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      const { session } = await meridianApi.submitInterview(mode, draftResponse);
      setSessions((prev) => [session, ...prev]);
      setDraftResponse('');
      setMicActive(false);
      setSuccessMsg(`Evaluated at ${session.overallScore}/100 and saved to your history.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit response.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="m-surface rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
                AI Interview Studio
              </span>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                Executive Environment
              </span>
            </div>
            <h2 className="font-display text-[24px] sm:text-[28px] font-semibold leading-tight text-[var(--text-primary)]">
              Calm, structured mock interviews calibrated to real engineering rubrics.
            </h2>
            <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)] max-w-xl">
              Practice system architecture defenses, leadership narratives, and live trade-off reasoning. All scores and transcripts reflect only your actual completed sessions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveTab('studio');
                setMicActive((m) => !m);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium cursor-pointer transition-colors ${
                micActive
                  ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                  : 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
              }`}
            >
              {micActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              {micActive ? 'Studio Mic Ready' : 'Activate Studio Mic'}
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[210px] lg:min-h-[250px] bg-[var(--bg-surface-muted)] flex items-center justify-center overflow-hidden">
          <img
            src="/images/ai-interview-studio.gif"
            alt="Animated MERIDIAN AI Interview Studio session"
            loading="eager"
            className="w-full h-full object-contain block"
          />
        </div>
      </div>

      {error && <StateBanner type="error" title="Evaluation Notice" message={error} />}
      {successMsg && <StateBanner type="success" title="Session Saved" message={successMsg} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Mean Score"
          value={sessions.length ? `${avgScore}/100` : '—'}
          tone="olive"
          hint={sessions.length ? 'From your saved sessions' : 'Complete a session first'}
        />
        <MetricTile label="Completed Sessions" value={sessions.length} hint="Persisted to DB" />
        <MetricTile label="Selected Mode" value={mode} />
        <MetricTile
          label="Latest Clarity"
          value={sessions[0] ? `${sessions[0].clarity}%` : '—'}
          tone="olive"
        />
      </div>

      <SubNavTabs
        tabs={[
          { id: 'studio', label: 'Interview Room' },
          { id: 'history', label: 'Session History', count: sessions.length },
        ]}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
      />

      {activeTab === 'studio' && (
        <div className="m-surface rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(STUDIO_PROMPTS) as InterviewSession['mode'][]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium border cursor-pointer ${
                  mode === m
                    ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                    : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="p-5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1.5">
            <div className="text-[11px] uppercase tracking-wider text-[var(--accent-olive-strong)] font-semibold">
              Studio Prompt
            </div>
            <p className="font-display text-[17px] font-medium leading-snug">
              {STUDIO_PROMPTS[mode]}
            </p>
          </div>

          <textarea
            rows={6}
            value={draftResponse}
            onChange={(e) => setDraftResponse(e.target.value)}
            placeholder="Structure your engineering response—cover assumptions, architecture/steps, failure modes, and trade-offs..."
            className="w-full p-4 rounded-2xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
          />

          <div className="flex justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleEvaluateSession()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Evaluating...' : 'Submit & Save Evaluation'}
            </button>
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-4">
          {sessions.length === 0 ? (
            <StateBanner
              type="empty"
              title="No mock interviews recorded yet"
              message="Submit your first structured response in the Interview Room to build your real performance history."
              actionLabel="Go to Interview Room"
              onAction={() => setActiveTab('studio')}
            />
          ) : (
            sessions.map((s) => (
              <div key={s.id} className="m-surface rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                      {s.mode} · {s.date}
                    </div>
                    <h4 className="font-display text-[17px] font-semibold">{s.title}</h4>
                  </div>
                  <div className="font-display text-[22px] font-semibold tabular-nums">
                    {s.overallScore}/100
                  </div>
                </div>
                <p className="text-[13px] text-[var(--text-secondary)]">{s.summaryNote}</p>
                <div className="grid grid-cols-3 gap-4 pt-2">
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Clarity ({s.clarity}%)</div>
                    <ProgressBar value={s.clarity} />
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Structure ({s.structure}%)</div>
                    <ProgressBar value={s.structure} />
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">Depth ({s.depth}%)</div>
                    <ProgressBar value={s.depth} />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
