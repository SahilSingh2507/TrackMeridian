import React from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  Lock,
  PenTool,
} from 'lucide-react';
import { IndustryJobRoleProfile, IndustryRoleProgression } from '../../types/meridian';

interface SkillRoadmapProps {
  roleProfile: IndustryJobRoleProfile;
  progression: IndustryRoleProgression | null;
  activeTopicId: string;
  onOpenTopicNotes: (topicId: string) => void;
  onToggleExercise: (topicId: string, exerciseIndex: number) => Promise<void>;
}

const MASTERY_BADGE: Record<string, { label: string; cls: string }> = {
  not_started: {
    label: 'Not Started',
    cls: 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]',
  },
  in_progress: {
    label: 'In Progress',
    cls: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  },
  practiced: {
    label: 'Practiced (Pass Quiz >=70% to Master)',
    cls: 'bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]',
  },
  mastered: {
    label: 'Mastered ✓',
    cls: 'bg-[var(--status-success-bg)] text-[var(--status-success)]',
  },
};

export const SkillRoadmap: React.FC<SkillRoadmapProps> = ({
  roleProfile,
  progression,
  activeTopicId,
  onOpenTopicNotes,
  onToggleExercise,
}) => {
  const topicProgMap = progression?.topicProgress || {};

  return (
    <div className="space-y-5">
      <div className="m-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
        <div className="flex items-center gap-2 text-[var(--text-secondary)]">
          <Lock className="w-4 h-4 text-[var(--accent-olive-strong)]" />
          <span>
            <strong>Anti-Fake-Mastery Rule:</strong> Opening a topic never marks it mastered. Mastery requires studying the Handwritten Notes + completing &ge;1 Practical Exercise + passing the Topic Quiz (&ge;70%).
          </span>
        </div>
      </div>

      {roleProfile.modules.map((mod) => (
        <section key={mod.id} className="m-surface rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
                Learning Module 0{mod.order}
              </span>
              <h3 className="font-display text-[19px] font-semibold text-[var(--text-primary)] mt-0.5">
                {mod.title}
              </h3>
              <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">{mod.description}</p>
            </div>
            <span className="px-3 py-1 rounded-full text-[11.5px] font-medium bg-[var(--bg-surface-muted)]">
              {mod.topics.length} Topic{mod.topics.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="space-y-4">
            {mod.topics.map((topic) => {
              const prog = topicProgMap[topic.id];
              const status = prog?.masteryStatus || 'not_started';
              const badge = MASTERY_BADGE[status] || MASTERY_BADGE.not_started;
              const isSelected = topic.id === activeTopicId;
              const completedEx = new Set(prog?.exercisesCompleted || []);

              return (
                <div
                  key={topic.id}
                  className={`rounded-2xl border p-5 space-y-4 transition-all ${
                    isSelected
                      ? 'bg-[var(--bg-surface-muted)] border-[var(--accent-olive)]'
                      : 'bg-[var(--bg-canvas)]/60 border-[var(--border-subtle)]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="text-[11.5px] text-[var(--text-muted)] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {topic.estimatedMinutes} min
                        </span>
                        <span className="text-[11.5px] text-[var(--text-muted)]">
                          {topic.difficulty}
                        </span>
                      </div>
                      <h4 className="font-display text-[16.5px] font-semibold text-[var(--text-primary)]">
                        {topic.title}
                      </h4>
                      {topic.prerequisites.length > 0 && (
                        <div className="text-[12px] text-[var(--text-muted)]">
                          Prerequisites: {topic.prerequisites.join(' · ')}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenTopicNotes(topic.id)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 cursor-pointer shrink-0"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>Open Handwritten Notes &amp; Quiz</span>
                    </button>
                  </div>

                  {/* Practical Exercises Checklist */}
                  <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]">
                      <Layers className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
                      <span>Practical Exercises ({completedEx.size}/{topic.exercises.length} completed)</span>
                    </div>
                    <div className="space-y-1.5">
                      {topic.exercises.map((ex, idx) => {
                        const done = completedEx.has(idx);
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => void onToggleExercise(topic.id, idx)}
                            className={`w-full text-left flex items-start gap-2.5 p-2.5 rounded-xl border text-[12.5px] transition-colors cursor-pointer ${
                              done
                                ? 'bg-[var(--status-success-bg)]/55 border-[var(--status-success)]/30 text-[var(--text-primary)]'
                                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-olive)]'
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

                  {/* Evidence Summary */}
                  <div className="flex flex-wrap items-center gap-4 text-[11.5px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" />
                      Notes: {prog?.notesRead ? 'Studied ✓' : 'Pending'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Quiz Best: {prog?.bestQuizScore || 0}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
