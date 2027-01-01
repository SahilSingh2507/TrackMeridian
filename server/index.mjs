import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import QRCode from 'qrcode';
import { loadEnvFiles } from './env.mjs';
import { getDb, getUploadsDir, logAuditEvent } from './db.mjs';
import { getEmailProviderStatus, sendVerificationOtpEmail } from './mailer.mjs';
import {
  constantTimeEqualStrings,
  generateOpaqueToken,
  generateOtpCode,
  hashPassword,
  hashToken,
  maskEmail,
  signSessionCookie,
  validatePasswordStrength,
  validateStudentEmail,
  verifyPassword,
  verifySessionCookie,
} from './security.mjs';
import { generatePersonalizedRoadmap, searchCareerSpecializations } from './roadmapGenerator.mjs';
import { handleIndustryRoadmapRoutes } from './industryRoadmapRouter.mjs';
import { handleConnectRoutes } from './connectRouter.mjs';
import { handleInterviewRoutes } from './interviewRouter.mjs';
import { formatTeamMemberRow, handleTeamAdminRoutes } from './teamRouter.mjs';
import { getPassportActivityReport } from './activityTracker.mjs';
import { PRACTICE_QUESTION_BANK } from './practiceBank.mjs';
import { PLACEMENT_SIMULATION_PRESETS } from './banks/aptitudeQuestions.mjs';
import { evaluateCodeSubmission, getLanguageRuntimes } from './codeRunner.mjs';
import {
  buildAssessmentRecommendations,
  buildDomainCoverageReport,
  computeRealStreakDays,
  getUserPersonalizationContext,
  gradeQuestionAnswer,
  sanitizeQuestionForClient,
  selectQuestionsForSession,
  updateDomainCoverageForUser,
} from './practiceEngine.mjs';

loadEnvFiles();

const PORT = Number(process.env.MERIDIAN_API_PORT || 3001);
const SESSION_COOKIE = 'meridian_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const OTP_TTL_MS = 1000 * 60 * 10; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 1000 * 60; // 60 seconds
const LOGIN_WINDOW_MS = 1000 * 60 * 15; // 15 minutes
const LOGIN_MAX_FAILURES = 5;
const OTP_WINDOW_MS = 1000 * 60 * 15; // 15 minutes
const OTP_MAX_REQUESTS = 5;
const DEV_AUTH_WINDOW_MS = 1000 * 60 * 15;
const DEV_AUTH_MAX_FAILURES = 8;
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const db = getDb();

const DEFAULT_CORS_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
]);

function isOriginAllowed(origin) {
  if (!origin) return false;
  if (DEFAULT_CORS_ORIGINS.has(origin)) return true;
  const configured = String(process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return configured.includes(origin);
}

function applyCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Vary', 'Origin');
  }
}

function isSecureRequest(req) {
  return req?.headers?.['x-forwarded-proto'] === 'https' || Boolean(req?.socket?.encrypted);
}

function checkRateLimit(key, maxCount, windowMs) {
  const now = Date.now();
  const row = db.prepare('SELECT count, window_start, blocked_until FROM auth_rate_limits WHERE key = ?').get(key);
  if (!row) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (row.blocked_until && row.blocked_until > now) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((row.blocked_until - now) / 1000)) };
  }
  if (now - row.window_start > windowMs) {
    db.prepare('DELETE FROM auth_rate_limits WHERE key = ?').run(key);
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (row.count >= maxCount) {
    const blockedUntil = row.window_start + windowMs;
    db.prepare('UPDATE auth_rate_limits SET blocked_until = ? WHERE key = ?').run(blockedUntil, key);
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((blockedUntil - now) / 1000)) };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

function recordRateLimitHit(key, maxCount, windowMs) {
  const now = Date.now();
  const row = db.prepare('SELECT count, window_start FROM auth_rate_limits WHERE key = ?').get(key);
  if (!row || now - row.window_start > windowMs) {
    db.prepare(`
      INSERT INTO auth_rate_limits (key, count, window_start, blocked_until)
      VALUES (?, 1, ?, NULL)
      ON CONFLICT(key) DO UPDATE SET count = 1, window_start = excluded.window_start, blocked_until = NULL
    `).run(key, now);
    return { count: 1, blocked: false, retryAfterSeconds: 0 };
  }
  const nextCount = row.count + 1;
  const blockedUntil = nextCount >= maxCount ? row.window_start + windowMs : null;
  db.prepare('UPDATE auth_rate_limits SET count = ?, blocked_until = ? WHERE key = ?').run(nextCount, blockedUntil, key);
  return {
    count: nextCount,
    blocked: Boolean(blockedUntil),
    retryAfterSeconds: blockedUntil ? Math.max(1, Math.ceil((blockedUntil - now) / 1000)) : 0,
  };
}

function clearRateLimit(key) {
  db.prepare('DELETE FROM auth_rate_limits WHERE key = ?').run(key);
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const result = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) {
        resolve({});
        return;
      }
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(text));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function getClientMeta(req) {
  return {
    ipAddress: String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || ''),
    userAgent: String(req.headers['user-agent'] || '').slice(0, 240),
  };
}

function setSessionCookieHeader(rawToken, req) {
  const signed = signSessionCookie(rawToken);
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const secureAttr = isSecureRequest(req) ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(signed)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secureAttr}`;
}

function clearSessionCookieHeader(req) {
  const secureAttr = isSecureRequest(req) ? '; Secure' : '';
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureAttr}`;
}

function createSessionForUser(userId, role, req) {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
  const { ipAddress, userAgent } = getClientMeta(req);
  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, role, expires_at, created_at, ip_address, user_agent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(`ses-${crypto.randomUUID()}`, userId, tokenHash, role, expiresAt, now.toISOString(), ipAddress, userAgent);
  return rawToken;
}

function inspectSession(req) {
  const cookies = parseCookies(req);
  const rawSigned = cookies[SESSION_COOKIE];
  if (!rawSigned) return { session: null, hadCookie: false, reason: 'missing' };
  const rawToken = verifySessionCookie(rawSigned);
  if (!rawToken) return { session: null, hadCookie: true, reason: 'invalid' };
  const tokenHash = hashToken(rawToken);
  const session = db.prepare(`
    SELECT s.id AS session_id, s.user_id, s.role AS session_role, s.expires_at,
           u.email, u.role, u.is_srm_verified, u.email_verified, u.account_status, u.created_at, u.last_login_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(tokenHash);

  if (!session) return { session: null, hadCookie: true, reason: 'expired' };
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(session.session_id);
    return { session: null, hadCookie: true, reason: 'expired' };
  }
  if (session.account_status !== 'active') {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(session.session_id);
    return { session: null, hadCookie: true, reason: 'inactive' };
  }
  return { session: { ...session, tokenHash }, hadCookie: true, reason: 'valid' };
}

function getAuthenticatedSession(req) {
  return inspectSession(req).session;
}

function safeJsonParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function buildUserContext(userId) {
  const user = db.prepare(`
    SELECT id, email, role, is_srm_verified, email_verified, account_status, created_at, last_login_at
    FROM users WHERE id = ?
  `).get(userId);
  if (!user) return null;

  const profileRow = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(userId);
  const academicRow = db.prepare('SELECT * FROM academic_information WHERE user_id = ?').get(userId);
  const prefRow = db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').get(userId);
  const devRow = db.prepare(`
    SELECT d.*, t.name AS team_name, t.description AS team_description, t.focus_area, t.responsibilities_json
    FROM developer_accounts d
    JOIN developer_teams t ON t.id = d.team_id
    WHERE d.user_id = ?
  `).get(userId);

  const profile = profileRow
    ? {
        userId: profileRow.user_id,
        fullName: profileRow.full_name,
        mobileNumber: profileRow.mobile_number,
        avatarUrl: profileRow.avatar_url,
        headline: profileRow.headline,
        location: profileRow.location,
        availability: profileRow.availability,
        bio: profileRow.bio,
        careerInterests: safeJsonParse(profileRow.career_interests_json, {
          domains: [],
          targetRoles: [],
          currentSkills: [],
          targetSkills: [],
          deferred: false,
        }),
        passportSlug: profileRow.passport_slug,
        visibilitySettings: safeJsonParse(profileRow.visibility_settings_json, {
          showAvailability: true,
          showScores: true,
        }),
        profileCompleted: Boolean(profileRow.profile_completed),
        updatedAt: profileRow.updated_at,
      }
    : null;

  const academic = academicRow
    ? {
        educationLevel: academicRow.education_level,
        degree: academicRow.degree,
        department: academicRow.department,
        branch: academicRow.branch,
        currentYear: academicRow.current_year,
        institutionName: academicRow.institution_name,
      }
    : null;

  const preferences = prefRow
    ? {
        theme: prefRow.theme === 'dark' ? 'dark' : 'light',
        audioEnabled: Boolean(prefRow.audio_enabled),
        reducedMotionOverride: Boolean(prefRow.reduced_motion_override),
      }
    : { theme: 'light', audioEnabled: false, reducedMotionOverride: false };

  const developerProfile = devRow
    ? {
        id: devRow.id,
        developerCode: devRow.developer_code,
        email: devRow.email || '',
        fullName: devRow.full_name,
        avatarUrl: devRow.avatar_url || profile?.avatarUrl || '',
        department: devRow.department,
        branch: devRow.branch,
        academicYear: devRow.academic_year,
        responsibleDomain: devRow.responsible_domain || devRow.branch || '',
        sessionYear: devRow.session_year || devRow.academic_year || '',
        reportingSenior: devRow.reporting_senior || devRow.team_lead || 'None',
        workingGrade: devRow.working_grade || 'B',
        teamStatus: devRow.team_status || (devRow.account_status === 'active' ? 'Active' : 'Inactive'),
        teamId: devRow.team_id,
        teamName: devRow.team_name,
        teamDescription: devRow.team_description,
        teamFocusArea: devRow.focus_area,
        teamResponsibilities: safeJsonParse(devRow.responsibilities_json, []),
        teamLead: devRow.team_lead,
        designation: devRow.designation,
        isAdmin: Boolean(devRow.is_admin || devRow.is_super_admin || devRow.is_founder),
        isSuperAdmin: Boolean(devRow.is_super_admin || devRow.is_founder),
        isFounder: Boolean(devRow.is_founder),
        privilegeLabel: devRow.privilege_label || '',
        claimedAt: devRow.claimed_at || null,
        skills: safeJsonParse(devRow.skills_json, []),
        joiningDate: devRow.joining_date,
        contributionHistory: safeJsonParse(devRow.contribution_history_json, []),
        accountStatus: devRow.account_status,
      }
    : null;

  return {
    authenticated: true,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      isSrmVerified: Boolean(user.is_srm_verified),
      emailVerified: Boolean(user.email_verified),
      accountStatus: user.account_status,
      createdAt: user.created_at,
      lastLoginAt: user.last_login_at,
    },
    profile,
    academic,
    preferences,
    developerProfile,
  };
}

function extractQrToken(rawPayload) {
  const input = String(rawPayload || '').trim();
  if (!input) return '';
  if (input.includes('token=') || input.includes('devToken=') || input.includes('onboardToken=')) {
    try {
      const normalized = input.startsWith('meridian://')
        ? input.replace('meridian://', 'https://meridian.local/')
        : input.startsWith('http')
          ? input
          : `https://meridian.local/?${input}`;
      const u = new URL(normalized);
      return u.searchParams.get('token') || u.searchParams.get('devToken') || u.searchParams.get('onboardToken') || '';
    } catch {
      // Fall through to regex extraction
    }
  }
  if (input.includes('devToken=') || input.includes('onboardToken=')) {
    const match = input.match(/(?:devToken|onboardToken)=([A-Za-z0-9_-]+)/);
    if (match) return match[1];
  }
  return input;
}

