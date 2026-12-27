import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Library,
  PenTool,
  Search,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  HandwrittenNoteData,
  IndustryCatalogRoleSummary,
  IndustryJobRoleProfile,
  IndustryResourceBundle,
  IndustryRoleProgression,
  LearningResource,
  SessionContext,
} from '../../types/meridian';
import {
  MetricTile,
  ModuleSkeleton,
  ProgressBar,
  StateBanner,
  SubNavTabs,
} from '../ui/Primitives';
import { IndustrySkillMapper } from '../roadmap/IndustrySkillMapper';
import { SkillRoadmap } from '../roadmap/SkillRoadmap';
import { HandwrittenNotesViewer } from '../roadmap/HandwrittenNotesViewer';
import { AIContentGenerator } from '../roadmap/AIContentGenerator';
import { IndustryResourceEngine } from '../roadmap/IndustryResourceEngine';
import { ToolLearningWorkspace } from '../roadmap/ToolLearningWorkspace';
import { EngineeringProjectLab } from '../roadmap/EngineeringProjectLab';
import { PlacementPreparation } from '../roadmap/PlacementPreparation';
import { JobReadinessTracker } from '../roadmap/JobReadinessTracker';

interface LearningHubDashboardProps {
  session?: SessionContext;
  selectedRoleId?: string;
  onSelectRoleId?: (roleId: string) => void;
}

type HubSection = 'role_studio' | 'reference_library';
type StudioTab =
  | 'skills'
  | 'modules'
  | 'notes'
  | 'resources'
  | 'tools'
  | 'projects'
  | 'placement'
  | 'readiness';

