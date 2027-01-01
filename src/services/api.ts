import {
  AcademicInformation,
  AptitudeDashboardData,
  ArenaSession,
  ArenaSubmissionResult,
  CareerCategory,
  CareerInterests,
  CareerRoadmap,
  CareerSpecialization,
  CodeEvaluationResponse,
  CodingProblemDetail,
  CodingProblemSummary,
  ConnectAnalyticsData,
  ConnectApplication,
  ConnectCompany,
  ConnectCompanyListItem,
  ConnectCompanyMatch,
  ConnectFitSimulation,
  ConnectFollowUp,
  ConnectOpportunity,
  ConnectOutreachDraft,
  ConnectOutreachHistoryItem,
  ConnectOverviewData,
  ConnectProfile,
  ConnectUserCareerProfile,
  DeveloperWorkspaceData,
  DomainCoverageEntry,
  EngineeringProject,
  HandwrittenNoteData,
  IndustryCatalogDomain,
  IndustryCatalogRoleSummary,
  IndustryCoverageReport,
  IndustryJobRoleProfile,
  IndustryResourceBundle,
  IndustryRoleProgression,
  AIGeneratedStudyContent,
  InterviewSession,
  LanguageRuntimeInfo,
  LearningResource,
  MeridianPreferences,
  PassportActivityReport,
  PlacementOpportunity,
  PracticeCatalogData,
  PracticeOverviewData,
  PracticeQuestion,
  QrInspectResponse,
  SelectedAnswerPayload,
  SessionContext,
  SkillMetric,
  TeamMemberRecord,
  TeamStatus,
  WorkingGrade,
  WorkspaceSummary,
} from '../types/meridian';

export class ApiError extends Error {
  status: number;
  code?: string;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, code?: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const AUTH_PUBLIC_ENDPOINTS = new Set([
  '/api/auth/session',
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/request-otp',
  '/api/auth/verify-otp',
  '/api/auth/reset-password',
  '/api/dev-auth/inspect-qr',
  '/api/dev-auth/complete',
  '/api/dev-auth/claim',
]);

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new ApiError(
      'Unable to connect to the authentication service. Please try again.',
      0,
      'NETWORK_ERROR'
    );
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
    retryAfterSeconds?: number;
  };

  if (!res.ok) {
    if (res.status === 401 && !AUTH_PUBLIC_ENDPOINTS.has(url) && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('meridian:session-expired', {
          detail: {
            message: data.error || 'Your session has expired. Please sign in again.',
          },
        })
      );
    }

    let message = typeof data.error === 'string' && data.error.trim() ? data.error.trim() : '';
    if (!message) {
      if (res.status === 401) {
        message = 'Incorrect email or password.';
      } else if (res.status === 429) {
        message = 'Too many attempts. Please wait a moment and try again.';
      } else if (res.status === 502 || res.status === 503 || res.status === 504) {
        message = 'Unable to connect to the authentication service. Please try again.';
      } else if (res.status >= 500) {
        message = 'Authentication service is temporarily unavailable. Please try again shortly.';
      } else {
        message = 'Unable to complete your request. Please check your input and try again.';
      }
    }

    throw new ApiError(message, res.status, data.code, data.retryAfterSeconds);
  }
  return data as T;
}

