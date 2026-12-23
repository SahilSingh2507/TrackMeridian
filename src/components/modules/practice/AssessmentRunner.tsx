import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { meridianApi } from '../../../services/api';
import {
  ArenaQuestionItem,
  ArenaSession,
  ArenaSubmissionResult,
  SelectedAnswerPayload,
} from '../../../types/meridian';
import { MetricTile, ProgressBar, StateBanner } from '../../ui/Primitives';

interface AssessmentRunnerProps {
  initialSession: ArenaSession;
  onExit: () => void;
  onCompleted: () => void;
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function isAnswerFilled(ans: SelectedAnswerPayload): boolean {
  if (!ans) return false;
  if ('index' in ans) return typeof ans.index === 'number';
  if ('indices' in ans) return Array.isArray(ans.indices) && ans.indices.length > 0;
  if ('value' in ans) return String(ans.value || '').trim().length > 0;
  return false;
}

export const AssessmentRunner: React.FC<AssessmentRunnerProps> = ({
  initialSession,
  onExit,
  onCompleted,
}) => {
  const [session] = useState<ArenaSession>(initialSession);
  const [questions, setQuestions] = useState<ArenaQuestionItem[]>(initialSession.questions);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(
    initialSession.timeLimitSeconds > 0 ? initialSession.timeLimitSeconds : null
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ArenaSubmissionResult | null>(null);

  const questionStartRef = useRef<number>(Date.now());
  const autoSubmittedRef = useRef<boolean>(false);

  // Track total elapsed and countdown timer
  useEffect(() => {
    if (result) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((e) => e + 1);
      setRemainingSeconds((prev) => {
        if (prev === null) return null;
        if (prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [result]);

  useEffect(() => {
    if (remainingSeconds === 0 && !result && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      void handleSubmitAssessment();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSeconds, result]);

  useEffect(() => {
    questionStartRef.current = Date.now();
  }, [currentIdx]);

  const activeQ = questions[currentIdx];

  const persistQuestionState = (
    question: ArenaQuestionItem,
    nextAnswer: SelectedAnswerPayload,
    nextMarked: boolean
  ) => {
    const deltaSec = Math.max(0, Math.round((Date.now() - questionStartRef.current) / 1000));
    questionStartRef.current = Date.now();
    const totalQSec = (question.timeSpentSeconds || 0) + deltaSec;

    setQuestions((prev) =>
      prev.map((q) =>
        q.id === question.id
          ? { ...q, selectedAnswer: nextAnswer, markedForReview: nextMarked, timeSpentSeconds: totalQSec }
          : q
      )
    );

    void meridianApi
      .savePracticeAnswer(session.id, {
        questionId: question.id,
        selectedAnswer: nextAnswer,
        markedForReview: nextMarked,
        timeSpentSeconds: totalQSec,
      })
      .catch(() => {});
  };

  const handleSelectSingle = (index: number) => {
    if (!activeQ || result) return;
    persistQuestionState(activeQ, { index }, activeQ.markedForReview);
  };

  const handleToggleMulti = (index: number) => {
    if (!activeQ || result) return;
    const current =
      activeQ.selectedAnswer && 'indices' in activeQ.selectedAnswer
        ? activeQ.selectedAnswer.indices
        : [];
    const nextIndices = current.includes(index)
      ? current.filter((i) => i !== index)
      : [...current, index].sort((a, b) => a - b);
    persistQuestionState(
      activeQ,
      nextIndices.length > 0 ? { indices: nextIndices } : null,
      activeQ.markedForReview
    );
  };

  const handleNumericalChange = (val: string) => {
    if (!activeQ || result) return;
    const nextAns: SelectedAnswerPayload = val.trim() ? { value: val } : null;
    setQuestions((prev) =>
      prev.map((q) => (q.id === activeQ.id ? { ...q, selectedAnswer: nextAns } : q))
    );
  };

  const handleNumericalBlur = () => {
    if (!activeQ || result) return;
    persistQuestionState(activeQ, activeQ.selectedAnswer, activeQ.markedForReview);
  };

  const handleToggleReview = () => {
    if (!activeQ || result) return;
    persistQuestionState(activeQ, activeQ.selectedAnswer, !activeQ.markedForReview);
  };

  const handleSubmitAssessment = async () => {
    if (submitting || result) return;
    setError('');
    setSubmitting(true);
    try {
      const answersMap: Record<string, { selectedAnswer: SelectedAnswerPayload; timeSpentSeconds: number }> = {};
      for (const q of questions) {
        answersMap[q.id] = {
          selectedAnswer: q.selectedAnswer,
          timeSpentSeconds: q.timeSpentSeconds || 0,
        };
      }
      const res = await meridianApi.submitPracticeSession(session.id, {
        answers: answersMap,
        timeSpentSeconds: elapsedSeconds,
      });
      setResult(res.result);
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  // ==================== POST-SUBMISSION REPORT ====================
  if (result) {
    return (
      <div className="space-y-6 animate-fade-up">
        <div className="m-surface rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
              Assessment Evaluation Complete
            </div>
            <h2 className="font-display text-[24px] font-semibold">{result.title}</h2>
            <p className="text-[13px] text-[var(--text-muted)]">
              Evaluated server-side and recorded in your Practice Arena &amp; Domain Coverage history.
            </p>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer self-start"
          >
            <RotateCcw className="w-4 h-4" />
            Return to Section Dashboard
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricTile
            label="Score"
            value={`${result.scorePercent}%`}
            tone={result.scorePercent >= 70 ? 'olive' : 'warning'}
            hint={`${result.earnedPoints} / ${result.maxPoints} pts${
              result.negativeMarking > 0 ? ` (-${result.negativeMarking}/wrong)` : ''
            }`}
          />
          <MetricTile
            label="Accuracy"
            value={`${result.correctCount} / ${result.totalQuestions}`}
            hint="Questions answered correctly"
          />
          <MetricTile
            label="Time Spent"
            value={formatClock(result.timeSpentSeconds)}
            hint="MM:SS elapsed"
          />
          <MetricTile
            label={result.cutoffPercent > 0 ? 'Cutoff Benchmark' : 'Status'}
            value={
              result.cutoffPercent > 0
                ? result.passedCutoff
                  ? 'Cleared'
                  : 'Below Cutoff'
                : 'Recorded'
            }
            tone={result.passedCutoff ? 'olive' : 'warning'}
            hint={
              result.cutoffPercent > 0
                ? `Target cutoff: ${result.cutoffPercent}%`
                : 'Saved to Domain Tracker'
            }
          />
        </div>

        {/* Topic-wise performance report */}
        <div className="m-surface rounded-3xl p-6 space-y-4">
          <h3 className="font-display text-[17px] font-semibold">Topic-Wise Performance Report</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {result.topicBreakdown.map((t) => (
              <div
                key={`${t.domainId}-${t.topicName}`}
                className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">{t.topicName}</div>
                    <div className="text-[11.5px] text-[var(--text-muted)]">{t.domainName}</div>
                  </div>
                  <span className="font-mono-tech font-semibold text-[var(--text-primary)]">
                    {t.correct}/{t.total} ({t.accuracy}%)
                  </span>
                </div>
                <ProgressBar value={t.accuracy} />
              </div>
            ))}
          </div>
        </div>

        {/* Detailed Question Explanations */}
        <div className="space-y-4">
          <h3 className="font-display text-[18px] font-semibold text-[#F4F7FF] drop-shadow-sm">
            Detailed Solutions &amp; Review
          </h3>
          {result.questions.map((q, idx) => (
            <div key={q.id} className="m-surface rounded-3xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[12px]">
                  <span className="font-mono-tech font-semibold text-[var(--text-muted)]">
                    Q{idx + 1}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
                    {q.domainName} · {q.topicName}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                    {q.difficulty}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium ${
                    q.isCorrect
                      ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                      : 'bg-[var(--status-error-bg)] text-[var(--status-error)]'
                  }`}
                >
                  {q.isCorrect ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" /> {q.attempted ? 'Incorrect' : 'Unanswered'}
                    </>
                  )}
                </span>
              </div>

              <p className="text-[15px] font-medium whitespace-pre-line leading-relaxed">
                {q.prompt}
              </p>

              {q.correctAnswer?.kind === 'numerical' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                  <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                    <span className="text-[var(--text-muted)]">Your Answer: </span>
                    <span className="font-mono-tech font-semibold">
                      {q.selectedAnswer && 'value' in q.selectedAnswer
                        ? q.selectedAnswer.value
                        : '—'}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--status-success-bg)] border border-[var(--status-success)]/30 text-[var(--status-success)]">
                    <span>Expected Answer: </span>
                    <span className="font-mono-tech font-semibold">
                      {q.correctAnswer.value}
                      {q.correctAnswer.unit ? ` ${q.correctAnswer.unit}` : ''}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const isExpected =
                      q.correctAnswer?.kind === 'single'
                        ? q.correctAnswer.index === optIdx
                        : q.correctAnswer?.kind === 'multiple'
                          ? q.correctAnswer.indices.includes(optIdx)
                          : false;
                    const isChosen =
                      q.selectedAnswer && 'index' in q.selectedAnswer
                        ? q.selectedAnswer.index === optIdx
                        : q.selectedAnswer && 'indices' in q.selectedAnswer
                          ? q.selectedAnswer.indices.includes(optIdx)
                          : false;

                    return (
                      <div
                        key={optIdx}
                        className={`p-3 rounded-xl border text-[13.5px] flex items-center justify-between gap-3 ${
                          isExpected
                            ? 'bg-[var(--status-success-bg)] border-[var(--status-success)]/40 text-[var(--status-success)] font-medium'
                            : isChosen
                              ? 'bg-[var(--status-error-bg)] border-[var(--status-error)]/40 text-[var(--status-error)]'
                              : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <span>{opt}</span>
                        <span className="text-[11px] font-mono-tech shrink-0">
                          {isExpected ? 'Correct' : isChosen ? 'Selected' : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {q.explanation && (
                <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)] text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  <span className="font-semibold text-[var(--text-primary)]">Explanation: </span>
                  {q.explanation}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== ACTIVE ASSESSMENT VIEW ====================
  const answeredCount = questions.filter((q) => isAnswerFilled(q.selectedAnswer)).length;
  const reviewCount = questions.filter((q) => q.markedForReview).length;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Top Assessment Bar */}
      <div className="m-surface rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
            Active Assessment · {session.sessionType.toUpperCase()}
          </div>
          <h2 className="font-display text-[20px] font-semibold">{session.title}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {remainingSeconds !== null ? (
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-[13px] font-mono-tech font-semibold ${
                remainingSeconds <= 60
                  ? 'bg-[var(--status-error-bg)] border-[var(--status-error)]/40 text-[var(--status-error)]'
                  : 'bg-[var(--bg-surface-muted)] border-[var(--border-subtle)] text-[var(--text-primary)]'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{formatClock(remainingSeconds)} left</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[13px] font-mono-tech">
              <Clock className="w-4 h-4 text-[var(--text-muted)]" />
              <span>{formatClock(elapsedSeconds)}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onExit}
            className="px-3.5 py-2 rounded-xl text-[13px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] cursor-pointer"
          >
            Pause &amp; Exit
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSubmitAssessment()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flag className="w-4 h-4" />}
            <span>{submitting ? 'Evaluating...' : 'Submit Assessment'}</span>
          </button>
        </div>
      </div>

      {error && <StateBanner type="error" title="Submission Notice" message={error} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Question Card */}
        {activeQ && (
          <div className="lg:col-span-8 m-surface rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                  {activeQ.domainName} · {activeQ.topicName}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
                  {activeQ.difficulty}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-muted)] capitalize">
                  {activeQ.questionType === 'multiple'
                    ? 'Multiple Select'
                    : activeQ.questionType === 'numerical'
                      ? 'Numerical'
                      : activeQ.questionType}
                </span>
              </div>
              <span className="font-mono-tech text-[var(--text-muted)]">
                Question {currentIdx + 1} of {questions.length}
              </span>
            </div>

            <h3 className="font-display text-[18px] sm:text-[20px] font-semibold leading-snug whitespace-pre-line">
              {activeQ.prompt}
            </h3>

            {/* Answer Controls */}
            {activeQ.questionType === 'numerical' ? (
              <div className="space-y-2 max-w-sm">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Enter Numerical Value
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={
                    activeQ.selectedAnswer && 'value' in activeQ.selectedAnswer
                      ? activeQ.selectedAnswer.value
                      : ''
                  }
                  onChange={(e) => handleNumericalChange(e.target.value)}
                  onBlur={handleNumericalBlur}
                  placeholder="Type numeric answer..."
                  className="w-full px-4 py-3 rounded-2xl text-[15px] font-mono-tech bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
                />
                <p className="text-[11.5px] text-[var(--text-muted)]">
                  Enter numbers only (decimals accepted where applicable).
                </p>
              </div>
            ) : activeQ.questionType === 'multiple' ? (
              <div className="space-y-2.5">
                <p className="text-[12px] text-[var(--text-muted)]">Select all correct options:</p>
                {activeQ.options.map((opt, idx) => {
                  const chosen =
                    activeQ.selectedAnswer &&
                    'indices' in activeQ.selectedAnswer &&
                    activeQ.selectedAnswer.indices.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleToggleMulti(idx)}
                      className={`w-full text-left p-4 rounded-2xl border text-[14px] flex items-center gap-3 transition-all cursor-pointer ${
                        chosen
                          ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)] font-medium'
                          : 'bg-[var(--bg-canvas)]/60 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 text-[11px] ${
                          chosen
                            ? 'bg-[var(--accent-olive)] border-[var(--accent-olive)] text-white'
                            : 'border-[var(--border-strong)]'
                        }`}
                      >
                        {chosen ? '✓' : ''}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeQ.options.map((opt, idx) => {
                  const chosen =
                    activeQ.selectedAnswer &&
                    'index' in activeQ.selectedAnswer &&
                    activeQ.selectedAnswer.index === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectSingle(idx)}
                      className={`w-full text-left p-4 rounded-2xl border text-[14px] flex items-center gap-3 transition-all cursor-pointer ${
                        chosen
                          ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)] font-medium'
                          : 'bg-[var(--bg-canvas)]/60 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          chosen
                            ? 'border-[var(--accent-olive)] bg-[var(--accent-olive)]'
                            : 'border-[var(--border-strong)]'
                        }`}
                      >
                        {chosen && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Navigation Footer */}
            <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleToggleReview}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[12.5px] font-medium border cursor-pointer ${
                  activeQ.markedForReview
                    ? 'bg-[var(--status-warning-bg)] border-[var(--status-warning)]/40 text-[var(--status-warning)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{activeQ.markedForReview ? 'Marked for Review' : 'Mark for Review'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] disabled:opacity-40 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={currentIdx >= questions.length - 1}
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Question Navigation Panel */}
        <aside className="lg:col-span-4 m-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-[15px] font-semibold">Question Navigator</h4>
            <span className="text-[12px] font-mono-tech text-[var(--text-muted)]">
              {answeredCount}/{questions.length} answered
            </span>
          </div>
          <ProgressBar value={(answeredCount / Math.max(1, questions.length)) * 100} />

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const filled = isAnswerFilled(q.selectedAnswer);
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-9 rounded-xl text-[12.5px] font-mono-tech font-medium border transition-all cursor-pointer ${
                    isCurrent
                      ? 'border-[var(--text-primary)] ring-2 ring-[var(--text-primary)]/20 bg-[var(--bg-surface)] font-bold'
                      : q.markedForReview
                        ? 'bg-[var(--status-warning-bg)] border-[var(--status-warning)]/40 text-[var(--status-warning)]'
                        : filled
                          ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)]/50 text-[var(--accent-olive-strong)]'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap gap-3 text-[11.5px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-olive)]" /> Answered ({answeredCount})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--status-warning)]" /> Review ({reviewCount})
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
};
