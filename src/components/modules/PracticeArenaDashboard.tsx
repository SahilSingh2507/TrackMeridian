import React, { useEffect, useState } from 'react';
import { RotateCcw, Target } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { PracticeQuestion } from '../../types/meridian';
import {
  MetricTile,
  ModuleSkeleton,
  ProgressBar,
  StateBanner,
  SubNavTabs,
} from '../ui/Primitives';

export const PracticeArenaDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [attemptedCount, setAttemptedCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [activeTab, setActiveTab] = useState<'drill' | 'categories'>('drill');
  const [difficulty, setDifficulty] = useState<string>('All');
  const [questionIdx, setQuestionIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    correctIndex: number;
    explanation: string;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    meridianApi
      .getPractice()
      .then((res) => {
        if (!mounted) return;
        setQuestions(res.questions);
        setAttemptedCount(res.stats.attemptedCount);
        setCorrectCount(res.stats.correctCount);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) return <ModuleSkeleton />;

  const pool = questions.filter((q) =>
    difficulty === 'All' ? true : q.difficulty === difficulty
  );
  const activeQ = pool[questionIdx % Math.max(1, pool.length)];

  const handleSubmitAnswer = async () => {
    if (selectedOption === null || !activeQ) return;
    const res = await meridianApi.submitPracticeAttempt(activeQ.id, selectedOption);
    setFeedback(res);
    setAttemptedCount((c) => c + 1);
    if (res.isCorrect) setCorrectCount((s) => s + 1);
  };

  const handleNext = () => {
    setSelectedOption(null);
    setFeedback(null);
    setQuestionIdx((i) => i + 1);
  };

  const accuracy = attemptedCount ? Math.round((correctCount / attemptedCount) * 100) : 0;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="m-surface rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
            Practice Arena
          </div>
          <h2 className="font-display text-[24px] sm:text-[28px] font-semibold">
            Multi-Discipline Technical Assessments
          </h2>
          <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
            Calibrated conceptual drills across Systems, Algorithms, AI/ML, VLSI, Mechanical/Civil, and Aerospace—your real attempt accuracy is persisted to your account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['All', 'Foundational', 'Intermediate', 'Senior'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setDifficulty(lvl);
                setQuestionIdx(0);
                setSelectedOption(null);
                setFeedback(null);
              }}
              className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium border cursor-pointer ${
                difficulty === lvl
                  ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Your Accuracy"
          value={attemptedCount ? `${accuracy}%` : '—'}
          tone="olive"
          hint={`${correctCount} of ${attemptedCount} answered correctly`}
        />
        <MetricTile label="Questions Attempted" value={attemptedCount} hint="Saved in database" />
        <MetricTile label="Question Bank" value={questions.length} hint="Multi-discipline scenarios" />
        <MetricTile label="Current Difficulty" value={difficulty} hint="Active drill filter" />
      </div>

      <SubNavTabs
        tabs={[
          { id: 'drill', label: 'Active Drill' },
          { id: 'categories', label: 'Covered Domains', count: questions.length },
        ]}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
      />

      {activeTab === 'drill' && activeQ && (
        <div className="m-surface rounded-3xl p-6 sm:p-8 space-y-6 max-w-3xl">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
              {activeQ.category} · {activeQ.difficulty}
            </span>
            <span className="font-mono-tech text-[var(--text-muted)]">
              Question {(questionIdx % pool.length) + 1} of {pool.length}
            </span>
          </div>

          <h3 className="font-display text-[19px] font-semibold leading-snug">
            {activeQ.prompt}
          </h3>

          <div className="space-y-2.5">
            {activeQ.options.map((opt, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrectOption = feedback && idx === feedback.correctIndex;
              const isWrongSelected = feedback && isSelected && !feedback.isCorrect;

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => setSelectedOption(idx)}
                  className={`w-full text-left p-4 rounded-2xl border text-[14px] transition-all cursor-pointer ${
                    isCorrectOption
                      ? 'bg-[var(--status-success-bg)] border-[var(--status-success)] text-[var(--status-success)] font-medium'
                      : isWrongSelected
                        ? 'bg-[var(--status-error-bg)] border-[var(--status-error)] text-[var(--status-error)]'
                        : isSelected
                          ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)] font-medium'
                          : 'bg-[var(--bg-canvas)]/55 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {feedback && (
            <StateBanner
              type={feedback.isCorrect ? 'success' : 'error'}
              title={feedback.isCorrect ? 'Correct Rationale' : 'Review Concept'}
              message={feedback.explanation}
            />
          )}

          <div className="flex items-center gap-3">
            {!feedback ? (
              <button
                type="button"
                disabled={selectedOption === null}
                onClick={() => void handleSubmitAnswer()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] disabled:opacity-50 cursor-pointer"
              >
                <Target className="w-4 h-4" />
                Submit Answer
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Next Scenario
              </button>
            )}
          </div>
        </div>
      )}

      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {questions.map((q) => (
            <div key={q.id} className="m-surface rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="font-semibold text-[var(--accent-olive-strong)]">
                  {q.category}
                </span>
                <span className="text-[var(--text-muted)]">{q.difficulty}</span>
              </div>
              <p className="text-[13.5px] font-medium">{q.prompt}</p>
              <ProgressBar value={100} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