export const meridianApi = {
  getSession: () => request<SessionContext & { sessionExpired?: boolean }>('/api/auth/session'),

  requestOtp: (email: string, purpose: 'register' | 'reset_password') =>
    request<{
      verificationId: string;
      email: string;
      isSrmInstitutional: boolean;
      eligibilityLabel: string;
      expiresInSeconds: number;
      resendCooldownSeconds: number;
    }>('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ email, purpose }),
    }),

  verifyOtp: (
    email: string,
    verificationId: string,
    code: string,
    purpose?: 'register' | 'reset_password'
  ) =>
    request<{ verified: boolean; verificationId: string; email: string }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, verificationId, code, purpose }),
    }),

  register: (email: string, password: string, verificationId: string) =>
    request<SessionContext>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, verificationId }),
    }),

  login: (email: string, password: string) =>
    request<SessionContext>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  resetPassword: (email: string, verificationId: string, newPassword: string) =>
    request<{ reset: boolean }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, verificationId, newPassword }),
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  inspectDeveloperQr: (qrPayload: string) =>
    request<QrInspectResponse>('/api/dev-auth/inspect-qr', {
      method: 'POST',
      body: JSON.stringify({ qrPayload }),
    }),

  completeDeveloperQr: (qrPayload: string, passcode: string) =>
    request<SessionContext>('/api/dev-auth/complete', {
      method: 'POST',
      body: JSON.stringify({ qrPayload, passcode }),
    }),

  claimDeveloperOnboardingQr: (payload: {
    qrPayload: string;
    memberId: string;
    fullName: string;
    email: string;
    passcode: string;
  }) =>
    request<SessionContext>('/api/dev-auth/claim', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  uploadAvatar: (dataUrl: string) =>
    request<{ avatarUrl: string }>('/api/profile/avatar', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    }),

  saveProfile: (payload: {
    fullName: string;
    mobileNumber: string;
    avatarUrl?: string;
    headline?: string;
    location?: string;
    availability?: string;
    bio?: string;
    academic: AcademicInformation;
    careerInterests: CareerInterests;
    visibilitySettings?: { showAvailability: boolean; showScores: boolean };
  }) =>
    request<SessionContext>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  savePreferences: (prefs: MeridianPreferences) =>
    request<MeridianPreferences>('/api/preferences', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    }),

  getWorkspaceSummary: () => request<WorkspaceSummary>('/api/workspace/summary'),

  getCareerTaxonomy: (query = '', signal?: AbortSignal) =>
    request<{
      categories: CareerCategory[];
      specializations: CareerSpecialization[];
      matches: CareerSpecialization[];
    }>(`/api/career/taxonomy?q=${encodeURIComponent(query)}`, { signal }),

  getRoadmaps: () => request<{ roadmaps: CareerRoadmap[] }>('/api/roadmaps'),

  createRoadmap: (payload: {
    specializationId: string;
    experienceLevel: string;
    existingSkills: string[];
    academicStage: string;
    targetRole: string;
    weeklyHours: number;
    targetTimeline: string;
    isPrimary?: boolean;
  }) =>
    request<{ roadmap: CareerRoadmap }>('/api/roadmaps', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  setPrimaryRoadmap: (roadmapId: string) =>
    request<{ ok: boolean }>(`/api/roadmaps/${roadmapId}/primary`, { method: 'PATCH' }),

  deleteRoadmap: (roadmapId: string) =>
    request<{ deleted: boolean }>(`/api/roadmaps/${roadmapId}`, { method: 'DELETE' }),

  updateMilestoneProgress: (
    roadmapId: string,
    milestoneId: string,
    payload: { completed?: boolean; hoursLogged?: number; notes?: string }
  ) =>
    request<{ roadmap: CareerRoadmap }>(
      `/api/roadmaps/${roadmapId}/milestones/${milestoneId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  getDeveloperWorkspace: () => request<DeveloperWorkspaceData>('/api/developer/workspace'),

  createDeveloperTask: (title: string, priority = 'P1', branch = '') =>
    request<{ task: DeveloperWorkspaceData['tasks'][number] }>('/api/developer/tasks', {
      method: 'POST',
      body: JSON.stringify({ title, priority, branch }),
    }),

  updateDeveloperTaskStatus: (taskId: string, status: string) =>
    request<{ ok: boolean }>(`/api/developer/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  postDeveloperUpdate: (title: string, summary: string, category = 'Engineering') =>
    request<{ id: string }>('/api/developer/updates', {
      method: 'POST',
      body: JSON.stringify({ title, summary, category }),
    }),

  issueDeveloperInvitation: (developerAccountId: string, ttlMinutes = 15, label = '') =>
    request<{
      invitation: {
        id: string;
        developerCode: string;
        fullName: string;
        tokenPrefix: string;
        expiresAt: string | null;
      };
      qrPayload: string;
      qrDataUrl: string;
    }>('/api/developer/invitations', {
      method: 'POST',
      body: JSON.stringify({ developerAccountId, ttlMinutes, label }),
    }),

  revokeDeveloperInvitation: (invitationId: string) =>
    request<{ revoked: boolean }>(`/api/developer/invitations/${invitationId}/revoke`, {
      method: 'POST',
    }),

  setDeveloperInvitationStatus: (invitationId: string, active: boolean) =>
    request<{ active: boolean; deactivatedAt: string | null }>(
      `/api/developer/invitations/${encodeURIComponent(invitationId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ active }),
      }
    ),

  uploadTeamMemberPhoto: (dataUrl: string) =>
    request<{ photoUrl: string }>('/api/developer/admin/upload-photo', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    }),

  getTeamMembersAdmin: (params?: { search?: string; status?: string; grade?: string; department?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.status && params.status !== 'All') qs.set('status', params.status);
    if (params?.grade && params.grade !== 'All') qs.set('grade', params.grade);
    if (params?.department && params.department !== 'All') qs.set('department', params.department);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{
      members: TeamMemberRecord[];
      teams: { id: string; name: string; focus_area: string }[];
      invitations: NonNullable<DeveloperWorkspaceData['adminData']>['invitations'];
      auditEvents: NonNullable<DeveloperWorkspaceData['adminData']>['auditEvents'];
      callerCapabilities: { isAdmin: boolean; isSuperAdmin: boolean };
    }>(`/api/developer/admin/members${suffix}`);
  },

  createTeamMember: (payload: {
    fullName: string;
    avatarUrl?: string;
    designation: string;
    responsibleDomain: string;
    department: string;
    sessionYear: string;
    reportingSenior: string;
    joiningDate: string;
    teamStatus: TeamStatus;
    workingGrade: WorkingGrade;
    email?: string;
    teamId?: string;
    customTeamName?: string;
    skills?: string[];
    adminRole?: 'member' | 'admin' | 'super_admin' | 'custom';
    customPrivilegeLabel?: string;
  }) =>
    request<{ member: TeamMemberRecord }>('/api/developer/admin/members', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTeamMember: (
    id: string,
    payload: {
      fullName: string;
      avatarUrl?: string;
      designation: string;
      responsibleDomain: string;
      department: string;
      sessionYear: string;
      reportingSenior: string;
      joiningDate: string;
      teamStatus: TeamStatus;
      workingGrade: WorkingGrade;
      email?: string;
      teamId?: string;
      skills?: string[];
    }
  ) =>
    request<{ member: TeamMemberRecord }>(`/api/developer/admin/members/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  setTeamMemberStatus: (id: string, teamStatus: TeamStatus) =>
    request<{ member: TeamMemberRecord }>(
      `/api/developer/admin/members/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ teamStatus }),
      }
    ),

  setTeamMemberAuthorization: (
    id: string,
    payload: { isAdmin: boolean; isSuperAdmin?: boolean }
  ) =>
    request<{ member: TeamMemberRecord }>(
      `/api/developer/admin/members/${encodeURIComponent(id)}/authorization`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  generateMemberQr: (id: string, payload?: { ttlMinutes?: number; label?: string }) =>
    request<{
      invitation: {
        id: string;
        developerAccountId: string;
        developerCode: string;
        fullName: string;
        tokenPrefix: string;
        label: string;
        singleUse: boolean;
        expiresAt: string | null;
        createdAt: string;
      };
      qrPayload: string;
      qrDataUrl: string;
    }>(`/api/developer/admin/members/${encodeURIComponent(id)}/qr/generate`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),

  regenerateMemberQr: (id: string, payload?: { ttlMinutes?: number; label?: string }) =>
    request<{
      invitation: {
        id: string;
        developerAccountId: string;
        developerCode: string;
        fullName: string;
        tokenPrefix: string;
        label: string;
        singleUse: boolean;
        expiresAt: string | null;
        createdAt: string;
      };
      qrPayload: string;
      qrDataUrl: string;
      revokedPreviousCount: number;
    }>(`/api/developer/admin/members/${encodeURIComponent(id)}/qr/regenerate`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),

  getSkills: () => request<{ skills: SkillMetric[] }>('/api/skills'),
  createSkill: (payload: { name: string; domain: string; current: number; target: number; recommendation?: string }) =>
    request<{ id: string }>('/api/skills', { method: 'POST', body: JSON.stringify(payload) }),
  updateSkillScore: (id: string, current: number) =>
    request<{ ok: boolean }>(`/api/skills/${id}`, { method: 'PATCH', body: JSON.stringify({ current }) }),

  getProjects: () => request<{ projects: EngineeringProject[] }>('/api/projects'),
  createProject: (payload: { name: string; tagline: string; status: string; readiness: number; repoUrl?: string; stack?: string[] }) =>
    request<{ id: string }>('/api/projects', { method: 'POST', body: JSON.stringify(payload) }),
  updateProject: (id: string, payload: { featuredInPassport?: boolean; readiness?: number }) =>
    request<{ ok: boolean }>(`/api/projects/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  getPlacements: () => request<{ placements: PlacementOpportunity[] }>('/api/placements'),
  createPlacement: (payload: { company: string; role: string; location: string; fitScore: number; stage: string; deadline: string; compensationBand?: string; notes?: string }) =>
    request<{ id: string }>('/api/placements', { method: 'POST', body: JSON.stringify(payload) }),
  updatePlacementStage: (id: string, stage: string) =>
    request<{ ok: boolean }>(`/api/placements/${id}`, { method: 'PATCH', body: JSON.stringify({ stage }) }),

  getInterviews: () => request<{ sessions: InterviewSession[] }>('/api/interviews'),
  submitInterview: (mode: string, responseText: string) =>
    request<{ session: InterviewSession }>('/api/interviews', {
      method: 'POST',
      body: JSON.stringify({ mode, responseText }),
    }),

  getPractice: () =>
    request<{ questions: PracticeQuestion[]; stats: { attemptedCount: number; correctCount: number } }>('/api/practice'),
  submitPracticeAttempt: (questionId: string, selectedIndex: number) =>
    request<{ isCorrect: boolean; correctIndex: number; explanation: string }>('/api/practice/attempts', {
      method: 'POST',
      body: JSON.stringify({ questionId, selectedIndex }),
    }),

  getPracticeOverview: () => request<PracticeOverviewData>('/api/practice/overview'),
  getPracticeCatalog: () => request<PracticeCatalogData>('/api/practice/catalog'),

  createPracticeSession: (payload: {
    sessionType: 'theory' | 'randomized' | 'aptitude';
    mode?: string;
    title?: string;
    categoryId?: string;
    domainIds?: string[];
    excludeDomainIds?: string[];
    topicNames?: string[];
    difficulty?: string;
    questionCount?: number;
    timeLimitMinutes?: number;
    negativeMarking?: number;
    cutoffPercent?: number;
    presetId?: string;
    sectionDistribution?: Record<string, number>;
  }) =>
    request<{ session: ArenaSession }>('/api/practice/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPracticeSession: (sessionId: string) =>
    request<{ session: ArenaSession }>(`/api/practice/sessions/${sessionId}`),

  savePracticeAnswer: (
    sessionId: string,
    payload: {
      questionId: string;
      selectedAnswer?: SelectedAnswerPayload;
      markedForReview?: boolean;
      timeSpentSeconds?: number;
    }
  ) =>
    request<{ ok: boolean }>(`/api/practice/sessions/${sessionId}/answer`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  submitPracticeSession: (
    sessionId: string,
    payload: {
      answers?: Record<string, { selectedAnswer: SelectedAnswerPayload; timeSpentSeconds?: number }>;
      timeSpentSeconds?: number;
    }
  ) =>
    request<{ result: ArenaSubmissionResult }>(`/api/practice/sessions/${sessionId}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCodingProblems: (filters?: {
    category?: string;
    difficulty?: string;
    language?: string;
    q?: string;
  }) => {
    const params = new URLSearchParams();
    if (filters?.category) params.set('category', filters.category);
    if (filters?.difficulty) params.set('difficulty', filters.difficulty);
    if (filters?.language) params.set('language', filters.language);
    if (filters?.q) params.set('q', filters.q);
    return request<{
      problems: CodingProblemSummary[];
      runtimes: Record<string, LanguageRuntimeInfo>;
      stats: {
        totalProblems: number;
        attemptedCount: number;
        solvedCount: number;
        submissionCount: number;
        accuracy: number | null;
        difficultySolved: Record<string, number>;
        topicSolved: Record<string, number>;
        languageUsage: Record<string, number>;
      };
      recentSubmissions: {
        id: string;
        problemId: string;
        language: string;
        status: string;
        passedCases: number;
        totalCases: number;
        executionTimeMs: number;
        submittedAt: string;
      }[];
    }>(`/api/practice/coding/problems?${params.toString()}`);
  },

  getCodingProblemDetail: (problemId: string) =>
    request<{
      problem: CodingProblemDetail;
      runtimes: Record<string, LanguageRuntimeInfo>;
      submissions: {
        id: string;
        language: string;
        code: string;
        mode: string;
        status: string;
        passedCases: number;
        totalCases: number;
        executionTimeMs: number;
        submittedAt: string;
      }[];
    }>(`/api/practice/coding/problems/${problemId}`),

  runCodingCode: (payload: {
    problemId: string;
    language: string;
    code: string;
    customInput?: string;
  }) =>
    request<CodeEvaluationResponse>('/api/practice/coding/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitCodingSolution: (payload: {
    problemId: string;
    language: string;
    code: string;
  }) =>
    request<CodeEvaluationResponse>('/api/practice/coding/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getDomainCoverage: () =>
    request<{
      primaryRoadmap: PracticeOverviewData['personalization']['primaryRoadmap'];
      completedMilestonesCount: number;
      entries: DomainCoverageEntry[];
    }>('/api/practice/coverage'),

  getAptitudeDashboard: () => request<AptitudeDashboardData>('/api/practice/aptitude/dashboard'),

  getLearning: () => request<{ resources: LearningResource[] }>('/api/learning'),
  updateLearningItem: (resourceId: string, payload: { saved?: boolean; progress?: number }) =>
    request<{ saved: boolean; progress: number }>(`/api/learning/${resourceId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getConnections: () => request<{ connections: ConnectProfile[] }>('/api/connect'),
  createConnection: (payload: {
    name: string;
    role: string;
    company: string;
    companyId?: string;
    contactType?: ConnectProfile['contactType'];
    sharedContext?: string;
    outreachNote?: string;
    linkedinUrl?: string;
    publicProfileUrl?: string;
    verifiedEmail?: string;
    emailVerifiedByUser?: boolean;
    sourceAttribution?: string;
  }) => request<{ id: string }>('/api/connect', { method: 'POST', body: JSON.stringify(payload) }),
  updateConnection: (
    id: string,
    payload: {
      status?: string;
      outreachNote?: string;
      linkedinUrl?: string;
      publicProfileUrl?: string;
      verifiedEmail?: string;
      emailVerifiedByUser?: boolean;
      contactType?: string;
    }
  ) => request<{ ok: boolean }>(`/api/connect/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteConnection: (id: string) => request<{ deleted: boolean }>(`/api/connect/${id}`, { method: 'DELETE' }),

  // MERIDIAN CONNECT Intelligence Platform APIs
  getConnectOverview: () => request<ConnectOverviewData>('/api/connect/overview'),
  getConnectProfile: () => request<{ profile: ConnectUserCareerProfile }>('/api/connect/profile'),
  updateConnectPreferences: (payload: {
    preferredWorkModes: string[];
    preferredLocations: string[];
    preferredCompanyCategories: string[];
    targetRoleTypes: string[];
  }) =>
    request<{ ok: boolean; profile: ConnectUserCareerProfile }>('/api/connect/profile/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  discoverCompanies: (filters?: {
    q?: string;
    domain?: string;
    category?: string;
    size?: string;
    fundingStage?: string;
    country?: string;
    workMode?: string;
    roleType?: string;
    skill?: string;
    hiringStatus?: string;
    sort?: string;
  }) => {
    const params = new URLSearchParams();
    Object.entries(filters || {}).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    return request<{
      companies: ConnectCompanyListItem[];
      filters: { categories: string[]; domains: string[] };
      userDomains: string[];
    }>(`/api/connect/companies?${params.toString()}`);
  },

  getCompanyDetail: (companyId: string) =>
    request<{
      company: ConnectCompany;
      match: ConnectCompanyMatch;
      sources: { id: string; sourceName: string; sourceType: string; sourceUrl: string; lastVerifiedAt: string; status: string }[];
      opportunities: ConnectOpportunity[];
      contacts: ConnectProfile[];
      profile: ConnectUserCareerProfile;
    }>(`/api/connect/companies/${encodeURIComponent(companyId)}`),

  updateCompanyMatchStatus: (companyId: string, status: 'matched' | 'saved' | 'shortlisted' | 'dismissed') =>
    request<{ ok: boolean; status: string }>(`/api/connect/companies/${encodeURIComponent(companyId)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),

  getMatchRadar: () =>
    request<{
      profile: ConnectUserCareerProfile;
      buckets: {
        bestMatched: ConnectCompanyListItem[];
        recentlyDiscovered: ConnectCompanyListItem[];
        verifiedOpenings: ConnectCompanyListItem[];
        meetsEligibility: ConnectCompanyListItem[];
        hasSkillGaps: ConnectCompanyListItem[];
        internshipTargets: ConnectCompanyListItem[];
        collaborationTargets: ConnectCompanyListItem[];
        savedOrShortlisted: ConnectCompanyListItem[];
      };
      projectMatches: {
        project: ConnectUserCareerProfile['projects'][number];
        matchedCompanies: {
          companyId: string;
          companyName: string;
          category: string;
          compatibilityScore: number;
          matchedTech: string[];
          reason: string;
        }[];
      }[];
    }>('/api/connect/radar'),

  getStartupRadar: () =>
    request<{
      startups: (ConnectCompanyListItem & {
        classification: 'verified_active_vacancy' | 'startup_with_careers_page' | 'speculative_outreach_candidate';
        hasVerifiedVacancy: boolean;
        opportunities: { company_id: string; title: string; source_url: string; verification_status: string }[];
      })[];
      totalCount: number;
    }>('/api/connect/startups'),

  getConnectOpportunities: () =>
    request<{ opportunities: ConnectOpportunity[]; profile: ConnectUserCareerProfile }>('/api/connect/opportunities'),

  syncPublicOpportunities: (query = '') =>
    request<{
      syncedCount: number;
      syncedItems: { id: string; company: string; title: string; source: string }[];
      errors: string[];
      status: 'synced' | 'unavailable';
      syncedAt: string;
    }>('/api/connect/opportunities/sync', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),

  createConnectOpportunity: (payload: {
    companyId?: string;
    companyName: string;
    title: string;
    roleType?: string;
    engineeringDomain?: string;
    workMode?: string;
    location?: string;
    experienceLevel?: string;
    requiredSkills?: string[] | string;
    description?: string;
    sourceName?: string;
    sourceUrl: string;
  }) =>
    request<{ id: string }>('/api/connect/opportunities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  simulateCompanyFit: (payload: { jobDescription?: string; companyId?: string; opportunityId?: string }) =>
    request<{ simulation: ConnectFitSimulation; profile: ConnectUserCareerProfile }>('/api/connect/fit-simulator', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getConnectOutreach: () =>
    request<{ drafts: ConnectOutreachDraft[]; history: ConnectOutreachHistoryItem[] }>('/api/connect/outreach'),

  generateOutreachDraft: (payload: {
    companyId?: string;
    companyName?: string;
    opportunityId?: string;
    contactId?: string;
    recipientName?: string;
    recipientRole?: string;
    mode: 'recruiter' | 'founder' | 'mentor';
    goalType: string;
    channel: string;
    tone: 'professional' | 'friendly' | 'concise';
    customContext?: string;
  }) =>
    request<{
      generated: {
        generatorMode: string;
        subjectLines: string[];
        bodyText: string;
        linkedinShortNote: string;
        aiReasoning: string[];
        evidenceUsed: { type: string; label: string; detail: string }[];
      };
      profile: ConnectUserCareerProfile;
    }>('/api/connect/outreach/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveOutreachDraft: (payload: {
    companyId?: string | null;
    opportunityId?: string | null;
    contactId?: string | null;
    outreachMode: string;
    goalType: string;
    channel: string;
    tone: string;
    subjectLine: string;
    bodyText: string;
    recipientName: string;
    recipientRole?: string;
    recipientEmail?: string;
    recipientVerified: boolean;
    aiReasoning: string[];
    evidenceUsed: { type: string; label: string; detail: string }[];
  }) =>
    request<{ id: string }>('/api/connect/outreach/drafts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateOutreachDraft: (
    id: string,
    payload: {
      subjectLine?: string;
      bodyText?: string;
      recipientName?: string;
      recipientRole?: string;
      recipientEmail?: string;
      recipientVerified?: boolean;
      status?: 'draft' | 'approved' | 'sent_confirmed';
    }
  ) =>
    request<{ ok: boolean }>(`/api/connect/outreach/drafts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  confirmOutreachSent: (payload: {
    draftId?: string | null;
    companyId?: string | null;
    companyName?: string;
    contactId?: string | null;
    channel: string;
    recipientName: string;
    recipientEmail?: string;
    subjectLine?: string;
    bodyText: string;
    deliveryNote?: string;
    userApprovedSend: boolean;
    recipientVerified: boolean;
  }) =>
    request<{ id: string }>('/api/connect/outreach/confirm-sent', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateOutreachHistory: (
    id: string,
    payload: { responseStatus: ConnectOutreachHistoryItem['responseStatus']; responseSummary?: string }
  ) =>
    request<{ ok: boolean }>(`/api/connect/outreach/history/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getConnectApplications: () =>
    request<{ applications: ConnectApplication[] }>('/api/connect/applications'),

  createConnectApplication: (payload: {
    companyId?: string | null;
    opportunityId?: string | null;
    companyName: string;
    roleTitle: string;
    opportunityType?: string;
    sourceType?: ConnectApplication['sourceType'];
    sourceUrl?: string;
    lastVerifiedAt?: string;
    status?: ConnectApplication['status'];
    appliedDate?: string;
    jobDescription?: string;
    notes?: string;
    responseNotes?: string;
    interviewStage?: string;
  }) =>
    request<{ id: string }>('/api/connect/applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateConnectApplication: (
    id: string,
    payload: Partial<
      Pick<
        ConnectApplication,
        'status' | 'appliedDate' | 'notes' | 'responseNotes' | 'interviewStage' | 'jobDescription'
      >
    >
  ) =>
    request<{ ok: boolean }>(`/api/connect/applications/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getConnectFollowUps: () =>
    request<{ followUps: ConnectFollowUp[]; pendingApplicationCount: number }>('/api/connect/follow-ups'),

  updateConnectFollowUp: (
    id: string,
    payload: { status?: ConnectFollowUp['status']; scheduledDate?: string; suggestedDraft?: string }
  ) =>
    request<{ ok: boolean }>(`/api/connect/follow-ups/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getConnectAnalytics: () => request<ConnectAnalyticsData>('/api/connect/analytics'),

  // Industry-Driven Engineering Career Roadmap APIs
  getIndustryCatalog: () =>
    request<{
      domains: IndustryCatalogDomain[];
      benchmarkRoles: IndustryCatalogRoleSummary[];
      coverageReport: IndustryCoverageReport;
    }>('/api/roadmap/industry/catalog'),

  getIndustryRoleProfile: (roleId: string, topic = '') =>
    request<{
      roleProfile: IndustryJobRoleProfile;
      resources: IndustryResourceBundle;
      progression: IndustryRoleProgression | null;
    }>(`/api/roadmap/industry/role/${encodeURIComponent(roleId)}?topic=${encodeURIComponent(topic)}`),

  getHandwrittenNotes: (roleId: string, topicId: string) =>
    request<{ notes: HandwrittenNoteData }>(
      `/api/roadmap/industry/notes?roleId=${encodeURIComponent(roleId)}&topicId=${encodeURIComponent(topicId)}`
    ),

  generateAIStudyContent: (payload: {
    mode: 'deep_dive_note' | 'custom_numerical' | 'interview_drill' | 'tool_exercise';
    roleId: string;
    topicTitle: string;
    customPrompt?: string;
    toolName?: string;
  }) =>
    request<{ generated: AIGeneratedStudyContent }>('/api/roadmap/ai-generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getIndustryResources: (roleId: string, topic = '') =>
    request<IndustryResourceBundle>(
      `/api/roadmap/resources?roleId=${encodeURIComponent(roleId)}&topic=${encodeURIComponent(topic)}`
    ),

  verifyYouTubeResource: (videoUrl: string) =>
    request<{
      verified: boolean;
      status: 'verified' | 'unverified';
      title?: string;
      authorName?: string;
      thumbnailUrl?: string;
      verificationSource?: string;
      reason?: string;
    }>('/api/roadmap/resources/verify', {
      method: 'POST',
      body: JSON.stringify({ videoUrl }),
    }),

  updateTopicProgression: (payload: {
    roleId: string;
    topicId: string;
    action: 'mark_notes_read' | 'toggle_exercise' | 'submit_quiz' | 'complete_revision';
    exerciseIndex?: number;
    answers?: Record<string, number>;
  }) =>
    request<{
      quizFeedback: {
        score: number;
        correct: number;
        total: number;
        passed: boolean;
        details: { questionId: string; isCorrect: boolean; correctIndex: number; explanation: string }[];
      } | null;
      progression: IndustryRoleProgression;
    }>('/api/roadmap/progression/topic', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateToolProgression: (payload: {
    roleId: string;
    toolName: string;
    action: 'toggle_exercise' | 'toggle_project';
    exerciseIndex?: number;
  }) =>
    request<{ progression: IndustryRoleProgression }>('/api/roadmap/progression/tool', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateIndustryProjectProgression: (payload: {
    roleId: string;
    projectId: string;
    action: 'toggle_step' | 'toggle_deliverable' | 'save_notes' | 'sync_to_project_lab';
    index?: number;
    reflectionNotes?: string;
  }) =>
    request<{ linkedUserProjectId?: string | null; progression: IndustryRoleProgression }>(
      '/api/roadmap/progression/project',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  updatePlacementProgression: (payload: {
    roleId: string;
    action:
      | 'toggle_question'
      | 'save_case_study'
      | 'toggle_tool_assessment'
      | 'toggle_resume_keyword'
      | 'save_pitch';
    index?: number;
    completed?: boolean;
    notes?: string;
    keyword?: string;
  }) =>
    request<{ progression: IndustryRoleProgression }>('/api/roadmap/progression/placement', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPassportActivity: (year?: number) => {
    const params = new URLSearchParams();
    if (year) params.set('year', String(year));
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) params.set('tz', tz);
    } catch {
      // ignore
    }
    params.set('offsetMinutes', String(new Date().getTimezoneOffset()));
    return request<PassportActivityReport>(`/api/passport/activity?${params.toString()}`);
  },

  // Multidisciplinary AI Interview Studio
  getInterviewConfig: () => request<import('../types/meridian').InterviewStudioConfig>('/api/interview/config'),

  analyzeInterviewResume: (payload: {
    fileName?: string;
    contentBase64?: string;
    resumeText?: string;
  }) =>
    request<{
      fileName: string;
      parsed: import('../types/meridian').ParsedResumeProfile;
      updatedAt: string;
    }>('/api/interview/resume/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getInterviewSessions: (filters?: { domainId?: string; mode?: string }) => {
    const params = new URLSearchParams();
    if (filters?.domainId) params.set('domainId', filters.domainId);
    if (filters?.mode) params.set('mode', filters.mode);
    const qs = params.toString();
    return request<import('../types/meridian').InterviewSessionsHistoryResponse>(
      `/api/interview/sessions${qs ? `?${qs}` : ''}`
    );
  },

  createInterviewSession: (payload: {
    domainId: string;
    specializationId?: string;
    specializationName?: string;
    targetRole?: string;
    experienceLevel?: string;
    interviewMode: string;
    companyId?: string;
    voiceEnabled?: boolean;
  }) =>
    request<{ session: import('../types/meridian').InterviewStudioSession }>('/api/interview/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getInterviewSession: (sessionId: string) =>
    request<{ session: import('../types/meridian').InterviewStudioSession }>(
      `/api/interview/sessions/${sessionId}`
    ),

  submitInterviewTurn: (
    sessionId: string,
    payload: { answerText: string; answerViaVoice?: boolean }
  ) =>
    request<{
      session: import('../types/meridian').InterviewStudioSession;
      turnEvaluation: {
        evaluationSource: string;
        scores: import('../types/meridian').InterviewTurnRubric;
        turnScore: number;
        demonstratedConcepts: string[];
        missedConcepts: string[];
        feedback: string;
        nextDifficulty: import('../types/meridian').ArenaDifficulty;
        nextQuestion: string;
      };
    }>(`/api/interview/sessions/${sessionId}/turn`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runOrSubmitInterviewPractical: (
    sessionId: string,
    action: 'run' | 'submit',
    payload: {
      language?: string;
      code?: string;
      customInput?: string;
      numericAnswer?: string;
      derivationNotes?: string;
    }
  ) =>
    request<{
      session: import('../types/meridian').InterviewStudioSession;
      practicalEvaluation: import('../types/meridian').InterviewPracticalEvaluation;
    }>(`/api/interview/sessions/${sessionId}/practical/${action}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  evaluateInterviewWhiteboard: (
    sessionId: string,
    payload: {
      nodes: import('../types/meridian').InterviewWhiteboardNode[];
      edges: import('../types/meridian').InterviewWhiteboardEdge[];
      notes: string;
    }
  ) =>
    request<{
      session: import('../types/meridian').InterviewStudioSession;
      whiteboardEvaluation: import('../types/meridian').InterviewWhiteboardEvaluation;
    }>(`/api/interview/sessions/${sessionId}/whiteboard`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  completeInterviewSession: (sessionId: string) =>
    request<{
      session: import('../types/meridian').InterviewStudioSession;
      report: import('../types/meridian').InterviewDetailedReport;
    }>(`/api/interview/sessions/${sessionId}/complete`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  synthesizeInterviewSpeech: (text: string) =>
    request<{
      mode: 'audio_base64' | 'browser_speech';
      provider?: string;
      mimeType?: string;
      audioBase64?: string;
      preferredLang?: string;
      voicePersona?: string;
    }>('/api/interview/tts', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
};
