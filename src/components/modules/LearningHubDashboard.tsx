import React, { useEffect, useState } from 'react';
import { Bookmark, BookOpen, CheckCircle2, ExternalLink, Search } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { LearningResource } from '../../types/meridian';
import {
  EditorialBanner,
  MetricTile,
  ModuleSkeleton,
  ProgressBar,
  StateBanner,
  SubNavTabs,
} from '../ui/Primitives';

export const LearningHubDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'Book' | 'Course' | 'Documentation' | 'saved'>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    meridianApi
      .getLearning()
      .then((res) => {
        if (!mounted) return;
        setResources(res.resources);
        if (res.resources.length) setSelectedId(res.resources[0].id);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) return <ModuleSkeleton />;

  const filtered = resources.filter((item) => {
    const matchesTab =
      activeTab === 'all'
        ? true
        : activeTab === 'saved'
          ? item.saved
          : item.type === activeTab;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.track.toLowerCase().includes(q) ||
      item.authorOrSource.toLowerCase().includes(q);
    return matchesTab && matchesQuery;
  });

  const selected = resources.find((r) => r.id === selectedId) ?? resources[0] ?? null;

  const toggleSave = async (item: LearningResource) => {
    const nextSaved = !item.saved;
    setResources((prev) =>
      prev.map((r) => (r.id === item.id ? { ...r, saved: nextSaved } : r))
    );
    await meridianApi.updateLearningItem(item.id, { saved: nextSaved });
  };

  const advanceProgress = async (item: LearningResource) => {
    const nextProgress = Math.min(100, item.progress + 20);
    setResources((prev) =>
      prev.map((r) => (r.id === item.id ? { ...r, progress: nextProgress, saved: true } : r))
    );
    await meridianApi.updateLearningItem(item.id, { progress: nextProgress, saved: true });
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <EditorialBanner
        imageSrc="/images/learning-library.jpg"
        imageAlt="Sunlit architectural university library reading hall with engineering monographs"
        visualKind="learning"
        eyebrow="Learning Resource Hub"
        badge="Verified Reference Library"
        title="Credible documentation, university lectures, and canonical engineering texts."
        description="Every reference is sourced from verified official documentation, universities (MIT OCW, Stanford, NPTEL), and established engineering literature—with progress saved to your account."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile label="Verified References" value={resources.length} hint="Across all engineering domains" />
        <MetricTile
          label="Saved by You"
          value={resources.filter((r) => r.saved).length}
          tone="olive"
        />
        <MetricTile
          label="In Progress"
          value={resources.filter((r) => r.progress > 0 && r.progress < 100).length}
        />
        <MetricTile
          label="Completed"
          value={resources.filter((r) => r.progress === 100).length}
          tone="olive"
        />
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <SubNavTabs
          tabs={[
            { id: 'all', label: 'All Resources', count: resources.length },
            { id: 'Documentation', label: 'Docs' },
            { id: 'Course', label: 'Courses' },
            { id: 'Book', label: 'Books' },
            { id: 'saved', label: 'Saved', count: resources.filter((r) => r.saved).length },
          ]}
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as typeof activeTab)}
        />

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by title, domain, provider..."
            className="w-full pl-10 pr-4 py-2 rounded-xl text-[13px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <StateBanner
          type="empty"
          title="No matching resources"
          message="Try clearing your search filter or viewing all verified engineering references."
          actionLabel="Reset Filters"
          onAction={() => {
            setQuery('');
            setActiveTab('all');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            {filtered.map((item) => {
              const isSel = selected?.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`m-surface rounded-2xl p-5 cursor-pointer space-y-3 ${
                    isSel ? 'border-[var(--accent-olive)]' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                        {item.type} · {item.track}
                      </span>
                      <h4 className="font-display text-[16px] font-semibold mt-0.5">
                        {item.title}
                      </h4>
                      <div className="text-[12px] text-[var(--text-muted)]">
                        {item.authorOrSource}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleSave(item);
                      }}
                      className={`p-2 rounded-xl border cursor-pointer ${
                        item.saved
                          ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)]/40 text-[var(--accent-olive-strong)]'
                          : 'bg-[var(--bg-surface-muted)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                      }`}
                      aria-label="Save resource"
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11.5px] text-[var(--text-muted)]">
                      <span>Your Progress</span>
                      <span className="tabular-nums">{item.progress}%</span>
                    </div>
                    <ProgressBar value={item.progress} />
                  </div>
                </div>
              );
            })}
          </div>

          {selected && (
            <div className="lg:col-span-5 m-surface rounded-3xl p-6 space-y-5 sticky top-24">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
                <BookOpen className="w-4 h-4" />
                <span>{selected.type}</span>
              </div>
              <h3 className="font-display text-[20px] font-semibold">{selected.title}</h3>
              <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
                {selected.summary}
              </p>
              <div className="flex flex-wrap gap-2.5 pt-2">
                <a
                  href={selected.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                >
                  Open Official Resource
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => void advanceProgress(selected)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                  Log +20% Progress ({selected.progress}%)
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
