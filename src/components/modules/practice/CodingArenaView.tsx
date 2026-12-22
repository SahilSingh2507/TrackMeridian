import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  History,
  Loader2,
  Play,
  RotateCcw,
  Search,
  Send,
  Terminal,
  XCircle,
} from 'lucide-react';
import { meridianApi } from '../../../services/api';
import {
  CodeEvaluationResponse,
  CodingProblemDetail,
  CodingProblemSummary,
  LanguageRuntimeInfo,
} from '../../../types/meridian';
import { MetricTile, ModuleSkeleton, StateBanner } from '../../ui/Primitives';

interface CodingArenaViewProps {
  initialDomainFilter?: string;
  onDataChanged: () => void;
}

const LANGUAGE_LABELS: Record<string, string> = {
  python: 'Python 3',
  javascript: 'JavaScript (Node)',
  cpp: 'C++ 17',
  c: 'C 11',
  java: 'Java',
  sql: 'SQL (SQLite)',
};

export const CodingArenaView: React.FC<CodingArenaViewProps> = ({
  initialDomainFilter = '',
  onDataChanged,
}) => {
  const [loading, setLoading] = useState(true);
  const [problems, setProblems] = useState<CodingProblemSummary[]>([]);
  const [runtimes, setRuntimes] = useState<Record<string, LanguageRuntimeInfo>>({});
  const [stats, setStats] = useState<{
    totalProblems: number;
    attemptedCount: number;
    solvedCount: number;
    submissionCount: number;
    accuracy: number | null;
    difficultySolved: Record<string, number>;
    languageUsage: Record<string, number>;
  } | null>(null);

  const [categoryFilter, setCategoryFilter] = useState('All');
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [languageFilter, setLanguageFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [activeProblem, setActiveProblem] = useState<CodingProblemDetail | null>(null);
  const [submissions, setSubmissions] = useState<
    {
      id: string;
      language: string;
      code: string;
      mode: string;
      status: string;
      passedCases: number;
      totalCases: number;
      executionTimeMs: number;
      submittedAt: string;
    }[]
  >([]);
  const [selectedLang, setSelectedLang] = useState('python');
  const [code, setCode] = useState('');
  const [useCustomInput, setUseCustomInput] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [leftTab, setLeftTab] = useState<'statement' | 'submissions'>('statement');
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [execResult, setExecResult] = useState<CodeEvaluationResponse['evaluation'] | null>(null);
  const [error, setError] = useState('');

  const loadProblemList = useCallback(async () => {
    const res = await meridianApi.getCodingProblems({
      category: categoryFilter,
      difficulty: difficultyFilter,
      language: languageFilter,
      q: searchQuery,
    });
    setProblems(res.problems);
    setRuntimes(res.runtimes);
    setStats(res.stats);
    return res.problems;
  }, [categoryFilter, difficultyFilter, languageFilter, searchQuery]);

  const loadProblemDetail = useCallback(async (problemId: string) => {
    setError('');
    setExecResult(null);
    const detail = await meridianApi.getCodingProblemDetail(problemId);
    setActiveProblem(detail.problem);
    setRuntimes(detail.runtimes);
    setSubmissions(detail.submissions);

    const availLangs = detail.problem.supportedLanguages;
    const preferred =
      availLangs.find((l) => detail.runtimes[l]?.available) || availLangs[0] || 'python';
    setSelectedLang(preferred);
    setCode(detail.problem.starterCode[preferred] || '');
    setCustomInput(detail.problem.sampleCases[0]?.input || '');
    setUseCustomInput(false);
  }, []);

  useEffect(() => {
    let mounted = true;
    loadProblemList()
      .then((list) => {
        if (!mounted) return;
        const target =
          (initialDomainFilter && list.find((p) => p.domainId === initialDomainFilter)) || list[0];
        if (target && !activeProblem) {
          return loadProblemDetail(target.id);
        }
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : 'Unable to load Coding Arena.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadProblemList]);

  const handleLanguageChange = (nextLang: string) => {
    setSelectedLang(nextLang);
    setExecResult(null);
    if (activeProblem) {
      setCode(activeProblem.starterCode[nextLang] || '');
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = `${code.slice(0, start)}    ${code.slice(end)}`;
      setCode(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    }
  };

  const handleRunCode = async () => {
    if (!activeProblem || running || submitting) return;
    setError('');
    setRunning(true);
    try {
      const res = await meridianApi.runCodingCode({
        problemId: activeProblem.id,
        language: selectedLang,
        code,
        customInput: useCustomInput ? customInput : undefined,
      });
      setExecResult(res.evaluation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to execute code.');
    } finally {
      setRunning(false);
    }
  };

  const handleSubmitSolution = async () => {
    if (!activeProblem || running || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await meridianApi.submitCodingSolution({
        problemId: activeProblem.id,
        language: selectedLang,
        code,
      });
      setExecResult(res.evaluation);
      const detail = await meridianApi.getCodingProblemDetail(activeProblem.id);
      setSubmissions(detail.submissions);
      await loadProblemList();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit solution.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <ModuleSkeleton />;

  const activeRuntime = runtimes[selectedLang];
  const langUsageSummary = stats?.languageUsage
    ? Object.entries(stats.languageUsage)
        .map(([l, cnt]) => `${l.toUpperCase()}: ${cnt}`)
        .join(' · ')
    : '';

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Coding Performance Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Problems Solved"
          value={`${stats?.solvedCount ?? 0} / ${stats?.totalProblems ?? 0}`}
          tone="olive"
          hint={`${stats?.attemptedCount ?? 0} attempted`}
        />
        <MetricTile
          label="Submission Accuracy"
          value={stats?.accuracy !== null && stats?.accuracy !== undefined ? `${stats.accuracy}%` : '—'}
          hint={`${stats?.submissionCount ?? 0} judged submissions`}
        />
        <MetricTile
          label="Difficulty Breakdown"
          value={`B:${stats?.difficultySolved?.Beginner ?? 0} · I:${stats?.difficultySolved?.Intermediate ?? 0} · A:${stats?.difficultySolved?.Advanced ?? 0}`}
          hint="Solved by complexity tier"
        />
        <MetricTile
          label="Language Usage"
          value={langUsageSummary || 'No submissions'}
          hint="Isolated execution telemetry"
        />
      </div>

      {/* Filters & Problem Selector Strip */}
      <div className="m-surface rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {['All', 'Data Structures and Algorithms', 'Programming Foundations', 'Specialized Coding'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-xl text-[12px] font-medium border cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search problems or topics..."
                className="pl-8 pr-3 py-1.5 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
              />
            </div>

            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            >
              <option value="All">All Difficulties</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>

            <select
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            >
              <option value="All">All Languages</option>
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
              <option value="cpp">C++</option>
              <option value="c">C</option>
              <option value="java">Java</option>
              <option value="sql">SQL</option>
            </select>
          </div>
        </div>

        {/* Horizontal Problem Cards */}
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {problems.map((p) => {
            const isActive = activeProblem?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => void loadProblemDetail(p.id)}
                className={`shrink-0 min-w-[220px] max-w-[260px] text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono-tech text-[var(--text-muted)]">{p.difficulty}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-medium ${
                      p.userStatus === 'Solved'
                        ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                        : p.userStatus === 'Attempted'
                          ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                          : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]'
                    }`}
                  >
                    {p.userStatus}
                  </span>
                </div>
                <div className="mt-1.5 text-[13.5px] font-semibold truncate">{p.title}</div>
                <div className="text-[11.5px] text-[var(--text-muted)] truncate">{p.topic}</div>
              </button>
            );
          })}
          {problems.length === 0 && (
            <div className="text-[13px] text-[var(--text-muted)] py-2">
              No coding problems match your active filters.
            </div>
          )}
        </div>
      </div>

      {error && <StateBanner type="error" title="Execution Notice" message={error} />}

      {/* Split Coding IDE Workspace */}
      {activeProblem && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Pane: Problem Statement & Submissions */}
          <div className="xl:col-span-5 m-surface rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLeftTab('statement')}
                  className={`px-3 py-1.5 rounded-xl text-[12.5px] font-medium cursor-pointer ${
                    leftTab === 'statement'
                      ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                      : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                  }`}
                >
                  Problem
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('submissions')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium cursor-pointer ${
                    leftTab === 'submissions'
                      ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                      : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Submissions ({submissions.length})</span>
                </button>
              </div>
              <span className="text-[11.5px] font-mono-tech text-[var(--text-muted)]">
                {activeProblem.timeLimitMs}ms · {activeProblem.memoryLimitMb}MB
              </span>
            </div>

            {leftTab === 'statement' ? (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] font-medium">
                      {activeProblem.topic}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
                      {activeProblem.difficulty}
                    </span>
                    {activeProblem.expectedComplexity && (
                      <span className="font-mono-tech text-[var(--text-muted)]">
                        {activeProblem.expectedComplexity}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-[21px] font-semibold">{activeProblem.title}</h3>
                </div>

                <div className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                  {activeProblem.problemStatement}
                </div>

                <div className="space-y-2">
                  <h4 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Examples
                  </h4>
                  {activeProblem.examples.map((ex, i) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1.5 text-[12.5px] font-mono-tech"
                    >
                      <div>
                        <span className="text-[var(--text-muted)]">Input: </span>
                        <pre className="inline whitespace-pre-wrap">{ex.input}</pre>
                      </div>
                      <div>
                        <span className="text-[var(--text-muted)]">Output: </span>
                        <pre className="inline whitespace-pre-wrap">{ex.output}</pre>
                      </div>
                      {ex.explanation && (
                        <div className="font-sans text-[12px] text-[var(--text-muted)] pt-1">
                          {ex.explanation}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <h4 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Constraints
                  </h4>
                  <ul className="list-disc pl-5 text-[12.5px] text-[var(--text-secondary)] space-y-1 font-mono-tech">
                    {activeProblem.constraints.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>

                <div className="text-[12px] text-[var(--text-muted)]">
                  Test suite: {activeProblem.sampleCases.length} visible sample(s) +{' '}
                  {activeProblem.totalTestCases - activeProblem.sampleCases.length} hidden edge test(s).
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {submissions.length === 0 ? (
                  <p className="text-[13px] text-[var(--text-muted)] py-4">
                    No runs or submissions for this problem yet.
                  </p>
                ) : (
                  submissions.map((s) => (
                    <div
                      key={s.id}
                      className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex items-center justify-between gap-3 text-[12.5px]"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-semibold ${
                              s.status === 'Accepted'
                                ? 'text-[var(--status-success)]'
                                : s.status === 'Executed'
                                  ? 'text-[var(--text-primary)]'
                                  : 'text-[var(--status-error)]'
                            }`}
                          >
                            {s.status}
                          </span>
                          <span className="text-[11px] uppercase font-mono-tech px-2 py-0.5 rounded bg-[var(--bg-surface-muted)]">
                            {s.mode} · {s.language}
                          </span>
                        </div>
                        <div className="text-[11.5px] text-[var(--text-muted)]">
                          {s.passedCases}/{s.totalCases} cases · {s.executionTimeMs}ms ·{' '}
                          {new Date(s.submittedAt).toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLang(s.language);
                          setCode(s.code);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] cursor-pointer"
                      >
                        Load Code
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Right Pane: Code Editor + Runner */}
          <div className="xl:col-span-7 space-y-4">
            <div className="m-surface rounded-3xl p-5 space-y-4">
              {/* Editor Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Code2 className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                  <select
                    value={selectedLang}
                    onChange={(e) => handleLanguageChange(e.target.value)}
                    className="px-3 py-1.5 rounded-xl text-[13px] font-medium bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                  >
                    {activeProblem.supportedLanguages.map((lang) => (
                      <option key={lang} value={lang}>
                        {LANGUAGE_LABELS[lang] || lang.toUpperCase()}
                        {runtimes[lang] && !runtimes[lang].available ? ' (Runtime Unavailable)' : ''}
                      </option>
                    ))}
                  </select>
                  {activeRuntime && (
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full ${
                        activeRuntime.available
                          ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                          : 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                      }`}
                    >
                      {activeRuntime.available ? 'Isolated Sandbox Ready' : 'Runtime Not Installed'}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setCode(activeProblem.starterCode[selectedLang] || '')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Starter
                </button>
              </div>

              {/* Code Textarea */}
              <textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={handleEditorKeyDown}
                spellCheck={false}
                rows={15}
                aria-label="Code editor"
                className="w-full p-4 rounded-2xl text-[13px] leading-relaxed font-mono-tech bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)] resize-y"
              />

              {/* Custom Input + Run / Submit Controls */}
              <div className="space-y-3">
                {selectedLang !== 'sql' && (
                  <div className="space-y-2">
                    <label className="inline-flex items-center gap-2 text-[12.5px] text-[var(--text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useCustomInput}
                        onChange={(e) => setUseCustomInput(e.target.checked)}
                        className="accent-[#78836B]"
                      />
                      <span>Test with custom stdin input</span>
                    </label>
                    {useCustomInput && (
                      <textarea
                        value={customInput}
                        onChange={(e) => setCustomInput(e.target.value)}
                        rows={3}
                        placeholder="Enter custom test input..."
                        className="w-full p-3 rounded-xl text-[12.5px] font-mono-tech bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      />
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11.5px] text-[var(--text-muted)]">
                    Executed in isolated temporary sandbox with strict timeouts.
                  </span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={running || submitting}
                      onClick={() => void handleRunCode()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] disabled:opacity-50 cursor-pointer"
                    >
                      {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{running ? 'Running...' : 'Run Code'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={running || submitting}
                      onClick={() => void handleSubmitSolution()}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      <span>{submitting ? 'Judging...' : 'Submit Solution'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Execution Console */}
            {execResult && (
              <div className="m-surface rounded-3xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                    <span
                      className={`font-display text-[16px] font-semibold ${
                        execResult.status === 'Accepted' || execResult.status === 'Executed'
                          ? 'text-[var(--status-success)]'
                          : 'text-[var(--status-error)]'
                      }`}
                    >
                      {execResult.status}
                    </span>
                  </div>
                  <div className="text-[12px] font-mono-tech text-[var(--text-muted)]">
                    Passed {execResult.passedCases}/{execResult.totalCases} cases · {execResult.executionTimeMs}ms
                  </div>
                </div>

                {execResult.stderrPreview && (
                  <pre className="p-3.5 rounded-2xl bg-[var(--status-error-bg)] text-[var(--status-error)] text-[12px] font-mono-tech overflow-x-auto whitespace-pre-wrap">
                    {execResult.stderrPreview}
                  </pre>
                )}

                <div className="space-y-2.5">
                  {execResult.results.map((r) => (
                    <div
                      key={r.caseNumber}
                      className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2 text-[12.5px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono-tech font-medium">
                          {r.isHidden ? `Hidden Test Case #${r.caseNumber}` : `Sample Case #${r.caseNumber}`}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            r.passed ? 'text-[var(--status-success)]' : 'text-[var(--status-error)]'
                          }`}
                        >
                          {r.passed ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5" />
                          )}
                          {r.status} ({r.executionTimeMs}ms)
                        </span>
                      </div>
                      {!r.isHidden && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono-tech text-[12px]">
                          <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                            <div className="text-[10.5px] uppercase text-[var(--text-muted)] mb-1">
                              Your Output
                            </div>
                            <pre className="whitespace-pre-wrap">{r.actualOutput || '(empty)'}</pre>
                          </div>
                          {r.expectedOutput && (
                            <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                              <div className="text-[10.5px] uppercase text-[var(--text-muted)] mb-1">
                                Expected
                              </div>
                              <pre className="whitespace-pre-wrap">{r.expectedOutput}</pre>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
