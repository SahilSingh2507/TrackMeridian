import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { ModuleId, SessionContext, WorkspaceSummary } from '../../types/meridian';
import { NAV_ITEMS } from '../layout/AppShell';
import { meridianApi } from '../../services/api';
import { FeatureVisualKind, FeatureVisualMotion } from '../ui/FeatureVisualMotion';

interface HomeOverviewProps {
  session: SessionContext;
  onSelectModule: (id: ModuleId) => void;
  onReplayLaunch: () => void;
}

const MODULE_VISUALS: Partial<Record<ModuleId, { src: string; kind: FeatureVisualKind }>> = {
  roadmap: { src: '/images/career-journey.jpg', kind: 'roadmap' },
  skills: { src: '/images/skill-intelligence.jpg', kind: 'skills' },
  learning: { src: '/images/learning-library.jpg', kind: 'learning' },
  practice: { src: '/images/practice-arena-redesigned.jpg', kind: 'practice' },
  interview: { src: '/images/ai-interview-studio-hero.jpg', kind: 'interview' },
  projects: { src: '/images/project-lab.jpg', kind: 'projects' },
  placements: { src: '/images/workplace-hub.jpg', kind: 'placements' },
  passport: { src: '/images/passport-crest.jpg', kind: 'passport' },
  connect: { src: '/images/connect-network.jpg', kind: 'connect' },
  developers: { src: '/images/developer-workspace.jpg', kind: 'developers' },
};

const CUSTOM_CARD_VISUALS: Partial<Record<ModuleId, string>> = {
  skills: '/images/skill-intelligence.gif',
  learning: '/images/learning-hub.gif',
  interview: '/images/ai-interview-studio-hero.jpg',
  projects: '/images/project-intelligence-lab.gif',
  placements: '/images/placement-hub.gif',
  passport: '/images/career-passport-hero.jpg',
  connect: '/images/meridian-connect-hero.jpg',
};

