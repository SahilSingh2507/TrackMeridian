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
