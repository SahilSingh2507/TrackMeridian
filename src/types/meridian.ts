export type ModuleId =
  | 'home'
  | 'roadmap'
  | 'skills'
  | 'learning'
  | 'practice'
  | 'interview'
  | 'projects'
  | 'placements'
  | 'passport'
  | 'connect'
  | 'developers';

export type ThemeMode = 'light' | 'dark';

export type AsyncViewState = 'idle' | 'loading' | 'success' | 'error';

export type UserRole = 'student' | 'developer' | 'admin';

export interface MeridianPreferences {
  theme: ThemeMode;
  audioEnabled: boolean;
  reducedMotionOverride: boolean;
}

export interface CareerInterests {
  domains: string[];
  targetRoles: string[];
  currentSkills: string[];
  targetSkills: string[];
  deferred?: boolean;
}

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  isSrmVerified: boolean;
  emailVerified: boolean;
  accountStatus: string;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface UserProfile {
  userId: string;
  fullName: string;
  mobileNumber: string;
  avatarUrl: string;
  headline: string;
  location: string;
  availability: string;
  bio: string;
  careerInterests: CareerInterests;
  passportSlug: string;
  visibilitySettings: {
    showAvailability: boolean;
    showScores: boolean;
  };
  profileCompleted: boolean;
  updatedAt: string;
}

export interface AcademicInformation {
  educationLevel: string;
  degree: string;
  department: string;
  branch: string;
  currentYear: string;
  institutionName: string;
}

export interface DeveloperContribution {
  date: string;
  summary: string;
  module: string;
}

export type WorkingGrade = 'S' | 'A' | 'B' | 'C' | 'D';
export type TeamStatus = 'Active' | 'Onboarding' | 'Inactive' | 'On Leave';

export interface DeveloperProfile {
  id: string;
  developerCode: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  department: string;
  branch: string;
  academicYear: string;
  responsibleDomain: string;
  sessionYear: string;
  reportingSenior: string;
  workingGrade: WorkingGrade;
  teamStatus: TeamStatus;
  teamId: string;
  teamName: string;
  teamDescription: string;
  teamFocusArea: string;
  teamResponsibilities: string[];
  teamLead: string;
  designation: string;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isFounder: boolean;
  privilegeLabel?: string;
  claimedAt: string | null;
  skills: string[];
  joiningDate: string;
  contributionHistory: DeveloperContribution[];
  accountStatus: string;
}

export interface TeamMemberRecord {
  id: string;
  userId: string | null;
  developerCode: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  designation: string;
  responsibleDomain: string;
  department: string;
  sessionYear: string;
  reportingSenior: string;
  joiningDate: string;
  teamStatus: TeamStatus;
  workingGrade: WorkingGrade;
  teamId: string;
  teamName: string;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isFounder: boolean;
  privilegeLabel?: string;
  skills: string[];
  accountStatus: string;
  claimedAt: string | null;
  isClaimed: boolean;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
}

export interface QrInspectResponse {
  valid: boolean;
  mode: 'onboarding' | 'login';
  developerCode?: string;
  maskedMemberId?: string;
  maskedName?: string;
  maskedEmail: string | null;
  hasAssignedEmail?: boolean;
  teamName: string;
  designation: string;
  department?: string;
  responsibleDomain?: string;
  sessionYear?: string;
  expiresAt: string | null;
  reusable?: boolean;
  challengeRequired: boolean;
}

export interface SessionContext {
  authenticated: boolean;
  user?: AuthUser;
  profile?: UserProfile | null;
  academic?: AcademicInformation | null;
  preferences?: MeridianPreferences;
  developerProfile?: DeveloperProfile | null;
}

export interface CareerCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
}

export interface CareerSpecialization {
  id: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  name: string;
  aliases: string[];
  coreSkills: string[];
  targetRoles: string[];
  summary: string;
  matchScore?: number;
}

export interface CredibleResource {
  id: string;
  title: string;
  providerOrSource: string;
  resourceType: string;
  url: string;
  description: string;
}

export interface RoadmapStage {
  id: string;
  order: number;
  name: string;
  description: string;
}

export interface RoadmapMilestoneDetail {
  id: string;
  roadmapId: string;
  stageId: string;
  stageOrder: number;
  stageName: string;
  title: string;
  skillName: string;
  learningObjectives: string[];
  prerequisites: string[];
  resources: CredibleResource[];
  practicalExercises: string[];
  projectRecommendations: string[];
  estimatedHours: number;
  completionCriteria: string;
  assessments: string[];
  completed: boolean;
  hoursLogged: number;
  notes: string;
  completedAt: string | null;
}

export interface CareerRoadmap {
  id: string;
  specializationId: string;
  title: string;
  categoryName: string;
  targetRole: string;
  experienceLevel: string;
  existingSkills: string[];
  academicStage: string;
  weeklyHours: number;
  targetTimeline: string;
  skillGaps: string[];
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
  readiness: number;
  completedCount: number;
  totalCount: number;
  totalEstimatedHours: number;
  remainingHours: number;
  loggedHours: number;
  stages: RoadmapStage[];
  milestones: RoadmapMilestoneDetail[];
}

export interface WorkspaceSummary {
  readinessIndex: number;
  roadmapsCount: number;
  primaryRoadmapTitle: string | null;
  completedMilestones: number;
  totalMilestones: number;
  skillsCount: number;
  projectsCount: number;
  placementsCount: number;
  interviewsCount: number;
  practiceAttemptsCount: number;
  practiceCorrectCount: number;
  savedLearningCount: number;
}

