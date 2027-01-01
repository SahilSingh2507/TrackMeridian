import React, { useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Code2,
  Loader2,
  Play,
  Send,
  Terminal,
  XCircle,
} from 'lucide-react';
import {
  InterviewPracticalEvaluation,
  InterviewStudioSession,
  LanguageRuntimeInfo,
} from '../../types/meridian';

interface PracticalWorkspaceProps {
  practical: NonNullable<InterviewStudioSession['practical']>;
  runtimes: Record<string, LanguageRuntimeInfo>;
  running: boolean;
  submitting: boolean;
  readOnly?: boolean;
  onAction: (
    action: 'run' | 'submit',
    payload: {
      language?: string;
      code?: string;
      customInput?: string;
      numericAnswer?: string;
      derivationNotes?: string;
    }
  ) => Promise<void>;
}

const LANGUAGE_LABELS: Record<string, string> = {
  python: 'Python 3',
  javascript: 'JavaScript (Node)',
  cpp: 'C++ 17',
  c: 'C 11',
  java: 'Java',
  sql: 'SQL (SQLite)',
};

export const PracticalWorkspace: React.FC<PracticalWorkspaceProps> = ({
  practical,
  runtimes,
  running,
  submitting,
  readOnly = false,
  onAction,
}) => {
  const availLangs = practical.supportedLanguages || ['python'];
  const initialLang =
    practical.lastLanguage ||
    availLangs.find((l) => runtimes[l]?.available) ||
    availLangs[0] ||
    'python';

  const [selectedLang, setSelectedLang] = useState(initialLang);
  const [code, setCode] = useState(
    practical.lastCode || practical.starterCode?.[initialLang] || ''
  );
  const [customInput, setCustomInput] = useState('');
  const [useCustomInput, setUseCustomInput] = useState(false);

  const [numericAnswer, setNumericAnswer] = useState(practical.lastNumericAnswer || '');
  const [derivationNotes, setDerivationNotes] = useState(practical.lastDerivationNotes || '');

  const evalRes: InterviewPracticalEvaluation | null = practical.lastEvaluation;

  if (practical.kind === 'coding') {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-5 p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] font-medium">
              {practical.topic}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
              {practical.difficulty}
            </span>
          </div>
          <h3 className="font-display text-[19px] font-semibold">{practical.title}</h3>
          <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
            {practical.problemStatement}
          </p>

          {practical.examples && practical.examples.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Sample Cases
              </div>
              {practical.examples.map((ex, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[12px] font-mono-tech space-y-1"
                >
                  <div>
                    <span className="text-[var(--text-muted)]">Input: </span>
                    {ex.input}
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Output: </span>
                    {ex.output}
                  </div>
                </div>
              ))}
            </div>
          )}

          {practical.constraints && practical.constraints.length > 0 && (
            <ul className="list-disc pl-5 text-[12px] font-mono-tech text-[var(--text-muted)] space-y-0.5">
              {practical.constraints.map((c, idx) => (
                <li key={idx}>{c}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="xl:col-span-7 space-y-4">
          <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                <select
                  disabled={readOnly}
                  value={selectedLang}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedLang(next);
                    setCode(practical.starterCode?.[next] || '');
                  }}
                  className="px-3 py-1.5 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                >
                  {availLangs.map((lang) => (
                    <option key={lang} value={lang}>
                      {LANGUAGE_LABELS[lang] || lang.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-[11.5px] text-[var(--text-muted)]">
                Executed in isolated sandbox
              </span>
            </div>

            <textarea
              rows={13}
              disabled={readOnly}
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full p-3.5 rounded-2xl text-[13px] font-mono-tech bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)] resize-y"
            />

            {!readOnly && (
              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 text-[12px] text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useCustomInput}
                    onChange={(e) => setUseCustomInput(e.target.checked)}
                    className="accent-[var(--accent-olive)]"
                  />
                  <span>Use custom stdin</span>
                </label>
                {useCustomInput && (
                  <textarea
                    rows={2}
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    placeholder="Custom stdin..."
                    className="w-full p-2.5 rounded-xl text-[12px] font-mono-tech bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                  />
                )}

                <div className="flex justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={running || submitting}
                    onClick={() =>
                      void onAction('run', {
                        language: selectedLang,
                        code,
                        customInput: useCustomInput ? customInput : undefined,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer disabled:opacity-50"
                  >
                    {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                    Run Samples
                  </button>
                  <button
                    type="button"
                    disabled={running || submitting}
                    onClick={() =>
                      void onAction('submit', {
                        language: selectedLang,
                        code,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    Submit Code Solution
                  </button>
                </div>
              </div>
            )}
          </div>

          {evalRes?.evaluation && (
            <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-[13.5px] font-semibold">
                  <Terminal className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                  {evalRes.evaluation.status}
                </span>
                <span className="font-mono-tech text-[12px] text-[var(--text-muted)]">
                  {evalRes.evaluation.passedCases}/{evalRes.evaluation.totalCases} passed ·{' '}
                  {evalRes.evaluation.executionTimeMs}ms
                </span>
              </div>
              {evalRes.evaluation.stderrPreview && (
                <pre className="p-3 rounded-xl bg-[var(--status-error-bg)] text-[var(--status-error)] text-[12px] font-mono-tech overflow-x-auto">
                  {evalRes.evaluation.stderrPreview}
                </pre>
              )}
              <div className="space-y-2">
                {evalRes.evaluation.results.map((r) => (
                  <div
                    key={r.caseNumber}
                    className="p-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex items-center justify-between text-[12px] font-mono-tech"
                  >
                    <span>
                      {r.isHidden ? `Hidden Case #${r.caseNumber}` : `Sample Case #${r.caseNumber}`}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        r.passed ? 'text-[var(--status-success)]' : 'text-[var(--status-error)]'
                      }`}
                    >
                      {r.passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Non-CS Engineering Numerical & Design Calculation Lab
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-6 p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] font-medium">
            <Calculator className="w-3 h-3" /> {practical.topic}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
            {practical.difficulty}
          </span>
        </div>
        <h3 className="font-display text-[19px] font-semibold">{practical.title}</h3>
        <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
          {practical.statement}
        </p>

        {practical.givens && practical.givens.length > 0 && (
          <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Given Engineering Parameters
            </div>
            <ul className="list-disc pl-5 text-[12.5px] font-mono-tech text-[var(--text-primary)] space-y-1">
              {practical.givens.map((g, idx) => (
                <li key={idx}>{g}</li>
              ))}
            </ul>
          </div>
        )}

        {practical.formulaHint && (
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface-muted)] text-[12px] font-mono-tech text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">Governing Relation: </span>
            {practical.formulaHint}
          </div>
        )}
      </div>

      <div className="lg:col-span-6 p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
            Final Calculated Result ({practical.unit || 'SI Units'})
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              disabled={readOnly}
              value={numericAnswer}
              onChange={(e) => setNumericAnswer(e.target.value)}
              placeholder={`Enter numerical value in ${practical.unit || 'units'}...`}
              className="flex-1 px-3.5 py-2.5 rounded-xl text-[14px] font-mono-tech bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
            />
            {practical.unit && (
              <span className="px-3 py-2.5 rounded-xl text-[13px] font-mono-tech bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]">
                {practical.unit}
              </span>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
            Step-by-Step Derivation, Assumptions &amp; Sanity Check
          </label>
          <textarea
            rows={6}
            disabled={readOnly}
            value={derivationNotes}
            onChange={(e) => setDerivationNotes(e.target.value)}
            placeholder="Show intermediate calculations, safety factors, unit conversions, and design sanity checks..."
            className="w-full p-3.5 rounded-2xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
          />
        </div>

        {!readOnly && (
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              disabled={running || submitting}
              onClick={() => void onAction('run', { numericAnswer, derivationNotes })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer disabled:opacity-50"
            >
              {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              Check Calculation
            </button>
            <button
              type="button"
              disabled={running || submitting}
              onClick={() => void onAction('submit', { numericAnswer, derivationNotes })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Submit &amp; Reveal Solution
            </button>
          </div>
        )}

        {evalRes && (
          <div
            className={`p-4 rounded-2xl border space-y-2 ${
              evalRes.passed
                ? 'bg-[var(--status-success-bg)] border-[var(--status-success)]/30'
                : 'bg-[var(--status-warning-bg)] border-[var(--status-warning)]/30'
            }`}
          >
            <div className="flex items-center justify-between text-[13.5px] font-semibold">
              <span>{evalRes.passed ? 'Calculation Verified' : 'Needs Calibration'}</span>
              <span className="font-mono-tech">{evalRes.score}/100</span>
            </div>
            <p className="text-[13px] text-[var(--text-primary)]">{evalRes.summary}</p>
            {evalRes.solutionSteps && (
              <pre className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12px] font-mono-tech whitespace-pre-wrap text-[var(--text-secondary)]">
                {evalRes.solutionSteps}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
