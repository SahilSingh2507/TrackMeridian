import {
  AcademicInformation,
  CareerCategory,
  CareerInterests,
  CareerRoadmap,
  CareerSpecialization,
  ConnectProfile,
  DeveloperWorkspaceData,
  EngineeringProject,
  InterviewSession,
  LearningResource,
  MeridianPreferences,
  PlacementOpportunity,
  PracticeQuestion,
  SessionContext,
  SkillMetric,
  WorkspaceSummary,
} from '../types/meridian';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const meridianApi = {
  getSession: () => request<SessionContext>('/api/auth/session'),

  requestOtp: (email: string, purpose: 'register' | 'reset_password') =>
    request<{
      verificationId: string;
      email: string;
      isSrmInstitutional: boolean;
      eligibilityLabel: string;
      expiresInSeconds: number;
      devPreviewOtp?: string;
    }>('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ email, purpose }),
    }),

  verifyOtp: (email: string, verificationId: string, code: string) =>
    request<{ verified: boolean; verificationId: string; email: string }>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, verificationId, code }),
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
    request<{
      valid: boolean;
      developerCode: string;
      maskedEmail: string;
      teamName: string;
      designation: string;
      expiresAt: string;
      challengeRequired: boolean;
    }>('/api/dev-auth/inspect-qr', {
      method: 'POST',
      body: JSON.stringify({ qrPayload }),
    }),

  completeDeveloperQr: (qrPayload: string, passcode: string) =>
    request<SessionContext>('/api/dev-auth/complete', {
      method: 'POST',
      body: JSON.stringify({ qrPayload, passcode }),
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
        expiresAt: string;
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

  getLearning: () => request<{ resources: LearningResource[] }>('/api/learning'),
  updateLearningItem: (resourceId: string, payload: { saved?: boolean; progress?: number }) =>
    request<{ saved: boolean; progress: number }>(`/api/learning/${resourceId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getConnections: () => request<{ connections: ConnectProfile[] }>('/api/connect'),
  createConnection: (payload: { name: string; role: string; company: string; sharedContext?: string; outreachNote?: string }) =>
    request<{ id: string }>('/api/connect', { method: 'POST', body: JSON.stringify(payload) }),
  updateConnection: (id: string, payload: { status?: string; outreachNote?: string }) =>
    request<{ ok: boolean }>(`/api/connect/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
};
