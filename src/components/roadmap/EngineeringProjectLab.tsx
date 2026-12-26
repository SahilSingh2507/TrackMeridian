import React, { useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  ClipboardList,
  FolderGit2,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import { IndustryJobRoleProfile, IndustryRoleProgression } from '../../types/meridian';

interface EngineeringProjectLabProps {
  roleProfile: IndustryJobRoleProfile;
  progression: IndustryRoleProgression | null;
  onUpdateProject: (payload: {
    projectId: string;
    action: 'toggle_step' | 'toggle_deliverable' | 'save_notes' | 'sync_to_project_lab';
    index?: number;
    reflectionNotes?: string;
  }) => Promise<void>;
}

export const EngineeringProjectLab: React.FC<EngineeringProjectLabProps> = ({
  roleProfile,
  progression,
  onUpdateProject,
}) => {
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [syncMsg, setSyncMsg] = useState<string>('');
  const projProgMap = progression?.projectProgress || {};

  return (
    <div className="space-y-6">
      {syncMsg && (
        <div className="p-3.5 rounded-2xl bg-[var(--status-success-bg)] text-[var(--status-success)] text-[13px] font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{syncMsg}</span>
        </div>
      )}

      {roleProfile.projects.map((proj) => {
        const prog = projProgMap[proj.id];
        const doneSteps = new Set(prog?.completedSteps || []);
        const doneDeliv = new Set(prog?.deliverablesChecked || []);
        const noteText =
          notesDraft[proj.id] !== undefined ? notesDraft[proj.id] : prog?.reflectionNotes || '';

        return (
          <section key={proj.id} className="m-surface rounded-3xl p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
                    <FolderGit2 className="w-3.5 h-3.5" />
                    Domain-Native Industry Project
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-surface-muted)] capitalize">
                    Status: {(prog?.status || 'not_started').replace(/_/g, ' ')}
                  </span>
                </div>
                <h3 className="font-display text-[21px] font-semibold text-[var(--text-primary)]">
                  {proj.title}
                </h3>
                <p className="text-[13px] text-[var(--text-secondary)]">{proj.industryContext}</p>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await onUpdateProject({
                    projectId: proj.id,
                    action: 'sync_to_project_lab',
                  });
                  setSyncMsg(`Synced "${proj.title}" to your MERIDIAN Project Intelligence Lab & Career Passport.`);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 cursor-pointer shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {prog?.linkedUserProjectId ? 'Update Project Lab Sync ✓' : 'Sync to MERIDIAN Project Lab'}
                </span>
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1.5">
              <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                Problem Statement
              </div>
              <p className="text-[13.5px] text-[var(--text-primary)] leading-relaxed">
                {proj.problemStatement}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Required Technical Knowledge
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {proj.requiredKnowledge.map((rk) => (
                    <span
                      key={rk}
                      className="px-2.5 py-1 rounded-lg text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                    >
                      {rk}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Tools &amp; Software Ecosystem
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {proj.toolsAndSoftware.map((ts) => (
                    <span
                      key={ts}
                      className="px-2.5 py-1 rounded-lg text-[12px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]"
                    >
                      {ts}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Design / Implementation Steps & Deliverables */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[13.5px] font-semibold">
                  <ClipboardList className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                  <span>
                    Design &amp; Implementation Steps ({doneSteps.size}/{proj.steps.length})
                  </span>
                </div>
                <div className="space-y-2">
                  {proj.steps.map((st, idx) => {
                    const done = doneSteps.has(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          void onUpdateProject({
                            projectId: proj.id,
                            action: 'toggle_step',
                            index: idx,
                          })
                        }
                        className={`w-full text-left flex items-start gap-2.5 p-3 rounded-xl border text-[12.5px] cursor-pointer ${
                          done
                            ? 'bg-[var(--status-success-bg)]/55 border-[var(--status-success)]/30'
                            : 'bg-[var(--bg-canvas)]/70 border-[var(--border-subtle)] hover:border-[var(--accent-olive)]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                            done
                              ? 'bg-[var(--status-success)] border-[var(--status-success)] text-white'
                              : 'border-[var(--border-strong)]'
                          }`}
                        >
                          {done && <Check className="w-3 h-3" />}
                        </span>
                        <span>
                          <strong>Step {idx + 1}:</strong> {st}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="space-y-2">
                  <div className="text-[13.5px] font-semibold">
                    Expected Deliverables ({doneDeliv.size}/{proj.deliverables.length})
                  </div>
                  <div className="space-y-1.5">
                    {proj.deliverables.map((deliv, idx) => {
                      const done = doneDeliv.has(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            void onUpdateProject({
                              projectId: proj.id,
                              action: 'toggle_deliverable',
                              index: idx,
                            })
                          }
                          className={`w-full text-left flex items-start gap-2 p-2.5 rounded-xl border text-[12.5px] cursor-pointer ${
                            done
                              ? 'bg-[var(--status-success-bg)]/55 border-[var(--status-success)]/30'
                              : 'bg-[var(--bg-canvas)]/70 border-[var(--border-subtle)]'
                          }`}
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                              done
                                ? 'bg-[var(--status-success)] border-[var(--status-success)] text-white'
                                : 'border-[var(--border-strong)]'
                            }`}
                          >
                            {done && <Check className="w-3 h-3" />}
                          </span>
                          <span>{deliv}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold">
                    <Award className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
                    <span>Evaluation Criteria &amp; Portfolio Guidance</span>
                  </div>
                  <ul className="text-[12px] text-[var(--text-secondary)] space-y-1">
                    {proj.evaluationCriteria.map((ec, i) => (
                      <li key={i}>✓ {ec}</li>
                    ))}
                  </ul>
                  <p className="text-[12px] text-[var(--text-primary)] pt-1 border-t border-[var(--border-subtle)]">
                    <strong>Portfolio Tip:</strong> {proj.portfolioGuidance}
                  </p>
                </div>
              </div>
            </div>

            {/* Potential Interview Questions & Engineering Reflection */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
              <div className="p-4 rounded-2xl bg-[var(--bg-canvas)]/65 border border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold">
                  <HelpCircle className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                  <span>Potential Project Interview Questions</span>
                </div>
                <ul className="space-y-1.5 text-[12.5px] text-[var(--text-secondary)]">
                  {proj.interviewQuestions.map((iq, idx) => (
                    <li key={idx}>• {iq}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <label className="block text-[12.5px] font-semibold text-[var(--text-primary)]">
                  Your Engineering Calculation / Verification Notes
                </label>
                <textarea
                  rows={3}
                  value={noteText}
                  onChange={(e) =>
                    setNotesDraft((prev) => ({ ...prev, [proj.id]: e.target.value }))
                  }
                  placeholder="Record hand-check numbers, tool results, or design trade-offs..."
                  className="w-full p-3 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                />
                <button
                  type="button"
                  onClick={() =>
                    void onUpdateProject({
                      projectId: proj.id,
                      action: 'save_notes',
                      reflectionNotes: noteText,
                    })
                  }
                  className="px-3.5 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--accent-olive)] cursor-pointer"
                >
                  Save Project Notes
                </button>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
};