export const LearningHubDashboard: React.FC<LearningHubDashboardProps> = ({
  session,
  selectedRoleId: controlledRoleId,
  onSelectRoleId,
}) => {
  const [loading, setLoading] = useState(true);
  const [hubSection, setHubSection] = useState<HubSection>('role_studio');

  // Existing Verified Reference Library state (preserved)
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'Book' | 'Course' | 'Documentation' | 'saved'>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');

  // Relocated Role Learning Studio state
  const [availableRoles, setAvailableRoles] = useState<IndustryCatalogRoleSummary[]>([]);
  const [localRoleId, setLocalRoleId] = useState<string>('role-aiml-engineer');
  const activeRoleId = controlledRoleId || localRoleId;
  const setActiveRoleId = (id: string) => {
    setLocalRoleId(id);
    onSelectRoleId?.(id);
  };

  const [roleProfile, setRoleProfile] = useState<IndustryJobRoleProfile | null>(null);
  const [roleResources, setRoleResources] = useState<IndustryResourceBundle | null>(null);
  const [progression, setProgression] = useState<IndustryRoleProgression | null>(null);
  const [studioTab, setStudioTab] = useState<StudioTab>('skills');
  const [activeTopicId, setActiveTopicId] = useState<string>('');
  const [topicNotes, setTopicNotes] = useState<HandwrittenNoteData | null>(null);
  const [loadingRole, setLoadingRole] = useState<boolean>(false);
  const [loadingNotes, setLoadingNotes] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const [learnRes, catRes, rmRes] = await Promise.all([
          meridianApi.getLearning(),
          meridianApi.getIndustryCatalog(),
          meridianApi.getRoadmaps().catch(() => ({ roadmaps: [] })),
        ]);
        if (!mounted) return;

        setResources(learnRes.resources);
        if (learnRes.resources.length) setSelectedId(learnRes.resources[0].id);

        const flatRoles = catRes.domains.flatMap((d) => d.roles);
        setAvailableRoles(flatRoles);

        let initialRole = controlledRoleId || '';
        if (!initialRole) {
          const primarySpec = rmRes.roadmaps[0]?.specializationId;
          const dept = (session?.academic?.department || session?.academic?.branch || '').toLowerCase();
          initialRole = 'role-aiml-engineer';
          if (primarySpec) {
            const matched = flatRoles.find((r) => r.specializationId === primarySpec);
            if (matched) initialRole = matched.roleId;
          } else if (dept.includes('civil')) {
            initialRole = 'role-civil-structural';
          } else if (dept.includes('mech')) {
            initialRole = 'role-mech-design';
          } else if (dept.includes('electrical') || dept.includes('eee')) {
            initialRole = 'role-elec-power';
          } else if (dept.includes('electronics') || dept.includes('ece')) {
            initialRole = 'role-ece-vlsi';
          } else if (dept.includes('aero')) {
            initialRole = 'role-aerospace';
          } else if (dept.includes('chem')) {
            initialRole = 'role-chemical-process';
          }
        }

        setActiveRoleId(initialRole);
        const roleData = await meridianApi.getIndustryRoleProfile(initialRole);
        if (!mounted) return;
        setRoleProfile(roleData.roleProfile);
        setRoleResources(roleData.resources);
        setProgression(roleData.progression);
        const firstTopic = roleData.roleProfile.modules[0]?.topics[0]?.id || '';
        setActiveTopicId(firstTopic);
        if (firstTopic) {
          const notesRes = await meridianApi.getHandwrittenNotes(initialRole, firstTopic);
          if (mounted) setTopicNotes(notesRes.notes);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void init();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reload if controlledRoleId changed from Career Roadmap
  useEffect(() => {
    if (!controlledRoleId || (roleProfile && roleProfile.roleId === controlledRoleId)) return;
    let mounted = true;
    const syncRole = async () => {
      setLoadingRole(true);
      try {
        const data = await meridianApi.getIndustryRoleProfile(controlledRoleId);
        if (!mounted) return;
        setRoleProfile(data.roleProfile);
        setRoleResources(data.resources);
        setProgression(data.progression);
        const firstTopic = data.roleProfile.modules[0]?.topics[0]?.id || '';
        setActiveTopicId(firstTopic);
        if (firstTopic) {
          const notesRes = await meridianApi.getHandwrittenNotes(controlledRoleId, firstTopic);
          if (mounted) setTopicNotes(notesRes.notes);
        } else {
          setTopicNotes(null);
        }
      } finally {
        if (mounted) setLoadingRole(false);
      }
    };
    void syncRole();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlledRoleId]);

  const handleSelectRole = async (roleId: string) => {
    setActiveRoleId(roleId);
    setLoadingRole(true);
    try {
      const data = await meridianApi.getIndustryRoleProfile(roleId);
      setRoleProfile(data.roleProfile);
      setRoleResources(data.resources);
      setProgression(data.progression);
      const firstTopic = data.roleProfile.modules[0]?.topics[0]?.id || '';
      setActiveTopicId(firstTopic);
      if (firstTopic) {
        const notesRes = await meridianApi.getHandwrittenNotes(roleId, firstTopic);
        setTopicNotes(notesRes.notes);
      } else {
        setTopicNotes(null);
      }
    } finally {
      setLoadingRole(false);
    }
  };

  const handleOpenTopicNotes = async (topicId: string) => {
    if (!roleProfile) return;
    setActiveTopicId(topicId);
    setStudioTab('notes');
    setLoadingNotes(true);
    try {
      const notesRes = await meridianApi.getHandwrittenNotes(roleProfile.roleId, topicId);
      setTopicNotes(notesRes.notes);
    } finally {
      setLoadingNotes(false);
    }
  };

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

  const allRoleTopics = roleProfile ? roleProfile.modules.flatMap((m) => m.topics) : [];
  const activeTopicProg = activeTopicId ? progression?.topicProgress[activeTopicId] : undefined;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="m-surface rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
                Learning Resource Hub
              </span>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                Verified Reference Library
              </span>
            </div>
            <h2 className="font-display text-[24px] sm:text-[28px] font-semibold leading-tight text-[var(--text-primary)]">
              Credible documentation, university lectures, and canonical engineering texts.
            </h2>
            <p className="text-[14.5px] leading-relaxed text-[var(--text-secondary)] max-w-xl">
              Every reference is sourced from verified official documentation, universities (MIT OCW, Stanford, NPTEL), and established engineering literature—with progress saved to your account.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setHubSection('role_studio')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium border cursor-pointer transition-colors ${
                  hubSection === 'role_studio'
                    ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                    : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                }`}
              >
                <Briefcase className="w-4 h-4" />
                <span>Role Learning &amp; Readiness Studio</span>
              </button>
              <button
                type="button"
                onClick={() => setHubSection('reference_library')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium border cursor-pointer transition-colors ${
                  hubSection === 'reference_library'
                    ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                    : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                }`}
              >
                <Library className="w-4 h-4" />
                <span>Verified Reference Library ({resources.length})</span>
              </button>
            </div>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[210px] lg:min-h-[250px] bg-[var(--bg-surface-muted)] flex items-center justify-center overflow-hidden">
          <img
            src="/images/learning-hub.gif"
            alt="Animated MERIDIAN Learning Resource Hub illustration"
            loading="eager"
            className="w-full h-full object-contain block"
          />
        </div>
      </div>

      {/* ==================== RELOCATED 8-FEATURE ROLE LEARNING STUDIO ==================== */}
      {hubSection === 'role_studio' && (
        <div className="space-y-6">
          {/* Active Role Context Bar */}
          {roleProfile && (
            <div className="m-surface rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
                  Active Engineering Role · {roleProfile.domainName}
                </div>
                <div className="font-display text-[18px] font-semibold text-[var(--text-primary)]">
                  {roleProfile.roleTitle}
                </div>
              </div>
              {availableRoles.length > 0 && (
                <select
                  value={activeRoleId}
                  onChange={(e) => void handleSelectRole(e.target.value)}
                  aria-label="Switch active job role"
                  className="px-3.5 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] max-w-xs"
                >
                  {availableRoles.map((r) => (
                    <option key={r.roleId} value={r.roleId}>
                      {r.roleTitle} ({r.domainName})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {loadingRole || !roleProfile ? (
            <ModuleSkeleton />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SubNavTabs
                  tabs={[
                    { id: 'skills', label: 'Industry Skill Map' },
                    { id: 'modules', label: 'Modules & Exercises', count: allRoleTopics.length },
                    { id: 'notes', label: 'Handwritten Notes & AI' },
                    { id: 'resources', label: 'YouTube & Experts' },
                    { id: 'tools', label: 'Industry Tools Lab', count: roleProfile.tools.length },
                    { id: 'projects', label: 'Industry Projects', count: roleProfile.projects.length },
                    { id: 'placement', label: 'Placement Prep' },
                    {
                      id: 'readiness',
                      label: `Job Readiness (${progression?.overallReadiness ?? 0}%)`,
                    },
                  ]}
                  activeTab={studioTab}
                  onChange={(id) => setStudioTab(id as StudioTab)}
                />
              </div>

              {studioTab === 'skills' && (
                <IndustrySkillMapper roleProfile={roleProfile} progression={progression} />
              )}

              {studioTab === 'modules' && (
                <SkillRoadmap
                  roleProfile={roleProfile}
                  progression={progression}
                  activeTopicId={activeTopicId}
                  onOpenTopicNotes={(tid) => void handleOpenTopicNotes(tid)}
                  onToggleExercise={async (tid, idx) => {
                    const res = await meridianApi.updateTopicProgression({
                      roleId: roleProfile.roleId,
                      topicId: tid,
                      action: 'toggle_exercise',
                      exerciseIndex: idx,
                    });
                    setProgression(res.progression);
                  }}
                />
              )}

              {studioTab === 'notes' && (
                <div className="space-y-5">
                  <div className="m-surface rounded-2xl p-4 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-muted)] mr-1">
                      <PenTool className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
                      Select Topic Notebook:
                    </span>
                    {allRoleTopics.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => void handleOpenTopicNotes(t.id)}
                        className={`px-3 py-1.5 rounded-xl text-[12px] font-medium border cursor-pointer ${
                          t.id === activeTopicId
                            ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                            : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                        }`}
                      >
                        {t.title}
                      </button>
                    ))}
                  </div>

                  {loadingNotes || !topicNotes ? (
                    <ModuleSkeleton />
                  ) : (
                    <>
                      <HandwrittenNotesViewer
                        notes={topicNotes}
                        notesRead={Boolean(activeTopicProg?.notesRead)}
                        quizAttempts={activeTopicProg?.quizAttempts || 0}
                        bestQuizScore={activeTopicProg?.bestQuizScore || 0}
                        onMarkNotesRead={async () => {
                          const res = await meridianApi.updateTopicProgression({
                            roleId: roleProfile.roleId,
                            topicId: topicNotes.topicId,
                            action: 'mark_notes_read',
                          });
                          setProgression(res.progression);
                        }}
                        onSubmitQuiz={async (answers) => {
                          const res = await meridianApi.updateTopicProgression({
                            roleId: roleProfile.roleId,
                            topicId: topicNotes.topicId,
                            action: 'submit_quiz',
                            answers,
                          });
                          setProgression(res.progression);
                          return res.quizFeedback;
                        }}
                      />

                      <AIContentGenerator
                        roleId={roleProfile.roleId}
                        roleTitle={roleProfile.roleTitle}
                        topicTitle={topicNotes.topicTitle}
                        defaultToolName={roleProfile.tools[0]?.name}
                      />
                    </>
                  )}
                </div>
              )}

              {studioTab === 'resources' && roleResources && (
                <IndustryResourceEngine resources={roleResources} />
              )}

              {studioTab === 'tools' && (
                <ToolLearningWorkspace
                  roleProfile={roleProfile}
                  progression={progression}
                  onToggleToolExercise={async (toolName, idx) => {
                    const res = await meridianApi.updateToolProgression({
                      roleId: roleProfile.roleId,
                      toolName,
                      action: 'toggle_exercise',
                      exerciseIndex: idx,
                    });
                    setProgression(res.progression);
                  }}
                  onToggleToolProject={async (toolName) => {
                    const res = await meridianApi.updateToolProgression({
                      roleId: roleProfile.roleId,
                      toolName,
                      action: 'toggle_project',
                    });
                    setProgression(res.progression);
                  }}
                />
              )}

              {studioTab === 'projects' && (
                <EngineeringProjectLab
                  roleProfile={roleProfile}
                  progression={progression}
                  onUpdateProject={async (payload) => {
                    const res = await meridianApi.updateIndustryProjectProgression({
                      roleId: roleProfile.roleId,
                      ...payload,
                    });
                    setProgression(res.progression);
                  }}
                />
              )}

              {studioTab === 'placement' && (
                <PlacementPreparation
                  roleProfile={roleProfile}
                  progression={progression}
                  onUpdatePlacement={async (payload) => {
                    const res = await meridianApi.updatePlacementProgression({
                      roleId: roleProfile.roleId,
                      ...payload,
                    });
                    setProgression(res.progression);
                  }}
                />
              )}

              {studioTab === 'readiness' && progression && (
                <JobReadinessTracker
                  progression={progression}
                  onCompleteRevision={async (topicId) => {
                    const res = await meridianApi.updateTopicProgression({
                      roleId: roleProfile.roleId,
                      topicId,
                      action: 'complete_revision',
                    });
                    setProgression(res.progression);
                  }}
                  onOpenTopic={(topicId) => void handleOpenTopicNotes(topicId)}
                />
              )}
            </>
          )}
        </div>
      )}

      {/* ==================== EXISTING VERIFIED REFERENCE LIBRARY (PRESERVED) ==================== */}
      {hubSection === 'reference_library' && (
        <>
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
        </>
      )}
    </div>
  );
};
