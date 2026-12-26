import React from 'react';
import { Building2, Check, CheckCircle2, Info, Wrench } from 'lucide-react';
import { IndustryJobRoleProfile, IndustryRoleProgression, IndustryToolSpec } from '../../types/meridian';

interface ToolLearningWorkspaceProps {
  roleProfile: IndustryJobRoleProfile;
  progression: IndustryRoleProgression | null;
  onToggleToolExercise: (toolName: string, exerciseIndex: number) => Promise<void>;
  onToggleToolProject: (toolName: string) => Promise<void>;
}

const LICENSE_BADGE: Record<IndustryToolSpec['licenseType'], string> = {
  'Free / Open Source': 'bg-[var(--status-success-bg)] text-[var(--status-success)]',
  'Educational / Student License Available': 'bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]',
  'Freemium': 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  'Commercial (Paid)': 'bg-[var(--status-error-bg)] text-[var(--status-error)]',
};

export const ToolLearningWorkspace: React.FC<ToolLearningWorkspaceProps> = ({
  roleProfile,
  progression,
  onToggleToolExercise,
  onToggleToolProject,
}) => {
  const toolProgMap = progression?.toolProgress || {};

  return (
    <div className="space-y-5">
      <div className="m-surface rounded-2xl p-4 flex items-start gap-2.5 text-[12.5px] text-[var(--text-secondary)]">
        <Info className="w-4 h-4 text-[var(--accent-olive-strong)] shrink-0 mt-0.5" />
        <span>
          <strong>Transparent Licensing Policy:</strong> Commercial tools (e.g., ETABS, SolidWorks, ETAP, Cadence, Aspen Plus) are clearly labeled Paid/Commercial or Educational-Only—never falsely promised as free. Open-source alternatives (e.g., OpenFOAM, DWSIM, Verilator, KiCad) are highlighted alongside them.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5">
        {roleProfile.tools.map((tool) => {
          const prog = toolProgMap[tool.name];
          const doneEx = new Set(prog?.exercisesDone || []);
          const projectDone = Boolean(prog?.projectCompleted);

          return (
            <section key={tool.name} className="m-surface rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
                      <Wrench className="w-3.5 h-3.5" />
                      {tool.category}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        LICENSE_BADGE[tool.licenseType]
                      }`}
                    >
                      {tool.licenseType}
                    </span>
                  </div>
                  <h3 className="font-display text-[20px] font-semibold text-[var(--text-primary)]">
                    {tool.name}
                  </h3>
                  <p className="text-[12px] text-[var(--text-muted)]">{tool.licenseNote}</p>
                </div>

                <button
                  type="button"
                  onClick={() => void onToggleToolProject(tool.name)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-medium cursor-pointer ${
                    projectDone
                      ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                      : 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{projectDone ? 'Tool Project Completed ✓' : 'Mark Tool Project Complete'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1.5">
                  <div className="text-[12px] font-semibold text-[var(--text-primary)]">
                    What It Is Used For
                  </div>
                  <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                    {tool.whatItIsUsedFor}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                    <Building2 className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
                    <span>Where Companies Use It</span>
                  </div>
                  <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                    {tool.whereCompaniesUseIt}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Learning Prerequisites
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {tool.prerequisites.map((pre) => (
                      <span
                        key={pre}
                        className="px-2.5 py-1 rounded-lg text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      >
                        {pre}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Recommended Practical Tutorials
                  </div>
                  <ul className="text-[12.5px] text-[var(--text-secondary)] space-y-1">
                    {tool.tutorials.map((tut, i) => (
                      <li key={i}>• {tut}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Guided Tool Exercises */}
              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                  Guided Hands-On Exercises ({doneEx.size}/{tool.guidedExercises.length})
                </div>
                <div className="space-y-1.5">
                  {tool.guidedExercises.map((ex, idx) => {
                    const done = doneEx.has(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => void onToggleToolExercise(tool.name, idx)}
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
                        <span className={done ? 'line-through opacity-80' : ''}>{ex}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[var(--accent-olive-soft)]/70 border border-[var(--accent-olive)]/30">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                  Realistic Tool Capstone Project
                </div>
                <p className="text-[13.5px] font-medium text-[var(--text-primary)] mt-0.5">
                  {tool.realisticToolProject}
                </p>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
