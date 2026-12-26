import React from 'react';
import { AlertCircle, CheckCircle2, Layers, ShieldCheck } from 'lucide-react';
import { IndustryJobRoleProfile, IndustryRoleProgression, SkillPriority } from '../../types/meridian';

interface IndustrySkillMapperProps {
  roleProfile: IndustryJobRoleProfile;
  progression: IndustryRoleProgression | null;
}

const PRIORITY_BADGE: Record<SkillPriority, { label: string; cls: string }> = {
  essential: {
    label: 'Essential',
    cls: 'bg-[var(--status-error-bg)] text-[var(--status-error)] border border-[var(--status-error)]/25',
  },
  recommended: {
    label: 'Recommended',
    cls: 'bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] border border-[var(--accent-olive)]/25',
  },
  optional: {
    label: 'Optional',
    cls: 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)] border border-[var(--border-subtle)]',
  },
};

export const IndustrySkillMapper: React.FC<IndustrySkillMapperProps> = ({
  roleProfile,
  progression,
}) => {
  const gaps = progression?.skillGapAnalysis || [];

  return (
    <div className="space-y-6">
      <div className="m-surface rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
              IndustrySkillMapper · Role Competency Matrix
            </div>
            <h3 className="font-display text-[20px] font-semibold mt-0.5">
              Required Skill Set for {roleProfile.roleTitle}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
            <span className={`px-2.5 py-0.5 rounded-full font-medium ${PRIORITY_BADGE.essential.cls}`}>
              Essential (Hiring Must-Have)
            </span>
            <span className={`px-2.5 py-0.5 rounded-full font-medium ${PRIORITY_BADGE.recommended.cls}`}>
              Recommended
            </span>
            <span className={`px-2.5 py-0.5 rounded-full font-medium ${PRIORITY_BADGE.optional.cls}`}>
              Optional / Differentiator
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roleProfile.skillCategories.map((cat) => (
            <div
              key={cat.categoryName}
              className="rounded-2xl bg-[var(--bg-canvas)]/65 border border-[var(--border-subtle)] p-4 space-y-3"
            >
              <div className="flex items-center gap-2 font-display text-[14.5px] font-semibold text-[var(--text-primary)]">
                <Layers className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                <span>{cat.categoryName}</span>
              </div>
              <div className="space-y-2">
                {cat.skills.map((sk) => {
                  const badge = PRIORITY_BADGE[sk.priority] || PRIORITY_BADGE.recommended;
                  return (
                    <div
                      key={sk.name}
                      className="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-[var(--text-primary)]">
                          {sk.name}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">{sk.level}</div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0 ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Essential Skill Gap Diagnostics */}
      {gaps.length > 0 && (
        <div className="m-surface rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[var(--accent-olive-strong)]" />
            <div>
              <h4 className="font-display text-[16px] font-semibold">
                Essential Skill Gap Check Against Your Profile &amp; Mastery Evidence
              </h4>
              <p className="text-[12.5px] text-[var(--text-muted)]">
                Skills close only when evidenced in your skill profile or verified topic mastery.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {gaps.map((g) => {
              const covered = g.status.startsWith('Covered');
              return (
                <div
                  key={g.skillName}
                  className={`p-3.5 rounded-2xl border flex items-start gap-2.5 ${
                    covered
                      ? 'bg-[var(--status-success-bg)]/50 border-[var(--status-success)]/30'
                      : 'bg-[var(--status-warning-bg)]/50 border-[var(--status-warning)]/30'
                  }`}
                >
                  {covered ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[var(--status-warning)] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-[13px] font-medium text-[var(--text-primary)]">
                      {g.skillName}
                    </div>
                    <div className="text-[11px] font-semibold mt-0.5 text-[var(--text-secondary)]">
                      {g.status}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
