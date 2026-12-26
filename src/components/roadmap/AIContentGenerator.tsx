import React, { useState } from 'react';
import { Loader2, Sparkles, Wand2 } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { AIGeneratedStudyContent } from '../../types/meridian';

interface AIContentGeneratorProps {
  roleId: string;
  roleTitle: string;
  topicTitle: string;
  defaultToolName?: string;
}

export const AIContentGenerator: React.FC<AIContentGeneratorProps> = ({
  roleId,
  roleTitle,
  topicTitle,
  defaultToolName,
}) => {
  const [mode, setMode] = useState<'deep_dive_note' | 'custom_numerical' | 'interview_drill' | 'tool_exercise'>('deep_dive_note');
  const [customPrompt, setCustomPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AIGeneratedStudyContent | null>(null);
  const [error, setError] = useState('');

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await meridianApi.generateAIStudyContent({
        mode,
        roleId,
        topicTitle,
        customPrompt,
        toolName: defaultToolName,
      });
      setResult(res.generated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate study note.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="m-surface rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AIContentGenerator · Topic Synthesis Studio</span>
          </div>
          <h4 className="font-display text-[17px] font-semibold text-[var(--text-primary)]">
            Generate Custom Study Expansion for {roleTitle}
          </h4>
        </div>
      </div>

      <form onSubmit={handleGenerate} className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'deep_dive_note', label: 'Margin & Failure Deep-Dive' },
            { id: 'custom_numerical', label: 'Extra Numerical Drill' },
            { id: 'interview_drill', label: 'Senior Interview Drill' },
            { id: 'tool_exercise', label: 'Tool Verification Lab' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id as typeof mode)}
              className={`px-3 py-1.5 rounded-xl text-[12px] font-medium border cursor-pointer transition-colors ${
                mode === m.id
                  ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder={`Optional focus e.g. worst-case corner, IS code check, or ${topicTitle} edge case...`}
            className="flex-1 px-3.5 py-2.5 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--accent-olive)] text-[#FCFBF8] hover:opacity-90 disabled:opacity-60 cursor-pointer shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
            <span>{loading ? 'Synthesizing...' : 'Generate Study Pack'}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3 rounded-xl bg-[var(--status-error-bg)] text-[var(--status-error)] text-[12.5px]">
          {error}
        </div>
      )}

      {result && (
        <div className="rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h5 className="font-display text-[15px] font-semibold text-[var(--text-primary)]">
              {result.title}
            </h5>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
              {result.providerLabel}
            </span>
          </div>
          {result.sections.map((sec, idx) => (
            <div key={idx} className="space-y-1">
              <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                {sec.heading}
              </div>
              <p className="text-[13px] whitespace-pre-line leading-relaxed text-[var(--text-secondary)]">
                {sec.body}
              </p>
            </div>
          ))}
          <div className="text-[11.5px] text-[var(--text-muted)] border-t border-[var(--border-subtle)] pt-2">
            {result.disclaimer}
          </div>
        </div>
      )}
    </div>
  );
};