export interface SkillMetric {
  id: string;
  name: string;
  domain: string;
  current: number;
  target: number;
  delta: number;
  lastAssessed: string;
  recommendation: string;
}

export interface LearningResource {
  id: string;
  title: string;
  authorOrSource: string;
  type: string;
  url: string;
  track: string;
  duration: string;
  progress: number;
  saved: boolean;
  summary: string;
}

export interface PracticeQuestion {
  id: string;
  category: string;
  difficulty: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export type ArenaDifficulty = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
export type ArenaQuestionType =
  | 'single'
  | 'multiple'
  | 'numerical'
  | 'scenario'
  | 'application'
  | 'interview'
  | 'troubleshooting';

export type SelectedAnswerPayload =
  | { index: number }
  | { indices: number[] }
  | { value: string }
  | null;

export interface ArenaQuestionItem {
  id: string;
  categoryId: string;
  domainId: string;
  topicId: string;
  department: string;
  domainName: string;
  topicName: string;
  difficulty: ArenaDifficulty;
  questionType: ArenaQuestionType;
  sectionKind: 'theory' | 'aptitude';
  prompt: string;
  options: string[];
  tags: string[];
  estimatedSeconds: number;
  sourceProvenance: string;
  selectedAnswer: SelectedAnswerPayload;
  markedForReview: boolean;
  timeSpentSeconds: number;
  isCorrect?: boolean;
  attempted?: boolean;
  correctAnswer?:
    | { kind: 'single'; index: number }
    | { kind: 'multiple'; indices: number[] }
    | { kind: 'numerical'; value: number; tolerance?: number; unit?: string };
  explanation?: string;
}

export interface ArenaTopicBreakdown {
  domainId: string;
  domainName: string;
  topicName: string;
  total: number;
  correct: number;
  attempted: number;
  accuracy: number;
}

export interface ArenaSession {
  id: string;
  sessionType: 'theory' | 'randomized' | 'aptitude';
  mode: string;
  title: string;
  status: 'active' | 'submitted';
  totalQuestions: number;
  timeLimitSeconds: number;
  startedAt: string;
  submittedAt?: string | null;
  scorePercent?: number;
  correctCount?: number;
  earnedPoints?: number;
  maxPoints?: number;
  timeSpentSeconds?: number;
  config: Record<string, unknown>;
  topicBreakdown?: ArenaTopicBreakdown[];
  passedCutoff?: boolean;
  questions: ArenaQuestionItem[];
}

export interface ArenaSubmissionResult {
  sessionId: string;
  sessionType: 'theory' | 'randomized' | 'aptitude';
  title: string;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  earnedPoints: number;
  maxPoints: number;
  negativeMarking: number;
  cutoffPercent: number;
  passedCutoff: boolean;
  timeSpentSeconds: number;
  topicBreakdown: ArenaTopicBreakdown[];
  questions: ArenaQuestionItem[];
}

export interface PracticeOverviewData {
  personalization: {
    department: string;
    branch: string;
    recommendedCategoryId: string;
    primaryRoadmap: {
      id: string;
      title: string;
      categoryName: string;
      targetRole: string;
      specializationId: string;
      skillGaps: string[];
    } | null;
    completedMilestonesCount: number;
  };
  metrics: {
    totalAssessmentsAttempted: number;
    overallAccuracy: number | null;
    codingProblemsSolved: number;
    codingProblemsAttempted: number;
    theoryQuestionsCompleted: number;
    theoryAccuracy: number | null;
    domainsCovered: number;
    totalDomains: number;
    weakTopics: { domainId: string; domainName: string; score: number }[];
    streakDays: number;
    bankStats: {
      theoryAndAptitudeCount: number;
      codingProblemsCount: number;
    };
  };
  activeSession: {
    id: string;
    session_type: 'theory' | 'randomized' | 'aptitude';
    title: string;
    total_questions: number;
    started_at: string;
  } | null;
  recentHistory: {
    id: string;
    sessionType: string;
    mode: string;
    title: string;
    totalQuestions: number;
    correctCount: number;
    scorePercent: number;
    timeSpentSeconds: number;
    submittedAt: string;
  }[];
  recommendations: {
    id: string;
    priority: string;
    targetSection: 'theory' | 'coding' | 'aptitude';
    domainId: string;
    title: string;
    reason: string;
    actionLabel: string;
  }[];
}

export interface LanguageRuntimeInfo {
  available: boolean;
  label: string;
  bin: string | null;
}

export interface PracticeCatalogData {
  recommendedCategoryId: string;
  relevantDomainIds: string[];
  categories: {
    id: string;
    name: string;
    slug: string;
    description: string;
    sectionType: 'theory' | 'aptitude';
  }[];
  domains: {
    id: string;
    categoryId: string;
    name: string;
    slug: string;
    description: string;
    questionCount: number;
  }[];
  topics: {
    id: string;
    domainId: string;
    name: string;
    questionCount: number;
  }[];
  placementPresets: {
    id: string;
    title: string;
    originType: string;
    badge: string;
    description: string;
    timeLimitMinutes: number;
    totalQuestions: number;
    negativeMarking: number;
    cutoffPercent: number;
    difficulty: string;
    sectionDistribution: Record<string, number>;
  }[];
  runtimes: Record<string, LanguageRuntimeInfo>;
}

export interface CodingProblemSummary {
  id: string;
  title: string;
  slug: string;
  category: string;
  topic: string;
  domainId: string;
  department: string;
  difficulty: ArenaDifficulty;
  expectedComplexity: string;
  supportedLanguages: string[];
  tags: string[];
  userStatus: 'Solved' | 'Attempted' | 'Unsolved';
}

export interface CodingProblemDetail extends CodingProblemSummary {
  problemStatement: string;
  constraints: string[];
  examples: { input: string; output: string; explanation?: string }[];
  starterCode: Record<string, string>;
  timeLimitMs: number;
  memoryLimitMb: number;
  totalTestCases: number;
  sampleCases: {
    id: string;
    input: string;
    expectedOutput: string;
    explanation: string;
  }[];
}

export interface CodeEvaluationResponse {
  submissionId: string;
  evaluation: {
    status: string;
    passedCases: number;
    totalCases: number;
    executionTimeMs: number;
    stdoutPreview: string;
    stderrPreview: string;
    results: {
      caseNumber: number;
      isHidden: boolean;
      passed: boolean;
      status: string;
      executionTimeMs: number;
      actualOutput: string;
      expectedOutput: string;
      stderr: string;
    }[];
  };
}

export interface DomainCoverageEntry {
  domainId: string;
  domainName: string;
  categoryId: string;
  categoryName: string;
  sectionType: 'theory' | 'aptitude';
  isRoadmapAligned: boolean;
  hasCompletedMilestone: boolean;
  hasCodingProblems: boolean;
  availableQuestions: number;
  availableCodingProblems: number;
  theoryStatus: string;
  codingStatus: string;
  overallStatus: 'Not Started' | 'In Progress' | 'Assessed' | 'Needs Improvement' | 'Strong Performance';
  theoryAttempts: number;
  theoryCorrect: number;
  theoryLatestScore: number | null;
  theoryBestScore: number | null;
  codingAttempts: number;
  codingSolved: number;
  codingBestScore: number | null;
  highestDifficulty: string;
  lastAssessedAt: string | null;
  recommendedAction: string;
  recommendedResource: { id: string; title: string; url: string } | null;
}

export interface AptitudeDashboardData {
  metrics: {
    overallScore: number | null;
    totalAttempted: number;
    totalCorrect: number;
    quantitativeAccuracy: number | null;
    logicalAccuracy: number | null;
    verbalAccuracy: number | null;
    diAccuracy: number | null;
    avgTimePerQuestionSec: number | null;
  };
  weakAreas: { domainId: string; name: string; accuracy: number | null; attempted: number }[];
  presets: PracticeCatalogData['placementPresets'];
  history: {
    id: string;
    title: string;
    scorePercent: number;
    correctCount: number;
    totalQuestions: number;
    earnedPoints: number;
    timeSpentSeconds: number;
    submittedAt: string;
  }[];
}

export interface InterviewSession {
  id: string;
  title: string;
  mode: 'System Design' | 'Behavioral Leadership' | 'Architecture Review' | 'ML Systems';
  date: string;
  duration: string;
  overallScore: number;
  clarity: number;
  structure: number;
  depth: number;
  summaryNote: string;
}

export interface EngineeringProject {
  id: string;
  name: string;
  tagline: string;
  status: string;
  readiness: number;
  repoUrl: string;
  stack: { name: string; share: number }[];
  weeklyCommits: number[];
  featuredInPassport: boolean;
  architectureNodes: string[];
}

export interface PlacementOpportunity {
  id: string;
  company: string;
  role: string;
  location: string;
  fitScore: number;
  stage: 'Saved' | 'Applied' | 'Technical Screen' | 'Final Loop' | 'Offer';
  deadline: string;
  compensationBand: string;
  notes: string;
}

export interface ConnectProfile {
  id: string;
  name: string;
  role: string;
  company: string;
  companyId?: string;
  contactType?: 'recruiter' | 'founder' | 'engineer' | 'mentor' | 'alumni';
  sharedContext: string;
  status: 'Draft Ready' | 'Sent' | 'In Conversation';
  outreachNote: string;
  linkedinUrl?: string;
  publicProfileUrl?: string;
  verifiedEmail?: string;
  emailVerifiedByUser?: boolean;
  sourceAttribution?: string;
  lastVerifiedAt?: string;
  updatedAt: string;
}

export interface DeveloperAssignment {
  id: string;
  key: string;
  title: string;
  owner: string;
  status: 'In Progress' | 'In Review' | 'Shipped' | 'Blocked';
  priority: 'P0' | 'P1' | 'P2';
  branch: string;
  updatedAt: string;
}

export interface DeveloperWorkspaceData {
  developer: DeveloperProfile;
  team: {
    id: string;
    name: string;
    description: string;
    leadName: string;
    focusArea: string;
    responsibilities: string[];
  } | null;
  teammates: {
    id: string;
    developerCode: string;
    fullName: string;
    designation: string;
    department: string;
    branch: string;
    academicYear: string;
    skills: string[];
    accountStatus: string;
  }[];
  tasks: DeveloperAssignment[];
  updates: {
    id: string;
    teamId: string;
    authorName: string;
    title: string;
    summary: string;
    category: string;
    createdAt: string;
  }[];
  adminData: {
    allDevelopers: TeamMemberRecord[];
    teams: { id: string; name: string; focus_area: string }[];
    invitations: {
      id: string;
      developer_account_id?: string;
      developer_code: string;
      full_name: string;
      token_prefix: string;
      label: string;
      created_by: string;
      single_use: number;
      expires_at: string | null;
      used_at: string | null;
      deactivated_at?: string | null;
      revoked_at: string | null;
      created_at: string;
    }[];
    auditEvents: {
      id: string;
      actor_identifier: string;
      event_type: string;
      status: string;
      metadata?: Record<string, unknown>;
      created_at: string;
    }[];
    isSuperAdmin: boolean;
  } | null;
}

// ==================== INDUSTRY-DRIVEN ENGINEERING ROADMAP TYPES ====================

export type SkillPriority = 'essential' | 'recommended' | 'optional';

export interface IndustryCatalogRoleSummary {
  roleId: string;
  roleTitle: string;
  specializationId: string;
  specializationName: string;
  domainId: string;
  domainName: string;
  domainSlug: string;
  isBenchmarkRole: boolean;
  headline: string;
  coreSkills: string[];
}

export interface IndustryCatalogDomain {
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  specializationsCount: number;
  roles: IndustryCatalogRoleSummary[];
}

export interface IndustryCoverageReport {
  generatedAt: string;
  totalDisciplines: number;
  totalSpecializations: number;
  benchmarkRolesVerified: number;
  benchmarkChecks: {
    roleId: string;
    roleTitle: string;
    domainName: string;
    specializationName: string;
    essentialSkillsCount: number;
    totalSkillsCount: number;
    modulesCount: number;
    topicsCount: number;
    exercisesCount: number;
    toolsCount: number;
    projectsCount: number;
    interviewQuestionsCount: number;
    handwrittenNotesSupported: boolean;
    status: string;
  }[];
  disciplineSummary: {
    categoryId: string;
    categoryName: string;
    slug: string;
    specializationsCount: number;
    dedicatedIndustryRolesCount: number;
    totalTargetRoles: number;
    handwrittenNotesEngine: string;
    toolEcosystemAvailable: boolean;
    domainProjectsAvailable: boolean;
  }[];
}

export interface IndustrySkillItem {
  name: string;
  priority: SkillPriority;
  level: string;
}

export interface IndustrySkillCategory {
  categoryName: string;
  skills: IndustrySkillItem[];
}

export interface IndustryTopic {
  id: string;
  title: string;
  difficulty: string;
  estimatedMinutes: number;
  prerequisites: string[];
  exercises: string[];
}

export interface IndustryLearningModule {
  id: string;
  order: number;
  title: string;
  description: string;
  topics: IndustryTopic[];
}

export interface IndustryToolSpec {
  name: string;
  category: string;
  licenseType: 'Free / Open Source' | 'Commercial (Paid)' | 'Educational / Student License Available' | 'Freemium';
  licenseNote: string;
  whatItIsUsedFor: string;
  whereCompaniesUseIt: string;
  prerequisites: string[];
  tutorials: string[];
  guidedExercises: string[];
  realisticToolProject: string;
}

export interface IndustryProjectSpec {
  id: string;
  title: string;
  industryContext: string;
  problemStatement: string;
  requiredKnowledge: string[];
  toolsAndSoftware: string[];
  steps: string[];
  deliverables: string[];
  evaluationCriteria: string[];
  portfolioGuidance: string;
  interviewQuestions: string[];
}

export interface IndustryPlacementPrep {
  interviewQuestions: {
    question: string;
    expectedPoints: string;
    commonTrap: string;
  }[];
  caseStudy: {
    title: string;
    scenario: string;
    analysisPrompts: string[];
  };
  toolAssessment: string;
  resumeKeywords: string[];
}

export interface IndustryJobRoleProfile {
  roleId: string;
  roleTitle: string;
  domainId: string;
  domainName: string;
  domainSlug: string;
  specializationId: string;
  specializationName: string;
  isBenchmarkRole: boolean;
  headline: string;
  companyExpectations: string[];
  entryLevelExpectations: string[];
  advancedSpecializationSkills: string[];
  commonInterviewRequirements: string[];
  industryStandards: string[];
  skillCategories: IndustrySkillCategory[];
  modules: IndustryLearningModule[];
  tools: IndustryToolSpec[];
  projects: IndustryProjectSpec[];
  placementPrep: IndustryPlacementPrep;
}

export interface HandwrittenNoteData {
  topicId: string;
  topicTitle: string;
  roleId: string;
  roleTitle: string;
  domainName: string;
  domainSlug: string;
  difficulty: string;
  notebookStyle: 'engineering_grid' | 'ruled_lab' | 'blueprint_slate' | 'circuit_pad' | 'process_log';
  notebookTab: string;
  estimatedReadMinutes: number;
  highlightedDefinitions: { term: string; definition: string; color: 'yellow' | 'olive' | 'coral' }[];
  fundamentalsToAdvanced: { heading: string; body: string }[];
  mathematicalDerivations: { title: string; steps: string[] }[];
  diagramSpec: {
    diagramType: string;
    title: string;
    caption: string;
    annotations: string[];
  };
  solvedNumerical: {
    title: string;
    given: string;
    toFind: string;
    formulaUsed: string;
    stepByStepSolution: string[];
    finalAnswer: string;
    engineeringSanityCheck: string;
  };
  industryExample: string;
  commonMistakes: string[];
  advancedInsights: string;
  formulaSheet: { label: string; expr: string }[];
  interviewExplainer: string;
  quiz: { id: string; prompt: string; options: string[] }[];
}

export interface IndustryVideoResource {
  id: string;
  creatorName: string;
  creatorCredential: string;
  creatorRegion: string;
  sourceTier: 'industry_practitioner' | 'tool_expert' | 'case_study_creator' | 'technical_educator' | 'supplementary_academic';
  videoTitle: string;
  videoId: string | null;
  videoUrl: string;
  thumbnailUrl: string | null;
  language: string;
  duration: string;
  difficulty: string;
  skillsCovered: string[];
  whyRecommended: string;
  industryRelevance: string;
  verificationStatus: 'verified' | 'unverified';
  verificationSource: string;
}

export interface IndustryResourceBundle {
  roleId: string;
  roleTitle: string;
  youtubeApiConfigured: boolean;
  primaryIndustryResources: IndustryVideoResource[];
  supplementaryAcademicResources: IndustryVideoResource[];
}

export interface IndustryRoleProgression {
  roleId: string;
  roleTitle: string;
  overallReadiness: number;
  readinessTier: string;
  criteriaBreakdown: {
    key: string;
    label: string;
    weightPercent: number;
    scorePercent: number;
  }[];
  stats: {
    totalTopics: number;
    masteredCount: number;
    practicedCount: number;
    inProgressCount: number;
    doneToolTasks: number;
    totalToolTasks: number;
    completedProjectsCount: number;
    totalProjectsCount: number;
  };
  topicProgress: Record<
    string,
    {
      topicId: string;
      topicTitle: string;
      notesRead: boolean;
      exercisesCompleted: number[];
      quizAttempts: number;
      bestQuizScore: number;
      masteryStatus: 'not_started' | 'in_progress' | 'practiced' | 'mastered';
      revisionCount: number;
      nextRevisionAt: string | null;
      lastStudiedAt: string;
    }
  >;
  toolProgress: Record<
    string,
    {
      toolName: string;
      exercisesDone: number[];
      projectCompleted: boolean;
      updatedAt: string;
    }
  >;
  projectProgress: Record<
    string,
    {
      projectId: string;
      completedSteps: number[];
      deliverablesChecked: number[];
      status: 'not_started' | 'in_progress' | 'completed';
      reflectionNotes: string;
      linkedUserProjectId: string | null;
      updatedAt: string;
    }
  >;
  placementProgress: {
    practicedQuestions: number[];
    caseStudyCompleted: boolean;
    caseStudyNotes: string;
    toolAssessmentCompleted: boolean;
    resumeKeywordsChecked: string[];
    projectPitchNotes: string;
  };
  revisionDue: {
    topicId: string;
    topicTitle: string;
    nextRevisionAt: string;
    masteryStatus: string;
  }[];
  skillGapAnalysis: {
    skillName: string;
    priority: SkillPriority;
    status: string;
  }[];
  disclaimer: string;
}

export interface AIGeneratedStudyContent {
  generatorMode: 'live_ai' | 'domain_engine';
  providerLabel: string;
  mode: string;
  topicTitle: string;
  title: string;
  sections: { heading: string; body: string }[];
  disclaimer: string;
}

// ==================== MERIDIAN CONNECT INTELLIGENCE PLATFORM TYPES ====================

export type ConnectTabId =
  | 'overview'
  | 'discover'
  | 'radar'
  | 'startups'
  | 'opportunities'
  | 'outreach'
  | 'people'
  | 'tracker'
  | 'followups'
  | 'analytics';

export type CareerTimingStatus = 'ready_to_apply' | 'nearly_ready' | 'developing_skills';

export interface ConnectSkillEvidence {
  name: string;
  canonicalKey: string;
  learningProgressPct: number;
  demonstratedProficiencyPct: number;
  evidenceSources: string[];
}

export interface ConnectUserCareerProfile {
  userId: string;
  fullName: string;
  email: string;
  isSrmVerified: boolean;
  headline: string;
  location: string;
  availability: string;
  bio: string;
  passportSlug: string;
  academic: AcademicInformation;
  interests: CareerInterests;
  detectedDomains: string[];
  primaryRoadmap: {
    id: string;
    specializationId: string;
    title: string;
    categoryName: string;
    targetRole: string;
    experienceLevel: string;
    completedCount: number;
    totalCount: number;
    progressPct: number;
  } | null;
  skillsLedger: ConnectSkillEvidence[];
  projects: EngineeringProject[];
  completedProjectsCount: number;
  solvedCodingCount: number;
  interviewsCount: number;
  avgInterviewScore: number;
  learningItemsCount: number;
  learningProgressPct: number;
  demonstratedProficiencyPct: number;
  careerTimingStatus: CareerTimingStatus;
  timingHeadline: string;
  timingReasoning: string;
  nextGateToReady: string;
  preferences: {
    preferredWorkModes: string[];
    preferredLocations: string[];
    preferredCompanyCategories: string[];
    targetRoleTypes: string[];
  };
  computedAt: string;
}

export interface ConnectCompanyLeader {
  name: string;
  role: string;
  profileUrl: string;
  source: string;
}

export interface ConnectCompany {
  id: string;
  slug: string;
  name: string;
  category: string;
  secondaryCategories: string[];
  isStartup: boolean;
  foundingYear: number | null;
  fundingStage: string;
  sizeBand: string;
  domains: string[];
  specializations: string[];
  roleTypes: string[];
  experienceLevels: string[];
  requiredSkills: string[];
  techStack: string[];
  location: string;
  country: string;
  workModes: string[];
  websiteUrl: string;
  careersUrl: string;
  description: string;
  productsFocus: string;
  hiringSignalStatus: 'verified_opening' | 'careers_portal' | 'speculative_outreach';
  verificationConfidence: 'verified' | 'public_record' | 'unverified_signal';
  publicLeaders: ConnectCompanyLeader[];
  lastVerifiedAt: string;
}

export interface ConnectMatchedSkill {
  name: string;
  demonstratedPct: number;
  learningPct: number;
  isVerified: boolean;
  evidence: string;
}

export interface ConnectMissingSkill {
  name: string;
  importance: 'critical' | 'important' | 'nice_to_have';
  currentDemonstratedPct: number;
  currentLearningPct: number;
  gapPct: number;
  roadmapRoleId: string;
  roadmapRoleTitle: string;
  roadmapModuleTitle: string;
  learningResourceId: string;
  learningResourceTitle: string;
  learningResourceUrl: string;
  estimatedHours: number;
  practicalProjectTip: string;
}

export interface ConnectCompanyMatch {
  companyId: string;
  compatibilityScore: number;
  domainAlignmentScore: number;
  demonstratedFitScore: number;
  learningAlignmentScore: number;
  projectRelevanceScore: number;
  timingStatus: CareerTimingStatus;
  status: 'matched' | 'saved' | 'shortlisted' | 'dismissed';
  whyMatches: string[];
  explanation: {
    summary: string;
    breakdown: {
      domainAlignment: number;
      demonstratedFit: number;
      learningTrajectory: number;
      projectRelevance: number;
    };
    disclaimer: string;
  };
  matchedSkills: ConnectMatchedSkill[];
  missingSkills: ConnectMissingSkill[];
  eligibilityGaps: string[];
  recommendedModules: {
    skillName: string;
    roadmapRoleId: string;
    roadmapRoleTitle: string;
    moduleTitle: string;
    learningResourceId: string;
    learningResourceTitle: string;
    estimatedHours: number;
  }[];
  suggestedProject: {
    title: string;
    description: string;
    targetSkills: string[];
  };
  matchingProjects: {
    projectId: string;
    projectName: string;
    readiness: number;
    matchedTech: string[];
    reason: string;
  }[];
  outreachRecommendation: string;
  meetsEligibility: boolean;
}

export interface ConnectCompanyListItem {
  company: ConnectCompany;
  match: ConnectCompanyMatch;
  opportunitiesCount?: number;
  verifiedOpeningsCount?: number;
  hasVerifiedOpening?: boolean;
}

export interface ConnectOpportunity {
  id: string;
  companyId: string | null;
  userId: string | null;
  companyName: string;
  title: string;
  roleType: 'internship' | 'full_time' | 'research' | 'collaboration';
  engineeringDomain: string;
  workMode: string;
  location: string;
  experienceLevel: string;
  requiredSkills: string[];
  eligibilityCriteria: string[];
  description: string;
  sourceName: string;
  sourceUrl: string;
  verificationStatus: 'verified_active' | 'careers_link_only' | 'unverified_signal' | 'speculative';
  isStale: boolean;
  lastVerifiedAt: string;
  createdAt: string;
  company?: ConnectCompany | null;
  fitPreview?: {
    fitScore: number;
    timingVerdict: CareerTimingStatus;
    matchedCount: number;
    missingCount: number;
  };
}

export interface ConnectOutreachDraft {
  id: string;
  companyId: string | null;
  opportunityId: string | null;
  contactId: string | null;
  outreachMode: 'recruiter' | 'founder' | 'mentor';
  goalType: string;
  channel: 'cold_email' | 'linkedin_connect' | 'linkedin_followup' | 'thank_you' | 'referral_request';
  tone: 'professional' | 'friendly' | 'concise';
  subjectLine: string;
  bodyText: string;
  recipientName: string;
  recipientRole: string;
  recipientEmail: string;
  recipientVerified: boolean;
  aiReasoning: string[];
  evidenceUsed: { type: string; label: string; detail: string }[];
  status: 'draft' | 'approved' | 'sent_confirmed';
  createdAt: string;
  updatedAt: string;
}

export interface ConnectOutreachHistoryItem {
  id: string;
  draftId: string | null;
  companyId: string | null;
  companyName: string;
  contactId: string | null;
  channel: string;
  recipientName: string;
  recipientEmail: string;
  subjectLine: string;
  bodySnapshot: string;
  userConfirmedSent: boolean;
  deliveryNote: string;
  responseStatus: 'awaiting_reply' | 'replied' | 'interview' | 'connected' | 'no_response';
  sentAt: string;
  repliedAt: string | null;
  responseSummary: string;
}

export type OpportunityTrackerStatus =
  | 'Discovered'
  | 'Matched'
  | 'Opportunity Found'
  | 'Shortlisted'
  | 'Outreach Drafted'
  | 'Contacted'
  | 'Replied'
  | 'Interview'
  | 'Selected'
  | 'Rejected'
  | 'Closed';

export interface ConnectApplication {
  id: string;
  companyId: string | null;
  opportunityId: string | null;
  companyName: string;
  roleTitle: string;
  opportunityType: string;
  sourceType: 'verified_opening' | 'careers_portal' | 'speculative_outreach';
  sourceUrl: string;
  lastVerifiedAt: string;
  status: OpportunityTrackerStatus;
  appliedDate: string;
  jobDescription: string;
  notes: string;
  responseNotes: string;
  interviewStage: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConnectFollowUp {
  id: string;
  outreachHistoryId: string | null;
  applicationId: string | null;
  companyId: string | null;
  contactId: string | null;
  recipientName: string;
  companyName: string;
  subjectLine: string;
  channel: string;
  sentAt: string;
  daysSinceSent: number;
  recommendedDate: string;
  scheduledDate: string;
  status: 'pending' | 'draft_ready' | 'completed' | 'dismissed';
  priority: 'low' | 'medium' | 'high';
  contextSummary: string;
  suggestedDraft: string;
  nextBestAction: string;
  dueNow: boolean;
}

export interface ConnectOverviewData {
  profile: ConnectUserCareerProfile;
  stats: {
    companiesDiscovered: number;
    relevantMatches: number;
    savedCompanies: number;
    verifiedOpportunitiesFound: number;
    careerPortalsAvailable: number;
    draftsGenerated: number;
    messagesSent: number;
    pendingFollowUps: number;
    trackedApplications: number;
    contactsCount: number;
  };
  topMatches: ConnectCompanyListItem[];
  recentStartups: ConnectCompanyListItem[];
  recommendedOpportunities: ConnectOpportunity[];
  pendingFollowUps: ConnectFollowUp[];
  recentOutreach: ConnectOutreachHistoryItem[];
  topSkillGaps: {
    skillName: string;
    affectedCompanies: number;
    importance: string;
    roadmapRoleId: string;
    roadmapRoleTitle: string;
    roadmapModuleTitle: string;
    learningResourceTitle: string;
    estimatedHours: number;
  }[];
  categories: string[];
  domains: string[];
}

export interface ConnectFitSimulation {
  fitScore: number;
  timingVerdict: CareerTimingStatus;
  extractedSkills: string[];
  matchedSkills: { name: string; demonstratedPct: number; learningPct: number; evidence: string }[];
  missingSkills: ConnectMissingSkill[];
  eligibilityGaps: string[];
  projectRelevance: {
    projectId: string;
    projectName: string;
    readiness: number;
    matchedSkills: string[];
    relevanceLabel: string;
  }[];
  prepRecommendations: string[];
  disclaimer: string;
}

export interface ConnectAnalyticsData {
  metrics: {
    companiesDiscovered: number;
    relevantCompanyMatches: number;
    savedCompanies: number;
    verifiedOpportunitiesFound: number;
    outreachDraftsGenerated: number;
    messagesSent: number;
    repliesReceived: number;
    successfulConnections: number;
    interviews: number;
    followUpsPending: number;
    responseRate: number;
  };
  weeklyProgress: { label: string; sent: number; replies: number; draftsCreated: number }[];
  applicationFunnel: { status: OpportunityTrackerStatus; count: number }[];
  recentActivities: { id: string; activityType: string; summary: string; createdAt: string }[];
}

export type ActivityCategory =
  | 'Coding Arena'
  | 'Practice Arena'
  | 'Learning Hub'
  | 'Career Roadmap'
  | 'Projects'
  | 'Certifications';

export interface PassportActivityTask {
  id: string;
  category: ActivityCategory;
  eventType: string;
  title: string;
  occurredAt: string;
  metadata?: Record<string, unknown>;
}

export interface PassportActivityDay {
  date: string;
  count: number;
  intensity: 0 | 1 | 2 | 3 | 4;
  categories: ActivityCategory[];
  tasks: PassportActivityTask[];
}

export interface PassportActivityReport {
  selectedYear: number;
  availableYears: number[];
  todayLocal: string;
  stats: {
    totalActiveDays: number;
    currentStreak: number;
    longestStreak: number;
    totalActivities: number;
    allTimeActiveDays: number;
    allTimeActivities: number;
  };
  days: Record<string, PassportActivityDay>;
}

// ==================== MULTIDISCIPLINARY AI INTERVIEW STUDIO ====================
export interface InterviewDomainSpecialization {
  id: string;
  name: string;
  coreSkills: string[];
  targetRoles: string[];
  summary: string;
}

export interface InterviewWhiteboardNode {
  id: string;
  type: string;
  label: string;
  x: number;
  y: number;
  spec?: string;
}

export interface InterviewWhiteboardEdge {
  id: string;
  from: string;
  to: string;
  label: string;
}

export interface InterviewDomainBlueprint {
  domainId: string;
  domainName: string;
  practicalType: 'coding' | 'numerical';
  whiteboardKind: string;
  standards: string[];
  coreSubjects: string[];
  tools: string[];
  rubricWeights: {
    technicalAccuracy: string;
    engineeringConcepts: string;
    problemSolving: string;
    practicalUnderstanding: string;
  };
  whiteboard: {
    title: string;
    prompt: string;
    nodePalette: { type: string; label: string; color: string }[];
  };
  specializations: InterviewDomainSpecialization[];
}

export interface InterviewCompanyProfile {
  id: string;
  name: string;
  companyType: string;
  domains: string[];
  rounds: string[];
  emphasis: string;
  openingPrompt: string;
}

export interface ParsedResumeProfile {
  analysisSource: string;
  detectedDomainId: string;
  detectedDomainName: string;
  specialization: string;
  education: string[];
  skills: string[];
  tools: string[];
  projects: { name: string; summary: string }[];
  experienceHighlights: string[];
  tailoredQuestions: string[];
}

export interface InterviewStudioConfig {
  domains: InterviewDomainBlueprint[];
  interviewModes: { id: string; label: string; description: string }[];
  experienceLevels: { id: string; label: string; defaultDifficulty: ArenaDifficulty }[];
  companies: InterviewCompanyProfile[];
  runtimes: Record<string, LanguageRuntimeInfo>;
  personalization: {
    recommendedDomainId: string;
    department: string;
    branch: string;
    primaryRoadmap: {
      id: string;
      title: string;
      targetRole: string;
      specializationId: string;
      experienceLevel: string;
    } | null;
    projects: { id: string; name: string; tagline: string; stack: string[] }[];
  };
  savedResume: {
    fileName: string;
    parsed: ParsedResumeProfile | null;
    updatedAt: string;
  } | null;
  aiCapabilities: {
    liveAiConfigured: boolean;
    neuralTtsConfigured?: boolean;
    providerLabel: string;
  };
}

export interface InterviewTurnRubric {
  technicalAccuracy: number;
  engineeringConcepts: number;
  problemSolving: number;
  communicationClarity: number;
  answerStructure: number;
  practicalUnderstanding: number;
}

export interface InterviewTurnItem {
  turnNumber: number;
  stage?: 'introduction' | 'core_technical' | 'adaptive_followup' | 'closing';
  difficulty: ArenaDifficulty;
  questionPrompt: string;
  promptSource: string;
  answerText: string;
  answerViaVoice: boolean;
  createdAt: string;
  answeredAt?: string;
  evaluation: {
    evaluationSource: string;
    scores: InterviewTurnRubric;
    turnScore: number;
    demonstratedConcepts: string[];
    missedConcepts: string[];
    feedback: string;
  } | null;
}

export interface InterviewPracticalEvaluation {
  kind: 'coding' | 'numerical';
  score: number;
  passed: boolean;
  summary: string;
  evaluation?: CodeEvaluationResponse['evaluation'];
  submittedValue?: number | null;
  expectedValue?: number;
  unit?: string;
  relativeErrorPct?: number | null;
  matchedConcepts?: string[];
  missedConcepts?: string[];
  solutionSteps?: string;
}

export interface InterviewWhiteboardEvaluation {
  evaluationSource: string;
  score: number;
  nodeCount: number;
  edgeCount: number;
  coveredComponents: string[];
  missingComponents: string[];
  strengths: string[];
  gaps: string[];
  feedback: string;
}

export interface InterviewDetailedReport {
  overallScore: number;
  readinessBand: string;
  evaluationSource: string;
  executiveSummary: string;
  difficultyProgression: {
    initial: ArenaDifficulty;
    final: ArenaDifficulty;
    turnsCount: number;
  };
  rubricBreakdown: InterviewTurnRubric;
  rubricDescriptors: {
    technicalAccuracy: string;
    engineeringConcepts: string;
    problemSolving: string;
    practicalUnderstanding: string;
  };
  practicalScore: number | null;
  practicalSummary: string;
  whiteboardScore: number | null;
  whiteboardSummary: string;
  demonstratedConcepts: string[];
  missedConcepts: string[];
  strengths: string[];
  weaknesses: string[];
  technicalGaps: string[];
  improvementRoadmap: {
    step: number;
    focus: string;
    action: string;
    estimatedHours: number;
  }[];
  generatedAt: string;
}

export interface InterviewStudioSession {
  id: string;
  domainId: string;
  domainName: string;
  specializationId: string;
  specializationName: string;
  targetRole: string;
  experienceLevel: string;
  interviewMode: string;
  companyId: string;
  companyName: string;
  initialDifficulty: ArenaDifficulty;
  currentDifficulty: ArenaDifficulty;
  status: 'active' | 'completed';
  voiceEnabled: boolean;
  turns: InterviewTurnItem[];
  practical: {
    kind: 'coding' | 'numerical';
    problemId: string;
    title: string;
    topic: string;
    difficulty: string;
    problemStatement?: string;
    constraints?: string[];
    examples?: { input: string; output: string; explanation?: string }[];
    supportedLanguages?: string[];
    starterCode?: Record<string, string>;
    statement?: string;
    givens?: string[];
    unit?: string;
    formulaHint?: string;
    submitted: boolean;
    lastCode?: string;
    lastLanguage?: string;
    lastNumericAnswer?: string;
    lastDerivationNotes?: string;
    lastEvaluation: InterviewPracticalEvaluation | null;
  } | null;
  whiteboard: {
    kind: string;
    title: string;
    prompt: string;
    nodes: InterviewWhiteboardNode[];
    edges: InterviewWhiteboardEdge[];
    notes?: string;
    evaluation: InterviewWhiteboardEvaluation | null;
  } | null;
  report: InterviewDetailedReport | null;
  evaluationSource: string;
  overallScore: number;
  startedAt: string;
  completedAt: string | null;
  updatedAt: string;
}

export interface InterviewSessionsHistoryResponse {
  sessions: InterviewStudioSession[];
  analytics: {
    totalCompleted: number;
    activeCount: number;
    overallMeanScore: number | null;
    latestDelta: number | null;
    domainProgress: {
      domainId: string;
      domainName: string;
      count: number;
      avgScore: number;
      bestScore: number;
    }[];
    modeProgress: {
      mode: string;
      count: number;
      avgScore: number;
    }[];
  };
}
