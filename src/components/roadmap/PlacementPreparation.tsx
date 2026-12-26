import React, { useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck2,
  MessageSquare,
  Wrench,
} from 'lucide-react';
import { IndustryJobRoleProfile, IndustryRoleProgression } from '../../types/meridian';

interface PlacementPreparationProps {
  roleProfile: IndustryJobRoleProfile;
  progression: IndustryRoleProgression | null;
  onUpdatePlacement: (payload: {
    action:
      | 'toggle_question'
      | 'save_case_study'
      | 'toggle_tool_assessment'
      | 'toggle_resume_keyword'
      | 'save_pitch';
    index?: number;
    completed?: boolean;
    notes?: string;
    keyword?: string;
  }) => Promise<void>;
}

export const PlacementPreparation: React.FC<PlacementPreparationProps> = ({
  roleProfile,
  progression,
  onUpdatePlacement,
}) => {
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const [caseNotes, setCaseNotes] = useState<string | null>(null);
  const [pitchNotes, setPitchNotes] = useState<string | null>(null);

  const prep = roleProfile.placementPrep;
  const pProg = progression?.placementProgress;
  const practicedSet = new Set(pProg?.practicedQuestions || []);
  const checkedKeywords = new Set(pProg?.resumeKeywordsChecked || []);

  const currentCaseNotes = caseNotes !== null ? caseNotes : pProg?.caseStudyNotes || '';
  const currentPitchNotes = pitchNotes !== null ? pitchNotes : pProg?.projectPitchNotes || '';

  return (
    <div className="space-y-6">
      <div className="m-surface rounded-2xl p-4 text-[12.5px] text-[var(--text-secondary)]">
        <strong>Placement Preparation Standard:</strong> Practice domain-specific interview questions, failure case studies, tool proficiency checks, resume skill alignment, and 3-minute project defenses. Readiness scores guide preparation and do not guarantee placement outcomes.
      </div>

      {/* 1. Domain-Specific Technical Interview Questions */}
      <section className="m-surface rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <h3 className="font-display text-[18px] font-semibold">
              Domain-Specific Technical Interview Questions ({practicedSet.size}/{prep.interviewQuestions.length} practiced)
            </h3>
          </div>
        </div>

        <div className="space-y-3">
          {prep.interviewQuestions.map((iq, idx) => {
            const isOpen = Boolean(revealed[idx]);
            const practiced = practicedSet.has(idx);
            return (
              <div
                key={idx}
                className="rounded-2xl bg-[var(--bg-canvas)]/70 border border-[var(--border-subtle)] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="text-[14px] font-semibold text-[var(--text-primary)] max-w-2xl">
                    Q{idx + 1}. {iq.question}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRevealed((p) => ({ ...p, [idx]: !p[idx] }))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                    >
                      {isOpen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{isOpen ? 'Hide Answer' : 'Reveal Model Answer'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onUpdatePlacement({ action: 'toggle_question', index: idx })}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium cursor-pointer ${
                        practiced
                          ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                          : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{practiced ? 'Practiced ✓' : 'Mark Practiced'}</span>
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)] text-[12.5px]">
                    <div className="p-3 rounded-xl bg-[var(--status-success-bg)]/45 border border-[var(--status-success)]/25">
                      <strong className="text-[var(--status-success)]">Expected Engineering Depth: </strong>
                      <span className="text-[var(--text-primary)]">{iq.expectedPoints}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--status-error-bg)]/45 border border-[var(--status-error)]/25 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-[var(--status-error)] shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-[var(--status-error)]">Common Trap: </strong>
                        <span className="text-[var(--text-primary)]">{iq.commonTrap}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Engineering Case Study + Tool-Based Assessment */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="m-surface rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display text-[17px] font-semibold">
              Engineering Case Study: {prep.caseStudy.title}
            </h4>
            <button
              type="button"
              onClick={() =>
                void onUpdatePlacement({
                  action: 'save_case_study',
                  completed: !pProg?.caseStudyCompleted,
                  notes: currentCaseNotes,
                })
              }
              className={`px-3 py-1.5 rounded-xl text-[12px] font-medium cursor-pointer ${
                pProg?.caseStudyCompleted
                  ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                  : 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
              }`}
            >
              {pProg?.caseStudyCompleted ? 'Completed ✓' : 'Complete Case Study'}
            </button>
          </div>
          <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
            {prep.caseStudy.scenario}
          </p>
          <ul className="space-y-1 text-[12.5px] text-[var(--text-primary)]">
            {prep.caseStudy.analysisPrompts.map((ap, i) => (
              <li key={i}>• {ap}</li>
            ))}
          </ul>
          <textarea
            rows={3}
            value={currentCaseNotes}
            onChange={(e) => setCaseNotes(e.target.value)}
            placeholder="Write your root-cause diagnosis & engineering corrective actions..."
            className="w-full p-3 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
          />
          <button
            type="button"
            onClick={() =>
              void onUpdatePlacement({
                action: 'save_case_study',
                completed: Boolean(pProg?.caseStudyCompleted),
                notes: currentCaseNotes,
              })
            }
            className="px-3.5 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
          >
            Save Case Analysis
          </button>
        </section>

        <section className="m-surface rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[var(--accent-olive-strong)]" />
              <h4 className="font-display text-[17px] font-semibold">
                Tool-Based Practical Assessment
              </h4>
            </div>
            <button
              type="button"
              onClick={() => void onUpdatePlacement({ action: 'toggle_tool_assessment' })}
              className={`px-3 py-1.5 rounded-xl text-[12px] font-medium cursor-pointer ${
                pProg?.toolAssessmentCompleted
                  ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                  : 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
              }`}
            >
              {pProg?.toolAssessmentCompleted ? 'Verified ✓' : 'Mark Assessment Complete'}
            </button>
          </div>
          <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]">
            {prep.toolAssessment}
          </p>

          {/* Project Explanation Practice */}
          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5 text-[13.5px] font-semibold">
              <MessageSquare className="w-4 h-4 text-[var(--accent-olive-strong)]" />
              <span>3-Minute Project Explanation &amp; Technical Presentation Script</span>
            </div>
            <p className="text-[12px] text-[var(--text-muted)]">
              Structure: Problem Context &rarr; Governing Trade-Off &rarr; Tool &amp; Hand Verification &rarr; Quantified Result.
            </p>
            <textarea
              rows={3}
              value={currentPitchNotes}
              onChange={(e) => setPitchNotes(e.target.value)}
              placeholder="Draft your 3-minute engineering project explanation for interviews..."
              className="w-full p-3 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
            <button
              type="button"
              onClick={() =>
                void onUpdatePlacement({
                  action: 'save_pitch',
                  notes: currentPitchNotes,
                })
              }
              className="px-3.5 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
            >
              Save Project Pitch
            </button>
          </div>
        </section>
      </div>

      {/* 3. Resume Skill Mapping */}
      <section className="m-surface rounded-3xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <FileCheck2 className="w-4 h-4 text-[var(--accent-olive-strong)]" />
          <h4 className="font-display text-[16.5px] font-semibold">
            Resume Skill &amp; Portfolio Mapping Checklist ({checkedKeywords.size}/{prep.resumeKeywords.length})
          </h4>
        </div>
        <p className="text-[12.5px] text-[var(--text-muted)]">
          Check off only the competencies you can actively defend with a project bullet or verified exercise.
        </p>
        <div className="flex flex-wrap gap-2">
          {prep.resumeKeywords.map((kw) => {
            const checked = checkedKeywords.has(kw);
            return (
              <button
                key={kw}
                type="button"
                onClick={() =>
                  void onUpdatePlacement({ action: 'toggle_resume_keyword', keyword: kw })
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium border cursor-pointer ${
                  checked
                    ? 'bg-[var(--status-success-bg)] border-[var(--status-success)]/40 text-[var(--status-success)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {checked && <Check className="w-3.5 h-3.5" />}
                <span>{kw}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
