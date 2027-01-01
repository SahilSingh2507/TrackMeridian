import React from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Compass,
  RotateCcw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { InterviewStudioSession } from '../../types/meridian';
import { MetricTile, ProgressBar } from '../ui/Primitives';

interface InterviewReportViewProps {
  session: InterviewStudioSession;
  onStartNew: () => void;
  onViewHistory: () => void;
}

const RUBRIC_LABELS: { key: keyof NonNullable<InterviewStudioSession['report']>['rubricBreakdown']; label: string }[] = [
  { key: 'technicalAccuracy', label: 'Technical Accuracy' },
  { key: 'engineeringConcepts', label: 'Engineering Concepts & Standards' },
  { key: 'problemSolving', label: 'Problem-Solving & Trade-Offs' },
  { key: 'communicationClarity', label: 'Communication Clarity' },
  { key: 'answerStructure', label: 'Answer Structure' },
  { key: 'practicalUnderstanding', label: 'Practical Understanding' },
];

export const InterviewReportView: React.FC<InterviewReportViewProps> = ({
  session,
  onStartNew,
  onViewHistory,
}) => {
  const report = session.report;
  if (!report) return null;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header Banner */}
      <div className="m-surface rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Detailed Engineering Interview Report</span>
            <span className="px-2 py-0.5 rounded-full bg-[var(--accent-olive-soft)]">
              {report.evaluationSource === 'gemini_live'
                ? 'Gemini Live AI'
                : report.evaluationSource === 'openai_live'
                  ? 'OpenAI Live AI'
                  : 'MERIDIAN Rubric Engine'}
            </span>
          </div>
          <h2 className="font-display text-[24px] sm:text-[28px] font-semibold text-[var(--text-primary)]">
            {session.domainName} · {session.targetRole || session.specializationName}
          </h2>
          <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
            {report.executiveSummary}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onViewHistory}
            className="px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
          >
            View Session History
          </button>
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            New Interview
          </button>
        </div>
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Overall Score"
          value={`${report.overallScore}/100`}
          delta={report.readinessBand}
          tone={report.overallScore >= 70 ? 'olive' : 'warning'}
        />
        <MetricTile
          label="Adaptive Difficulty"
          value={`${report.difficultyProgression.initial} → ${report.difficultyProgression.final}`}
          hint={`${report.difficultyProgression.turnsCount} evaluated turn(s)`}
        />
        <MetricTile
          label="Practical / Coding"
          value={report.practicalScore !== null ? `${report.practicalScore}/100` : 'Not Attempted'}
          tone={report.practicalScore !== null && report.practicalScore >= 70 ? 'olive' : 'neutral'}
          hint={report.practicalSummary}
        />
        <MetricTile
          label="Engineering Whiteboard"
          value={report.whiteboardScore !== null ? `${report.whiteboardScore}/100` : 'Not Evaluated'}
          tone={report.whiteboardScore !== null && report.whiteboardScore >= 70 ? 'olive' : 'neutral'}
          hint={report.whiteboardSummary}
        />
      </div>

      {/* 6-Axis Scorecard + Strengths & Weaknesses */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 m-surface rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <h3 className="font-display text-[17px] font-semibold">Domain Rubric Scorecard</h3>
          </div>
          <div className="space-y-3.5">
            {RUBRIC_LABELS.map((item) => {
              const score = report.rubricBreakdown[item.key] || 0;
              return (
                <div key={item.key} className="space-y-1.5">
                  <div className="flex justify-between text-[13px]">
                    <span className="font-medium text-[var(--text-primary)]">{item.label}</span>
                    <span className="font-mono-tech font-semibold">{score}%</span>
                  </div>
                  <ProgressBar value={score} height="md" />
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="m-surface rounded-3xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-[var(--status-success)]">
              <CheckCircle2 className="w-4 h-4" />
              <h3 className="font-display text-[16px] font-semibold">Key Strengths</h3>
            </div>
            <ul className="space-y-1.5 text-[13px] text-[var(--text-secondary)] list-disc pl-5">
              {report.strengths.length ? (
                report.strengths.map((s, i) => <li key={i}>{s}</li>)
              ) : (
                <li>Complete more turns or practical exercises to surface consistent strengths.</li>
              )}
            </ul>
          </div>

          <div className="m-surface rounded-3xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-[var(--status-warning)]">
              <AlertTriangle className="w-4 h-4" />
              <h3 className="font-display text-[16px] font-semibold">
                Weaknesses &amp; Missed Concepts
              </h3>
            </div>
            <ul className="space-y-1.5 text-[13px] text-[var(--text-secondary)] list-disc pl-5">
              {report.weaknesses.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
            {report.missedConcepts.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {report.missedConcepts.map((mc) => (
                  <span
                    key={mc}
                    className="px-2.5 py-1 rounded-full text-[11.5px] bg-[var(--status-warning-bg)] text-[var(--status-warning)] font-medium"
                  >
                    Missed: {mc}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Technical Gaps & Personalized Improvement Roadmap */}
      <div className="m-surface rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-[var(--accent-olive-strong)]" />
          <h3 className="font-display text-[17px] font-semibold">
            Personalized Engineering Improvement Roadmap
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {report.improvementRoadmap.map((step) => (
            <div
              key={step.step}
              className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2"
            >
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                  Step {step.step}
                </span>
                <span className="font-mono-tech text-[var(--text-muted)]">~{step.estimatedHours} hrs</span>
              </div>
              <h4 className="font-display text-[15px] font-semibold">{step.focus}</h4>
              <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{step.action}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Full Turn-by-Turn Transcript */}
      <div className="m-surface rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[var(--accent-olive-strong)]" />
          <h3 className="font-display text-[17px] font-semibold">Turn-by-Turn Transcript &amp; Feedback</h3>
        </div>
        <div className="space-y-3">
          {session.turns
            .filter((t) => t.answerText)
            .map((t) => (
              <div
                key={t.turnNumber}
                className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="font-semibold text-[var(--accent-olive-strong)]">
                    Turn {t.turnNumber} · {t.difficulty}
                    {t.answerViaVoice ? ' · Voice Input' : ''}
                  </span>
                  {t.evaluation && (
                    <span className="font-mono-tech font-semibold">
                      Score: {t.evaluation.turnScore}/100
                    </span>
                  )}
                </div>
                <p className="text-[13.5px] font-medium text-[var(--text-primary)]">{t.questionPrompt}</p>
                <p className="text-[13px] text-[var(--text-secondary)] bg-[var(--bg-surface)] p-3 rounded-xl border border-[var(--border-subtle)]">
                  {t.answerText}
                </p>
                {t.evaluation && (
                  <p className="text-[12.5px] text-[var(--text-muted)]">{t.evaluation.feedback}</p>
                )}
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};