export const HomeOverview: React.FC<HomeOverviewProps> = ({
  session,
  onSelectModule,
  onReplayLaunch,
}) => {
  const [summary, setSummary] = useState<WorkspaceSummary | null>(null);
  const [selectingId, setSelectingId] = useState<ModuleId | null>(null);

  useEffect(() => {
    let mounted = true;
    meridianApi
      .getWorkspaceSummary()
      .then((res) => {
        if (mounted) setSummary(res);
      })
      .catch(() => {
        // fallback empty summary
      });
    return () => {
      mounted = false;
    };
  }, []);

  const userRole = session.user?.role || 'student';
  const workspaces = NAV_ITEMS.filter(
    (item) => item.id !== 'home' && (!item.roles || item.roles.includes(userRole))
  );

  const firstName =
    (session.developerProfile?.fullName || session.profile?.fullName || 'there').split(' ')[0];
  const academicBadge =
    session.academic?.institutionName ||
    session.academic?.department ||
    (session.user?.isSrmVerified ? 'SRM Verified Member' : 'MERIDIAN Workspace');
  const headline =
    session.profile?.headline ||
    [session.academic?.degree, session.academic?.branch].filter(Boolean).join(' · ') ||
    'Set your career path in Career Roadmap to begin.';

  const handleCardSelect = (id: ModuleId) => {
    if (selectingId) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      onSelectModule(id);
      return;
    }
    setSelectingId(id);
    window.setTimeout(() => {
      onSelectModule(id);
    }, 150);
  };

  return (
    <div className="space-y-8 animate-fade-up">
      <section className="m-surface rounded-3xl p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] text-[11.5px] font-semibold uppercase tracking-[0.14em]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{academicBadge}</span>
          </div>
          <h2 className="font-display text-[28px] sm:text-[34px] font-semibold leading-tight text-[var(--text-primary)]">
            Welcome, {firstName}. Your TrackMeridian studio is connected and ready.
          </h2>
          <p className="text-[15px] leading-relaxed text-[var(--text-secondary)] max-w-2xl">
            Every milestone, skill assessment, project build, and career roadmap below reflects your own saved progress—never fabricated templates.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onSelectModule('roadmap')}
              className="px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity cursor-pointer"
            >
              {summary?.roadmapsCount ? 'Open Career Roadmap' : 'Build Your Career Roadmap'}
            </button>
            <button
              type="button"
              onClick={onReplayLaunch}
              className="px-4 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              Replay Launch Experience
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl p-4 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]">
            <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Readiness Index
            </div>
            <div className="mt-1 font-display text-[30px] font-semibold tabular-nums">
              {summary ? `${summary.readinessIndex}%` : '—'}
            </div>
            <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
              {summary?.roadmapsCount
                ? `${summary.completedMilestones}/${summary.totalMilestones} milestones`
                : 'No roadmap created yet'}
            </div>
          </div>
          <div className="rounded-2xl p-4 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]">
            <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Saved Roadmaps
            </div>
            <div className="mt-1 font-display text-[30px] font-semibold tabular-nums">
              {summary ? summary.roadmapsCount : 0}
            </div>
            <div className="text-[12px] text-[var(--text-muted)] mt-0.5 truncate">
              {summary?.primaryRoadmapTitle || 'Choose a career path'}
            </div>
          </div>
          <FeatureVisualMotion
            kind="roadmap"
            variant="dashboard"
            imageSrc="/images/career-journey.jpg"
            imageAlt="Career Roadmap cartoon journey preview"
            priority
            className="col-span-2 rounded-2xl border border-[var(--border-subtle)] h-36"
          >
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[var(--bg-canvas)]/92 via-[var(--bg-canvas)]/45 to-transparent flex items-end justify-between px-3.5 py-2 gap-2">
              <span className="text-[12px] font-medium text-[var(--text-primary)] truncate">
                {headline}
              </span>
            </div>
          </FeatureVisualMotion>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h3 className="font-display text-[18px] font-semibold text-[#F4F7FF] drop-shadow-sm">
            Dedicated Feature Dashboards
          </h3>
          <span className="text-[12.5px] text-[#B8CBE8]">
            Select a module to open its tailored workspace
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {workspaces.map((ws) => {
            const Icon = ws.icon;
            const visual = MODULE_VISUALS[ws.id];
            const isSelecting = selectingId === ws.id;
            return (
              <button
                key={ws.id}
                type="button"
                onClick={() => handleCardSelect(ws.id)}
                className={`m-surface m-surface-interactive rounded-2xl overflow-hidden text-left flex flex-col cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-olive)] ${
                  isSelecting ? 'm-card-selecting' : ''
                }`}
              >
                {ws.id === 'practice' || ws.id === 'interview' ? (
                  <div
                    className={`h-40 w-full flex items-center justify-center overflow-hidden ${
                      ws.id === 'interview' ? 'bg-[#141517]' : 'bg-[#1C1E1A]'
                    }`}
                  >
                    <img
                      src={
                        ws.id === 'interview'
                          ? '/images/ai-interview-studio-hero.jpg'
                          : '/images/practice-arena-redesigned.jpg'
                      }
                      alt={ws.label}
                      className="w-full h-full object-cover block transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                    />
                  </div>
                ) : CUSTOM_CARD_VISUALS[ws.id] ? (
                  <div className="h-40 w-full bg-[var(--bg-surface-muted)] flex items-center justify-center overflow-hidden">
                    <img
                      src={CUSTOM_CARD_VISUALS[ws.id]}
                      alt={ws.label}
                      className="w-full h-full object-contain block transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                    />
                  </div>
                ) : visual ? (
                  <FeatureVisualMotion
                    kind={visual.kind}
                    variant="card"
                    imageSrc={visual.src}
                    imageAlt={ws.label}
                    className="h-40 w-full"
                  />
                ) : (
                  <div className="h-32 w-full bg-[var(--bg-surface-muted)] px-5 flex items-center justify-between border-b border-[var(--border-subtle)]">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
                      {ws.group}
                    </span>
                    <div className="w-11 h-11 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center">
                      <Icon className="w-5 h-5 text-[var(--accent-olive-strong)]" />
                    </div>
                  </div>
                )}

                <div className="p-5 flex-1 flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                      <h4 className="font-display text-[15.5px] font-semibold text-[var(--text-primary)]">
                        {ws.label}
                      </h4>
                    </div>
                    <p className="text-[13px] text-[var(--text-muted)]">{ws.shortDesc}</p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors shrink-0 mt-1" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
