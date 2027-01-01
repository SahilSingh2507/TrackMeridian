import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Code2,
  Compass,
  Flame,
  Loader2,
  Play,
  Shuffle,
  Sparkles,
  Target,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  ArenaSession,
  PracticeCatalogData,
  PracticeOverviewData,
} from '../../types/meridian';
import {
  MetricTile,
  ModuleSkeleton,
  ProgressBar,
  StateBanner,
  SubNavTabs,
} from '../ui/Primitives';
import { AssessmentRunner } from './practice/AssessmentRunner';
import { CodingArenaView } from './practice/CodingArenaView';
import { DomainCoverageView } from './practice/DomainCoverageView';
import { AptitudeArenaView } from './practice/AptitudeArenaView';
import { FeatureVisualMotion } from '../ui/FeatureVisualMotion';

type ArenaSection =
  | 'overview'
  | 'theory'
  | 'coding'
  | 'coverage'
  | 'randomized'
  | 'aptitude';

export const PracticeArenaDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<ArenaSection>('overview');
  const [overview, setOverview] = useState<PracticeOverviewData | null>(null);
  const [catalog, setCatalog] = useState<PracticeCatalogData | null>(null);
  const [activeSession, setActiveSession] = useState<ArenaSession | null>(null);
  const [codingInitialDomain, setCodingInitialDomain] = useState('');
  const [error, setError] = useState('');
  const [launching, setLaunching] = useState(false);

  // Theory configurator state
  const [theoryCategory, setTheoryCategory] = useState('');
  const [theoryDomain, setTheoryDomain] = useState('');
  const [theoryTopic, setTheoryTopic] = useState('');
  const [theoryDifficulty, setTheoryDifficulty] = useState('All');
  const [theoryCount, setTheoryCount] = useState(6);
  const [theoryMinutes, setTheoryMinutes] = useState(10);

  // Randomized / Mixed Challenge configurator state
  const [mixCategory, setMixCategory] = useState('all');
  const [mixMode, setMixMode] = useState<
    'random_practice' | 'timed_challenge' | 'weak_topics' | 'full_mixed'
  >('random_practice');
  const [mixDifficulty, setMixDifficulty] = useState('All');
  const [mixCount, setMixCount] = useState(10);
  const [mixMinutes, setMixMinutes] = useState(15);
  const [mixIncludeDomains, setMixIncludeDomains] = useState<string[]>([]);
  const [mixExcludeDomains, setMixExcludeDomains] = useState<string[]>([]);

  const loadArenaData = useCallback(async () => {
    const [ov, cat] = await Promise.all([
      meridianApi.getPracticeOverview(),
      meridianApi.getPracticeCatalog(),
    ]);
    setOverview(ov);
    setCatalog(cat);
    setTheoryCategory((prev) => prev || cat.recommendedCategoryId || 'cat-cse-it');
  }, []);

  useEffect(() => {
    let mounted = true;
    loadArenaData()
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Unable to load Practice Arena.');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [loadArenaData]);

  const theoryCategories = useMemo(
    () => (catalog?.categories || []).filter((c) => c.sectionType === 'theory'),
    [catalog]
  );

  const theoryDomains = useMemo(
    () =>
      (catalog?.domains || []).filter((d) =>
        theoryCategory ? d.categoryId === theoryCategory : true
      ),
    [catalog, theoryCategory]
  );

  const theoryTopics = useMemo(
    () =>
      (catalog?.topics || []).filter((t) =>
        theoryDomain ? t.domainId === theoryDomain : theoryDomains.some((d) => d.id === t.domainId)
      ),
    [catalog, theoryDomain, theoryDomains]
  );

  const mixAvailableDomains = useMemo(() => {
    const allTheory = (catalog?.domains || []).filter((d) => d.categoryId !== 'cat-aptitude');
    if (mixCategory === 'all') return allTheory;
    return allTheory.filter((d) => d.categoryId === mixCategory);
  }, [catalog, mixCategory]);

  const handleResumeActiveSession = async (sessionId: string) => {
    setError('');
    setLaunching(true);
    try {
      const res = await meridianApi.getPracticeSession(sessionId);
      setActiveSession(res.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resume assessment session.');
    } finally {
      setLaunching(false);
    }
  };

  const handleLaunchTheory = async (e?: React.FormEvent, overrides?: { categoryId?: string; domainId?: string }) => {
    if (e) e.preventDefault();
    setError('');
    setLaunching(true);
    try {
      const catId = overrides?.categoryId ?? theoryCategory;
      const domId = overrides?.domainId ?? theoryDomain;
      const catName =
        theoryCategories.find((c) => c.id === catId)?.name || 'Engineering Theory';
      const domName = catalog?.domains.find((d) => d.id === domId)?.name;

      const res = await meridianApi.createPracticeSession({
        sessionType: 'theory',
        mode: 'standard',
        title: domName ? `${domName} Assessment` : `${catName} Assessment`,
        categoryId: catId,
        domainIds: domId ? [domId] : [],
        topicNames: !overrides && theoryTopic ? [theoryTopic] : [],
        difficulty: theoryDifficulty,
        questionCount: theoryCount,
        timeLimitMinutes: theoryMinutes,
      });
      setActiveSession(res.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start theory assessment.');
    } finally {
      setLaunching(false);
    }
  };

  const handleLaunchMixed = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLaunching(true);
    try {
      const titleMap = {
        random_practice: 'Randomized Mixed Practice',
        timed_challenge: 'Timed Multidisciplinary Challenge',
        weak_topics: 'Weak Topic Recovery Challenge',
        full_mixed: 'Full Multidisciplinary Assessment',
      };
      const res = await meridianApi.createPracticeSession({
        sessionType: 'randomized',
        mode: mixMode,
        title: titleMap[mixMode],
        categoryId: mixCategory === 'all' ? '' : mixCategory,
        domainIds: mixIncludeDomains,
        excludeDomainIds: mixExcludeDomains,
        difficulty: mixDifficulty,
        questionCount: mixCount,
        timeLimitMinutes: mixMode === 'timed_challenge' && mixMinutes === 0 ? 15 : mixMinutes,
      });
      setActiveSession(res.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create mixed challenge.');
    } finally {
      setLaunching(false);
    }
  };

  const toggleDomainChip = (
    domainId: string,
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    oppositeList: string[],
    oppositeSetter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    if (list.includes(domainId)) {
      setter(list.filter((id) => id !== domainId));
    } else {
      setter([...list, domainId]);
      if (oppositeList.includes(domainId)) {
        oppositeSetter(oppositeList.filter((id) => id !== domainId));
      }
    }
  };

  const handleRecommendationAction = (rec: PracticeOverviewData['recommendations'][number]) => {
    if (rec.targetSection === 'coding') {
      setCodingInitialDomain(rec.domainId);
      setSection('coding');
      return;
    }
    if (rec.targetSection === 'aptitude') {
      setSection('aptitude');
      return;
    }
    const dom = catalog?.domains.find((d) => d.id === rec.domainId);
    if (dom) {
      setTheoryCategory(dom.categoryId);
      setTheoryDomain(dom.id);
      setTheoryTopic('');
    }
    setSection('theory');
  };

  if (loading) return <ModuleSkeleton />;

  // If user is currently inside an active or just-submitted AssessmentRunner
  if (activeSession) {
    return (
      <div className="practice-arena-theme">
        <AssessmentRunner
          initialSession={activeSession}
          onExit={() => {
            setActiveSession(null);
            void loadArenaData();
          }}
          onCompleted={() => {
            void loadArenaData();
          }}
        />
      </div>
    );
  }

  const m = overview?.metrics;
  const pers = overview?.personalization;

  return (
    <div className="practice-arena-theme space-y-6 animate-fade-up">
      {/* Arena Header with Redesigned Hero Visual */}
      <div className="m-surface practice-hero-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center">
        <div className="relative z-10 lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent-gold-soft)] border border-[var(--border-gold)] text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-gold-strong)]">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
              <span>MERIDIAN Multidisciplinary Practice Arena</span>
            </div>
            <h1 className="font-display text-[26px] sm:text-[31px] font-semibold leading-tight text-[var(--text-primary)]">
              Adaptive Theory, Coding, Coverage &amp; Placement Readiness
            </h1>
            <div className="h-[2px] w-24 rounded-full bg-gradient-to-r from-[var(--accent-gold)] via-[var(--accent-olive)] to-transparent" />
            <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
              {pers?.primaryRoadmap
                ? `Calibrated to your "${pers.primaryRoadmap.title}" roadmap${
                    pers.department ? ` · ${pers.department}` : ''
                  }. All metrics reflect verified database records.`
                : pers?.department
                  ? `Tailored to ${pers.department}${
                      pers.branch ? ` (${pers.branch})` : ''
                    }. Complete assessments to track real readiness.`
                  : 'Complete assessments across Engineering Theory, Isolated Code Execution, Domain Coverage, Mixed Challenges, and Placement Aptitude.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-[12px] font-mono-tech">
            <span className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-gold)] text-[var(--text-primary)] shadow-xs">
              {m?.bankStats.theoryAndAptitudeCount ?? 0} Curated Questions
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-gold)] text-[var(--text-primary)] shadow-xs">
              {m?.bankStats.codingProblemsCount ?? 0} Coding Challenges
            </span>
          </div>
        </div>

        {section === 'coding' ? (
          <FeatureVisualMotion
            kind="coding"
            variant="dashboard"
            imageSrc="/images/coding-arena.jpg"
            imageAlt="Animated MERIDIAN Coding Arena developer workspace"
            priority
            className="lg:col-span-5 h-full min-h-[200px] lg:min-h-[235px] border-t lg:border-t-0 lg:border-l border-[var(--border-gold)]"
          />
        ) : (
          <div className="lg:col-span-5 w-full bg-[#1C1E1A] border-t lg:border-t-0 lg:border-l border-[var(--border-gold)] flex items-center justify-center overflow-hidden">
            <img
              src="/images/practice-arena-redesigned.jpg"
              alt="Practice Arena — SRM University campus, students with TM branding, laptop, study books, and Practice Arena checklist"
              loading="eager"
              className="w-full h-full aspect-[1334/734] object-cover block"
            />
          </div>
        )}
      </div>

      {/* 5-Section Navigation */}
      <SubNavTabs
        tabs={[
          { id: 'overview', label: 'Arena Overview' },
          { id: 'theory', label: '1. Theory MCQ' },
          { id: 'coding', label: '2. Coding Arena' },
          { id: 'coverage', label: '3. Domain Coverage' },
          { id: 'randomized', label: '4. Mixed Challenge' },
          { id: 'aptitude', label: '5. Aptitude & Placement' },
        ]}
        activeTab={section}
        onChange={(id) => setSection(id as ArenaSection)}
      />

      {error && <StateBanner type="error" title="Practice Arena Notice" message={error} />}

      {/* ==================== UNIFIED OVERVIEW ==================== */}
      {section === 'overview' && (
        <div className="space-y-6">
          {overview?.activeSession && (
            <StateBanner
              type="loading"
              title={`Active Assessment in Progress: ${overview.activeSession.title}`}
              message={`${overview.activeSession.total_questions} questions · Started ${new Date(
                overview.activeSession.started_at
              ).toLocaleString()}`}
              actionLabel={launching ? 'Loading...' : 'Resume Assessment'}
              onAction={() => void handleResumeActiveSession(overview.activeSession!.id)}
            />
          )}

          {/* Unified Real Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricTile
              label="Assessments Attempted"
              value={m?.totalAssessmentsAttempted ?? 0}
              hint="Submitted theory, mixed & aptitude runs"
            />
            <MetricTile
              label="Overall Accuracy"
              value={
                m?.overallAccuracy !== null && m?.overallAccuracy !== undefined
                  ? `${m.overallAccuracy}%`
                  : '—'
              }
              tone="olive"
              hint={`${m?.theoryQuestionsCompleted ?? 0} theory Qs · ${m?.codingProblemsSolved ?? 0} coding solved`}
            />
            <MetricTile
              label="Domains Covered"
              value={`${m?.domainsCovered ?? 0} / ${m?.totalDomains ?? 0}`}
              hint="Verified by sustained assessment evidence"
            />
            <MetricTile
              label="Assessment Streak"
              value={m && m.streakDays > 0 ? `${m.streakDays} day${m.streakDays === 1 ? '' : 's'}` : '0 days'}
              delta={m && m.streakDays > 0 ? 'Active' : undefined}
              tone={m && m.streakDays > 0 ? 'olive' : 'neutral'}
              hint={m && m.streakDays > 0 ? 'Based on real submission dates' : 'Complete an assessment today'}
            />
          </div>

          {/* 5 Section Entry Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                id: 'theory' as const,
                icon: <BookOpen className="w-4 h-4 text-[var(--accent-olive-strong)]" />,
                eyebrow: 'Section 1',
                title: 'Theory Assessment / MCQ Arena',
                desc: 'Filter by engineering department, domain, topic, and Beginner–Expert difficulty with single, multi-select, and numerical items.',
              },
              {
                id: 'coding' as const,
                icon: <Code2 className="w-4 h-4 text-[var(--accent-olive-strong)]" />,
                eyebrow: 'Section 2',
                title: 'Coding Arena IDE',
                desc: 'Solve DSA, Programming Foundations, Python AI/ML, and SQL challenges in an isolated execution sandbox.',
              },
              {
                id: 'coverage' as const,
                icon: <Compass className="w-4 h-4 text-[var(--accent-olive-strong)]" />,
                eyebrow: 'Section 3',
                title: 'Domain Coverage Tracker',
                desc: 'Track theory and coding coverage independently, synced with your Career Roadmap milestones and Skill Intelligence.',
              },
              {
                id: 'randomized' as const,
                icon: <Shuffle className="w-4 h-4 text-[var(--accent-olive-strong)]" />,
                eyebrow: 'Section 4',
                title: 'Randomized Mixed Challenge',
                desc: 'Smart non-repeating question selection across included/excluded domains, timed sprints, and weak-topic recovery.',
              },
              {
                id: 'aptitude' as const,
                icon: <Award className="w-4 h-4 text-[var(--accent-olive-strong)]" />,
                eyebrow: 'Section 5',
                title: 'Aptitude & Placement Prep',
                desc: 'Quantitative, Logical Reasoning, Verbal, Data Interpretation, and configurable placement simulations with negative marking.',
              },
            ].map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => setSection(card.id)}
                className="group m-surface m-surface-interactive rounded-3xl p-5 text-left flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[var(--accent-olive-strong)]">
                      {card.eyebrow}
                    </span>
                    <span className="w-8 h-8 rounded-xl bg-[var(--accent-gold-soft)] border border-[var(--border-gold)] flex items-center justify-center">
                      {card.icon}
                    </span>
                  </div>
                  <h3 className="font-display text-[17px] font-semibold text-[var(--text-primary)]">{card.title}</h3>
                  <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                    {card.desc}
                  </p>
                </div>
                <span className="text-[12.5px] font-semibold text-[var(--accent-gold-strong)] group-hover:translate-x-0.5 transition-transform">
                  Open Section →
                </span>
              </button>
            ))}

            {/* Weak Topics Card */}
            <div className="m-surface rounded-3xl p-5 flex flex-col justify-between gap-3 border-[var(--border-gold)]/70">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[var(--status-warning)]">
                    Diagnostics
                  </span>
                  <span className="w-8 h-8 rounded-xl bg-[var(--status-warning-bg)] border border-[var(--border-gold)] flex items-center justify-center">
                    <Flame className="w-4 h-4 text-[var(--status-warning)]" />
                  </span>
                </div>
                <h3 className="font-display text-[17px] font-semibold text-[var(--text-primary)]">Weak Topics Watchlist</h3>
                {m && m.weakTopics.length > 0 ? (
                  <ul className="space-y-1.5 text-[12.5px]">
                    {m.weakTopics.map((w) => (
                      <li key={w.domainId} className="flex justify-between">
                        <span>{w.domainName}</span>
                        <span className="font-mono-tech text-[var(--status-error)]">{w.score}%</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[12.5px] text-[var(--text-muted)]">
                    No weak domains flagged yet. Complete assessments to surface genuine performance gaps.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSection('coverage')}
                className="text-left text-[12.5px] font-semibold text-[var(--accent-olive-strong)] hover:text-[var(--accent-gold-strong)] hover:underline cursor-pointer"
              >
                Inspect Full Coverage →
              </button>
            </div>
          </div>

          {/* Recommendations + Recent Assessment History */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 m-surface rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[var(--accent-gold-strong)]" />
                <h3 className="font-display text-[17px] font-semibold">
                  Recommended Next Assessments
                </h3>
              </div>
              {!overview?.recommendations.length ? (
                <p className="text-[13px] text-[var(--text-muted)]">
                  Select a department or Career Roadmap to generate tailored next-step recommendations.
                </p>
              ) : (
                <div className="space-y-3">
                  {overview.recommendations.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-gold)] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10.5px] font-semibold uppercase px-2 py-0.5 rounded-full bg-[var(--accent-gold-soft)] border border-[var(--border-gold)] text-[var(--accent-gold-strong)]">
                            {rec.priority}
                          </span>
                          <span className="text-[14px] font-semibold">{rec.title}</span>
                        </div>
                        <p className="text-[12.5px] text-[var(--text-secondary)]">{rec.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRecommendationAction(rec)}
                        className="shrink-0 px-3.5 py-2 rounded-xl text-[12px] font-medium practice-btn-primary cursor-pointer"
                      >
                        {rec.actionLabel}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 m-surface rounded-3xl p-6 space-y-4">
              <h3 className="font-display text-[17px] font-semibold">Recent Assessment History</h3>
              {!overview?.recentHistory.length ? (
                <p className="text-[13px] text-[var(--text-muted)]">
                  No completed assessments yet. Your real scores, accuracy, and topic reports will appear here after your first submission.
                </p>
              ) : (
                <div className="space-y-3">
                  {overview.recentHistory.map((h) => (
                    <div
                      key={h.id}
                      className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-gold)] transition-colors space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[13.5px]">
                        <div>
                          <span className="font-semibold">{h.title}</span>
                          <span className="ml-2 text-[11px] uppercase font-mono-tech text-[var(--text-muted)]">
                            {h.sessionType}
                          </span>
                        </div>
                        <span className="font-mono-tech font-semibold">{h.scorePercent}%</span>
                      </div>
                      <ProgressBar value={h.scorePercent} />
                      <div className="flex justify-between text-[11.5px] text-[var(--text-muted)]">
                        <span>
                          {h.correctCount}/{h.totalQuestions} correct
                        </span>
                        <span>{new Date(h.submittedAt).toLocaleString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SECTION 1: THEORY ASSESSMENT ==================== */}
      {section === 'theory' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleLaunchTheory(e)}
            className="lg:col-span-8 m-surface rounded-3xl p-6 sm:p-8 space-y-6"
          >
            <div className="space-y-1 border-b border-[var(--border-subtle)] pb-4">
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
                Section 1 · Theory Assessment / MCQ Arena
              </div>
              <h2 className="font-display text-[22px] font-semibold">
                Configure Your Engineering Theory Assessment
              </h2>
              <p className="text-[13px] text-[var(--text-secondary)]">
                Includes single-correct, multi-select, numerical, scenario, interview, and technical troubleshooting items. Answers remain locked until submission.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Department / Discipline
                </label>
                <select
                  value={theoryCategory}
                  onChange={(e) => {
                    setTheoryCategory(e.target.value);
                    setTheoryDomain('');
                    setTheoryTopic('');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] practice-input"
                >
                  {theoryCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Subject / Domain
                </label>
                <select
                  value={theoryDomain}
                  onChange={(e) => {
                    setTheoryDomain(e.target.value);
                    setTheoryTopic('');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] practice-input"
                >
                  <option value="">All Domains in Department</option>
                  {theoryDomains.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.questionCount} Qs)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Specific Topic
                </label>
                <select
                  value={theoryTopic}
                  onChange={(e) => setTheoryTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] practice-input"
                >
                  <option value="">All Topics</option>
                  {theoryTopics.map((t) => (
                    <option key={t.id} value={t.name}>
                      {t.name} ({t.questionCount})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Difficulty Level
                </label>
                <select
                  value={theoryDifficulty}
                  onChange={(e) => setTheoryDifficulty(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] practice-input"
                >
                  <option value="All">All Levels (Adaptive)</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                  <option value="Expert">Expert</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Number of Questions
                </label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={theoryCount}
                  onChange={(e) => setTheoryCount(Number(e.target.value) || 5)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] practice-input"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Assessment Duration (Minutes, 0 = Untimed)
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={theoryMinutes}
                  onChange={(e) => setTheoryMinutes(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] practice-input"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={launching}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-[14px] font-medium practice-btn-primary disabled:opacity-50 cursor-pointer"
            >
              {launching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Target className="w-4 h-4" />}
              <span>{launching ? 'Preparing Assessment...' : 'Start Theory Assessment'}</span>
            </button>
          </form>

          <aside className="lg:col-span-4 m-surface rounded-3xl p-6 space-y-4">
            <h3 className="font-display text-[16px] font-semibold">Domains in Selected Department</h3>
            <div className="space-y-2.5">
              {theoryDomains.map((d) => (
                <div
                  key={d.id}
                  className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-[var(--border-gold)] transition-colors flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-[13px] font-semibold">{d.name}</div>
                    <div className="text-[11.5px] text-[var(--text-muted)]">
                      {d.questionCount} active questions
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleLaunchTheory(undefined, { categoryId: d.categoryId, domainId: d.id })}
                    className="px-3 py-1.5 rounded-xl text-[12px] font-medium practice-btn-secondary cursor-pointer"
                  >
                    Quick Start
                  </button>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* ==================== SECTION 2: CODING ARENA ==================== */}
      {section === 'coding' && (
        <CodingArenaView
          initialDomainFilter={codingInitialDomain}
          onDataChanged={() => void loadArenaData()}
        />
      )}

      {/* ==================== SECTION 3: DOMAIN COVERAGE ==================== */}
      {section === 'coverage' && (
        <DomainCoverageView
          onLaunchTheoryDomain={(catId, domId) => {
            setTheoryCategory(catId);
            setTheoryDomain(domId);
            setTheoryTopic('');
            setSection('theory');
          }}
          onLaunchCodingDomain={(domId) => {
            setCodingInitialDomain(domId);
            setSection('coding');
          }}
        />
      )}

      {/* ==================== SECTION 4: RANDOMIZED / MIXED CHALLENGE ==================== */}
      {section === 'randomized' && (
        <form onSubmit={handleLaunchMixed} className="m-surface rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1 border-b border-[var(--border-subtle)] pb-4">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
              Section 4 · Randomized Assessment / Mixed Challenge
            </div>
            <h2 className="font-display text-[22px] font-semibold">
              Smart Multi-Domain Challenge Engine
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Avoids immediate repetition, balances topic distribution across your selected career path, and targets weak areas when requested.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                Challenge Mode
              </label>
              <select
                value={mixMode}
                onChange={(e) => setMixMode(e.target.value as typeof mixMode)}
                className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] practice-input"
              >
                <option value="random_practice">Random Practice</option>
                <option value="timed_challenge">Timed Challenge</option>
                <option value="weak_topics">Weak Topic Challenge</option>
                <option value="full_mixed">Full Mixed Assessment</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                Department / Career Path
              </label>
              <select
                value={mixCategory}
                onChange={(e) => {
                  setMixCategory(e.target.value);
                  setMixIncludeDomains([]);
                  setMixExcludeDomains([]);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] practice-input"
              >
                <option value="all">Roadmap-Personalized / Cross-Discipline</option>
                {theoryCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                Difficulty
              </label>
              <select
                value={mixDifficulty}
                onChange={(e) => setMixDifficulty(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] practice-input"
              >
                <option value="All">Mixed Difficulties</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="Expert">Expert</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Questions
                </label>
                <input
                  type="number"
                  min={3}
                  max={35}
                  value={mixCount}
                  onChange={(e) => setMixCount(Number(e.target.value) || 10)}
                  className="w-full px-3 py-2.5 rounded-xl text-[13.5px] practice-input"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Mins (0=Free)
                </label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={mixMinutes}
                  onChange={(e) => setMixMinutes(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2.5 rounded-xl text-[13.5px] practice-input"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                Topics / Domains to Include (Optional — leave empty for automatic roadmap balance)
              </label>
              <div className="flex flex-wrap gap-2">
                {mixAvailableDomains.map((d) => {
                  const active = mixIncludeDomains.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() =>
                        toggleDomainChip(
                          d.id,
                          mixIncludeDomains,
                          setMixIncludeDomains,
                          mixExcludeDomains,
                          setMixExcludeDomains
                        )
                      }
                      className={`px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--accent-olive)] border-[var(--border-gold)] text-[#FCFBF8] shadow-xs'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-gold)]'
                      }`}
                    >
                      {d.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                Topics / Domains to Exclude
              </label>
              <div className="flex flex-wrap gap-2">
                {mixAvailableDomains.map((d) => {
                  const excluded = mixExcludeDomains.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() =>
                        toggleDomainChip(
                          d.id,
                          mixExcludeDomains,
                          setMixExcludeDomains,
                          mixIncludeDomains,
                          setMixIncludeDomains
                        )
                      }
                      className={`px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors cursor-pointer ${
                        excluded
                          ? 'bg-[var(--status-error-bg)] border-[var(--status-error)]/40 text-[var(--status-error)]'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-gold)]'
                      }`}
                    >
                      {excluded ? `Excluded: ${d.name}` : d.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={launching}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-[14px] font-medium practice-btn-primary disabled:opacity-50 cursor-pointer"
          >
            {launching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            <span>{launching ? 'Building Mixed Challenge...' : 'Launch Mixed Challenge'}</span>
          </button>
        </form>
      )}

      {/* ==================== SECTION 5: APTITUDE & LOGICAL REASONING ==================== */}
      {section === 'aptitude' && (
        <AptitudeArenaView onSessionStarted={(sess) => setActiveSession(sess)} />
      )}
    </div>
  );
};
