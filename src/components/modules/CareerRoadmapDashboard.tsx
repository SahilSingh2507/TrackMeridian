import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  ExternalLink,
  FolderGit2,
  Layers,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  CareerCategory,
  CareerRoadmap,
  CareerSpecialization,
  IndustryCatalogDomain,
  IndustryCatalogRoleSummary,
  IndustryCoverageReport,
  IndustryJobRoleProfile,
  RoadmapMilestoneDetail,
  SessionContext,
} from '../../types/meridian';
import {
  MetricTile,
  ModuleSkeleton,
  ProgressBar,
  StateBanner,
  SubNavTabs,
} from '../ui/Primitives';
import { IndustryCareerExplorer } from '../roadmap/IndustryCareerExplorer';
import { JobRoleSelector } from '../roadmap/JobRoleSelector';

interface CareerRoadmapDashboardProps {
  session: SessionContext;
  preloadedTaxonomy?: {
    categories: CareerCategory[];
    specializations: CareerSpecialization[];
  };
  selectedRoleId?: string;
  onSelectRoleId?: (roleId: string) => void;
}

type WorkspaceMode = 'industry_studio' | 'saved_roadmaps';

export const CareerRoadmapDashboard: React.FC<CareerRoadmapDashboardProps> = ({
  session,
  preloadedTaxonomy,
  selectedRoleId: controlledRoleId,
  onSelectRoleId,
}) => {
  const [loading, setLoading] = useState(true);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('industry_studio');

  // Industry Career Studio state
  const [industryDomains, setIndustryDomains] = useState<IndustryCatalogDomain[]>([]);
  const [benchmarkRoles, setBenchmarkRoles] = useState<IndustryCatalogRoleSummary[]>([]);
  const [coverageReport, setCoverageReport] = useState<IndustryCoverageReport | null>(null);
  const [localRoleId, setLocalRoleId] = useState<string>('role-aiml-engineer');
  const selectedRoleId = controlledRoleId || localRoleId;
  const setSelectedRoleId = (id: string) => {
    setLocalRoleId(id);
    onSelectRoleId?.(id);
  };
  const [roleProfile, setRoleProfile] = useState<IndustryJobRoleProfile | null>(null);
  const [loadingRole, setLoadingRole] = useState<boolean>(false);

  // Saved 8-Stage Roadmaps state (preserved)
  const [roadmaps, setRoadmaps] = useState<CareerRoadmap[]>([]);
  const [activeRoadmapId, setActiveRoadmapId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'trajectory' | 'milestones' | 'stages'>('trajectory');
  const [stageFilter, setStageFilter] = useState<string>('All');
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string | null>(null);
  const [showBuilder, setShowBuilder] = useState<boolean>(false);

  // Career Search & Autocomplete state
  const [categories, setCategories] = useState<CareerCategory[]>(
    preloadedTaxonomy?.categories || []
  );
  const [allSpecializations, setAllSpecializations] = useState<CareerSpecialization[]>(
    preloadedTaxonomy?.specializations || []
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL');
  const [suggestions, setSuggestions] = useState<CareerSpecialization[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  // Selected Specialization & Calibration Form state
  const [selectedSpec, setSelectedSpec] = useState<CareerSpecialization | null>(null);
  const [experienceLevel, setExperienceLevel] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Beginner');
  const [existingSkills, setExistingSkills] = useState<string[]>(
    session.profile?.careerInterests?.currentSkills || []
  );
  const [skillInput, setSkillInput] = useState('');
  const [academicStage, setAcademicStage] = useState<string>(
    [session.academic?.degree, session.academic?.currentYear].filter(Boolean).join(' · ') ||
      'Undergraduate'
  );
  const [targetRole, setTargetRole] = useState('');
  const [weeklyHours, setWeeklyHours] = useState<number>(10);
  const [targetTimeline, setTargetTimeline] = useState('16 weeks');

  const [generating, setGenerating] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; title: string; message: string } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  // Initial load: Industry Catalog + Initial Role + Saved Roadmaps + Taxonomy
  useEffect(() => {
    let mounted = true;
    const loadInitial = async () => {
      try {
        const [rmRes, taxRes, catRes] = await Promise.all([
          meridianApi.getRoadmaps(),
          allSpecializations.length
            ? Promise.resolve({
                categories,
                specializations: allSpecializations,
                matches: allSpecializations.slice(0, 24),
              })
            : meridianApi.getCareerTaxonomy(''),
          meridianApi.getIndustryCatalog(),
        ]);
        if (!mounted) return;

        setRoadmaps(rmRes.roadmaps);
        if (rmRes.roadmaps.length > 0) {
          setActiveRoadmapId(rmRes.roadmaps[0].id);
          setSelectedMilestoneId(rmRes.roadmaps[0].milestones[0]?.id || null);
          setShowBuilder(false);
        } else {
          setShowBuilder(true);
        }
        setCategories(taxRes.categories);
        setAllSpecializations(taxRes.specializations);
        setSuggestions(taxRes.matches);

        setIndustryDomains(catRes.domains);
        setBenchmarkRoles(catRes.benchmarkRoles);
        setCoverageReport(catRes.coverageReport);

        // Pick an initial role aligned to user's department or primary roadmap if available
        let initialRole = controlledRoleId || '';
        if (!initialRole) {
          const primarySpec = rmRes.roadmaps[0]?.specializationId;
          const dept = (session.academic?.department || session.academic?.branch || '').toLowerCase();
          initialRole = 'role-aiml-engineer';
          if (primarySpec) {
            const allFlat = catRes.domains.flatMap((d) => d.roles);
            const matched = allFlat.find((r) => r.specializationId === primarySpec);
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

        setSelectedRoleId(initialRole);
        const roleData = await meridianApi.getIndustryRoleProfile(initialRole);
        if (!mounted) return;
        setRoleProfile(roleData.roleProfile);
      } catch (err) {
        if (mounted) {
          setBanner({
            type: 'error',
            title: 'Failed to load roadmap data',
            message: err instanceof Error ? err.message : 'Please try again.',
          });
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load selected Industry Job Role Profile
  const handleSelectIndustryRole = async (roleId: string) => {
    setSelectedRoleId(roleId);
    setLoadingRole(true);
    try {
      const data = await meridianApi.getIndustryRoleProfile(roleId);
      setRoleProfile(data.roleProfile);
    } catch (err) {
      setBanner({
        type: 'error',
        title: 'Unable to load job role',
        message: err instanceof Error ? err.message : 'Please try another role.',
      });
    } finally {
      setLoadingRole(false);
    }
  };

  // Intelligent autocomplete query for Saved Roadmaps builder
  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const timer = window.setTimeout(async () => {
      try {
        const res = await meridianApi.getCareerTaxonomy(searchQuery, controller.signal);
        let filtered = res.matches;
        if (selectedCategoryFilter !== 'ALL') {
          filtered = filtered.filter((m) => m.categoryId === selectedCategoryFilter);
        }
        setSuggestions(filtered);
        setHighlightedIndex(0);
      } catch {
        // Aborted or ignored
      }
    }, 120);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, selectedCategoryFilter]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const browsableSpecializations = useMemo(() => {
    const base =
      selectedCategoryFilter === 'ALL'
        ? allSpecializations
        : allSpecializations.filter((s) => s.categoryId === selectedCategoryFilter);
    return base.slice(0, 12);
  }, [allSpecializations, selectedCategoryFilter]);

  const activeRoadmap =
    roadmaps.find((r) => r.id === activeRoadmapId) ?? roadmaps[0] ?? null;

  const selectedMilestone: RoadmapMilestoneDetail | null = useMemo(() => {
    if (!activeRoadmap) return null;
    return (
      activeRoadmap.milestones.find((m) => m.id === selectedMilestoneId) ??
      activeRoadmap.milestones[0] ??
      null
    );
  }, [activeRoadmap, selectedMilestoneId]);

  const handleSelectSpec = (spec: CareerSpecialization) => {
    setSelectedSpec(spec);
    setSearchQuery(spec.name);
    setTargetRole(spec.targetRoles[0] || spec.name);
    setDropdownOpen(false);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setDropdownOpen(true);
      return;
    }
    if (!suggestions.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((i) => Math.min(suggestions.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && dropdownOpen) {
      e.preventDefault();
      const chosen = suggestions[highlightedIndex];
      if (chosen) handleSelectSpec(chosen);
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  const handleAddExistingSkill = () => {
    const clean = skillInput.trim();
    if (!clean) return;
    setExistingSkills((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setSkillInput('');
  };

  const handleSaveRoleAsRoadmap = async (payload: {
    specializationId: string;
    targetRole: string;
    experienceLevel: 'Beginner' | 'Intermediate' | 'Advanced';
    weeklyHours: number;
  }) => {
    setBanner(null);
    const { roadmap } = await meridianApi.createRoadmap({
      specializationId: payload.specializationId,
      experienceLevel: payload.experienceLevel,
      existingSkills,
      academicStage,
      targetRole: payload.targetRole,
      weeklyHours: payload.weeklyHours,
      targetTimeline: '16 weeks',
      isPrimary: roadmaps.length === 0,
    });
    setRoadmaps((prev) => [roadmap, ...prev]);
    setActiveRoadmapId(roadmap.id);
    setSelectedMilestoneId(roadmap.milestones[0]?.id || null);
    setBanner({
      type: 'success',
      title: 'Saved to My Roadmaps',
      message: `${roadmap.targetRole} (${roadmap.title}) has been added to your personal 8-stage roadmap tracker.`,
    });
  };

  const handleGenerateRoadmap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSpec) {
      setBanner({
        type: 'error',
        title: 'Select a career specialization',
        message: 'Choose a target career path from the search suggestions before generating.',
      });
      return;
    }
    setGenerating(true);
    setBanner(null);
    try {
      const { roadmap } = await meridianApi.createRoadmap({
        specializationId: selectedSpec.id,
        experienceLevel,
        existingSkills,
        academicStage,
        targetRole: targetRole.trim() || selectedSpec.targetRoles[0] || selectedSpec.name,
        weeklyHours,
        targetTimeline,
        isPrimary: roadmaps.length === 0,
      });
      setRoadmaps((prev) => [roadmap, ...prev]);
      setActiveRoadmapId(roadmap.id);
      setSelectedMilestoneId(roadmap.milestones[0]?.id || null);
      setShowBuilder(false);
      setBanner({
        type: 'success',
        title: 'Personalized roadmap created',
        message: `${roadmap.title} is ready with ${roadmap.totalCount} tailored milestones across 8 stages.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        title: 'Generation failed',
        message: err instanceof Error ? err.message : 'Unable to generate roadmap.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleMilestone = async (milestone: RoadmapMilestoneDetail) => {
    if (!activeRoadmap) return;
    try {
      const nextCompleted = !milestone.completed;
      const nextHours =
        nextCompleted && milestone.hoursLogged === 0
          ? milestone.estimatedHours
          : milestone.hoursLogged;
      const { roadmap } = await meridianApi.updateMilestoneProgress(
        activeRoadmap.id,
        milestone.id,
        { completed: nextCompleted, hoursLogged: nextHours }
      );
      setRoadmaps((prev) => prev.map((r) => (r.id === roadmap.id ? roadmap : r)));
    } catch (err) {
      setBanner({
        type: 'error',
        title: 'Update failed',
        message: err instanceof Error ? err.message : 'Could not update milestone.',
      });
    }
  };

  const handleLogMilestoneHours = async (milestone: RoadmapMilestoneDetail, deltaHours: number) => {
    if (!activeRoadmap) return;
    const nextHours = Math.max(0, (milestone.hoursLogged || 0) + deltaHours);
    try {
      const { roadmap } = await meridianApi.updateMilestoneProgress(
        activeRoadmap.id,
        milestone.id,
        { hoursLogged: nextHours }
      );
      setRoadmaps((prev) => prev.map((r) => (r.id === roadmap.id ? roadmap : r)));
    } catch {
      // ignore
    }
  };

  const handleSetPrimary = async (roadmapId: string) => {
    await meridianApi.setPrimaryRoadmap(roadmapId);
    setRoadmaps((prev) =>
      prev.map((r) => ({ ...r, isPrimary: r.id === roadmapId }))
    );
  };

  const handleDeleteRoadmap = async (roadmapId: string) => {
    await meridianApi.deleteRoadmap(roadmapId);
    setRoadmaps((prev) => {
      const next = prev.filter((r) => r.id !== roadmapId);
      if (activeRoadmapId === roadmapId) {
        setActiveRoadmapId(next[0]?.id || '');
        if (next.length === 0) setShowBuilder(true);
      }
      return next;
    });
  };

  if (loading) return <ModuleSkeleton />;

  const computeStageGroupPct = (orders: number[]) => {
    if (!activeRoadmap) return 0;
    const items = activeRoadmap.milestones.filter((m) => orders.includes(m.stageOrder));
    if (!items.length) return 0;
    return Math.round((items.filter((m) => m.completed).length / items.length) * 100);
  };

  const orbitRings = activeRoadmap
    ? [
        { label: 'Foundation & Core', progress: computeStageGroupPct([1, 2]) },
        { label: 'Intermediate & Advanced', progress: computeStageGroupPct([3, 4]) },
        { label: 'Projects & Portfolio', progress: computeStageGroupPct([5, 6]) },
        { label: 'Industry & Interviews', progress: computeStageGroupPct([7, 8]) },
      ]
    : [];

  const currentStage =
    activeRoadmap?.milestones.find((m) => !m.completed)?.stageName ||
    (activeRoadmap?.totalCount ? 'Completed All Stages' : 'Not Started');

  const filteredMilestones = (activeRoadmap?.milestones || []).filter((m) =>
    stageFilter === 'All' ? true : m.stageName === stageFilter
  );

  return (
    <div className="space-y-6 animate-fade-up">
      {banner && (
        <StateBanner
          type={banner.type}
          title={banner.title}
          message={banner.message}
          actionLabel="Dismiss"
          onAction={() => setBanner(null)}
        />
      )}

      {/* TOP MERIDIAN HERO + WORKSPACE MODE SWITCHER */}
      <section className="m-surface rounded-3xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-8 p-6 sm:p-8 space-y-5">
            <div className="space-y-1.5 max-w-2xl">
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
                MERIDIAN Industry-Driven Engineering Career Roadmap
              </div>
              <h2 className="font-display text-[26px] sm:text-[32px] font-semibold leading-tight">
                From Engineering Student to Industry-Ready Specialist
              </h2>
              <p className="text-[14.5px] text-[var(--text-secondary)]">
                Master what companies actually expect across CS/AI, Civil, Mechanical, Electrical, ECE, Aerospace, and Chemical Engineering—with handwritten technical notes, verified practitioners, professional software labs, real projects, and placement prep.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setWorkspaceMode('industry_studio')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium border cursor-pointer transition-colors ${
                  workspaceMode === 'industry_studio'
                    ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                    : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                }`}
              >
                <Briefcase className="w-4 h-4" />
                <span>Industry Career Studio</span>
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode('saved_roadmaps')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium border cursor-pointer transition-colors ${
                  workspaceMode === 'saved_roadmaps'
                    ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                    : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                }`}
              >
                <Compass className="w-4 h-4" />
                <span>My Saved 8-Stage Roadmaps ({roadmaps.length})</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 flex items-center justify-center overflow-hidden">
            <img
              src="/images/career-roadmap-hero.jpg"
              alt="MERIDIAN Career Roadmap"
              className="w-full h-auto block object-contain"
            />
          </div>
        </div>
      </section>

      {/* ==================== MODE 1: INDUSTRY CAREER STUDIO ==================== */}
      {workspaceMode === 'industry_studio' && (
        <div className="space-y-6">
          <IndustryCareerExplorer
            domains={industryDomains}
            benchmarkRoles={benchmarkRoles}
            coverageReport={coverageReport}
            selectedRoleId={selectedRoleId}
            onSelectRole={(id) => void handleSelectIndustryRole(id)}
          />

          {loadingRole || !roleProfile ? (
            <ModuleSkeleton />
          ) : (
            <JobRoleSelector
              roleProfile={roleProfile}
              onSaveAsRoadmap={handleSaveRoleAsRoadmap}
            />
          )}
        </div>
      )}

      {/* ==================== MODE 2: SAVED 8-STAGE ROADMAPS (PRESERVED) ==================== */}
      {workspaceMode === 'saved_roadmaps' && (
        <div className="space-y-6">
          <section className="m-surface rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h3 className="font-display text-[22px] font-semibold">
                  Personal 8-Stage Roadmap Builder &amp; Tracker
                </h3>
                <p className="text-[13.5px] text-[var(--text-secondary)]">
                  Track saved milestone roadmaps with calibrated timelines and hours logged.
                </p>
              </div>
              {roadmaps.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowBuilder((v) => !v)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 cursor-pointer"
                >
                  {showBuilder ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>{showBuilder ? 'Close Career Selector' : 'Build Another Roadmap'}</span>
                </button>
              )}
            </div>

            {roadmaps.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mr-1">
                  Your Roadmaps ({roadmaps.length}):
                </span>
                {roadmaps.map((rm) => {
                  const active = rm.id === activeRoadmap?.id;
                  return (
                    <div
                      key={rm.id}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12.5px] border transition-colors ${
                        active
                          ? 'bg-[var(--bg-surface-muted)] border-[var(--accent-olive)] text-[var(--text-primary)] font-medium'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveRoadmapId(rm.id);
                          setSelectedMilestoneId(rm.milestones[0]?.id || null);
                          setShowBuilder(false);
                        }}
                        className="inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {rm.isPrimary && (
                          <Star className="w-3.5 h-3.5 text-[var(--accent-olive-strong)] fill-current" />
                        )}
                        <span>{rm.title}</span>
                        <span className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                          {rm.readiness}%
                        </span>
                      </button>
                      {!rm.isPrimary && (
                        <button
                          type="button"
                          onClick={() => void handleSetPrimary(rm.id)}
                          title="Set as Primary Roadmap"
                          className="p-0.5 text-[var(--text-muted)] hover:text-[var(--accent-olive-strong)] cursor-pointer"
                        >
                          <Star className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteRoadmap(rm.id)}
                        title="Delete Roadmap"
                        className="p-0.5 text-[var(--text-muted)] hover:text-[var(--status-error)] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {showBuilder && (
              <div className="space-y-6 pt-2 border-t border-[var(--border-subtle)]">
                <div ref={searchWrapRef} className="relative space-y-3">
                  <div className="relative">
                    <Search className="w-5 h-5 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onFocus={() => setDropdownOpen(true)}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setDropdownOpen(true);
                      }}
                      onKeyDown={handleSearchKeyDown}
                      placeholder="Search a career, technology, specialization or skill..."
                      aria-label="Search career field"
                      className="w-full pl-12 pr-10 py-3.5 rounded-2xl text-[15px] bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)] shadow-xs"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedSpec(null);
                          setDropdownOpen(true);
                        }}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        aria-label="Clear search"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {dropdownOpen && (
                    <div className="absolute left-0 right-0 z-30 mt-1 max-h-80 overflow-y-auto rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-elevated)] p-2 space-y-1">
                      {suggestions.length === 0 ? (
                        <div className="p-4 text-[13px] text-[var(--text-muted)] text-center">
                          No matching career specialization found for &ldquo;{searchQuery}&rdquo;.
                        </div>
                      ) : (
                        suggestions.map((item, idx) => {
                          const highlighted = idx === highlightedIndex;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectSpec(item)}
                              onMouseEnter={() => setHighlightedIndex(idx)}
                              className={`w-full text-left px-3.5 py-2.5 rounded-xl flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                                highlighted
                                  ? 'bg-[var(--accent-olive-soft)] text-[var(--text-primary)]'
                                  : 'hover:bg-[var(--bg-surface-hover)]'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-display text-[14px] font-semibold text-[var(--text-primary)]">
                                  {item.name}
                                </div>
                                <div className="text-[12px] text-[var(--text-muted)] truncate">
                                  {item.categoryName} · {item.coreSkills.slice(0, 3).join(', ')}
                                </div>
                              </div>
                              <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-1" />
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedCategoryFilter('ALL')}
                        className={`px-3 py-1 rounded-full text-[12px] font-medium border cursor-pointer ${
                          selectedCategoryFilter === 'ALL'
                            ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                            : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                        }`}
                      >
                        All Disciplines ({allSpecializations.length})
                      </button>
                      {categories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedCategoryFilter(cat.id)}
                          className={`px-3 py-1 rounded-full text-[12px] font-medium border cursor-pointer ${
                            selectedCategoryFilter === cat.id
                              ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                              : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                          }`}
                        >
                          {cat.name}
                        </button>
                      ))}
                    </div>

                    {!selectedSpec && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                        {browsableSpecializations.map((sp) => (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() => handleSelectSpec(sp)}
                            className="p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 hover:border-[var(--accent-olive)] text-left transition-colors cursor-pointer"
                          >
                            <div className="text-[11px] font-medium text-[var(--accent-olive-strong)] truncate">
                              {sp.categoryName}
                            </div>
                            <div className="font-display text-[14px] font-semibold text-[var(--text-primary)] mt-0.5">
                              {sp.name}
                            </div>
                            <div className="text-[11.5px] text-[var(--text-muted)] mt-1 line-clamp-1">
                              {sp.coreSkills.slice(0, 3).join(' · ')}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {selectedSpec && (
                  <form
                    onSubmit={handleGenerateRoadmap}
                    className="rounded-2xl p-5 sm:p-6 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
                          Selected Career Specialization · {selectedSpec.categoryName}
                        </span>
                        <h3 className="font-display text-[20px] font-semibold mt-0.5">
                          {selectedSpec.name}
                        </h3>
                        <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                          {selectedSpec.summary}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedSpec(null)}
                        className="text-[12.5px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Change Field
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                          Current Experience Level
                        </label>
                        <select
                          value={experienceLevel}
                          onChange={(e) =>
                            setExperienceLevel(e.target.value as typeof experienceLevel)
                          }
                          className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                        >
                          <option value="Beginner">Beginner (Starting Fresh)</option>
                          <option value="Intermediate">Intermediate (Foundations Ready)</option>
                          <option value="Advanced">Advanced (Specializing / Scaling)</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                          Target Career Role
                        </label>
                        <input
                          type="text"
                          value={targetRole}
                          onChange={(e) => setTargetRole(e.target.value)}
                          placeholder={selectedSpec.targetRoles[0] || selectedSpec.name}
                          className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                          Weekly Learning Availability (hrs)
                        </label>
                        <input
                          type="number"
                          min={2}
                          max={60}
                          value={weeklyHours}
                          onChange={(e) => setWeeklyHours(Number(e.target.value) || 10)}
                          className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                          Target Timeline (Optional)
                        </label>
                        <input
                          type="text"
                          value={targetTimeline}
                          onChange={(e) => setTargetTimeline(e.target.value)}
                          placeholder="e.g. 16 weeks / Q3 2026"
                          className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                          Academic Year / Stage (from your profile)
                        </label>
                        <input
                          type="text"
                          value={academicStage}
                          onChange={(e) => setAcademicStage(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                          Existing Skills (used to detect skill gaps)
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={skillInput}
                            onChange={(e) => setSkillInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddExistingSkill();
                              }
                            }}
                            placeholder="Add skill e.g. Python, CAD, Circuits..."
                            className="flex-1 px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                          />
                          <button
                            type="button"
                            onClick={handleAddExistingSkill}
                            className="px-3 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] cursor-pointer"
                          >
                            Add
                          </button>
                        </div>
                        {existingSkills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {existingSkills.map((sk) => (
                              <span
                                key={sk}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                              >
                                {sk}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExistingSkills((p) => p.filter((x) => x !== sk))
                                  }
                                  className="text-[var(--text-muted)] cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={generating}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {generating ? 'Generating Personalized Roadmap...' : 'Generate Personalized Roadmap'}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </section>

          {!activeRoadmap ? (
            <StateBanner
              type="empty"
              title="No saved 8-stage roadmap yet"
              message="Search for a specialization above or click 'Save to My Roadmaps' inside the Industry Career Studio."
            />
          ) : (
            <>
              <section className="m-surface rounded-3xl p-6 sm:p-7 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
                      {activeRoadmap.categoryName}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-surface-muted)]">
                      {activeRoadmap.experienceLevel}
                    </span>
                    {activeRoadmap.isPrimary && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                        Primary Track
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-[24px] font-semibold">{activeRoadmap.title}</h3>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    Target Role: <strong>{activeRoadmap.targetRole}</strong> · Timeline:{' '}
                    {activeRoadmap.targetTimeline} ({activeRoadmap.weeklyHours}h/week) · Created{' '}
                    {new Date(activeRoadmap.createdAt).toLocaleDateString()}
                  </p>
                </div>
                {activeRoadmap.skillGaps.length > 0 && (
                  <div className="max-w-md space-y-1">
                    <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      Identified Skill Gaps
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {activeRoadmap.skillGaps.slice(0, 4).map((gap) => (
                        <span
                          key={gap}
                          className="px-2.5 py-0.5 rounded-full text-[11.5px] bg-[var(--status-warning-bg)] text-[var(--status-warning)]"
                        >
                          {gap}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricTile
                  label="Completed Milestones"
                  value={`${activeRoadmap.completedCount} / ${activeRoadmap.totalCount}`}
                  delta={`${activeRoadmap.readiness}% done`}
                  tone="olive"
                  hint={`Current stage: ${currentStage}`}
                />
                <MetricTile
                  label="Remaining Milestones"
                  value={activeRoadmap.totalCount - activeRoadmap.completedCount}
                  hint="Click any milestone to inspect & update"
                />
                <MetricTile
                  label="Learning Hours"
                  value={`${activeRoadmap.loggedHours}h / ${activeRoadmap.totalEstimatedHours}h`}
                  hint={`${activeRoadmap.remainingHours}h remaining estimate`}
                />
                <MetricTile
                  label="Current Stage"
                  value={currentStage}
                  hint="8-stage structured progression"
                />
              </div>

              <SubNavTabs
                tabs={[
                  { id: 'trajectory', label: 'Orbital & Stage Sequence' },
                  { id: 'milestones', label: 'All Milestones', count: activeRoadmap.totalCount },
                  { id: 'stages', label: '8-Stage Breakdown' },
                ]}
                activeTab={activeTab}
                onChange={(id) => setActiveTab(id as typeof activeTab)}
              />

              {activeTab === 'trajectory' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-5 space-y-6">
                    <div className="m-surface rounded-3xl p-6 flex flex-col items-center gap-5">
                      <div className="w-full flex items-center justify-between">
                        <div>
                          <h3 className="font-display text-[16px] font-semibold">
                            Orbital Readiness Rings
                          </h3>
                          <p className="text-[12.5px] text-[var(--text-muted)]">
                            Real progress saved to your account
                          </p>
                        </div>
                        <Compass className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                      </div>

                      <div className="relative w-60 h-60 flex items-center justify-center">
                        <svg viewBox="0 0 240 240" className="w-full h-full -rotate-90">
                          {orbitRings.map((orbit, idx) => {
                            const r = 98 - idx * 19;
                            const c = 2 * Math.PI * r;
                            const dash = c * (1 - orbit.progress / 100);
                            const strokeColors = ['#202421', '#78836B', '#5E6853', '#9BA68E'];
                            return (
                              <g key={orbit.label}>
                                <circle
                                  cx="120"
                                  cy="120"
                                  r={r}
                                  fill="none"
                                  stroke="var(--border-subtle)"
                                  strokeWidth="8"
                                />
                                <circle
                                  cx="120"
                                  cy="120"
                                  r={r}
                                  fill="none"
                                  stroke={strokeColors[idx % strokeColors.length]}
                                  strokeWidth="8"
                                  strokeLinecap="round"
                                  strokeDasharray={c}
                                  strokeDashoffset={dash}
                                  className="transition-all duration-700 ease-out"
                                />
                              </g>
                            );
                          })}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                          <span className="font-display text-[28px] font-semibold tabular-nums">
                            {activeRoadmap.readiness}%
                          </span>
                          <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--text-muted)]">
                            Completion
                          </span>
                        </div>
                      </div>

                      <div className="w-full space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                        {orbitRings.map((orbit) => (
                          <div key={orbit.label} className="space-y-1">
                            <div className="flex justify-between text-[12px]">
                              <span className="font-medium text-[var(--text-primary)]">
                                {orbit.label}
                              </span>
                              <span className="tabular-nums text-[var(--text-muted)]">
                                {orbit.progress}%
                              </span>
                            </div>
                            <ProgressBar value={orbit.progress} />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="m-surface rounded-3xl p-5 space-y-2.5">
                      <div className="text-[13px] font-semibold font-display px-1">
                        Connected Learning Stages
                      </div>
                      {activeRoadmap.milestones.map((m) => {
                        const isSel = selectedMilestone?.id === m.id;
                        return (
                          <div
                            key={m.id}
                            className={`rounded-2xl border p-3.5 transition-all flex items-start justify-between gap-3 ${
                              isSel
                                ? 'bg-[var(--bg-surface-muted)] border-[var(--accent-olive)]'
                                : 'bg-[var(--bg-canvas)]/55 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => void handleToggleMilestone(m)}
                              title={m.completed ? 'Mark Incomplete' : 'Mark Completed'}
                              className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center border shrink-0 cursor-pointer ${
                                m.completed
                                  ? 'bg-[var(--accent-olive)] border-[var(--accent-olive)] text-[#FCFBF8]'
                                  : 'border-[var(--border-strong)] text-transparent hover:border-[var(--accent-olive)]'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedMilestoneId(m.id)}
                              className="flex-1 text-left min-w-0 cursor-pointer"
                            >
                              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                                0{m.stageOrder} · {m.stageName}
                              </div>
                              <div
                                className={`text-[13.5px] font-medium mt-0.5 ${
                                  m.completed ? 'line-through text-[var(--text-muted)]' : ''
                                }`}
                              >
                                {m.title}
                              </div>
                              <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                                {m.estimatedHours}h est · {m.hoursLogged}h logged
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-7 m-surface rounded-3xl p-6 sm:p-8 space-y-6">
                    {selectedMilestone ? (
                      <>
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
                          <div className="space-y-1">
                            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
                              Stage 0{selectedMilestone.stageOrder} · {selectedMilestone.stageName}
                            </span>
                            <h3 className="font-display text-[22px] font-semibold">
                              {selectedMilestone.title}
                            </h3>
                            <p className="text-[13px] text-[var(--text-muted)]">
                              Focus Skill: {selectedMilestone.skillName} · Estimated{' '}
                              {selectedMilestone.estimatedHours} hours
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleLogMilestoneHours(selectedMilestone, 2)}
                              className="px-3 py-2 rounded-xl text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
                            >
                              +2h Logged ({selectedMilestone.hoursLogged}h)
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleMilestone(selectedMilestone)}
                              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-medium cursor-pointer ${
                                selectedMilestone.completed
                                  ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                                  : 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                              }`}
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              {selectedMilestone.completed ? 'Completed' : 'Mark Complete'}
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          <div className="space-y-2">
                            <h4 className="font-display text-[14px] font-semibold">
                              Learning Objectives
                            </h4>
                            <ul className="space-y-1.5 text-[13px] text-[var(--text-secondary)]">
                              {selectedMilestone.learningObjectives.map((obj, idx) => (
                                <li key={idx} className="flex items-start gap-2">
                                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[var(--accent-olive)] shrink-0" />
                                  <span>{obj}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="space-y-2">
                            <h4 className="font-display text-[14px] font-semibold">
                              Prerequisites
                            </h4>
                            <ul className="space-y-1.5 text-[13px] text-[var(--text-secondary)]">
                              {selectedMilestone.prerequisites.map((pre, idx) => (
                                <li key={idx} className="flex items-start gap-2">
                                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[var(--border-strong)] shrink-0" />
                                  <span>{pre}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="flex items-center gap-2">
                            <BookOpen className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                            <h4 className="font-display text-[14px] font-semibold">
                              Recommended Learning Resources
                            </h4>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {selectedMilestone.resources.map((res) => (
                              <a
                                key={res.id}
                                href={res.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 hover:border-[var(--accent-olive)] transition-colors flex items-start justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                                    {res.title}
                                  </div>
                                  <div className="text-[11.5px] text-[var(--text-muted)]">
                                    {res.providerOrSource} · {res.resourceType}
                                  </div>
                                </div>
                                <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-1" />
                              </a>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-2">
                            <div className="flex items-center gap-2 font-display text-[14px] font-semibold">
                              <Layers className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                              Practical Exercises
                            </div>
                            <ul className="space-y-1.5 text-[12.5px] text-[var(--text-secondary)]">
                              {selectedMilestone.practicalExercises.map((ex, i) => (
                                <li key={i}>• {ex}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-2">
                            <div className="flex items-center gap-2 font-display text-[14px] font-semibold">
                              <FolderGit2 className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                              Project Recommendations
                            </div>
                            <ul className="space-y-1.5 text-[12.5px] text-[var(--text-secondary)]">
                              {selectedMilestone.projectRecommendations.map((pr, i) => (
                                <li key={i}>• {pr}</li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        <div className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                              Completion Criteria
                            </div>
                            <p className="text-[13px] text-[var(--text-primary)] mt-1">
                              {selectedMilestone.completionCriteria}
                            </p>
                          </div>
                          <div>
                            <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                              Relevant Assessments
                            </div>
                            <ul className="text-[13px] text-[var(--text-secondary)] mt-1 space-y-0.5">
                              {selectedMilestone.assessments.map((a, idx) => (
                                <li key={idx}>✓ {a}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </>
                    ) : null}
                  </div>
                </div>
              )}

              {activeTab === 'milestones' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {['All', ...activeRoadmap.stages.map((s) => s.name)].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStageFilter(st)}
                        className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium border cursor-pointer ${
                          stageFilter === st
                            ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredMilestones.map((m) => (
                      <div
                        key={m.id}
                        className="m-surface rounded-2xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                              0{m.stageOrder} · {m.stageName}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                              <Clock className="w-3 h-3" />
                              {m.estimatedHours}h
                            </span>
                          </div>
                          <h4 className="font-display text-[16px] font-semibold">{m.title}</h4>
                          <p className="text-[12.5px] text-[var(--text-secondary)]">
                            {m.completionCriteria}
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMilestoneId(m.id);
                              setActiveTab('trajectory');
                            }}
                            className="text-[12.5px] font-medium text-[var(--accent-olive-strong)] hover:underline cursor-pointer"
                          >
                            Inspect Resources &amp; Exercises
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleMilestone(m)}
                            className={`px-3 py-1.5 rounded-lg text-[12px] font-medium cursor-pointer ${
                              m.completed
                                ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                                : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                            }`}
                          >
                            {m.completed ? 'Completed' : 'Mark Complete'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'stages' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {activeRoadmap.stages.map((st) => {
                    const items = activeRoadmap.milestones.filter(
                      (m) => m.stageOrder === st.order
                    );
                    const done = items.filter((m) => m.completed).length;
                    const pct = items.length ? Math.round((done / items.length) * 100) : 0;
                    return (
                      <div key={st.id} className="m-surface rounded-2xl p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                            0{st.order}
                          </span>
                          <span className="text-[12px] font-medium tabular-nums text-[var(--accent-olive-strong)]">
                            {pct}%
                          </span>
                        </div>
                        <div>
                          <h4 className="font-display text-[15.5px] font-semibold">{st.name}</h4>
                          <p className="text-[12px] text-[var(--text-muted)] mt-1">
                            {st.description}
                          </p>
                        </div>
                        <ProgressBar value={pct} height="md" />
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
