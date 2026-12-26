import React, { useState } from 'react';
import { Briefcase, CheckCircle2, Sparkles, Target } from 'lucide-react';
import { IndustryJobRoleProfile } from '../../types/meridian';

interface JobRoleSelectorProps {
  roleProfile: IndustryJobRoleProfile;
  onSaveAsRoadmap?: (payload: {
    specializationId: string;
    targetRole: string;
    experienceLevel: 'Beginner' | 'Intermediate' | 'Advanced';
    weeklyHours: number;
  }) => Promise<void>;
}

export const JobRoleSelector: React.FC<JobRoleSelectorProps> = ({
  roleProfile,
  onSaveAsRoadmap,
}) => {
  const [experienceLevel, setExperienceLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [weeklyHours, setWeeklyHours] = useState<number>(12);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!onSaveAsRoadmap) return;
    setSaving(true);
    try {
      await onSaveAsRoadmap({
        specializationId: roleProfile.specializationId,
        targetRole: roleProfile.roleTitle,
        experienceLevel,
        weeklyHours,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="m-surface rounded-3xl p-6 sm:p-7 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
              {roleProfile.domainName} &rarr; {roleProfile.specializationName}
            </span>
            {roleProfile.isBenchmarkRole && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                Benchmark Industry Role
              </span>
            )}
          </div>
          <h2 className="font-display text-[24px] sm:text-[28px] font-semibold text-[var(--text-primary)]">
            {roleProfile.roleTitle}
          </h2>
          <p className="text-[14px] text-[var(--text-secondary)]">{roleProfile.headline}</p>
        </div>

        {onSaveAsRoadmap && (
          <div className="flex flex-wrap items-center gap-2 bg-[var(--bg-surface-muted)] p-2.5 rounded-2xl border border-[var(--border-subtle)]">
            <select
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value as typeof experienceLevel)}
              aria-label="Experience level"
              className="px-2.5 py-1.5 rounded-lg text-[12px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
            <input
              type="number"
              min={4}
              max={50}
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(Number(e.target.value) || 12)}
              aria-label="Weekly hours"
              className="w-16 px-2 py-1.5 rounded-lg text-[12px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
            />
            <span className="text-[11.5px] text-[var(--text-muted)]">hrs/wk</span>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save to My Roadmaps'}</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-2">
          <div className="flex items-center gap-2 font-display text-[14px] font-semibold">
            <Briefcase className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <span>What Companies Actually Expect</span>
          </div>
          <ul className="space-y-1.5 text-[12.5px] text-[var(--text-secondary)]">
            {roleProfile.companyExpectations.map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-olive)] shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-2">
          <div className="flex items-center gap-2 font-display text-[14px] font-semibold">
            <Target className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <span>Entry-Level vs Advanced Bar</span>
          </div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Entry-Level Bar
          </div>
          <ul className="space-y-1 text-[12.5px] text-[var(--text-secondary)]">
            {roleProfile.entryLevelExpectations.map((item, i) => (
              <li key={i}>• {item}</li>
            ))}
          </ul>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] pt-1">
            Advanced Differentiation
          </div>
          <ul className="space-y-1 text-[12.5px] text-[var(--text-secondary)]">
            {roleProfile.advancedSpecializationSkills.map((item, i) => (
              <li key={i}>• {item}</li>
            ))}
          </ul>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-2">
          <div className="font-display text-[14px] font-semibold">
            Technical Interview &amp; Standards Profile
          </div>
          <ul className="space-y-1.5 text-[12.5px] text-[var(--text-secondary)]">
            {roleProfile.commonInterviewRequirements.map((item, i) => (
              <li key={i}>• {item}</li>
            ))}
          </ul>
          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              Industry Standards &amp; Codes
            </div>
            <div className="flex flex-wrap gap-1.5">
              {roleProfile.industryStandards.map((std) => (
                <span
                  key={std}
                  className="px-2.5 py-0.5 rounded-full text-[11px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                >
                  {std}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
