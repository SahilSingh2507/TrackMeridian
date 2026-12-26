import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Highlighter,
  Lightbulb,
  MessageSquareQuote,
  PenTool,
  Sigma,
} from 'lucide-react';
import { HandwrittenNoteData } from '../../types/meridian';
import { EngineeringDiagramSVG } from './EngineeringDiagramSVG';

interface HandwrittenNotesViewerProps {
  notes: HandwrittenNoteData;
  notesRead: boolean;
  quizAttempts: number;
  bestQuizScore: number;
  onMarkNotesRead: () => Promise<void>;
  onSubmitQuiz: (answers: Record<string, number>) => Promise<{
    score: number;
    correct: number;
    total: number;
    passed: boolean;
    details: { questionId: string; isCorrect: boolean; correctIndex: number; explanation: string }[];
  } | null>;
}

const HIGHLIGHT_STYLES: Record<string, string> = {
  yellow: 'bg-[#FEF3C7] border-l-4 border-[#D97706] text-[#451A03]',
  olive: 'bg-[#E8ECE2] border-l-4 border-[#5E6853] text-[#202421]',
  coral: 'bg-[#FEE2E2] border-l-4 border-[#DC2626] text-[#450A0A]',
};

export const HandwrittenNotesViewer: React.FC<HandwrittenNotesViewerProps> = ({
  notes,
  notesRead,
  quizAttempts,
  bestQuizScore,
  onMarkNotesRead,
  onSubmitQuiz,
}) => {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [markingRead, setMarkingRead] = useState(false);
  const [quizResult, setQuizResult] = useState<{
    score: number;
    correct: number;
    total: number;
    passed: boolean;
    details: { questionId: string; isCorrect: boolean; correctIndex: number; explanation: string }[];
  } | null>(null);

  const isGridPaper =
    notes.notebookStyle === 'engineering_grid' || notes.notebookStyle === 'blueprint_slate';

  const paperBackgroundStyle: React.CSSProperties = isGridPaper
    ? {
        backgroundColor: '#FFFDF7',
        backgroundImage:
          'linear-gradient(to right, rgba(148,163,184,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.14) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }
    : {
        backgroundColor: '#FFFDF7',
        backgroundImage:
          'repeating-linear-gradient(to bottom, transparent 0px, transparent 27px, rgba(147,197,253,0.28) 28px)',
      };

  const handleReadConfirm = async () => {
    setMarkingRead(true);
    try {
      await onMarkNotesRead();
    } finally {
      setMarkingRead(false);
    }
  };

  const handleQuizSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.quiz.length) return;
    setSubmittingQuiz(true);
    try {
      const res = await onSubmitQuiz(selectedAnswers);
      if (res) setQuizResult(res);
    } finally {
      setSubmittingQuiz(false);
    }
  };

  return (
    <div
      style={paperBackgroundStyle}
      className="relative rounded-3xl border border-[#D8D1C2] shadow-[var(--shadow-elevated)] overflow-hidden text-[#1E242B]"
    >
      {/* Classic Red Notebook Margin Line */}
      <div
        aria-hidden="true"
        className="hidden sm:block absolute top-0 bottom-0 left-12 w-[2px] bg-[#E11D48]/35 pointer-events-none"
      />

      {/* Notebook Header Strip */}
      <div className="relative z-10 px-6 sm:pl-16 sm:pr-8 py-5 border-b border-[#E5DEC9] bg-[#FBF6E9]/90 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tech uppercase tracking-[0.14em] text-[#5E6853]">
            <PenTool className="w-3.5 h-3.5" />
            <span>{notes.notebookTab}</span>
            <span>·</span>
            <span>{notes.difficulty}</span>
            <span>·</span>
            <span>~{notes.estimatedReadMinutes} min study</span>
          </div>
          <h3 className="font-editorial text-[23px] sm:text-[26px] font-semibold text-[#16213E] leading-snug">
            {notes.topicTitle}
          </h3>
        </div>

        <button
          type="button"
          onClick={handleReadConfirm}
          disabled={notesRead || markingRead}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[12.5px] font-semibold transition-all cursor-pointer ${
            notesRead
              ? 'bg-[#E7EDE4] text-[#3B5935] border border-[#9BB692]'
              : 'bg-[#16213E] text-[#FFFDF7] hover:opacity-90'
          }`}
        >
          <BookOpenCheck className="w-4 h-4" />
          <span>{notesRead ? 'Notes Studied ✓' : markingRead ? 'Saving...' : 'Mark Notes Studied'}</span>
        </button>
      </div>

      {/* Notebook Body */}
      <div className="relative z-10 px-6 sm:pl-16 sm:pr-8 py-6 space-y-7">
        {/* Highlighted Definitions */}
        <section className="space-y-2.5">
          <div className="flex items-center gap-2 font-editorial text-[15px] font-bold text-[#1E3A5F]">
            <Highlighter className="w-4 h-4 text-[#D97706]" />
            <span>Highlighted Core Definitions &amp; Invariants</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {notes.highlightedDefinitions.map((def, idx) => (
              <div
                key={idx}
                className={`p-3.5 rounded-xl text-[13.5px] leading-relaxed ${
                  HIGHLIGHT_STYLES[def.color] || HIGHLIGHT_STYLES.yellow
                }`}
              >
                <div className="font-bold text-[13.5px]">{def.term}</div>
                <div className="mt-1 opacity-95">{def.definition}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Fundamentals to Advanced Explanations */}
        <section className="space-y-3.5">
          <div className="flex items-center gap-2 font-editorial text-[16px] font-bold text-[#1E3A5F]">
            <FileText className="w-4 h-4 text-[#1E3A5F]" />
            <span>Detailed Notes: Fundamentals → Advanced Industry Behavior</span>
          </div>
          <div className="space-y-3">
            {notes.fundamentalsToAdvanced.map((sec, idx) => (
              <div key={idx} className="rounded-2xl bg-white/75 border border-[#E5DEC9] p-4 space-y-1.5">
                <h4 className="font-editorial text-[15.5px] font-bold text-[#16213E]">
                  {sec.heading}
                </h4>
                <p className="text-[14px] leading-[1.7] text-[#27303F]">{sec.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Step-by-Step Mathematical Derivations */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 font-editorial text-[16px] font-bold text-[#1E3A5F]">
            <Sigma className="w-4 h-4 text-[#7C2D12]" />
            <span>Step-by-Step Mathematical Derivations</span>
          </div>
          {notes.mathematicalDerivations.map((deriv, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-2"
            >
              <div className="font-semibold text-[14px] text-[#0F172A]">{deriv.title}</div>
              <ol className="space-y-1.5 font-mono-tech text-[12.5px] text-[#1E293B]">
                {deriv.steps.map((step, sIdx) => (
                  <li key={sIdx} className="flex items-start gap-2.5">
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#E2E8F0] text-[#334155] text-[10.5px] font-bold shrink-0 mt-0.5">
                      {sIdx + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>

        {/* Custom Domain-Specific Engineering Diagram */}
        <section>
          <EngineeringDiagramSVG
            diagramType={notes.diagramSpec.diagramType}
            title={notes.diagramSpec.title}
            caption={notes.diagramSpec.caption}
            annotations={notes.diagramSpec.annotations}
          />
        </section>

        {/* Solved Numerical Problem */}
        <section className="rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-editorial text-[16px] font-bold text-[#14532D]">
              Solved Numerical: {notes.solvedNumerical.title}
            </h4>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono-tech font-semibold bg-[#DCFCE7] text-[#166534]">
              Worked Example
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[13px]">
            <div className="p-3 rounded-xl bg-white/80 border border-[#DCFCE7]">
              <span className="font-bold text-[#166534]">Given: </span>
              <span>{notes.solvedNumerical.given}</span>
            </div>
            <div className="p-3 rounded-xl bg-white/80 border border-[#DCFCE7]">
              <span className="font-bold text-[#166534]">To Find: </span>
              <span>{notes.solvedNumerical.toFind}</span>
            </div>
          </div>
          <div className="text-[12.5px] font-mono-tech bg-white/90 border border-[#BBF7D0] px-3.5 py-2 rounded-xl text-[#14532D]">
            <strong>Governing Formula: </strong>
            {notes.solvedNumerical.formulaUsed}
          </div>
          <ol className="space-y-1.5 text-[13.5px] text-[#1E293B]">
            {notes.solvedNumerical.stepByStepSolution.map((step, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="font-mono-tech text-[12px] font-bold text-[#15803D] shrink-0">
                  Step {i + 1}:
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <div className="p-3 rounded-xl bg-[#DCFCE7] text-[#14532D] text-[13.5px] font-semibold">
            Final Answer: {notes.solvedNumerical.finalAnswer}
          </div>
          <div className="text-[12.5px] text-[#166534] italic">
            Sanity Check: {notes.solvedNumerical.engineeringSanityCheck}
          </div>
        </section>

        {/* Industry Example, Common Mistakes, Advanced Insight */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white/80 border border-[#E5DEC9] p-4 space-y-2">
            <div className="flex items-center gap-2 font-editorial text-[14.5px] font-bold text-[#1E3A5F]">
              <Lightbulb className="w-4 h-4 text-[#D97706]" />
              <span>Real Industry Application &amp; Insight</span>
            </div>
            <p className="text-[13.5px] text-[#27303F] leading-relaxed">{notes.industryExample}</p>
            <p className="text-[13px] text-[#475569] leading-relaxed border-t border-[#ECE6D6] pt-2">
              <strong>Advanced Insight:</strong> {notes.advancedInsights}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] p-4 space-y-2">
            <div className="flex items-center gap-2 font-editorial text-[14.5px] font-bold text-[#991B1B]">
              <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
              <span>Common Engineering Mistakes</span>
            </div>
            <ul className="space-y-1.5 text-[13px] text-[#7F1D1D]">
              {notes.commonMistakes.map((err, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span>✗</span>
                  <span>{err}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Formula Sheet & 60-Second Interview Explainer */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-2">
            <div className="font-mono-tech text-[11.5px] font-bold uppercase tracking-wider text-[#334155]">
              Quick Formula Sheet
            </div>
            <div className="space-y-1.5">
              {notes.formulaSheet.map((f, idx) => (
                <div key={idx} className="flex flex-col text-[12px] border-b border-[#E2E8F0] pb-1 last:border-b-0">
                  <span className="text-[#475569] font-medium">{f.label}</span>
                  <span className="font-mono-tech font-bold text-[#0F172A]">{f.expr}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="md:col-span-7 rounded-2xl bg-[#EEF2FF] border border-[#C7D2FE] p-4 space-y-2">
            <div className="flex items-center gap-2 font-editorial text-[14.5px] font-bold text-[#312E81]">
              <MessageSquareQuote className="w-4 h-4" />
              <span>60-Second Interview Explanation</span>
            </div>
            <p className="text-[13.5px] leading-relaxed text-[#1E1B4B] italic">
              {notes.interviewExplainer}
            </p>
          </div>
        </div>

        {/* Embedded Topic Verification Quiz (Required for Mastery) */}
        {notes.quiz.length > 0 && (
          <form
            onSubmit={handleQuizSubmit}
            className="rounded-2xl bg-[#FBF8F1] border-2 border-[#78836B]/45 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-[#5E6853]" />
                <h4 className="font-display text-[15.5px] font-semibold text-[#202421]">
                  Topic Verification Quiz (Pass &ge; 70% + 1 Exercise to Master)
                </h4>
              </div>
              <span className="text-[12px] font-mono-tech text-[#5B6059]">
                Best Score: {bestQuizScore}% ({quizAttempts} attempt{quizAttempts === 1 ? '' : 's'})
              </span>
            </div>

            <div className="space-y-4">
              {notes.quiz.map((q, qIdx) => {
                const detail = quizResult?.details.find((d) => d.questionId === q.id);
                return (
                  <div key={q.id} className="space-y-2 p-3.5 rounded-xl bg-white border border-[#E2E0D9]">
                    <div className="text-[13.5px] font-semibold text-[#202421]">
                      {qIdx + 1}. {q.prompt}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => {
                        const checked = selectedAnswers[q.id] === optIdx;
                        return (
                          <label
                            key={optIdx}
                            className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-[13px] cursor-pointer transition-colors ${
                              checked
                                ? 'bg-[#E8ECE2] border-[#5E6853] font-medium'
                                : 'bg-[#FAF9F5] border-[#E2E0D9] hover:border-[#CFCBC1]'
                            }`}
                          >
                            <input
                              type="radio"
                              name={q.id}
                              checked={checked}
                              onChange={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                              }
                              className="mt-1 accent-[#5E6853]"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                    {detail && (
                      <div
                        className={`text-[12.5px] p-2.5 rounded-lg ${
                          detail.isCorrect
                            ? 'bg-[#E7EDE4] text-[#3B5935]'
                            : 'bg-[#F3E5E3] text-[#8F4A44]'
                        }`}
                      >
                        <strong>{detail.isCorrect ? 'Correct: ' : 'Review: '}</strong>
                        {detail.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {quizResult ? (
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#3B5935]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Score: {quizResult.score}% ({quizResult.correct}/{quizResult.total}){' '}
                    {quizResult.passed ? '— Verification Passed!' : '— Score >= 70% needed'}
                  </span>
                </div>
              ) : (
                <span className="text-[12px] text-[#5B6059]">
                  Answer all questions and submit to verify mastery.
                </span>
              )}

              <button
                type="submit"
                disabled={
                  submittingQuiz ||
                  Object.keys(selectedAnswers).length < notes.quiz.length
                }
                className="px-4 py-2 rounded-xl text-[13px] font-semibold bg-[#202421] text-[#FCFBF8] hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {submittingQuiz ? 'Grading...' : 'Submit Verification Quiz'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
