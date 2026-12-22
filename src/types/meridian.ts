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

export interface DeveloperProfile {
  id: string;
  developerCode: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  department: string;
  branch: string;
  academicYear: string;
  teamId: string;
  teamName: string;
  teamDescription: string;
  teamFocusArea: string;
  teamResponsibilities: string[];
  teamLead: string;
  designation: string;
  isAdmin: boolean;
  skills: string[];
  joiningDate: string;
  contributionHistory: DeveloperContribution[];
  accountStatus: string;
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
  sharedContext: string;
  status: 'Draft Ready' | 'Sent' | 'In Conversation';
  outreachNote: string;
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
    allDevelopers: {
      id: string;
      developerCode: string;
      fullName: string;
      designation: string;
      email: string;
      teamId: string;
      accountStatus: string;
    }[];
    invitations: {
      id: string;
      developer_code: string;
      full_name: string;
      token_prefix: string;
      label: string;
      created_by: string;
      single_use: number;
      expires_at: string;
      used_at: string | null;
      revoked_at: string | null;
      created_at: string;
    }[];
    auditEvents: {
      id: string;
      actor_identifier: string;
      event_type: string;
      status: string;
      created_at: string;
    }[];
  } | null;
}