function maskPersonName(name) {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part[0]}${'*'.repeat(Math.max(2, part.length - 1))}`)
    .join(' ');
}

function maskMemberCode(code) {
  const s = String(code || '').trim();
  if (s.length <= 6) return '***';
  return `${s.slice(0, 4)}***${s.slice(-3)}`;
}

function normalizeIdentityName(name) {
  return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function formatRoadmapRow(roadmapRow) {
  const stages = db
    .prepare('SELECT * FROM roadmap_stages WHERE roadmap_id = ? ORDER BY stage_order ASC')
    .all(roadmapRow.id);

  const milestones = db
    .prepare(`
      SELECT rm.*, COALESCE(urp.completed, 0) AS completed,
             COALESCE(urp.hours_logged, 0) AS hours_logged,
             COALESCE(urp.notes, '') AS user_notes,
             urp.completed_at
      FROM roadmap_milestones rm
      LEFT JOIN user_roadmap_progress urp
        ON urp.milestone_id = rm.id AND urp.user_id = ?
      WHERE rm.roadmap_id = ?
      ORDER BY rm.stage_order ASC, rm.sort_order ASC
    `)
    .all(roadmapRow.user_id, roadmapRow.id)
    .map((m) => ({
      id: m.id,
      roadmapId: m.roadmap_id,
      stageId: m.stage_id,
      stageOrder: m.stage_order,
      stageName: m.stage_name,
      title: m.title,
      skillName: m.skill_name,
      learningObjectives: safeJsonParse(m.learning_objectives_json, []),
      prerequisites: safeJsonParse(m.prerequisites_json, []),
      resources: safeJsonParse(m.resources_json, []),
      practicalExercises: safeJsonParse(m.practical_exercises_json, []),
      projectRecommendations: safeJsonParse(m.project_recommendations_json, []),
      estimatedHours: m.estimated_hours,
      completionCriteria: m.completion_criteria,
      assessments: safeJsonParse(m.assessments_json, []),
      completed: Boolean(m.completed),
      hoursLogged: m.hours_logged,
      notes: m.user_notes,
      completedAt: m.completed_at,
    }));

  const completedCount = milestones.filter((m) => m.completed).length;
  const totalCount = milestones.length;
  const readiness = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;
  const totalEstimatedHours = milestones.reduce((s, m) => s + m.estimatedHours, 0);
  const remainingHours = milestones
    .filter((m) => !m.completed)
    .reduce((s, m) => s + m.estimatedHours, 0);
  const loggedHours = milestones.reduce((s, m) => s + (m.hoursLogged || 0), 0);

  return {
    id: roadmapRow.id,
    specializationId: roadmapRow.specialization_id,
    title: roadmapRow.title,
    categoryName: roadmapRow.category_name,
    targetRole: roadmapRow.target_role,
    experienceLevel: roadmapRow.experience_level,
    existingSkills: safeJsonParse(roadmapRow.existing_skills_json, []),
    academicStage: roadmapRow.academic_stage,
    weeklyHours: roadmapRow.weekly_hours,
    targetTimeline: roadmapRow.target_timeline,
    skillGaps: safeJsonParse(roadmapRow.skill_gaps_json, []),
    isPrimary: Boolean(roadmapRow.is_primary),
    createdAt: roadmapRow.created_at,
    updatedAt: roadmapRow.updated_at,
    readiness,
    completedCount,
    totalCount,
    totalEstimatedHours,
    remainingHours,
    loggedHours,
    stages: stages.map((st) => ({
      id: st.id,
      order: st.stage_order,
      name: st.stage_name,
      description: st.description,
    })),
    milestones,
  };
}

function getWorkspaceSummaryForUser(userId) {
  const roadmaps = db
    .prepare('SELECT * FROM career_roadmaps WHERE user_id = ? ORDER BY is_primary DESC, created_at DESC')
    .all(userId)
    .map(formatRoadmapRow);
  const skills = db.prepare('SELECT * FROM user_skills WHERE user_id = ?').all(userId);
  const projects = db.prepare('SELECT * FROM user_projects WHERE user_id = ?').all(userId);
  const placements = db.prepare('SELECT * FROM user_placements WHERE user_id = ?').all(userId);
  const interviews = db.prepare('SELECT * FROM user_interviews WHERE user_id = ?').all(userId);
  const practice = db.prepare('SELECT * FROM user_practice_attempts WHERE user_id = ?').all(userId);
  const assessAnswers = db
    .prepare(`
      SELECT aa.is_correct
      FROM assessment_answers aa
      JOIN assessment_sessions s ON s.id = aa.session_id
      WHERE aa.user_id = ? AND s.status = 'submitted'
    `)
    .all(userId);
  const learning = db.prepare('SELECT * FROM user_learning_items WHERE user_id = ?').all(userId);

  const totalPracticeAttempts = practice.length + assessAnswers.length;
  const totalPracticeCorrect =
    practice.filter((p) => p.is_correct).length +
    assessAnswers.filter((a) => a.is_correct === 1).length;

  const primaryRoadmap = roadmaps[0] || null;
  const roadmapScore = primaryRoadmap ? primaryRoadmap.readiness : 0;
  const skillScore = skills.length
    ? Math.round(skills.reduce((s, k) => s + k.current_score, 0) / skills.length)
    : 0;
  const interviewScore = interviews.length
    ? Math.round(interviews.reduce((s, i) => s + i.overall_score, 0) / interviews.length)
    : 0;
  const projectScore = projects.length
    ? Math.round(projects.reduce((s, p) => s + p.readiness, 0) / projects.length)
    : 0;

  const components = [roadmapScore, skillScore, interviewScore, projectScore].filter((v) => v > 0);
  const readinessIndex = components.length
    ? Math.round(components.reduce((a, b) => a + b, 0) / components.length)
    : 0;

  return {
    readinessIndex,
    roadmapsCount: roadmaps.length,
    primaryRoadmapTitle: primaryRoadmap?.title || null,
    completedMilestones: roadmaps.reduce((s, r) => s + r.completedCount, 0),
    totalMilestones: roadmaps.reduce((s, r) => s + r.totalCount, 0),
    skillsCount: skills.length,
    projectsCount: projects.length,
    placementsCount: placements.length,
    interviewsCount: interviews.length,
    practiceAttemptsCount: totalPracticeAttempts,
    practiceCorrectCount: totalPracticeCorrect,
    savedLearningCount: learning.filter((l) => l.saved).length,
  };
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method || 'GET';
  const clientMeta = getClientMeta(req);

  // Health
  if (method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, {
      ok: true,
      service: 'meridian-api',
      emailConfigured: getEmailProviderStatus().configured,
    });
  }

  // Session inspection
  if (method === 'GET' && pathname === '/api/auth/session') {
    const auth = inspectSession(req);
    if (!auth.session) {
      const headers = auth.hadCookie ? { 'Set-Cookie': clearSessionCookieHeader(req) } : {};
      return sendJson(
        res,
        200,
        { authenticated: false, sessionExpired: auth.hadCookie && auth.reason === 'expired' },
        headers
      );
    }
    return sendJson(res, 200, buildUserContext(auth.session.user_id));
  }

  // Request OTP for registration or password reset
  if (method === 'POST' && pathname === '/api/auth/request-otp') {
    const body = await readJsonBody(req);
    if (body.purpose && body.purpose !== 'register' && body.purpose !== 'reset_password') {
      return sendJson(res, 400, { error: 'Invalid verification purpose.' });
    }
    const purpose = body.purpose === 'reset_password' ? 'reset_password' : 'register';
    const check = validateStudentEmail(body.email);
    if (!check.valid) {
      return sendJson(res, 400, { error: check.reason });
    }

    const emailStatus = getEmailProviderStatus();
    if (!emailStatus.configured) {
      return sendJson(res, 503, {
        error:
          'Unable to send the verification email because the mail service is not configured on the server. Please configure SMTP or Resend credentials.',
      });
    }

    const ipKey = `otp_ip:${clientMeta.ipAddress || 'unknown'}`;
    const emailKey = `otp:${purpose}:${check.email}`;
    const ipLimit = checkRateLimit(ipKey, OTP_MAX_REQUESTS * 3, OTP_WINDOW_MS);
    if (!ipLimit.allowed) {
      return sendJson(
        res,
        429,
        {
          error: `Too many verification requests. Please wait ${ipLimit.retryAfterSeconds}s and try again.`,
          retryAfterSeconds: ipLimit.retryAfterSeconds,
        },
        { 'Retry-After': String(ipLimit.retryAfterSeconds) }
      );
    }

    const emailLimit = checkRateLimit(emailKey, OTP_MAX_REQUESTS, OTP_WINDOW_MS);
    if (!emailLimit.allowed) {
      return sendJson(
        res,
        429,
        {
          error: `Too many verification code requests for this email. Please wait ${emailLimit.retryAfterSeconds}s and try again.`,
          retryAfterSeconds: emailLimit.retryAfterSeconds,
        },
        { 'Retry-After': String(emailLimit.retryAfterSeconds) }
      );
    }

    const existingUser = db
      .prepare('SELECT id, role, account_status FROM users WHERE email = ?')
      .get(check.email);
    if (purpose === 'register' && existingUser) {
      if (existingUser.role === 'developer' || existingUser.role === 'admin') {
        return sendJson(res, 403, {
          error: 'Developer accounts must authenticate through the MERIDIAN DEVELOPERS QR portal.',
        });
      }
      return sendJson(res, 409, {
        error: 'An account with this email already exists. Please sign in instead.',
      });
    }
    if (purpose === 'reset_password' && !existingUser) {
      return sendJson(res, 404, { error: 'This email is not registered.' });
    }
    if (existingUser && (existingUser.role === 'developer' || existingUser.role === 'admin')) {
      return sendJson(res, 403, {
        error: 'Developer accounts must authenticate through the MERIDIAN DEVELOPERS QR portal.',
      });
    }
    if (purpose === 'reset_password' && existingUser.account_status !== 'active') {
      return sendJson(res, 403, {
        error: 'This account is currently inactive. Please contact support.',
      });
    }

    // Enforce resend cooldown
    const latestOtp = db
      .prepare(
        `SELECT created_at FROM email_verifications
         WHERE email = ? AND purpose = ?
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(check.email, purpose);
    if (latestOtp) {
      const elapsedMs = Date.now() - new Date(latestOtp.created_at).getTime();
      if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.max(1, Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000));
        return sendJson(
          res,
          429,
          {
            error: `Please wait ${retryAfterSeconds}s before requesting another verification code.`,
            retryAfterSeconds,
          },
          { 'Retry-After': String(retryAfterSeconds) }
        );
      }
    }

    const otp = generateOtpCode();
    const verificationId = `ver-${crypto.randomUUID()}`;
    const now = new Date();
    const nowIso = now.toISOString();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS).toISOString();

    db.prepare(`
      INSERT INTO email_verifications (id, email, code_hash, purpose, expires_at, attempts, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?)
    `).run(verificationId, check.email, hashToken(`${check.email}:${purpose}:${otp}`), purpose, expiresAt, nowIso);

    try {
      await sendVerificationOtpEmail({
        to: check.email,
        otp,
        purpose,
        expiresMinutes: Math.floor(OTP_TTL_MS / 60000),
      });
    } catch (mailErr) {
      db.prepare('DELETE FROM email_verifications WHERE id = ?').run(verificationId);
      logAuditEvent(db, {
        actorIdentifier: check.email,
        eventType: `otp_delivery_failed_${purpose}`,
        status: 'failure',
        ...clientMeta,
        metadata: { reason: mailErr?.code || 'provider_error' },
      });
      return sendJson(res, 502, {
        error: 'Unable to send the verification email. Please try again shortly.',
      });
    }

    // Invalidate any previous unused OTPs for this email & purpose so only the latest code is valid
    db.prepare(`
      UPDATE email_verifications
      SET used_at = ?
      WHERE email = ? AND purpose = ? AND id != ? AND used_at IS NULL
    `).run(nowIso, check.email, purpose, verificationId);

    recordRateLimitHit(ipKey, OTP_MAX_REQUESTS * 3, OTP_WINDOW_MS);
    recordRateLimitHit(emailKey, OTP_MAX_REQUESTS, OTP_WINDOW_MS);

    logAuditEvent(db, {
      actorIdentifier: check.email,
      eventType: `otp_requested_${purpose}`,
      status: 'success',
      ...clientMeta,
      metadata: { isSrmInstitutional: check.isSrmInstitutional, provider: emailStatus.provider },
    });

    return sendJson(res, 200, {
      verificationId,
      email: check.email,
      isSrmInstitutional: check.isSrmInstitutional,
      eligibilityLabel: check.eligibilityLabel,
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      resendCooldownSeconds: Math.floor(OTP_RESEND_COOLDOWN_MS / 1000),
    });
  }

  // Verify OTP
  if (method === 'POST' && pathname === '/api/auth/verify-otp') {
    const body = await readJsonBody(req);
    const verificationId = String(body.verificationId || '').trim();
    const code = String(body.code || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const purpose = body.purpose === 'reset_password' ? 'reset_password' : body.purpose === 'register' ? 'register' : null;

    if (!verificationId || !code || !email) {
      return sendJson(res, 400, { error: 'Email, verification ID, and 6-digit OTP code are required.' });
    }
    if (!/^\d{6}$/.test(code)) {
      return sendJson(res, 400, { error: 'Please enter a valid 6-digit verification code.' });
    }

    const verifyRateKey = `verify_otp:${clientMeta.ipAddress || 'unknown'}:${email}`;
    const rate = checkRateLimit(verifyRateKey, 10, OTP_WINDOW_MS);
    if (!rate.allowed) {
      return sendJson(
        res,
        429,
        {
          error: `Too many verification attempts. Please wait ${rate.retryAfterSeconds}s and request a new code.`,
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        { 'Retry-After': String(rate.retryAfterSeconds) }
      );
    }

    const record = purpose
      ? db
          .prepare('SELECT * FROM email_verifications WHERE id = ? AND email = ? AND purpose = ?')
          .get(verificationId, email, purpose)
      : db.prepare('SELECT * FROM email_verifications WHERE id = ? AND email = ?').get(verificationId, email);

    if (!record) {
      return sendJson(res, 404, { error: 'Verification session not found. Please request a new code.' });
    }
    if (record.used_at) {
      return sendJson(res, 400, { error: 'This verification code has already been used. Please request a new code.' });
    }
    if (record.verified_at) {
      return sendJson(res, 400, { error: 'This verification code has already been verified.' });
    }
    if (new Date(record.expires_at).getTime() <= Date.now()) {
      return sendJson(res, 400, { error: 'Your verification code has expired. Please request a new code.' });
    }
    if (record.attempts >= 5) {
      return sendJson(res, 429, { error: 'Too many failed verification attempts. Please request a new code.' });
    }

    const expectedHash = hashToken(`${email}:${record.purpose}:${code}`);
    if (!constantTimeEqualStrings(expectedHash, record.code_hash)) {
      const nextAttempts = record.attempts + 1;
      db.prepare('UPDATE email_verifications SET attempts = ? WHERE id = ?').run(nextAttempts, verificationId);
      recordRateLimitHit(verifyRateKey, 10, OTP_WINDOW_MS);
      logAuditEvent(db, {
        actorIdentifier: email,
        eventType: 'otp_verification_failed',
        status: 'failure',
        ...clientMeta,
      });
      if (nextAttempts >= 5) {
        return sendJson(res, 429, { error: 'Too many failed verification attempts. Please request a new code.' });
      }
      return sendJson(res, 400, { error: 'Invalid verification code. Please check and try again.' });
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE email_verifications SET verified_at = ? WHERE id = ?').run(now, verificationId);
    clearRateLimit(verifyRateKey);
    logAuditEvent(db, {
      actorIdentifier: email,
      eventType: 'otp_verified',
      status: 'success',
      ...clientMeta,
    });

    return sendJson(res, 200, { verified: true, verificationId, email });
  }

  // Register Student / User account
  if (method === 'POST' && pathname === '/api/auth/register') {
    const regRateKey = `register:${clientMeta.ipAddress || 'unknown'}`;
    const regLimit = checkRateLimit(regRateKey, 10, OTP_WINDOW_MS);
    if (!regLimit.allowed) {
      return sendJson(
        res,
        429,
        { error: 'Too many registration attempts. Please try again shortly.' },
        { 'Retry-After': String(regLimit.retryAfterSeconds) }
      );
    }
    recordRateLimitHit(regRateKey, 10, OTP_WINDOW_MS);

    const body = await readJsonBody(req);
    const check = validateStudentEmail(body.email);
    if (!check.valid) return sendJson(res, 400, { error: check.reason });

    const existing = db.prepare('SELECT id, role FROM users WHERE email = ?').get(check.email);
    if (existing) {
      if (existing.role === 'developer' || existing.role === 'admin') {
        return sendJson(res, 403, { error: 'Developer accounts cannot register via student signup.' });
      }
      return sendJson(res, 409, { error: 'An account with this email already exists. Please sign in instead.' });
    }

    const pwCheck = validatePasswordStrength(body.password);
    if (!pwCheck.valid) return sendJson(res, 400, { error: pwCheck.reason });

    const verificationId = String(body.verificationId || '').trim();
    if (!verificationId) {
      return sendJson(res, 400, { error: 'Email verification is required before creating an account.' });
    }

    const ver = db.prepare(`
      SELECT * FROM email_verifications
      WHERE id = ? AND email = ? AND purpose = 'register' AND verified_at IS NOT NULL
    `).get(verificationId, check.email);

    if (!ver) {
      return sendJson(res, 400, { error: 'Email verification is required. Please verify your email first.' });
    }
    if (ver.used_at) {
      return sendJson(res, 400, { error: 'This verification code has already been used. Please request a new code.' });
    }
    if (new Date(ver.expires_at).getTime() <= Date.now()) {
      return sendJson(res, 400, { error: 'Your verification code has expired. Please verify your email again.' });
    }

    const userId = `usr-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(body.password);

    db.exec('BEGIN');
    try {
      const consumeVer = db
        .prepare('UPDATE email_verifications SET used_at = ? WHERE id = ? AND used_at IS NULL')
        .run(now, verificationId);
      if (consumeVer.changes !== 1) {
        throw new Error('OTP_ALREADY_USED');
      }

      db.prepare(`
        INSERT INTO users (id, email, password_hash, role, is_srm_verified, email_verified, account_status, created_at, updated_at, last_login_at)
        VALUES (?, ?, ?, 'student', ?, 1, 'active', ?, ?, ?)
      `).run(userId, check.email, passwordHash, check.isSrmInstitutional ? 1 : 0, now, now, now);

      const slugBase = check.email.split('@')[0].replace(/[^a-z0-9-]/g, '-');
      db.prepare(`
        INSERT INTO user_profiles (user_id, full_name, passport_slug, profile_completed, updated_at)
        VALUES (?, '', ?, 0, ?)
      `).run(userId, `meridian.app/passport/${slugBase}-${userId.slice(-4)}`, now);

      db.prepare(`
        INSERT INTO academic_information (user_id, institution_name, updated_at)
        VALUES (?, ?, ?)
      `).run(userId, check.isSrmInstitutional ? 'SRM Institute of Science and Technology' : '', now);

      db.prepare(`
        INSERT INTO user_preferences (user_id, theme, audio_enabled, reduced_motion_override, updated_at)
        VALUES (?, 'light', 0, 0, ?)
      `).run(userId, now);

      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      if (err?.message === 'OTP_ALREADY_USED') {
        return sendJson(res, 400, { error: 'This verification code has already been used.' });
      }
      if (String(err?.message || '').includes('UNIQUE constraint failed')) {
        return sendJson(res, 409, { error: 'An account with this email already exists. Please sign in instead.' });
      }
      throw err;
    }

    const rawToken = createSessionForUser(userId, 'student', req);
    logAuditEvent(db, {
      userId,
      actorIdentifier: check.email,
      eventType: 'student_registered',
      status: 'success',
      ...clientMeta,
      metadata: { isSrmInstitutional: check.isSrmInstitutional },
    });

    return sendJson(
      res,
      201,
      buildUserContext(userId),
      { 'Set-Cookie': setSessionCookieHeader(rawToken, req) }
    );
  }

  // Student / User Sign In
  if (method === 'POST' && pathname === '/api/auth/login') {
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return sendJson(res, 400, { error: 'Please enter both your email address and password.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return sendJson(res, 400, { error: 'Please enter a valid email address.' });
    }

    const ipKey = `login_ip:${clientMeta.ipAddress || 'unknown'}`;
    const accountKey = `login:${clientMeta.ipAddress || 'unknown'}:${email}`;
    const ipLimit = checkRateLimit(ipKey, LOGIN_MAX_FAILURES * 4, LOGIN_WINDOW_MS);
    if (!ipLimit.allowed) {
      return sendJson(
        res,
        429,
        {
          error: `Too many sign-in attempts. Please wait ${ipLimit.retryAfterSeconds}s and try again.`,
          retryAfterSeconds: ipLimit.retryAfterSeconds,
        },
        { 'Retry-After': String(ipLimit.retryAfterSeconds) }
      );
    }
    const accountLimit = checkRateLimit(accountKey, LOGIN_MAX_FAILURES, LOGIN_WINDOW_MS);
    if (!accountLimit.allowed) {
      return sendJson(
        res,
        429,
        {
          error: `Too many failed sign-in attempts. Please wait ${accountLimit.retryAfterSeconds}s or reset your password.`,
          retryAfterSeconds: accountLimit.retryAfterSeconds,
        },
        { 'Retry-After': String(accountLimit.retryAfterSeconds) }
      );
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      recordRateLimitHit(ipKey, LOGIN_MAX_FAILURES * 4, LOGIN_WINDOW_MS);
      recordRateLimitHit(accountKey, LOGIN_MAX_FAILURES, LOGIN_WINDOW_MS);
      logAuditEvent(db, {
        actorIdentifier: email,
        eventType: 'student_login_failed',
        status: 'failure',
        ...clientMeta,
        metadata: { reason: 'unknown_email' },
      });
      return sendJson(res, 401, { error: 'Incorrect email or password.' });
    }

    if (user.role === 'developer' || user.role === 'admin') {
      logAuditEvent(db, {
        userId: user.id,
        actorIdentifier: email,
        eventType: 'developer_blocked_on_student_login',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 403, {
        error: 'Developer accounts cannot use student login. Please authenticate using the MERIDIAN DEVELOPERS QR portal.',
      });
    }

    if (!user.email_verified) {
      logAuditEvent(db, {
        userId: user.id,
        actorIdentifier: email,
        eventType: 'student_login_unverified',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 403, { error: 'Please verify your email address before signing in.' });
    }

    if (user.account_status !== 'active') {
      return sendJson(res, 403, { error: 'This account is currently inactive. Contact support.' });
    }

    if (!verifyPassword(password, user.password_hash)) {
      recordRateLimitHit(ipKey, LOGIN_MAX_FAILURES * 4, LOGIN_WINDOW_MS);
      const hit = recordRateLimitHit(accountKey, LOGIN_MAX_FAILURES, LOGIN_WINDOW_MS);
      logAuditEvent(db, {
        userId: user.id,
        actorIdentifier: email,
        eventType: 'student_login_failed',
        status: 'failure',
        ...clientMeta,
        metadata: { reason: 'bad_password' },
      });
      if (hit.blocked) {
        return sendJson(
          res,
          429,
          {
            error: `Too many failed sign-in attempts. Please wait ${hit.retryAfterSeconds}s or reset your password.`,
            retryAfterSeconds: hit.retryAfterSeconds,
          },
          { 'Retry-After': String(hit.retryAfterSeconds) }
        );
      }
      return sendJson(res, 401, { error: 'Incorrect email or password.' });
    }

    clearRateLimit(accountKey);

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?').run(now, now, user.id);

    const rawToken = createSessionForUser(user.id, user.role, req);
    logAuditEvent(db, {
      userId: user.id,
      actorIdentifier: email,
      eventType: 'student_login_success',
      status: 'success',
      ...clientMeta,
    });

    return sendJson(
      res,
      200,
      buildUserContext(user.id),
      { 'Set-Cookie': setSessionCookieHeader(rawToken, req) }
    );
  }

  // Reset Password
  if (method === 'POST' && pathname === '/api/auth/reset-password') {
    const resetRateKey = `reset_pw:${clientMeta.ipAddress || 'unknown'}`;
    const resetLimit = checkRateLimit(resetRateKey, 10, OTP_WINDOW_MS);
    if (!resetLimit.allowed) {
      return sendJson(
        res,
        429,
        { error: 'Too many password reset attempts. Please try again shortly.' },
        { 'Retry-After': String(resetLimit.retryAfterSeconds) }
      );
    }
    recordRateLimitHit(resetRateKey, 10, OTP_WINDOW_MS);

    const body = await readJsonBody(req);
    const emailCheck = validateStudentEmail(body.email);
    if (!emailCheck.valid) return sendJson(res, 400, { error: emailCheck.reason });
    const email = emailCheck.email;
    const verificationId = String(body.verificationId || '').trim();
    if (!verificationId) {
      return sendJson(res, 400, { error: 'Verification is required before resetting your password.' });
    }

    const pwCheck = validatePasswordStrength(body.newPassword);
    if (!pwCheck.valid) return sendJson(res, 400, { error: pwCheck.reason });

    const user = db.prepare('SELECT id, role, account_status FROM users WHERE email = ?').get(email);
    if (!user) {
      return sendJson(res, 404, { error: 'This email is not registered.' });
    }
    if (user.role !== 'student') {
      return sendJson(res, 403, {
        error: 'Developer accounts must contact an administrator for credential recovery.',
      });
    }
    if (user.account_status !== 'active') {
      return sendJson(res, 403, { error: 'This account is currently inactive. Contact support.' });
    }

    const ver = db.prepare(`
      SELECT * FROM email_verifications
      WHERE id = ? AND email = ? AND purpose = 'reset_password' AND verified_at IS NOT NULL
    `).get(verificationId, email);

    if (!ver) {
      return sendJson(res, 400, { error: 'Verification is missing. Please verify your email first.' });
    }
    if (ver.used_at) {
      return sendJson(res, 400, { error: 'This verification code has already been used. Please request a new code.' });
    }
    if (new Date(ver.expires_at).getTime() <= Date.now()) {
      return sendJson(res, 400, { error: 'Your verification code has expired. Please request a new reset code.' });
    }

    const now = new Date().toISOString();
    const newHash = hashPassword(body.newPassword);

    db.exec('BEGIN');
    try {
      const consumeVer = db
        .prepare('UPDATE email_verifications SET used_at = ? WHERE id = ? AND used_at IS NULL')
        .run(now, verificationId);
      if (consumeVer.changes !== 1) {
        throw new Error('OTP_ALREADY_USED');
      }
      db.prepare('UPDATE users SET password_hash = ?, email_verified = 1, updated_at = ? WHERE id = ?').run(
        newHash,
        now,
        user.id
      );
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      if (err?.message === 'OTP_ALREADY_USED') {
        return sendJson(res, 400, { error: 'This verification code has already been used.' });
      }
      throw err;
    }

    clearRateLimit(`login:${clientMeta.ipAddress || 'unknown'}:${email}`);

    logAuditEvent(db, {
      userId: user.id,
      actorIdentifier: email,
      eventType: 'password_reset_success',
      status: 'success',
      ...clientMeta,
    });

    return sendJson(res, 200, { reset: true });
  }

  // Logout
  if (method === 'POST' && pathname === '/api/auth/logout') {
    const sess = getAuthenticatedSession(req);
    if (sess) {
      db.prepare('DELETE FROM sessions WHERE id = ?').run(sess.session_id);
      logAuditEvent(db, {
        userId: sess.user_id,
        actorIdentifier: sess.email,
        eventType: 'logout',
        status: 'success',
        ...clientMeta,
      });
    }
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookieHeader(req) });
  }

  // Developer QR Step 1: Inspect & Validate Opaque QR Invitation (Does NOT issue session yet!)
  if (method === 'POST' && pathname === '/api/dev-auth/inspect-qr') {
    const devRateKey = `dev_qr_inspect:${clientMeta.ipAddress || 'unknown'}`;
    const devLimit = checkRateLimit(devRateKey, DEV_AUTH_MAX_FAILURES * 2, DEV_AUTH_WINDOW_MS);
    if (!devLimit.allowed) {
      return sendJson(
        res,
        429,
        {
          error: `Too many developer QR verification attempts. Please wait ${devLimit.retryAfterSeconds}s and try again.`,
          retryAfterSeconds: devLimit.retryAfterSeconds,
        },
        { 'Retry-After': String(devLimit.retryAfterSeconds) }
      );
    }

    const body = await readJsonBody(req);
    const token = extractQrToken(body.qrPayload);
    if (!token || token.length < 16) {
      recordRateLimitHit(devRateKey, DEV_AUTH_MAX_FAILURES * 2, DEV_AUTH_WINDOW_MS);
      logAuditEvent(db, {
        actorIdentifier: 'unknown_qr',
        eventType: 'dev_qr_inspect_invalid',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 400, { error: 'Invalid or unreadable MERIDIAN developer QR invitation.' });
    }

    const tokenHash = hashToken(token);
    const inv = db.prepare(`
      SELECT i.*, d.developer_code, d.email, d.full_name, d.designation, d.department,
             d.responsible_domain, d.branch, d.session_year, d.academic_year,
             d.team_status, d.account_status, d.claimed_at, d.user_id, t.name AS team_name
      FROM developer_invitations i
      JOIN developer_accounts d ON d.id = i.developer_account_id
      LEFT JOIN developer_teams t ON t.id = d.team_id
      WHERE i.token_hash = ?
    `).get(tokenHash);

    if (!inv) {
      logAuditEvent(db, {
        actorIdentifier: token.slice(0, 8),
        eventType: 'dev_qr_not_found',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 401, { error: 'Unrecognized developer invitation token.' });
    }

    if (inv.revoked_at) {
      logAuditEvent(db, {
        actorIdentifier: inv.developer_code,
        eventType: 'dev_qr_revoked_replay',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 403, { error: 'This developer QR invitation has been revoked by an administrator.' });
    }

    if (inv.deactivated_at) {
      logAuditEvent(db, {
        actorIdentifier: inv.developer_code,
        eventType: 'dev_qr_deactivated_blocked',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 403, { error: 'This developer QR invitation is currently deactivated by an administrator.' });
    }

    if (inv.account_status !== 'active' || inv.team_status === 'Inactive') {
      return sendJson(res, 403, { error: 'Member profile is currently inactive or suspended.' });
    }

    const isUnclaimedOnboarding = !inv.claimed_at || !inv.user_id;
    if (isUnclaimedOnboarding) {
      if (inv.single_use && inv.used_at) {
        logAuditEvent(db, {
          actorIdentifier: inv.developer_code,
          eventType: 'dev_qr_replay_blocked',
          status: 'failure',
          ...clientMeta,
        });
        return sendJson(res, 403, { error: 'This single-use onboarding QR invitation has already been consumed. Request a fresh invitation.' });
      }

      if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) {
        logAuditEvent(db, {
          actorIdentifier: inv.developer_code,
          eventType: 'dev_qr_expired',
          status: 'failure',
          ...clientMeta,
        });
        return sendJson(res, 403, { error: 'This onboarding QR invitation has expired.' });
      }

      return sendJson(res, 200, {
        valid: true,
        mode: 'onboarding',
        maskedMemberId: maskMemberCode(inv.developer_code),
        maskedName: maskPersonName(inv.full_name),
        maskedEmail: inv.email ? maskEmail(inv.email) : null,
        hasAssignedEmail: Boolean(inv.email),
        teamName: inv.team_name || 'MERIDIAN Core Team',
        designation: inv.designation,
        department: inv.department,
        responsibleDomain: inv.responsible_domain || inv.branch || '',
        sessionYear: inv.session_year || inv.academic_year || '',
        expiresAt: inv.expires_at,
        challengeRequired: true,
      });
    }

    return sendJson(res, 200, {
      valid: true,
      mode: 'login',
      developerCode: inv.developer_code,
      maskedEmail: maskEmail(inv.email),
      teamName: inv.team_name || 'MERIDIAN Core Team',
      designation: inv.designation,
      expiresAt: inv.expires_at || null,
      reusable: true,
      challengeRequired: true,
    });
  }

  // Member QR Onboarding: Verify Identity, Claim Pre-Created Profile & Issue Session
  if (method === 'POST' && pathname === '/api/dev-auth/claim') {
    const devClaimKey = `dev_qr_complete:${clientMeta.ipAddress || 'unknown'}`;
    const devLimit = checkRateLimit(devClaimKey, DEV_AUTH_MAX_FAILURES, DEV_AUTH_WINDOW_MS);
    if (!devLimit.allowed) {
      return sendJson(
        res,
        429,
        {
          error: `Too many onboarding verification attempts. Please wait ${devLimit.retryAfterSeconds}s and try again.`,
          retryAfterSeconds: devLimit.retryAfterSeconds,
        },
        { 'Retry-After': String(devLimit.retryAfterSeconds) }
      );
    }

    const body = await readJsonBody(req);
    const token = extractQrToken(body.qrPayload);
    const memberIdInput = String(body.memberId || '').trim().toUpperCase();
    const fullNameInput = String(body.fullName || '').trim();
    const emailInput = String(body.email || '').trim().toLowerCase();
    const passcode = String(body.passcode || '').trim();

    if (!token || !memberIdInput || !fullNameInput || !emailInput || !passcode) {
      return sendJson(res, 400, {
        error: 'Member ID, Full Name, Email, and an Access Passcode are required to claim your profile.',
      });
    }

    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(emailInput)) {
      return sendJson(res, 400, { error: 'Please enter a valid email address.' });
    }

    const pwCheck = validatePasswordStrength(passcode);
    if (!pwCheck.valid) {
      return sendJson(res, 400, { error: pwCheck.reason });
    }

    const tokenHash = hashToken(token);
    const inv = db.prepare(`
      SELECT i.*, d.id AS dev_id, d.user_id, d.developer_code, d.email, d.full_name, d.avatar_url,
             d.designation, d.responsible_domain, d.branch, d.is_admin, d.is_super_admin, d.is_founder,
             d.account_status, d.team_status, d.claimed_at
      FROM developer_invitations i
      JOIN developer_accounts d ON d.id = i.developer_account_id
      WHERE i.token_hash = ?
    `).get(tokenHash);

    if (
      !inv ||
      inv.revoked_at ||
      inv.deactivated_at ||
      (inv.single_use && inv.used_at) ||
      (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now())
    ) {
      recordRateLimitHit(devClaimKey, DEV_AUTH_MAX_FAILURES, DEV_AUTH_WINDOW_MS);
      logAuditEvent(db, {
        actorIdentifier: inv?.developer_code || 'unknown',
        eventType: 'dev_onboarding_rejected',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 403, { error: 'Onboarding QR invitation is invalid, expired, revoked, or already used.' });
    }

    if (inv.account_status !== 'active' || inv.team_status === 'Inactive') {
      return sendJson(res, 403, { error: 'This member profile is inactive or suspended.' });
    }

    if (inv.claimed_at && inv.user_id) {
      return sendJson(res, 409, { error: 'This team profile has already been claimed. Use QR login instead.' });
    }

    const idMatches = memberIdInput === String(inv.developer_code || '').toUpperCase();
    const nameMatches = normalizeIdentityName(fullNameInput) === normalizeIdentityName(inv.full_name);
    const emailMatches = !inv.email || emailInput === String(inv.email).toLowerCase();

    if (!idMatches || !nameMatches || !emailMatches) {
      recordRateLimitHit(devClaimKey, DEV_AUTH_MAX_FAILURES, DEV_AUTH_WINDOW_MS);
      logAuditEvent(db, {
        actorIdentifier: inv.developer_code,
        eventType: 'dev_onboarding_identity_mismatch',
        status: 'failure',
        ...clientMeta,
        metadata: { idMatches, nameMatches, emailMatches },
      });
      return sendJson(res, 401, {
        error: 'Identity verification failed. Confirm your assigned Member ID, Full Name, and Email match your profile.',
      });
    }

    const existingUser = db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(emailInput);
    if (existingUser) {
      return sendJson(res, 409, {
        error: 'This email address is already registered to another MERIDIAN account.',
      });
    }

    clearRateLimit(devClaimKey);

    const now = new Date().toISOString();
    const newUserId = `usr-${crypto.randomUUID()}`;
    const role = inv.is_admin || inv.is_super_admin || inv.is_founder ? 'admin' : 'developer';
    const passcodeHash = hashPassword(passcode);

    db.exec('BEGIN');
    try {
      if (inv.single_use) {
        const resUpdate = db
          .prepare('UPDATE developer_invitations SET used_at = ? WHERE id = ? AND used_at IS NULL AND revoked_at IS NULL')
          .run(now, inv.id);
        if (resUpdate.changes === 0) {
          throw new Error('ALREADY_USED');
        }
      }

      db.prepare(`
        INSERT INTO users (id, email, password_hash, role, is_srm_verified, email_verified, account_status, created_at, updated_at, last_login_at)
        VALUES (?, ?, ?, ?, 1, 1, 'active', ?, ?, ?)
      `).run(newUserId, emailInput, passcodeHash, role, now, now, now);

      db.prepare(`
        INSERT INTO user_profiles (user_id, full_name, avatar_url, headline, location, availability, passport_slug, profile_completed, updated_at)
        VALUES (?, ?, ?, ?, 'MERIDIAN Team', ?, ?, 1, ?)
      `).run(
        newUserId,
        inv.full_name,
        inv.avatar_url || '',
        `${inv.designation} · MERIDIAN`,
        inv.responsible_domain || inv.branch || 'Core Team',
        `meridian.app/dev/${inv.developer_code.toLowerCase()}`,
        now
      );

      db.prepare(`
        INSERT INTO user_preferences (user_id, theme, audio_enabled, reduced_motion_override, updated_at)
        VALUES (?, 'light', 0, 0, ?)
      `).run(newUserId, now);

      db.prepare(`
        UPDATE developer_accounts
        SET user_id = ?,
            email = ?,
            passcode_hash = ?,
            claimed_at = ?,
            team_status = CASE WHEN team_status = 'Onboarding' THEN 'Active' ELSE team_status END,
            updated_at = ?,
            updated_by = ?
        WHERE id = ? AND user_id IS NULL
      `).run(newUserId, emailInput, passcodeHash, now, now, inv.developer_code, inv.dev_id);

      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      return sendJson(res, 403, { error: 'Invitation has already been consumed or profile already claimed.' });
    }

    const rawSession = createSessionForUser(newUserId, role, req);
    logAuditEvent(db, {
      userId: newUserId,
      actorIdentifier: inv.developer_code,
      eventType: 'team_member_profile_claimed',
      status: 'success',
      ...clientMeta,
      metadata: { invitationId: inv.id, role },
    });

    return sendJson(
      res,
      200,
      buildUserContext(newUserId),
      { 'Set-Cookie': setSessionCookieHeader(rawSession, req) }
    );
  }

  // Developer QR Step 2: Secondary Passcode Verification & Session Issuance (Claimed Profiles)
  if (method === 'POST' && pathname === '/api/dev-auth/complete') {
    const devCompleteKey = `dev_qr_complete:${clientMeta.ipAddress || 'unknown'}`;
    const devLimit = checkRateLimit(devCompleteKey, DEV_AUTH_MAX_FAILURES, DEV_AUTH_WINDOW_MS);
    if (!devLimit.allowed) {
      return sendJson(
        res,
        429,
        {
          error: `Too many developer verification attempts. Please wait ${devLimit.retryAfterSeconds}s and try again.`,
          retryAfterSeconds: devLimit.retryAfterSeconds,
        },
        { 'Retry-After': String(devLimit.retryAfterSeconds) }
      );
    }

    const body = await readJsonBody(req);
    const token = extractQrToken(body.qrPayload);
    const passcode = String(body.passcode || '').trim();

    if (!token || !passcode) {
      return sendJson(res, 400, { error: 'Both the QR invitation and developer verification passcode are required.' });
    }

    const tokenHash = hashToken(token);
    const inv = db.prepare(`
      SELECT i.*, d.id AS dev_id, d.user_id, d.developer_code, d.email, d.passcode_hash,
             d.is_admin, d.is_super_admin, d.is_founder, d.account_status, d.team_status
      FROM developer_invitations i
      JOIN developer_accounts d ON d.id = i.developer_account_id
      WHERE i.token_hash = ?
    `).get(tokenHash);

    if (!inv || inv.revoked_at || inv.deactivated_at) {
      recordRateLimitHit(devCompleteKey, DEV_AUTH_MAX_FAILURES, DEV_AUTH_WINDOW_MS);
      logAuditEvent(db, {
        actorIdentifier: inv?.developer_code || 'unknown',
        eventType: 'dev_qr_complete_rejected',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(
        res,
        403,
        {
          error: inv?.revoked_at
            ? 'This developer QR login has been revoked by an administrator.'
            : inv?.deactivated_at
              ? 'This developer QR login is currently deactivated by an administrator.'
              : 'Developer QR invitation is invalid or unrecognized.',
        }
      );
    }

    if (inv.account_status !== 'active' || inv.team_status === 'Inactive' || !inv.user_id) {
      return sendJson(res, 403, { error: 'Developer account is not active or not yet claimed.' });
    }

    if (!verifyPassword(passcode, inv.passcode_hash)) {
      recordRateLimitHit(devCompleteKey, DEV_AUTH_MAX_FAILURES, DEV_AUTH_WINDOW_MS);
      logAuditEvent(db, {
        userId: inv.user_id,
        actorIdentifier: inv.developer_code,
        eventType: 'dev_passcode_failed',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 401, { error: 'Developer verification passcode is incorrect.' });
    }

    clearRateLimit(devCompleteKey);

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?').run(now, now, inv.user_id);

    const role = inv.is_admin || inv.is_super_admin || inv.is_founder ? 'admin' : 'developer';
    const rawSession = createSessionForUser(inv.user_id, role, req);
    logAuditEvent(db, {
      userId: inv.user_id,
      actorIdentifier: inv.developer_code,
      eventType: 'dev_qr_auth_success',
      status: 'success',
      ...clientMeta,
      metadata: { invitationId: inv.id },
    });

    return sendJson(
      res,
      200,
      buildUserContext(inv.user_id),
      { 'Set-Cookie': setSessionCookieHeader(rawSession, req) }
    );
  }

  // Public/Preload Career Taxonomy Search
  if (method === 'GET' && pathname === '/api/career/taxonomy') {
    const q = urlObj.searchParams.get('q') || '';
    const categories = db.prepare('SELECT * FROM career_categories ORDER BY sort_order ASC').all();
    const specsRaw = db.prepare('SELECT * FROM career_specializations ORDER BY name ASC').all();

    const categoriesById = {};
    for (const c of categories) {
      categoriesById[c.id] = c;
    }

    const specializations = specsRaw.map((sp) => ({
      id: sp.id,
      categoryId: sp.category_id,
      name: sp.name,
      aliases: safeJsonParse(sp.aliases_json, []),
      coreSkills: safeJsonParse(sp.core_skills_json, []),
      targetRoles: safeJsonParse(sp.target_roles_json, []),
      summary: sp.summary,
    }));

    const matches = searchCareerSpecializations(specializations, categoriesById, q);

    return sendJson(res, 200, {
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
      })),
      specializations: specializations.map((sp) => ({
        ...sp,
        categoryName: categoriesById[sp.categoryId]?.name || '',
        categorySlug: categoriesById[sp.categoryId]?.slug || '',
      })),
      matches,
    });
  }

  if (pathname.startsWith('/api/roadmap/industry/') || pathname === '/api/roadmap/resources' || pathname === '/api/roadmap/resources/verify') {
    const publicOrAuthed = inspectSession(req);
    const handled = await handleIndustryRoadmapRoutes({
      req,
      res,
      pathname,
      method,
      urlObj,
      db,
      userId: publicOrAuthed.session?.user_id || null,
      readJsonBody,
      sendJson,
    });
    if (handled !== false) return;
  }

  // All remaining endpoints require authentication
  const auth = inspectSession(req);
  if (!auth.session) {
    const expired = auth.hadCookie && auth.reason === 'expired';
    const headers = auth.hadCookie ? { 'Set-Cookie': clearSessionCookieHeader(req) } : {};
    return sendJson(
      res,
      401,
      {
        error: expired ? 'Your session has expired. Please sign in again.' : 'Authentication required.',
        code: expired ? 'SESSION_EXPIRED' : 'UNAUTHORIZED',
      },
      headers
    );
  }
  const sess = auth.session;
  const userId = sess.user_id;

  // Upload Profile Avatar (Student accounts only — team member profiles are read-only)
  if (method === 'POST' && pathname === '/api/profile/avatar') {
    if (sess.role === 'developer' || sess.role === 'admin') {
      return sendJson(res, 403, { error: 'Team member profiles are read-only and managed by authorized administrators.' });
    }
    const body = await readJsonBody(req, 4 * 1024 * 1024);
    const dataUrl = String(body.dataUrl || '');
    const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      return sendJson(res, 400, { error: 'Please upload a valid PNG, JPEG, or WebP image.' });
    }
    const ext = match[2] === 'jpeg' || match[2] === 'jpg' ? 'jpg' : match[2];
    const buffer = Buffer.from(match[3], 'base64');
    if (buffer.length > 3 * 1024 * 1024) {
      return sendJson(res, 400, { error: 'Profile image must be 3 MB or smaller.' });
    }

    const uploadsDir = getUploadsDir();
    const filename = `avatar-${userId.slice(-8)}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const targetPath = path.join(uploadsDir, filename);
    fs.writeFileSync(targetPath, buffer);

    const existing = db.prepare('SELECT avatar_url FROM user_profiles WHERE user_id = ?').get(userId);
    if (existing?.avatar_url && existing.avatar_url.startsWith('/uploads/')) {
      const oldName = path.basename(existing.avatar_url);
      const oldPath = path.join(uploadsDir, oldName);
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch {
          // ignore cleanup errors
        }
      }
    }

    const avatarUrl = `/uploads/${filename}`;
    const now = new Date().toISOString();
    db.prepare('UPDATE user_profiles SET avatar_url = ?, updated_at = ? WHERE user_id = ?').run(
      avatarUrl,
      now,
      userId
    );

    return sendJson(res, 200, { avatarUrl });
  }

  // Update Profile (First-Time Setup & Account Settings — Student accounts only)
  if (method === 'PUT' && pathname === '/api/profile') {
    if (sess.role === 'developer' || sess.role === 'admin') {
      return sendJson(res, 403, { error: 'Team member profiles are read-only and managed by authorized administrators.' });
    }
    const body = await readJsonBody(req);
    const fullName = String(body.fullName || '').trim();
    const mobileNumber = String(body.mobileNumber || '').trim();
    const avatarUrl = String(body.avatarUrl || '').trim();

    if (!fullName || fullName.length < 2) {
      return sendJson(res, 400, { error: 'Full Name is required.' });
    }
    if (!mobileNumber || !/^[+\d\s()-]{7,20}$/.test(mobileNumber)) {
      return sendJson(res, 400, { error: 'Please enter a valid mobile number.' });
    }

    const academic = body.academic || {};
    const interests = body.careerInterests || {};
    const visibility = body.visibilitySettings || { showAvailability: true, showScores: true };
    const headline =
      String(body.headline || '').trim() ||
      [academic.degree, academic.branch || academic.department].filter(Boolean).join(' · ') ||
      'MERIDIAN Learner';
    const location = String(body.location || '').trim() || 'India';
    const availability = String(body.availability || '').trim() || 'Open to Learning & Opportunities';
    const bio = String(body.bio || '').trim();
    const now = new Date().toISOString();

    db.exec('BEGIN');
    try {
      db.prepare(`
        UPDATE user_profiles
        SET full_name = ?,
            mobile_number = ?,
            avatar_url = CASE WHEN ? != '' THEN ? ELSE avatar_url END,
            headline = ?,
            location = ?,
            availability = ?,
            bio = ?,
            career_interests_json = ?,
            visibility_settings_json = ?,
            profile_completed = 1,
            updated_at = ?
        WHERE user_id = ?
      `).run(
        fullName,
        mobileNumber,
        avatarUrl,
        avatarUrl,
        headline,
        location,
        availability,
        bio,
        JSON.stringify({
          domains: Array.isArray(interests.domains) ? interests.domains : [],
          targetRoles: Array.isArray(interests.targetRoles) ? interests.targetRoles : [],
          currentSkills: Array.isArray(interests.currentSkills) ? interests.currentSkills : [],
          targetSkills: Array.isArray(interests.targetSkills) ? interests.targetSkills : [],
          deferred: Boolean(interests.deferred),
        }),
        JSON.stringify({
          showAvailability: Boolean(visibility.showAvailability ?? true),
          showScores: Boolean(visibility.showScores ?? true),
        }),
        now,
        userId
      );

      db.prepare(`
        INSERT INTO academic_information (user_id, education_level, degree, department, branch, current_year, institution_name, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          education_level = excluded.education_level,
          degree = excluded.degree,
          department = excluded.department,
          branch = excluded.branch,
          current_year = excluded.current_year,
          institution_name = excluded.institution_name,
          updated_at = excluded.updated_at
      `).run(
        userId,
        String(academic.educationLevel || ''),
        String(academic.degree || ''),
        String(academic.department || ''),
        String(academic.branch || ''),
        String(academic.currentYear || ''),
        String(academic.institutionName || ''),
        now
      );

      // Seed initial user_skills from currentSkills if user has none yet
      const existingSkillsCount = db
        .prepare('SELECT COUNT(*) AS cnt FROM user_skills WHERE user_id = ?')
        .get(userId).cnt;
      if (existingSkillsCount === 0 && Array.isArray(interests.currentSkills) && interests.currentSkills.length > 0) {
        const insertSk = db.prepare(`
          INSERT INTO user_skills (id, user_id, name, domain, current_score, target_score, delta, recommendation, last_assessed_at)
          VALUES (?, ?, ?, 'Architecture', 55, 85, 0, 'Added from your profile onboarding.', ?)
        `);
        for (const skName of interests.currentSkills.slice(0, 8)) {
          insertSk.run(`usk-${crypto.randomUUID()}`, userId, String(skName), now);
        }
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    logAuditEvent(db, {
      userId,
      actorIdentifier: sess.email,
      eventType: 'profile_updated',
      status: 'success',
      ...clientMeta,
    });

    return sendJson(res, 200, buildUserContext(userId));
  }

  // User Preferences
  if (method === 'PUT' && pathname === '/api/preferences') {
    const body = await readJsonBody(req);
    const theme = body.theme === 'dark' ? 'dark' : 'light';
    const audioEnabled = body.audioEnabled ? 1 : 0;
    const reducedMotionOverride = body.reducedMotionOverride ? 1 : 0;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO user_preferences (user_id, theme, audio_enabled, reduced_motion_override, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        theme = excluded.theme,
        audio_enabled = excluded.audio_enabled,
        reduced_motion_override = excluded.reduced_motion_override,
        updated_at = excluded.updated_at
    `).run(userId, theme, audioEnabled, reducedMotionOverride, now);

    return sendJson(res, 200, {
      theme,
      audioEnabled: Boolean(audioEnabled),
      reducedMotionOverride: Boolean(reducedMotionOverride),
    });
  }

  // Workspace Summary
  if (method === 'GET' && pathname === '/api/workspace/summary') {
    return sendJson(res, 200, getWorkspaceSummaryForUser(userId));
  }

  // Career Roadmaps CRUD + Personalized Generation
  if (method === 'GET' && pathname === '/api/roadmaps') {
    const rows = db
      .prepare('SELECT * FROM career_roadmaps WHERE user_id = ? ORDER BY is_primary DESC, created_at DESC')
      .all(userId);
    return sendJson(res, 200, { roadmaps: rows.map(formatRoadmapRow) });
  }

  if (method === 'POST' && pathname === '/api/roadmaps') {
    const body = await readJsonBody(req);
    const specializationId = String(body.specializationId || '').trim();
    const specRow = db.prepare('SELECT * FROM career_specializations WHERE id = ?').get(specializationId);
    if (!specRow) {
      return sendJson(res, 404, { error: 'Selected career specialization was not found.' });
    }
    const catRow = db.prepare('SELECT * FROM career_categories WHERE id = ?').get(specRow.category_id);

    const specialization = {
      id: specRow.id,
      categoryId: specRow.category_id,
      name: specRow.name,
      aliases: safeJsonParse(specRow.aliases_json, []),
      coreSkills: safeJsonParse(specRow.core_skills_json, []),
      targetRoles: safeJsonParse(specRow.target_roles_json, []),
      summary: specRow.summary,
    };

    const existingCount = db
      .prepare('SELECT COUNT(*) AS cnt FROM career_roadmaps WHERE user_id = ?')
      .get(userId).cnt;
    const isPrimary = body.isPrimary !== undefined ? Boolean(body.isPrimary) : existingCount === 0;

    const generated = generatePersonalizedRoadmap({
      specialization,
      category: catRow,
      existingSkills: Array.isArray(body.existingSkills) ? body.existingSkills : [],
      experienceLevel: body.experienceLevel || 'Beginner',
      academicStage: body.academicStage || 'Undergraduate',
      targetRole: body.targetRole || specialization.targetRoles[0] || specialization.name,
      weeklyHours: Number(body.weeklyHours) || 10,
      targetTimeline: body.targetTimeline || '16 weeks',
    });

    const roadmapId = `rm-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    db.exec('BEGIN');
    try {
      if (isPrimary) {
        db.prepare('UPDATE career_roadmaps SET is_primary = 0 WHERE user_id = ?').run(userId);
      }

      db.prepare(`
        INSERT INTO career_roadmaps (
          id, user_id, specialization_id, title, category_name, target_role,
          experience_level, existing_skills_json, academic_stage, weekly_hours,
          target_timeline, skill_gaps_json, is_primary, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        roadmapId,
        userId,
        specialization.id,
        generated.title,
        generated.categoryName,
        generated.targetRole,
        generated.experienceLevel,
        JSON.stringify(Array.isArray(body.existingSkills) ? body.existingSkills : []),
        generated.academicStage,
        generated.weeklyHours,
        generated.targetTimeline,
        JSON.stringify(generated.skillGaps),
        isPrimary ? 1 : 0,
        now,
        now
      );

      const stageIdsByOrder = {};
      const insStage = db.prepare(`
        INSERT INTO roadmap_stages (id, roadmap_id, stage_order, stage_name, description)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const st of generated.stages) {
        const stId = `rst-${crypto.randomUUID()}`;
        stageIdsByOrder[st.order] = stId;
        insStage.run(stId, roadmapId, st.order, st.name, st.description);
      }

      const insMile = db.prepare(`
        INSERT INTO roadmap_milestones (
          id, roadmap_id, stage_id, stage_order, stage_name, title, skill_name,
          learning_objectives_json, prerequisites_json, resources_json,
          practical_exercises_json, project_recommendations_json, estimated_hours,
          completion_criteria, assessments_json, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const insProg = db.prepare(`
        INSERT INTO user_roadmap_progress (id, user_id, roadmap_id, milestone_id, completed, hours_logged, notes, updated_at)
        VALUES (?, ?, ?, ?, 0, 0, '', ?)
      `);

      generated.milestones.forEach((m, idx) => {
        const mId = `rmil-${crypto.randomUUID()}`;
        const stId = stageIdsByOrder[m.stageOrder];
        const stMeta = generated.stages.find((s) => s.order === m.stageOrder);
        insMile.run(
          mId,
          roadmapId,
          stId,
          m.stageOrder,
          stMeta?.name || `Stage ${m.stageOrder}`,
          m.title,
          m.skillName,
          JSON.stringify(m.learningObjectives),
          JSON.stringify(m.prerequisites),
          JSON.stringify(m.resources),
          JSON.stringify(m.practicalExercises),
          JSON.stringify(m.projectRecommendations),
          m.estimatedHours,
          m.completionCriteria,
          JSON.stringify(m.assessments),
          idx + 1
        );
        insProg.run(`urp-${crypto.randomUUID()}`, userId, roadmapId, mId, now);
      });

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const createdRow = db.prepare('SELECT * FROM career_roadmaps WHERE id = ?').get(roadmapId);
    return sendJson(res, 201, { roadmap: formatRoadmapRow(createdRow) });
  }

  // Toggle primary roadmap
  const primaryMatch = pathname.match(/^\/api\/roadmaps\/([^/]+)\/primary$/);
  if (method === 'PATCH' && primaryMatch) {
    const roadmapId = primaryMatch[1];
    const owned = db.prepare('SELECT id FROM career_roadmaps WHERE id = ? AND user_id = ?').get(roadmapId, userId);
    if (!owned) return sendJson(res, 404, { error: 'Roadmap not found.' });
    db.exec('BEGIN');
    db.prepare('UPDATE career_roadmaps SET is_primary = 0 WHERE user_id = ?').run(userId);
    db.prepare('UPDATE career_roadmaps SET is_primary = 1, updated_at = ? WHERE id = ?').run(new Date().toISOString(), roadmapId);
    db.exec('COMMIT');
    return sendJson(res, 200, { ok: true });
  }

  // Update milestone progress
  const milestoneMatch = pathname.match(/^\/api\/roadmaps\/([^/]+)\/milestones\/([^/]+)$/);
  if (method === 'PATCH' && milestoneMatch) {
    const [, roadmapId, milestoneId] = milestoneMatch;
    const owned = db.prepare('SELECT id FROM career_roadmaps WHERE id = ? AND user_id = ?').get(roadmapId, userId);
    if (!owned) return sendJson(res, 404, { error: 'Roadmap not found.' });

    const body = await readJsonBody(req);
    const now = new Date().toISOString();
    const existing = db
      .prepare('SELECT * FROM user_roadmap_progress WHERE user_id = ? AND milestone_id = ?')
      .get(userId, milestoneId);

    const completed = body.completed !== undefined ? (body.completed ? 1 : 0) : existing?.completed || 0;
    const hoursLogged =
      body.hoursLogged !== undefined ? Math.max(0, Number(body.hoursLogged) || 0) : existing?.hours_logged || 0;
    const notes = body.notes !== undefined ? String(body.notes) : existing?.notes || '';
    const completedAt = completed ? existing?.completed_at || now : null;

    db.prepare(`
      INSERT INTO user_roadmap_progress (id, user_id, roadmap_id, milestone_id, completed, hours_logged, notes, completed_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, milestone_id) DO UPDATE SET
        completed = excluded.completed,
        hours_logged = excluded.hours_logged,
        notes = excluded.notes,
        completed_at = excluded.completed_at,
        updated_at = excluded.updated_at
    `).run(`urp-${crypto.randomUUID()}`, userId, roadmapId, milestoneId, completed, hoursLogged, notes, completedAt, now);

    db.prepare('UPDATE career_roadmaps SET updated_at = ? WHERE id = ?').run(now, roadmapId);
    const updated = db.prepare('SELECT * FROM career_roadmaps WHERE id = ?').get(roadmapId);
    return sendJson(res, 200, { roadmap: formatRoadmapRow(updated) });
  }

  // Delete roadmap
  const roadmapDeleteMatch = pathname.match(/^\/api\/roadmaps\/([^/]+)$/);
  if (method === 'DELETE' && roadmapDeleteMatch) {
    const roadmapId = roadmapDeleteMatch[1];
    const del = db.prepare('DELETE FROM career_roadmaps WHERE id = ? AND user_id = ?').run(roadmapId, userId);
    if (del.changes === 0) return sendJson(res, 404, { error: 'Roadmap not found.' });
    return sendJson(res, 200, { deleted: true });
  }

  // Industry-Driven Engineering Career Roadmap, Notes, AI Generator & Mastery Routes
  if (pathname.startsWith('/api/roadmap/')) {
    const handled = await handleIndustryRoadmapRoutes({
      req,
      res,
      pathname,
      method,
      urlObj,
      db,
      userId,
      readJsonBody,
      sendJson,
    });
    if (handled !== false) return;
  }

  // ==================== DEVELOPER PORTAL (RBAC PROTECTED) ====================
  if (pathname.startsWith('/api/developer/')) {
    if (sess.role !== 'developer' && sess.role !== 'admin') {
      logAuditEvent(db, {
        userId,
        actorIdentifier: sess.email,
        eventType: 'unauthorized_developer_portal_access',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 403, { error: 'Access denied. Authorized MERIDIAN developer credentials required.' });
    }

    const devAccount = db.prepare('SELECT * FROM developer_accounts WHERE user_id = ?').get(userId);
    if (!devAccount || devAccount.account_status !== 'active' || devAccount.team_status === 'Inactive') {
      return sendJson(res, 403, { error: 'Developer account is inactive or missing.' });
    }

    const handledTeamAdmin = await handleTeamAdminRoutes({
      req,
      res,
      pathname,
      method,
      urlObj,
      db,
      userId,
      devAccount,
      clientMeta,
      readJsonBody,
      sendJson,
    });
    if (handledTeamAdmin !== false) return;

    const isDevAdmin = Boolean(devAccount.is_admin || devAccount.is_super_admin || devAccount.is_founder);

    if (method === 'GET' && pathname === '/api/developer/workspace') {
      const team = db.prepare('SELECT * FROM developer_teams WHERE id = ?').get(devAccount.team_id);
      const teammates = db
        .prepare(`
          SELECT id, developer_code, full_name, designation, department, branch, academic_year, team_lead, skills_json, account_status
          FROM developer_accounts WHERE team_id = ?
        `)
        .all(devAccount.team_id)
        .map((m) => ({
          id: m.id,
          developerCode: m.developer_code,
          fullName: m.full_name,
          designation: m.designation,
          department: m.department,
          branch: m.branch,
          academicYear: m.academic_year,
          skills: safeJsonParse(m.skills_json, []),
          accountStatus: m.account_status,
        }));

      const tasks = db
        .prepare('SELECT * FROM developer_tasks WHERE team_id = ? OR assigned_developer_id = ? ORDER BY updated_at DESC')
        .all(devAccount.team_id, devAccount.id)
        .map((t) => ({
          id: t.id,
          key: t.task_key,
          title: t.title,
          owner: t.owner_name,
          status: t.status,
          priority: t.priority,
          branch: t.branch,
          updatedAt: t.updated_at,
        }));

      const updates = db
        .prepare('SELECT * FROM developer_updates ORDER BY created_at DESC LIMIT 20')
        .all()
        .map((u) => ({
          id: u.id,
          teamId: u.team_id,
          authorName: u.author_name,
          title: u.title,
          summary: u.summary,
          category: u.category,
          createdAt: u.created_at,
        }));

      let allDevelopers = [];
      let invitations = [];
      let auditEvents = [];
      let teams = [];
      if (isDevAdmin) {
        allDevelopers = db
          .prepare('SELECT d.*, t.name AS team_name FROM developer_accounts d LEFT JOIN developer_teams t ON t.id = d.team_id ORDER BY d.is_founder DESC, d.is_super_admin DESC, d.created_at DESC')
          .all()
          .map(formatTeamMemberRow);
        teams = db.prepare('SELECT id, name, focus_area FROM developer_teams ORDER BY name ASC').all();
        invitations = db
          .prepare(`
            SELECT i.id, i.developer_account_id, i.token_prefix, i.label, i.created_by, i.single_use, i.expires_at, i.used_at, i.deactivated_at, i.revoked_at, i.created_at,
                   d.developer_code, d.full_name
            FROM developer_invitations i
            JOIN developer_accounts d ON d.id = i.developer_account_id
            ORDER BY i.created_at DESC LIMIT 50
          `)
          .all();
        auditEvents = db
          .prepare('SELECT id, actor_identifier, event_type, status, metadata_json, created_at FROM audit_events ORDER BY created_at DESC LIMIT 50')
          .all()
          .map((ev) => ({
            ...ev,
            metadata: safeJsonParse(ev.metadata_json, {}),
          }));
      }

      return sendJson(res, 200, {
        developer: buildUserContext(userId).developerProfile,
        team: team
          ? {
              id: team.id,
              name: team.name,
              description: team.description,
              leadName: team.lead_name,
              focusArea: team.focus_area,
              responsibilities: safeJsonParse(team.responsibilities_json, []),
            }
          : null,
        teammates,
        tasks,
        updates,
        adminData: isDevAdmin
          ? {
              allDevelopers,
              teams,
              invitations,
              auditEvents,
              isSuperAdmin: Boolean(devAccount.is_super_admin || devAccount.is_founder),
            }
          : null,
      });
    }

    if (method === 'POST' && pathname === '/api/developer/tasks') {
      const body = await readJsonBody(req);
      const title = String(body.title || '').trim();
      if (!title) return sendJson(res, 400, { error: 'Task title is required.' });
      const count = db.prepare('SELECT COUNT(*) AS cnt FROM developer_tasks').get().cnt;
      const now = new Date().toISOString();
      const id = `dt-${crypto.randomUUID()}`;
      const taskKey = `MRD-${510 + count}`;
      db.prepare(`
        INSERT INTO developer_tasks (id, task_key, team_id, assigned_developer_id, owner_name, title, status, priority, branch, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'In Progress', ?, ?, ?, ?)
      `).run(
        id,
        taskKey,
        devAccount.team_id,
        devAccount.id,
        devAccount.full_name,
        title,
        ['P0', 'P1', 'P2'].includes(body.priority) ? body.priority : 'P1',
        String(body.branch || `feat/${taskKey.toLowerCase()}`),
        now,
        now
      );
      return sendJson(res, 201, {
        task: {
          id,
          key: taskKey,
          title,
          owner: devAccount.full_name,
          status: 'In Progress',
          priority: ['P0', 'P1', 'P2'].includes(body.priority) ? body.priority : 'P1',
          branch: String(body.branch || `feat/${taskKey.toLowerCase()}`),
          updatedAt: now,
        },
      });
    }

    const taskPatch = pathname.match(/^\/api\/developer\/tasks\/([^/]+)$/);
    if (method === 'PATCH' && taskPatch) {
      const body = await readJsonBody(req);
      const allowed = ['In Progress', 'In Review', 'Shipped', 'Blocked'];
      if (!allowed.includes(body.status)) {
        return sendJson(res, 400, { error: 'Invalid task status.' });
      }
      db.prepare('UPDATE developer_tasks SET status = ?, updated_at = ? WHERE id = ?').run(
        body.status,
        new Date().toISOString(),
        taskPatch[1]
      );
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'POST' && pathname === '/api/developer/updates') {
      const body = await readJsonBody(req);
      const title = String(body.title || '').trim();
      const summary = String(body.summary || '').trim();
      if (!title || !summary) return sendJson(res, 400, { error: 'Title and summary are required.' });
      const id = `du-${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO developer_updates (id, team_id, author_name, title, summary, category, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(id, devAccount.team_id, devAccount.full_name, title, summary, String(body.category || 'Engineering'), now);
      return sendJson(res, 201, { id });
    }

    if (method === 'POST' && pathname === '/api/developer/invitations') {
      if (!isDevAdmin) {
        return sendJson(res, 403, { error: 'Only MERIDIAN administrators can issue QR invitations.' });
      }
      const body = await readJsonBody(req);
      const targetDevId = String(body.developerAccountId || '').trim();
      const targetDev = db.prepare('SELECT * FROM developer_accounts WHERE id = ?').get(targetDevId);
      if (!targetDev) return sendJson(res, 404, { error: 'Developer account not found.' });
      if (targetDev.account_status !== 'active' || targetDev.team_status === 'Inactive') {
        return sendJson(res, 400, { error: 'Cannot issue QR invitation for an inactive member.' });
      }

      const isClaimedDeveloper = Boolean(targetDev.claimed_at && targetDev.user_id);
      const ttlMinutes = Math.max(5, Math.min(10080, Number(body.ttlMinutes) || 15));
      const rawToken = generateOpaqueToken(32);
      const invId = `inv-${crypto.randomUUID()}`;
      const now = new Date();
      const expiresAt = isClaimedDeveloper
        ? null
        : new Date(now.getTime() + ttlMinutes * 60 * 1000).toISOString();
      const singleUse = isClaimedDeveloper ? 0 : 1;

      db.prepare(`
        INSERT INTO developer_invitations (id, developer_account_id, token_hash, token_prefix, label, created_by, single_use, expires_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        invId,
        targetDev.id,
        hashToken(rawToken),
        rawToken.slice(0, 8),
        String(body.label || (isClaimedDeveloper ? 'Reusable Developer Login QR' : `Onboarding Invite (${ttlMinutes}m)`)),
        devAccount.developer_code,
        singleUse,
        expiresAt,
        now.toISOString()
      );

      const origin = String(req.headers.origin || (req.headers.host ? `http://${req.headers.host}` : 'http://localhost:5173')).replace(/\/+$/, '');
      const qrPayload = `${origin}/?devToken=${rawToken}`;
      const qrDataUrl = await QRCode.toDataURL(qrPayload, {
        width: 320,
        margin: 2,
        color: { dark: '#181C19', light: '#FCFBF8' },
      });

      logAuditEvent(db, {
        userId,
        actorIdentifier: devAccount.developer_code,
        eventType: 'dev_qr_invitation_issued',
        status: 'success',
        ...clientMeta,
        metadata: { targetDeveloper: targetDev.developer_code, ttlMinutes },
      });

      return sendJson(res, 201, {
        invitation: {
          id: invId,
          developerCode: targetDev.developer_code,
          fullName: targetDev.full_name,
          tokenPrefix: rawToken.slice(0, 8),
          expiresAt,
        },
        qrPayload,
        qrDataUrl,
      });
    }

    const revokeMatch = pathname.match(/^\/api\/developer\/invitations\/([^/]+)\/revoke$/);
    if (method === 'POST' && revokeMatch) {
      if (!isDevAdmin) {
        return sendJson(res, 403, { error: 'Only MERIDIAN administrators can revoke QR invitations.' });
      }
      db.prepare('UPDATE developer_invitations SET revoked_at = ? WHERE id = ?').run(
        new Date().toISOString(),
        revokeMatch[1]
      );
      logAuditEvent(db, {
        userId,
        actorIdentifier: devAccount.developer_code,
        eventType: 'dev_qr_invitation_revoked',
        status: 'success',
        ...clientMeta,
        metadata: { invitationId: revokeMatch[1] },
      });
      return sendJson(res, 200, { revoked: true });
    }

    const invStatusMatch = pathname.match(/^\/api\/developer\/invitations\/([^/]+)\/status$/);
    if (method === 'PATCH' && invStatusMatch) {
      if (!isDevAdmin) {
        return sendJson(res, 403, { error: 'Only MERIDIAN administrators can deactivate or reactivate QR codes.' });
      }
      const body = await readJsonBody(req);
      const active = Boolean(body.active);
      const now = new Date().toISOString();
      const upd = db
        .prepare('UPDATE developer_invitations SET deactivated_at = ? WHERE id = ? AND revoked_at IS NULL')
        .run(active ? null : now, invStatusMatch[1]);
      if (upd.changes === 0) {
        return sendJson(res, 404, { error: 'Active QR invitation not found or already revoked.' });
      }
      logAuditEvent(db, {
        userId,
        actorIdentifier: devAccount.developer_code,
        eventType: active ? 'dev_qr_invitation_reactivated' : 'dev_qr_invitation_deactivated',
        status: 'success',
        ...clientMeta,
        metadata: { invitationId: invStatusMatch[1], active },
      });
      return sendJson(res, 200, { active, deactivatedAt: active ? null : now });
    }
  }

  // ==================== USER-SCOPED WORKSPACE MODULES ====================
  // Skills
  if (method === 'GET' && pathname === '/api/skills') {
    const rows = db.prepare('SELECT * FROM user_skills WHERE user_id = ? ORDER BY current_score DESC').all(userId);
    return sendJson(res, 200, {
      skills: rows.map((r) => ({
        id: r.id,
        name: r.name,
        domain: r.domain,
        current: r.current_score,
        target: r.target_score,
        delta: r.delta,
        lastAssessed: new Date(r.last_assessed_at).toLocaleDateString(),
        recommendation: r.recommendation,
      })),
    });
  }

  if (method === 'POST' && pathname === '/api/skills') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    if (!name) return sendJson(res, 400, { error: 'Skill name is required.' });
    const id = `usk-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const current = Math.max(0, Math.min(100, Number(body.current) || 50));
    const target = Math.max(current, Math.min(100, Number(body.target) || 85));
    db.prepare(`
      INSERT INTO user_skills (id, user_id, name, domain, current_score, target_score, delta, recommendation, last_assessed_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(id, userId, name, String(body.domain || 'Architecture'), current, target, String(body.recommendation || 'Practice and build applied project milestones.'), now);
    return sendJson(res, 201, { id });
  }

  const skillPatch = pathname.match(/^\/api\/skills\/([^/]+)$/);
  if (method === 'PATCH' && skillPatch) {
    const body = await readJsonBody(req);
    const cur = db.prepare('SELECT * FROM user_skills WHERE id = ? AND user_id = ?').get(skillPatch[1], userId);
    if (!cur) return sendJson(res, 404, { error: 'Skill not found.' });
    const nextScore = Math.max(0, Math.min(100, Number(body.current ?? cur.current_score)));
    const delta = nextScore - cur.current_score;
    db.prepare('UPDATE user_skills SET current_score = ?, delta = ?, last_assessed_at = ? WHERE id = ?').run(
      nextScore,
      delta,
      new Date().toISOString(),
      cur.id
    );
    return sendJson(res, 200, { ok: true });
  }

  // Projects
  if (method === 'GET' && pathname === '/api/projects') {
    const rows = db.prepare('SELECT * FROM user_projects WHERE user_id = ? ORDER BY created_at DESC').all(userId);
    return sendJson(res, 200, {
      projects: rows.map((p) => ({
        id: p.id,
        name: p.name,
        tagline: p.tagline,
        status: p.status,
        readiness: p.readiness,
        repoUrl: p.repo_url,
        stack: safeJsonParse(p.stack_json, []),
        architectureNodes: safeJsonParse(p.architecture_nodes_json, []),
        featuredInPassport: Boolean(p.featured_in_passport),
        weeklyCommits: [0, 0, 0, 0, 0, 0, 0],
      })),
    });
  }

  if (method === 'POST' && pathname === '/api/projects') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const tagline = String(body.tagline || '').trim();
    if (!name || !tagline) return sendJson(res, 400, { error: 'Project name and summary are required.' });
    const id = `uprj-${crypto.randomUUID()}`;
    const stackNames = Array.isArray(body.stack)
      ? body.stack
      : String(body.stack || 'TypeScript')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    const share = stackNames.length ? Math.floor(100 / stackNames.length) : 100;
    const stack = stackNames.map((n) => ({ name: n, share }));
    const nodes = Array.isArray(body.architectureNodes) ? body.architectureNodes : ['Client / Input', 'Core Logic', 'Storage / Verification'];
    db.prepare(`
      INSERT INTO user_projects (id, user_id, name, tagline, status, readiness, repo_url, stack_json, architecture_nodes_json, featured_in_passport, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `).run(
      id,
      userId,
      name,
      tagline,
      String(body.status || 'Active Build'),
      Math.max(10, Math.min(100, Number(body.readiness) || 60)),
      String(body.repoUrl || ''),
      JSON.stringify(stack),
      JSON.stringify(nodes),
      new Date().toISOString()
    );
    return sendJson(res, 201, { id });
  }

  const projectPatch = pathname.match(/^\/api\/projects\/([^/]+)$/);
  if (method === 'PATCH' && projectPatch) {
    const body = await readJsonBody(req);
    const cur = db.prepare('SELECT * FROM user_projects WHERE id = ? AND user_id = ?').get(projectPatch[1], userId);
    if (!cur) return sendJson(res, 404, { error: 'Project not found.' });
    const featured = body.featuredInPassport !== undefined ? (body.featuredInPassport ? 1 : 0) : cur.featured_in_passport;
    const readiness = body.readiness !== undefined ? Math.min(100, Math.max(0, Number(body.readiness))) : cur.readiness;
    db.prepare('UPDATE user_projects SET featured_in_passport = ?, readiness = ? WHERE id = ?').run(featured, readiness, cur.id);
    return sendJson(res, 200, { ok: true });
  }

  // Placements
  if (method === 'GET' && pathname === '/api/placements') {
    const rows = db.prepare('SELECT * FROM user_placements WHERE user_id = ? ORDER BY created_at DESC').all(userId);
    return sendJson(res, 200, {
      placements: rows.map((r) => ({
        id: r.id,
        company: r.company,
        role: r.role,
        location: r.location,
        fitScore: r.fit_score,
        stage: r.stage,
        deadline: r.deadline,
        compensationBand: r.compensation_band,
        notes: r.notes,
      })),
    });
  }

  if (method === 'POST' && pathname === '/api/placements') {
    const body = await readJsonBody(req);
    const company = String(body.company || '').trim();
    const role = String(body.role || '').trim();
    if (!company || !role) return sendJson(res, 400, { error: 'Company and role are required.' });
    const id = `uplc-${crypto.randomUUID()}`;
    db.prepare(`
      INSERT INTO user_placements (id, user_id, company, role, location, fit_score, stage, deadline, compensation_band, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      userId,
      company,
      role,
      String(body.location || 'Remote / India'),
      Math.max(0, Math.min(100, Number(body.fitScore) || 80)),
      String(body.stage || 'Saved'),
      String(body.deadline || 'Open'),
      String(body.compensationBand || 'Competitive'),
      String(body.notes || ''),
      new Date().toISOString()
    );
    return sendJson(res, 201, { id });
  }

  const placePatch = pathname.match(/^\/api\/placements\/([^/]+)$/);
  if (method === 'PATCH' && placePatch) {
    const body = await readJsonBody(req);
    db.prepare('UPDATE user_placements SET stage = ? WHERE id = ? AND user_id = ?').run(
      String(body.stage || 'Saved'),
      placePatch[1],
      userId
    );
    return sendJson(res, 200, { ok: true });
  }

  // Interviews
  if (method === 'GET' && pathname === '/api/interviews') {
    const rows = db.prepare('SELECT * FROM user_interviews WHERE user_id = ? ORDER BY created_at DESC').all(userId);
    return sendJson(res, 200, {
      sessions: rows.map((r) => ({
        id: r.id,
        title: r.title,
        mode: r.mode,
        date: new Date(r.created_at).toLocaleDateString(),
        duration: r.duration,
        overallScore: r.overall_score,
        clarity: r.clarity,
        structure: r.structure,
        depth: r.depth,
        summaryNote: r.summary_note,
      })),
    });
  }

  if (method === 'POST' && pathname === '/api/interviews') {
    const body = await readJsonBody(req);
    const responseText = String(body.responseText || '').trim();
    const mode = String(body.mode || 'System Design');
    if (responseText.length < 20) {
      return sendJson(res, 400, { error: 'Please write a structured response (at least 20 characters) for evaluation.' });
    }
    const wordCount = responseText.split(/\s+/).length;
    const hasTradeoffs = /trade-?off|latency|throughput|failure|scale|complexity|constraint|budget/i.test(responseText);
    const hasStructure = /first|second|step|layer|component|metric|verify|test/i.test(responseText);
    const clarity = Math.min(95, 65 + Math.min(20, Math.floor(wordCount / 8)) + (hasStructure ? 8 : 0));
    const structure = Math.min(95, 62 + (hasStructure ? 18 : 6) + Math.min(12, Math.floor(wordCount / 10)));
    const depth = Math.min(96, 60 + (hasTradeoffs ? 20 : 6) + Math.min(14, Math.floor(wordCount / 12)));
    const overall = Math.round((clarity + structure + depth) / 3);
    const summaryNote = hasTradeoffs
      ? 'Explicitly addressed constraints and trade-offs. Consider tightening opening problem framing.'
      : 'Good clarity; strengthen depth by naming concrete failure modes, metrics, or trade-offs.';

    const id = `uint-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO user_interviews (id, user_id, title, mode, duration, overall_score, clarity, structure, depth, summary_note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, userId, `${mode} Practice Session`, mode, `${Math.max(5, Math.min(40, Math.ceil(wordCount / 15)))} min`, overall, clarity, structure, depth, summaryNote, now);

    return sendJson(res, 201, {
      session: {
        id,
        title: `${mode} Practice Session`,
        mode,
        date: 'Just now',
        duration: `${Math.max(5, Math.min(40, Math.ceil(wordCount / 15)))} min`,
        overallScore: overall,
        clarity,
        structure,
        depth,
        summaryNote,
      },
    });
  }

  // Practice Arena (Legacy compatibility + Advanced Multidisciplinary Endpoints)
  if (method === 'GET' && pathname === '/api/practice') {
    const attempts = db.prepare('SELECT * FROM user_practice_attempts WHERE user_id = ? ORDER BY created_at DESC').all(userId);
    return sendJson(res, 200, {
      questions: PRACTICE_QUESTION_BANK,
      stats: {
        attemptedCount: attempts.length,
        correctCount: attempts.filter((a) => a.is_correct).length,
      },
    });
  }

  if (method === 'POST' && pathname === '/api/practice/attempts') {
    const body = await readJsonBody(req);
    const q = PRACTICE_QUESTION_BANK.find((item) => item.id === body.questionId);
    if (!q) return sendJson(res, 404, { error: 'Question not found.' });
    const isCorrect = Number(body.selectedIndex) === q.correctIndex ? 1 : 0;
    db.prepare(`
      INSERT INTO user_practice_attempts (id, user_id, question_id, category, is_correct, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(`upa-${crypto.randomUUID()}`, userId, q.id, q.category, isCorrect, new Date().toISOString());
    return sendJson(res, 201, { isCorrect: Boolean(isCorrect), correctIndex: q.correctIndex, explanation: q.explanation });
  }

  // Practice Arena Overview (Real DB metrics + Adaptive Recommendations)
  if (method === 'GET' && pathname === '/api/practice/overview') {
    const personal = getUserPersonalizationContext(db, userId);
    const sessions = db
      .prepare("SELECT * FROM assessment_sessions WHERE user_id = ? AND status = 'submitted' ORDER BY submitted_at DESC")
      .all(userId);
    const answers = db
      .prepare(`
        SELECT aa.is_correct, aq.domain_id, aq.domain_name
        FROM assessment_answers aa
        JOIN assessment_questions aq ON aq.id = aa.question_id
        JOIN assessment_sessions s ON s.id = aa.session_id
        WHERE aa.user_id = ? AND s.status = 'submitted'
      `)
      .all(userId);
    const legacyAttempts = db.prepare('SELECT is_correct FROM user_practice_attempts WHERE user_id = ?').all(userId);
    const codingSubs = db
      .prepare("SELECT problem_id, status FROM coding_submissions WHERE user_id = ? AND mode = 'submit'")
      .all(userId);

    const solvedCodingIds = new Set(codingSubs.filter((c) => c.status === 'Accepted').map((c) => c.problem_id));
    const theoryTotal = answers.length + legacyAttempts.length;
    const theoryCorrect =
      answers.filter((a) => a.is_correct === 1).length +
      legacyAttempts.filter((a) => a.is_correct === 1).length;

    const totalCorrectAll = theoryCorrect + solvedCodingIds.size;
    const totalEvalAll = theoryTotal + new Set(codingSubs.map((c) => c.problem_id)).size;
    const overallAccuracy = totalEvalAll > 0 ? Math.round((totalCorrectAll / totalEvalAll) * 100) : null;

    const coverageReport = buildDomainCoverageReport(db, userId);
    const coveredDomains = coverageReport.entries.filter(
      (e) => e.overallStatus !== 'Not Started' && e.overallStatus !== 'In Progress'
    ).length;
    const weakTopics = coverageReport.entries
      .filter((e) => e.overallStatus === 'Needs Improvement')
      .map((e) => ({
        domainId: e.domainId,
        domainName: e.domainName,
        score: e.theoryLatestScore ?? e.codingBestScore ?? 0,
      }));

    const streakDays = computeRealStreakDays(db, userId);
    const recommendations = buildAssessmentRecommendations(db, userId);
    const activeSession = db
      .prepare("SELECT id, session_type, title, total_questions, started_at FROM assessment_sessions WHERE user_id = ? AND status = 'active' ORDER BY started_at DESC LIMIT 1")
      .get(userId);

    const totalQuestionsInBank = db.prepare('SELECT COUNT(*) AS cnt FROM assessment_questions WHERE is_active = 1').get().cnt;
    const totalCodingInBank = db.prepare('SELECT COUNT(*) AS cnt FROM coding_problems WHERE is_active = 1').get().cnt;

    return sendJson(res, 200, {
      personalization: {
        department: personal.academic?.department || '',
        branch: personal.academic?.branch || '',
        recommendedCategoryId: personal.recommendedCategoryId,
        primaryRoadmap: personal.primaryRoadmap,
        completedMilestonesCount: personal.completedMilestones.length,
      },
      metrics: {
        totalAssessmentsAttempted: sessions.length,
        overallAccuracy,
        codingProblemsSolved: solvedCodingIds.size,
        codingProblemsAttempted: new Set(codingSubs.map((c) => c.problem_id)).size,
        theoryQuestionsCompleted: theoryTotal,
        theoryAccuracy: theoryTotal > 0 ? Math.round((theoryCorrect / theoryTotal) * 100) : null,
        domainsCovered: coveredDomains,
        totalDomains: coverageReport.entries.length,
        weakTopics,
        streakDays,
        bankStats: {
          theoryAndAptitudeCount: totalQuestionsInBank,
          codingProblemsCount: totalCodingInBank,
        },
      },
      activeSession: activeSession || null,
      recentHistory: sessions.slice(0, 8).map((s) => ({
        id: s.id,
        sessionType: s.session_type,
        mode: s.mode,
        title: s.title,
        totalQuestions: s.total_questions,
        correctCount: s.correct_count,
        scorePercent: Math.round(s.score_percent),
        timeSpentSeconds: s.time_spent_seconds,
        submittedAt: s.submitted_at,
      })),
      recommendations,
    });
  }

  // Practice Arena Catalog (Categories, Domains, Topics, Question Counts, Runtimes)
  if (method === 'GET' && pathname === '/api/practice/catalog') {
    const categories = db.prepare('SELECT * FROM assessment_categories ORDER BY sort_order ASC').all();
    const domains = db.prepare('SELECT * FROM assessment_domains ORDER BY sort_order ASC').all();
    const topics = db.prepare('SELECT * FROM assessment_topics ORDER BY sort_order ASC').all();
    const countsByDomain = new Map(
      db
        .prepare('SELECT domain_id, COUNT(*) AS cnt FROM assessment_questions WHERE is_active = 1 GROUP BY domain_id')
        .all()
        .map((r) => [r.domain_id, r.cnt])
    );
    const countsByTopic = new Map(
      db
        .prepare('SELECT topic_id, COUNT(*) AS cnt FROM assessment_questions WHERE is_active = 1 GROUP BY topic_id')
        .all()
        .map((r) => [r.topic_id, r.cnt])
    );
    const personal = getUserPersonalizationContext(db, userId);

    return sendJson(res, 200, {
      recommendedCategoryId: personal.recommendedCategoryId,
      relevantDomainIds: personal.relevantDomainIds,
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        sectionType: c.section_type,
      })),
      domains: domains.map((d) => ({
        id: d.id,
        categoryId: d.category_id,
        name: d.name,
        slug: d.slug,
        description: d.description,
        questionCount: countsByDomain.get(d.id) || 0,
      })),
      topics: topics.map((t) => ({
        id: t.id,
        domainId: t.domain_id,
        name: t.name,
        questionCount: countsByTopic.get(t.id) || 0,
      })),
      placementPresets: PLACEMENT_SIMULATION_PRESETS,
      runtimes: getLanguageRuntimes(),
    });
  }

  // Create Assessment Session (Theory / Randomized / Aptitude)
  if (method === 'POST' && pathname === '/api/practice/sessions') {
    const body = await readJsonBody(req);
    const sessionType = ['theory', 'randomized', 'aptitude'].includes(body.sessionType)
      ? body.sessionType
      : 'theory';
    const mode = String(body.mode || 'standard');
    const difficulty = String(body.difficulty || 'All');
    const questionCount = Math.max(1, Math.min(40, Number(body.questionCount) || 10));
    const timeLimitMinutes = Math.max(0, Math.min(180, Number(body.timeLimitMinutes) || 0));
    const negativeMarking = Math.max(0, Math.min(1, Number(body.negativeMarking) || 0));
    const cutoffPercent = Math.max(0, Math.min(100, Number(body.cutoffPercent) || 0));

    let sectionDistribution = body.sectionDistribution || null;
    let presetMeta = null;
    if (body.presetId) {
      presetMeta = PLACEMENT_SIMULATION_PRESETS.find((p) => p.id === body.presetId) || null;
      if (presetMeta) {
        sectionDistribution = presetMeta.sectionDistribution;
      }
    }

    const selectedQuestions = selectQuestionsForSession(db, userId, {
      sessionType,
      mode,
      categoryId: String(body.categoryId || ''),
      domainIds: Array.isArray(body.domainIds) ? body.domainIds : [],
      excludeDomainIds: Array.isArray(body.excludeDomainIds) ? body.excludeDomainIds : [],
      topicNames: Array.isArray(body.topicNames) ? body.topicNames : [],
      difficulty: presetMeta ? presetMeta.difficulty : difficulty,
      questionCount: presetMeta ? presetMeta.totalQuestions : questionCount,
      sectionDistribution,
    });

    if (selectedQuestions.length === 0) {
      return sendJson(res, 404, {
        error: 'No matching questions found for the selected filters. Broaden your topic or difficulty selection.',
      });
    }

    const sessionId = `asess-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const effectiveTimeLimitSec = presetMeta
      ? presetMeta.timeLimitMinutes * 60
      : timeLimitMinutes * 60;
    const effectiveNeg = presetMeta ? presetMeta.negativeMarking : negativeMarking;
    const effectiveCutoff = presetMeta ? presetMeta.cutoffPercent : cutoffPercent;
    const title =
      String(body.title || '').trim() ||
      presetMeta?.title ||
      (sessionType === 'theory'
        ? 'Theory Assessment'
        : sessionType === 'randomized'
          ? `Mixed Challenge (${mode.replace('_', ' ')})`
          : 'Aptitude & Reasoning Assessment');

    const config = {
      categoryId: body.categoryId || '',
      domainIds: body.domainIds || [],
      excludeDomainIds: body.excludeDomainIds || [],
      topicNames: body.topicNames || [],
      difficulty: presetMeta ? presetMeta.difficulty : difficulty,
      negativeMarking: effectiveNeg,
      cutoffPercent: effectiveCutoff,
      presetId: presetMeta?.id || null,
      originType: presetMeta?.originType || 'meridian_assessment',
    };

    db.exec('BEGIN');
    try {
      db.prepare(`
        INSERT INTO assessment_sessions (
          id, user_id, session_type, mode, title, config_json, question_ids_json,
          status, total_questions, time_limit_seconds, started_at, max_points
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)
      `).run(
        sessionId,
        userId,
        sessionType,
        mode,
        title,
        JSON.stringify(config),
        JSON.stringify(selectedQuestions.map((q) => q.id)),
        selectedQuestions.length,
        effectiveTimeLimitSec,
        now,
        selectedQuestions.length
      );

      const insAns = db.prepare(`
        INSERT INTO assessment_answers (id, session_id, user_id, question_id, marked_for_review, time_spent_seconds)
        VALUES (?, ?, ?, ?, 0, 0)
      `);
      for (const q of selectedQuestions) {
        insAns.run(`aans-${crypto.randomUUID()}`, sessionId, userId, q.id);
      }
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw err;
    }

    return sendJson(res, 201, {
      session: {
        id: sessionId,
        sessionType,
        mode,
        title,
        status: 'active',
        totalQuestions: selectedQuestions.length,
        timeLimitSeconds: effectiveTimeLimitSec,
        startedAt: now,
        config,
        questions: selectedQuestions.map((q) => ({
          ...sanitizeQuestionForClient(q, false),
          selectedAnswer: null,
          markedForReview: false,
          timeSpentSeconds: 0,
        })),
      },
    });
  }

  // Get Assessment Session (Active hides answers; Submitted includes full evaluation)
  const practiceSessionMatch = pathname.match(/^\/api\/practice\/sessions\/([^/]+)$/);
  if (method === 'GET' && practiceSessionMatch) {
    const sessId = practiceSessionMatch[1];
    const assessSess = db
      .prepare('SELECT * FROM assessment_sessions WHERE id = ? AND user_id = ?')
      .get(sessId, userId);
    if (!assessSess) {
      return sendJson(res, 404, { error: 'Assessment session not found.' });
    }

    const qIds = safeJsonParse(assessSess.question_ids_json, []);
    const answerRows = db
      .prepare('SELECT * FROM assessment_answers WHERE session_id = ? AND user_id = ?')
      .all(sessId, userId);
    const ansByQ = new Map(answerRows.map((a) => [a.question_id, a]));
    const includeAnswers = assessSess.status === 'submitted';

    const questions = qIds
      .map((qId) => db.prepare('SELECT * FROM assessment_questions WHERE id = ?').get(qId))
      .filter(Boolean)
      .map((qRow) => {
        const ans = ansByQ.get(qRow.id);
        return {
          ...sanitizeQuestionForClient(qRow, includeAnswers),
          selectedAnswer: ans?.selected_answer_json ? safeJsonParse(ans.selected_answer_json, null) : null,
          markedForReview: Boolean(ans?.marked_for_review),
          timeSpentSeconds: ans?.time_spent_seconds || 0,
          ...(includeAnswers ? { isCorrect: ans?.is_correct === 1 } : {}),
        };
      });

    const resultRow = includeAnswers
      ? db.prepare('SELECT * FROM assessment_results WHERE session_id = ? AND user_id = ?').get(sessId, userId)
      : null;

    return sendJson(res, 200, {
      session: {
        id: assessSess.id,
        sessionType: assessSess.session_type,
        mode: assessSess.mode,
        title: assessSess.title,
        status: assessSess.status,
        totalQuestions: assessSess.total_questions,
        timeLimitSeconds: assessSess.time_limit_seconds,
        startedAt: assessSess.started_at,
        submittedAt: assessSess.submitted_at,
        scorePercent: assessSess.score_percent,
        correctCount: assessSess.correct_count,
        earnedPoints: assessSess.earned_points,
        maxPoints: assessSess.max_points,
        timeSpentSeconds: assessSess.time_spent_seconds,
        config: safeJsonParse(assessSess.config_json, {}),
        topicBreakdown: resultRow ? safeJsonParse(resultRow.topic_breakdown_json, []) : [],
        passedCutoff: resultRow ? Boolean(resultRow.passed_cutoff) : true,
        questions,
      },
    });
  }

  // Save Answer / Mark for Review in Active Session
  const practiceAnswerMatch = pathname.match(/^\/api\/practice\/sessions\/([^/]+)\/answer$/);
  if (method === 'PATCH' && practiceAnswerMatch) {
    const sessId = practiceAnswerMatch[1];
    const assessSess = db
      .prepare('SELECT id, status FROM assessment_sessions WHERE id = ? AND user_id = ?')
      .get(sessId, userId);
    if (!assessSess) return sendJson(res, 404, { error: 'Assessment session not found.' });
    if (assessSess.status !== 'active') {
      return sendJson(res, 409, { error: 'Cannot modify answers after the assessment is submitted.' });
    }

    const body = await readJsonBody(req);
    const questionId = String(body.questionId || '').trim();
    const ansRow = db
      .prepare('SELECT * FROM assessment_answers WHERE session_id = ? AND user_id = ? AND question_id = ?')
      .get(sessId, userId, questionId);
    if (!ansRow) {
      return sendJson(res, 404, { error: 'Question does not belong to this session.' });
    }

    const selectedJson =
      body.selectedAnswer !== undefined
        ? body.selectedAnswer === null
          ? null
          : JSON.stringify(body.selectedAnswer)
        : ansRow.selected_answer_json;
    const marked =
      body.markedForReview !== undefined
        ? body.markedForReview
          ? 1
          : 0
        : ansRow.marked_for_review;
    const timeSpent =
      body.timeSpentSeconds !== undefined
        ? Math.max(0, Math.min(3600, Number(body.timeSpentSeconds) || 0))
        : ansRow.time_spent_seconds;

    db.prepare(`
      UPDATE assessment_answers
      SET selected_answer_json = ?, marked_for_review = ?, time_spent_seconds = ?, answered_at = ?
      WHERE id = ?
    `).run(selectedJson, marked, timeSpent, new Date().toISOString(), ansRow.id);

    return sendJson(res, 200, { ok: true });
  }

  // Submit Assessment Session (Server-Side Evaluation Only)
  const practiceSubmitMatch = pathname.match(/^\/api\/practice\/sessions\/([^/]+)\/submit$/);
  if (method === 'POST' && practiceSubmitMatch) {
    const sessId = practiceSubmitMatch[1];
    const assessSess = db
      .prepare('SELECT * FROM assessment_sessions WHERE id = ? AND user_id = ?')
      .get(sessId, userId);
    if (!assessSess) return sendJson(res, 404, { error: 'Assessment session not found.' });
    if (assessSess.status === 'submitted') {
      return sendJson(res, 409, { error: 'Assessment has already been submitted.' });
    }

    const body = await readJsonBody(req);
    const clientAnswers = body.answers && typeof body.answers === 'object' ? body.answers : {};
    const totalTimeSpent = Math.max(0, Math.min(86400, Number(body.timeSpentSeconds) || 0));
    const config = safeJsonParse(assessSess.config_json, {});
    const negativeMarking = Number(config.negativeMarking) || 0;
    const cutoffPercent = Number(config.cutoffPercent) || 0;
    const qIds = safeJsonParse(assessSess.question_ids_json, []);
    const now = new Date().toISOString();

    let correctCount = 0;
    let earnedPoints = 0;
    const maxPoints = qIds.length;
    const touchedDomains = new Set();
    const topicMap = new Map();
    const evaluatedQuestions = [];

    db.exec('BEGIN');
    try {
      for (const qId of qIds) {
        const qRow = db.prepare('SELECT * FROM assessment_questions WHERE id = ?').get(qId);
        if (!qRow) continue;
        touchedDomains.add(qRow.domain_id);

        const existingAns = db
          .prepare('SELECT * FROM assessment_answers WHERE session_id = ? AND user_id = ? AND question_id = ?')
          .get(sessId, userId, qId);

        const overrideAns = clientAnswers[qId];
        const finalSelected =
          overrideAns !== undefined
            ? overrideAns?.selectedAnswer !== undefined
              ? overrideAns.selectedAnswer
              : overrideAns
            : existingAns?.selected_answer_json
              ? safeJsonParse(existingAns.selected_answer_json, null)
              : null;

        const qTimeSpent =
          overrideAns?.timeSpentSeconds !== undefined
            ? Math.max(0, Number(overrideAns.timeSpentSeconds) || 0)
            : existingAns?.time_spent_seconds || 0;

        const grade = gradeQuestionAnswer(qRow, finalSelected);
        if (grade.isCorrect) {
          correctCount++;
          earnedPoints += 1;
        } else if (grade.attempted && negativeMarking > 0) {
          earnedPoints -= negativeMarking;
        }

        if (existingAns) {
          db.prepare(`
            UPDATE assessment_answers
            SET selected_answer_json = ?, is_correct = ?, time_spent_seconds = ?, answered_at = COALESCE(answered_at, ?)
            WHERE id = ?
          `).run(
            finalSelected !== null && finalSelected !== undefined ? JSON.stringify(finalSelected) : null,
            grade.isCorrect ? 1 : 0,
            qTimeSpent,
            now,
            existingAns.id
          );
        }

        const tKey = `${qRow.domain_id}::${qRow.topic_name}`;
        if (!topicMap.has(tKey)) {
          topicMap.set(tKey, {
            domainId: qRow.domain_id,
            domainName: qRow.domain_name,
            topicName: qRow.topic_name,
            total: 0,
            correct: 0,
            attempted: 0,
          });
        }
        const tEntry = topicMap.get(tKey);
        tEntry.total += 1;
        if (grade.attempted) tEntry.attempted += 1;
        if (grade.isCorrect) tEntry.correct += 1;

        evaluatedQuestions.push({
          ...sanitizeQuestionForClient(qRow, true),
          selectedAnswer: finalSelected,
          isCorrect: grade.isCorrect,
          attempted: grade.attempted,
          markedForReview: Boolean(existingAns?.marked_for_review),
          timeSpentSeconds: qTimeSpent,
        });
      }

      const clampedPoints = Math.max(0, Number(earnedPoints.toFixed(2)));
      const scorePercent = maxPoints > 0 ? Math.round((clampedPoints / maxPoints) * 100) : 0;
      const passedCutoff = cutoffPercent > 0 ? scorePercent >= cutoffPercent : true;

      const topicBreakdown = Array.from(topicMap.values()).map((t) => ({
        ...t,
        accuracy: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0,
      }));

      db.prepare(`
        UPDATE assessment_sessions
        SET status = 'submitted', submitted_at = ?, score_percent = ?, correct_count = ?,
            earned_points = ?, max_points = ?, time_spent_seconds = ?
        WHERE id = ?
      `).run(now, scorePercent, correctCount, clampedPoints, maxPoints, totalTimeSpent, sessId);

      db.prepare(`
        INSERT INTO assessment_results (
          id, session_id, user_id, session_type, score_percent, correct_count,
          total_questions, topic_breakdown_json, passed_cutoff, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `ares-${crypto.randomUUID()}`,
        sessId,
        userId,
        assessSess.session_type,
        scorePercent,
        correctCount,
        maxPoints,
        JSON.stringify(topicBreakdown),
        passedCutoff ? 1 : 0,
        now
      );

      db.prepare(`
        INSERT INTO user_performance_history (
          id, user_id, source_type, source_id, domain_id, topic_name, difficulty,
          score_percent, correct_count, total_count, time_spent_seconds, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `uph-${crypto.randomUUID()}`,
        userId,
        assessSess.session_type,
        sessId,
        Array.from(touchedDomains)[0] || null,
        assessSess.title,
        String(config.difficulty || 'Mixed'),
        scorePercent,
        correctCount,
        maxPoints,
        totalTimeSpent,
        now
      );

      updateDomainCoverageForUser(db, userId, Array.from(touchedDomains));
      db.exec('COMMIT');

      return sendJson(res, 200, {
        result: {
          sessionId: sessId,
          sessionType: assessSess.session_type,
          title: assessSess.title,
          scorePercent,
          correctCount,
          totalQuestions: maxPoints,
          earnedPoints: clampedPoints,
          maxPoints,
          negativeMarking,
          cutoffPercent,
          passedCutoff,
          timeSpentSeconds: totalTimeSpent,
          topicBreakdown,
          questions: evaluatedQuestions,
        },
      });
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw err;
    }
  }

  // Coding Arena: List Problems + User Performance
  if (method === 'GET' && pathname === '/api/practice/coding/problems') {
    const category = urlObj.searchParams.get('category') || '';
    const difficulty = urlObj.searchParams.get('difficulty') || '';
    const language = urlObj.searchParams.get('language') || '';
    const query = (urlObj.searchParams.get('q') || '').trim().toLowerCase();

    const rows = db.prepare('SELECT * FROM coding_problems WHERE is_active = 1 ORDER BY difficulty ASC, title ASC').all();
    const subs = db
      .prepare('SELECT * FROM coding_submissions WHERE user_id = ? ORDER BY submitted_at DESC')
      .all(userId);

    const statusByProblem = new Map();
    const languageUsage = {};
    const solvedSet = new Set();
    const attemptedSet = new Set();
    const diffSolved = { Beginner: 0, Intermediate: 0, Advanced: 0, Expert: 0 };
    const topicSolved = {};

    for (const s of subs) {
      if (s.mode === 'submit') {
        attemptedSet.add(s.problem_id);
        languageUsage[s.language] = (languageUsage[s.language] || 0) + 1;
        if (s.status === 'Accepted') {
          solvedSet.add(s.problem_id);
          statusByProblem.set(s.problem_id, 'Solved');
        } else if (!statusByProblem.has(s.problem_id)) {
          statusByProblem.set(s.problem_id, 'Attempted');
        }
      }
    }

    const problems = rows
      .filter((p) => {
        if (category && category !== 'All' && p.category !== category) return false;
        if (difficulty && difficulty !== 'All' && p.difficulty !== difficulty) return false;
        const langs = safeJsonParse(p.supported_languages_json, []);
        if (language && language !== 'All' && !langs.includes(language)) return false;
        if (query) {
          const hay = `${p.title} ${p.topic} ${p.category} ${p.tags_json}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .map((p) => {
        if (solvedSet.has(p.id)) {
          diffSolved[p.difficulty] = (diffSolved[p.difficulty] || 0) + 1;
          topicSolved[p.topic] = (topicSolved[p.topic] || 0) + 1;
        }
        return {
          id: p.id,
          title: p.title,
          slug: p.slug,
          category: p.category,
          topic: p.topic,
          domainId: p.domain_id,
          department: p.department,
          difficulty: p.difficulty,
          expectedComplexity: p.expected_complexity,
          supportedLanguages: safeJsonParse(p.supported_languages_json, []),
          tags: safeJsonParse(p.tags_json, []),
          userStatus: statusByProblem.get(p.id) || 'Unsolved',
        };
      });

    const submitSubs = subs.filter((s) => s.mode === 'submit');
    const acceptedSubs = submitSubs.filter((s) => s.status === 'Accepted').length;

    return sendJson(res, 200, {
      problems,
      runtimes: getLanguageRuntimes(),
      stats: {
        totalProblems: rows.length,
        attemptedCount: attemptedSet.size,
        solvedCount: solvedSet.size,
        submissionCount: submitSubs.length,
        accuracy: submitSubs.length > 0 ? Math.round((acceptedSubs / submitSubs.length) * 100) : null,
        difficultySolved: diffSolved,
        topicSolved,
        languageUsage,
      },
      recentSubmissions: submitSubs.slice(0, 12).map((s) => ({
        id: s.id,
        problemId: s.problem_id,
        language: s.language,
        status: s.status,
        passedCases: s.passed_cases,
        totalCases: s.total_cases,
        executionTimeMs: s.execution_time_ms,
        submittedAt: s.submitted_at,
      })),
    });
  }

  // Coding Arena: Problem Detail (Visible sample cases ONLY; hidden test cases protected!)
  const codingDetailMatch = pathname.match(/^\/api\/practice\/coding\/problems\/([^/]+)$/);
  if (method === 'GET' && codingDetailMatch) {
    const problemId = codingDetailMatch[1];
    const p = db.prepare('SELECT * FROM coding_problems WHERE id = ? AND is_active = 1').get(problemId);
    if (!p) return sendJson(res, 404, { error: 'Coding problem not found.' });

    const sampleCases = db
      .prepare('SELECT id, input_data, expected_output, explanation FROM coding_test_cases WHERE problem_id = ? AND is_hidden = 0 ORDER BY sort_order ASC')
      .all(problemId);
    const totalCasesCount = db
      .prepare('SELECT COUNT(*) AS cnt FROM coding_test_cases WHERE problem_id = ?')
      .get(problemId).cnt;
    const submissions = db
      .prepare('SELECT * FROM coding_submissions WHERE user_id = ? AND problem_id = ? ORDER BY submitted_at DESC LIMIT 15')
      .all(userId, problemId);

    return sendJson(res, 200, {
      problem: {
        id: p.id,
        title: p.title,
        slug: p.slug,
        category: p.category,
        topic: p.topic,
        domainId: p.domain_id,
        department: p.department,
        difficulty: p.difficulty,
        problemStatement: p.problem_statement,
        constraints: safeJsonParse(p.constraints_json, []),
        examples: safeJsonParse(p.examples_json, []),
        supportedLanguages: safeJsonParse(p.supported_languages_json, []),
        starterCode: safeJsonParse(p.starter_code_json, {}),
        expectedComplexity: p.expected_complexity,
        tags: safeJsonParse(p.tags_json, []),
        timeLimitMs: p.time_limit_ms,
        memoryLimitMb: p.memory_limit_mb,
        totalTestCases: totalCasesCount,
        sampleCases: sampleCases.map((tc) => ({
          id: tc.id,
          input: tc.input_data,
          expectedOutput: tc.expected_output,
          explanation: tc.explanation,
        })),
      },
      runtimes: getLanguageRuntimes(),
      submissions: submissions.map((s) => ({
        id: s.id,
        language: s.language,
        code: s.code,
        mode: s.mode,
        status: s.status,
        passedCases: s.passed_cases,
        totalCases: s.total_cases,
        executionTimeMs: s.execution_time_ms,
        submittedAt: s.submitted_at,
      })),
    });
  }

  // Coding Arena: Run Code (Sample cases or Custom input)
  if (method === 'POST' && pathname === '/api/practice/coding/run') {
    const body = await readJsonBody(req);
    const problemId = String(body.problemId || '').trim();
    const language = String(body.language || '').trim().toLowerCase();
    const code = String(body.code || '');
    const customInput = body.customInput !== undefined ? String(body.customInput) : null;

    const p = db.prepare('SELECT * FROM coding_problems WHERE id = ? AND is_active = 1').get(problemId);
    if (!p) return sendJson(res, 404, { error: 'Coding problem not found.' });

    const supported = safeJsonParse(p.supported_languages_json, []);
    if (!supported.includes(language)) {
      return sendJson(res, 400, { error: `Language "${language}" is not enabled for this problem.` });
    }

    const harnessConfig = safeJsonParse(p.harness_config_json, {});
    const sampleCases = db
      .prepare('SELECT * FROM coding_test_cases WHERE problem_id = ? AND is_hidden = 0 ORDER BY sort_order ASC')
      .all(problemId);

    const casesToRun =
      customInput !== null && language !== 'sql'
        ? [{ input: customInput, expectedOutput: '', isHidden: false, isCustom: true }]
        : sampleCases.map((tc) => ({
            input: tc.input_data,
            expectedOutput: tc.expected_output,
            isHidden: false,
            isCustom: false,
          }));

    const evaluation = await evaluateCodeSubmission({
      language,
      code,
      testCases: casesToRun,
      harnessConfig,
      timeLimitMs: p.time_limit_ms,
      memoryLimitMb: p.memory_limit_mb,
    });

    const subId = `csub-${crypto.randomUUID()}`;
    db.prepare(`
      INSERT INTO coding_submissions (
        id, user_id, problem_id, language, code, mode, status, passed_cases,
        total_cases, execution_time_ms, memory_kb, stdout_preview, stderr_preview,
        test_results_json, submitted_at
      ) VALUES (?, ?, ?, ?, ?, 'run', ?, ?, ?, ?, 0, ?, ?, ?, ?)
    `).run(
      subId,
      userId,
      problemId,
      language,
      code,
      evaluation.status,
      evaluation.passedCases,
      evaluation.totalCases,
      evaluation.executionTimeMs,
      evaluation.stdoutPreview.slice(0, 2000),
      evaluation.stderrPreview.slice(0, 2000),
      JSON.stringify(evaluation.results),
      new Date().toISOString()
    );

    return sendJson(res, 200, { submissionId: subId, evaluation });
  }

  // Coding Arena: Submit Solution (Runs against ALL visible + hidden test cases)
  if (method === 'POST' && pathname === '/api/practice/coding/submit') {
    const body = await readJsonBody(req);
    const problemId = String(body.problemId || '').trim();
    const language = String(body.language || '').trim().toLowerCase();
    const code = String(body.code || '');

    const p = db.prepare('SELECT * FROM coding_problems WHERE id = ? AND is_active = 1').get(problemId);
    if (!p) return sendJson(res, 404, { error: 'Coding problem not found.' });

    const supported = safeJsonParse(p.supported_languages_json, []);
    if (!supported.includes(language)) {
      return sendJson(res, 400, { error: `Language "${language}" is not enabled for this problem.` });
    }

    const allCases = db
      .prepare('SELECT * FROM coding_test_cases WHERE problem_id = ? ORDER BY sort_order ASC')
      .all(problemId)
      .map((tc) => ({
        input: tc.input_data,
        expectedOutput: tc.expected_output,
        isHidden: Boolean(tc.is_hidden),
        isCustom: false,
      }));

    const evaluation = await evaluateCodeSubmission({
      language,
      code,
      testCases: allCases,
      harnessConfig: safeJsonParse(p.harness_config_json, {}),
      timeLimitMs: p.time_limit_ms,
      memoryLimitMb: p.memory_limit_mb,
    });

    const subId = `csub-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    db.exec('BEGIN');
    try {
      db.prepare(`
        INSERT INTO coding_submissions (
          id, user_id, problem_id, language, code, mode, status, passed_cases,
          total_cases, execution_time_ms, memory_kb, stdout_preview, stderr_preview,
          test_results_json, submitted_at
        ) VALUES (?, ?, ?, ?, ?, 'submit', ?, ?, ?, ?, 0, ?, ?, ?, ?)
      `).run(
        subId,
        userId,
        problemId,
        language,
        code,
        evaluation.status,
        evaluation.passedCases,
        evaluation.totalCases,
        evaluation.executionTimeMs,
        evaluation.stdoutPreview.slice(0, 2000),
        evaluation.stderrPreview.slice(0, 2000),
        JSON.stringify(evaluation.results),
        now
      );

      const scorePct =
        evaluation.totalCases > 0
          ? Math.round((evaluation.passedCases / evaluation.totalCases) * 100)
          : 0;
      db.prepare(`
        INSERT INTO user_performance_history (
          id, user_id, source_type, source_id, domain_id, topic_name, difficulty,
          score_percent, correct_count, total_count, time_spent_seconds, created_at
        ) VALUES (?, ?, 'coding', ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        `uph-${crypto.randomUUID()}`,
        userId,
        subId,
        p.domain_id,
        p.title,
        p.difficulty,
        scorePct,
        evaluation.passedCases,
        evaluation.totalCases,
        Math.max(1, Math.round(evaluation.executionTimeMs / 1000)),
        now
      );

      updateDomainCoverageForUser(db, userId, [p.domain_id]);
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw err;
    }

    return sendJson(res, 201, { submissionId: subId, evaluation });
  }

  // Domain Coverage & Assessment Tracker
  if (method === 'GET' && pathname === '/api/practice/coverage') {
    return sendJson(res, 200, buildDomainCoverageReport(db, userId));
  }

  // Aptitude & Logical Reasoning Dashboard
  if (method === 'GET' && pathname === '/api/practice/aptitude/dashboard') {
    const aptitudeDomains = ['dom-apt-quant', 'dom-apt-lr', 'dom-apt-verbal', 'dom-apt-di'];
    const answers = db
      .prepare(`
        SELECT aa.is_correct, aa.time_spent_seconds, aq.domain_id, aq.domain_name
        FROM assessment_answers aa
        JOIN assessment_questions aq ON aq.id = aa.question_id
        JOIN assessment_sessions s ON s.id = aa.session_id
        WHERE aa.user_id = ? AND s.status = 'submitted' AND aq.section_kind = 'aptitude'
      `)
      .all(userId);

    const byDomain = {};
    for (const dId of aptitudeDomains) {
      byDomain[dId] = { attempted: 0, correct: 0, totalTimeSec: 0 };
    }
    let totalTimeSec = 0;
    for (const a of answers) {
      if (!byDomain[a.domain_id]) byDomain[a.domain_id] = { attempted: 0, correct: 0, totalTimeSec: 0 };
      byDomain[a.domain_id].attempted++;
      if (a.is_correct === 1) byDomain[a.domain_id].correct++;
      byDomain[a.domain_id].totalTimeSec += a.time_spent_seconds || 0;
      totalTimeSec += a.time_spent_seconds || 0;
    }

    const totalAttempted = answers.length;
    const totalCorrect = answers.filter((a) => a.is_correct === 1).length;
    const accuracyOf = (dId) =>
      byDomain[dId].attempted > 0
        ? Math.round((byDomain[dId].correct / byDomain[dId].attempted) * 100)
        : null;

    const sessions = db
      .prepare("SELECT * FROM assessment_sessions WHERE user_id = ? AND session_type = 'aptitude' AND status = 'submitted' ORDER BY submitted_at DESC LIMIT 12")
      .all(userId);

    const domainLabels = {
      'dom-apt-quant': 'Quantitative Aptitude',
      'dom-apt-lr': 'Logical Reasoning',
      'dom-apt-verbal': 'Verbal Ability',
      'dom-apt-di': 'Data Interpretation',
    };

    const weakAreas = aptitudeDomains
      .map((dId) => ({ domainId: dId, name: domainLabels[dId], accuracy: accuracyOf(dId), attempted: byDomain[dId].attempted }))
      .filter((d) => d.attempted > 0 && d.accuracy !== null && d.accuracy < 65);

    return sendJson(res, 200, {
      metrics: {
        overallScore: totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : null,
        totalAttempted,
        totalCorrect,
        quantitativeAccuracy: accuracyOf('dom-apt-quant'),
        logicalAccuracy: accuracyOf('dom-apt-lr'),
        verbalAccuracy: accuracyOf('dom-apt-verbal'),
        diAccuracy: accuracyOf('dom-apt-di'),
        avgTimePerQuestionSec: totalAttempted > 0 ? Math.round(totalTimeSec / totalAttempted) : null,
      },
      weakAreas,
      presets: PLACEMENT_SIMULATION_PRESETS,
      history: sessions.map((s) => ({
        id: s.id,
        title: s.title,
        scorePercent: Math.round(s.score_percent),
        correctCount: s.correct_count,
        totalQuestions: s.total_questions,
        earnedPoints: s.earned_points,
        timeSpentSeconds: s.time_spent_seconds,
        submittedAt: s.submitted_at,
      })),
    });
  }

  // Learning Hub
  if (method === 'GET' && pathname === '/api/learning') {
    const resources = db.prepare('SELECT * FROM learning_resources ORDER BY title ASC').all();
    const userItems = db.prepare('SELECT * FROM user_learning_items WHERE user_id = ?').all(userId);
    const byResId = {};
    for (const u of userItems) byResId[u.resource_id] = u;

    return sendJson(res, 200, {
      resources: resources.map((r) => ({
        id: r.id,
        title: r.title,
        authorOrSource: r.provider_or_author,
        type: r.resource_type,
        url: r.url,
        track: safeJsonParse(r.domains_json, []).slice(0, 2).join(' · ') || 'Engineering',
        duration: 'Self-paced',
        progress: byResId[r.id]?.progress || 0,
        saved: Boolean(byResId[r.id]?.saved),
        summary: r.description,
      })),
    });
  }

  if (method === 'PATCH' && pathname.startsWith('/api/learning/')) {
    const resourceId = pathname.replace('/api/learning/', '');
    const resRow = db.prepare('SELECT id FROM learning_resources WHERE id = ?').get(resourceId);
    if (!resRow) return sendJson(res, 404, { error: 'Resource not found.' });
    const body = await readJsonBody(req);
    const cur = db.prepare('SELECT * FROM user_learning_items WHERE user_id = ? AND resource_id = ?').get(userId, resourceId);
    const saved = body.saved !== undefined ? (body.saved ? 1 : 0) : cur?.saved ?? 0;
    const progress = body.progress !== undefined ? Math.max(0, Math.min(100, Number(body.progress))) : cur?.progress ?? 0;
    db.prepare(`
      INSERT INTO user_learning_items (id, user_id, resource_id, progress, saved, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, resource_id) DO UPDATE SET
        progress = excluded.progress,
        saved = excluded.saved,
        updated_at = excluded.updated_at
    `).run(`uli-${crypto.randomUUID()}`, userId, resourceId, progress, saved, new Date().toISOString());
    return sendJson(res, 200, { saved: Boolean(saved), progress });
  }

  // Career Passport: Coding & Learning Activity Streak Heatmap
  if (method === 'GET' && pathname === '/api/passport/activity') {
    const yearParam = urlObj.searchParams.get('year');
    const tz = String(urlObj.searchParams.get('tz') || '').trim();
    const offsetMinutes = Number(urlObj.searchParams.get('offsetMinutes') || 0);
    const report = getPassportActivityReport(db, userId, {
      year: yearParam ? Number(yearParam) : undefined,
      timeZone: tz,
      offsetMinutes,
    });
    return sendJson(res, 200, report);
  }

  if (method === 'GET' && pathname === '/api/passport/certifications') {
    const rows = db
      .prepare('SELECT * FROM user_certifications WHERE user_id = ? ORDER BY completed_at DESC')
      .all(userId);
    return sendJson(res, 200, {
      certifications: rows.map((r) => ({
        id: r.id,
        title: r.title,
        issuer: r.issuer,
        credentialUrl: r.credential_url,
        completedAt: r.completed_at,
      })),
    });
  }

  if (method === 'POST' && pathname === '/api/passport/certifications') {
    const body = await readJsonBody(req);
    const title = String(body.title || '').trim();
    if (!title) return sendJson(res, 400, { error: 'Certification title is required.' });
    const id = `ucert-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const completedAt = String(body.completedAt || '').trim() || now;
    db.prepare(`
      INSERT INTO user_certifications (id, user_id, title, issuer, credential_url, completed_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, userId, title, String(body.issuer || '').trim(), String(body.credentialUrl || '').trim(), completedAt, now);
    return sendJson(res, 201, { id });
  }

  // MERIDIAN Connect (AI Career Opportunity Intelligence Platform)
  if (pathname === '/api/connect' || pathname.startsWith('/api/connect/')) {
    const handled = await handleConnectRoutes({
      req,
      res,
      pathname,
      method,
      urlObj,
      db,
      userId,
      readJsonBody,
      sendJson,
    });
    if (handled !== false) return;
  }

  // MERIDIAN AI Interview Studio (Multidisciplinary Engineering)
  if (pathname.startsWith('/api/interview/')) {
    const handled = await handleInterviewRoutes({
      req,
      res,
      pathname,
      method,
      urlObj,
      db,
      userId,
      readJsonBody,
      sendJson,
    });
    if (handled !== false) return;
  }

  return sendJson(res, 404, { error: 'API endpoint not found.' });
}

function serveUploadedFile(res, pathname) {
  const filename = path.basename(pathname);
  if (!filename || filename.includes('..')) {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  const filePath = path.join(getUploadsDir(), filename);
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(filename).toLowerCase();
  const mime =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
        ? 'image/webp'
        : 'image/jpeg';
  res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'public, max-age=86400' });
  fs.createReadStream(filePath).pipe(res);
}

function serveStaticDist(res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(404);
    res.end('Frontend build not found.');
    return;
  }
  let rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  let target = path.join(DIST_DIR, rel);
  if (!target.startsWith(DIST_DIR) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    target = path.join(DIST_DIR, 'index.html');
  }
  const ext = path.extname(target).toLowerCase();
  const mimeMap = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.gif': 'image/gif',
    '.wav': 'audio/wav',
    '.json': 'application/json',
  };
  res.writeHead(200, { 'Content-Type': mimeMap[ext] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
}

export async function handleMeridianRequest(req, res, { serveStatic = true } = {}) {
  try {
    applyCorsHeaders(req, res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    let urlObj;
    try {
      urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    } catch {
      sendJson(res, 400, { error: 'Malformed request URL.' });
      return;
    }

    if (urlObj.pathname.startsWith('/api/')) {
      await handleApi(req, res, urlObj);
      return;
    }
    if (urlObj.pathname.startsWith('/uploads/')) {
      serveUploadedFile(res, urlObj.pathname);
      return;
    }
    if (serveStatic) {
      serveStaticDist(res, urlObj.pathname);
    }
  } catch (err) {
    console.error('[MERIDIAN API ERROR]', err?.message || err);
    if (!res.headersSent) {
      const status = err?.message === 'PAYLOAD_TOO_LARGE' ? 413 : err?.message === 'INVALID_JSON' ? 400 : 500;
      const message =
        status === 413
          ? 'Request payload is too large.'
          : status === 400
            ? 'Invalid JSON request body.'
            : 'Internal server error processing request.';
      sendJson(res, status, { error: message });
    }
  }
}

export function createMeridianServer() {
  return http.createServer((req, res) => handleMeridianRequest(req, res, { serveStatic: true }));
}

const isMainModule =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  const server = createMeridianServer();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`MERIDIAN backend API listening on http://127.0.0.1:${PORT}`);
  });
}
