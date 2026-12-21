import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { getDb, getUploadsDir, logAuditEvent } from './db.mjs';
import {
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
import { PRACTICE_QUESTION_BANK } from './practiceBank.mjs';

const PORT = Number(process.env.MERIDIAN_API_PORT || 3001);
const SESSION_COOKIE = 'meridian_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const OTP_TTL_MS = 1000 * 60 * 10; // 10 minutes
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const db = getDb();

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

function setSessionCookieHeader(rawToken) {
  const signed = signSessionCookie(rawToken);
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return `${SESSION_COOKIE}=${encodeURIComponent(signed)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

function clearSessionCookieHeader() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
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

function getAuthenticatedSession(req) {
  const cookies = parseCookies(req);
  const rawSigned = cookies[SESSION_COOKIE];
  if (!rawSigned) return null;
  const rawToken = verifySessionCookie(rawSigned);
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const session = db.prepare(`
    SELECT s.id AS session_id, s.user_id, s.role AS session_role, s.expires_at,
           u.email, u.role, u.is_srm_verified, u.email_verified, u.account_status, u.created_at, u.last_login_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(tokenHash);

  if (!session) return null;
  if (new Date(session.expires_at).getTime() <= Date.now() || session.account_status !== 'active') {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(session.session_id);
    return null;
  }
  return { ...session, tokenHash };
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
        email: devRow.email,
        fullName: devRow.full_name,
        avatarUrl: devRow.avatar_url || profile?.avatarUrl || '',
        department: devRow.department,
        branch: devRow.branch,
        academicYear: devRow.academic_year,
        teamId: devRow.team_id,
        teamName: devRow.team_name,
        teamDescription: devRow.team_description,
        teamFocusArea: devRow.focus_area,
        teamResponsibilities: safeJsonParse(devRow.responsibilities_json, []),
        teamLead: devRow.team_lead,
        designation: devRow.designation,
        isAdmin: Boolean(devRow.is_admin),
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
  if (input.includes('token=')) {
    try {
      const normalized = input.startsWith('meridian://')
        ? input.replace('meridian://', 'https://meridian.local/')
        : input.startsWith('http')
          ? input
          : `https://meridian.local/?${input}`;
      const u = new URL(normalized);
      return u.searchParams.get('token') || u.searchParams.get('devToken') || '';
    } catch {
      // Fall through to regex extraction
    }
  }
  if (input.includes('devToken=')) {
    const match = input.match(/devToken=([A-Za-z0-9_-]+)/);
    if (match) return match[1];
  }
  return input;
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
  const learning = db.prepare('SELECT * FROM user_learning_items WHERE user_id = ?').all(userId);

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
    practiceAttemptsCount: practice.length,
    practiceCorrectCount: practice.filter((p) => p.is_correct).length,
    savedLearningCount: learning.filter((l) => l.saved).length,
  };
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method || 'GET';
  const clientMeta = getClientMeta(req);

  // Health
  if (method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, service: 'meridian-api' });
  }

  // Session inspection
  if (method === 'GET' && pathname === '/api/auth/session') {
    const sess = getAuthenticatedSession(req);
    if (!sess) return sendJson(res, 200, { authenticated: false });
    return sendJson(res, 200, buildUserContext(sess.user_id));
  }

  // Request OTP for registration or password reset
  if (method === 'POST' && pathname === '/api/auth/request-otp') {
    const body = await readJsonBody(req);
    const purpose = body.purpose === 'reset_password' ? 'reset_password' : 'register';
    const check = validateStudentEmail(body.email);
    if (!check.valid) {
      return sendJson(res, 400, { error: check.reason });
    }

    const existingUser = db.prepare('SELECT id, role FROM users WHERE email = ?').get(check.email);
    if (purpose === 'register' && existingUser) {
      return sendJson(res, 409, { error: 'An account with this email already exists. Please sign in instead.' });
    }
    if (purpose === 'reset_password' && !existingUser) {
      return sendJson(res, 404, { error: 'No student/user account found for this email address.' });
    }
    if (existingUser && (existingUser.role === 'developer' || existingUser.role === 'admin')) {
      return sendJson(res, 403, { error: 'Developer accounts must authenticate through the MERIDIAN DEVELOPERS QR portal.' });
    }

    const otp = generateOtpCode();
    const verificationId = `ver-${crypto.randomUUID()}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS).toISOString();

    db.prepare(`
      INSERT INTO email_verifications (id, email, code_hash, purpose, expires_at, attempts, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?)
    `).run(verificationId, check.email, hashToken(`${check.email}:${otp}`), purpose, expiresAt, now.toISOString());

    logAuditEvent(db, {
      actorIdentifier: check.email,
      eventType: `otp_requested_${purpose}`,
      status: 'success',
      ...clientMeta,
      metadata: { isSrmInstitutional: check.isSrmInstitutional },
    });

    const isDevLocal = process.env.NODE_ENV !== 'production' && !process.env.SMTP_HOST;
    if (isDevLocal) {
      console.log(`[MERIDIAN OTP] ${purpose} code for ${check.email}: ${otp}`);
    }

    return sendJson(res, 200, {
      verificationId,
      email: check.email,
      isSrmInstitutional: check.isSrmInstitutional,
      eligibilityLabel: check.eligibilityLabel,
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      // Only surfaced in local non-SMTP development mode so verification is testable without external mail servers
      ...(isDevLocal ? { devPreviewOtp: otp } : {}),
    });
  }

  // Verify OTP
  if (method === 'POST' && pathname === '/api/auth/verify-otp') {
    const body = await readJsonBody(req);
    const verificationId = String(body.verificationId || '').trim();
    const code = String(body.code || '').trim();
    const email = String(body.email || '').trim().toLowerCase();

    if (!verificationId || !code || !email) {
      return sendJson(res, 400, { error: 'Email, verification ID, and 6-digit OTP code are required.' });
    }

    const record = db.prepare('SELECT * FROM email_verifications WHERE id = ? AND email = ?').get(verificationId, email);
    if (!record) {
      return sendJson(res, 404, { error: 'Verification session not found. Request a new code.' });
    }
    if (new Date(record.expires_at).getTime() <= Date.now()) {
      return sendJson(res, 400, { error: 'Verification code has expired. Please request a new code.' });
    }
    if (record.attempts >= 5) {
      return sendJson(res, 429, { error: 'Too many failed verification attempts. Request a new code.' });
    }

    const expectedHash = hashToken(`${email}:${code}`);
    if (expectedHash !== record.code_hash) {
      db.prepare('UPDATE email_verifications SET attempts = attempts + 1 WHERE id = ?').run(verificationId);
      logAuditEvent(db, {
        actorIdentifier: email,
        eventType: 'otp_verification_failed',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 400, { error: 'Invalid verification code. Please check and try again.' });
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE email_verifications SET verified_at = ? WHERE id = ?').run(now, verificationId);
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
    const body = await readJsonBody(req);
    const check = validateStudentEmail(body.email);
    if (!check.valid) return sendJson(res, 400, { error: check.reason });

    const pwCheck = validatePasswordStrength(body.password);
    if (!pwCheck.valid) return sendJson(res, 400, { error: pwCheck.reason });

    const verificationId = String(body.verificationId || '').trim();
    const ver = db.prepare(`
      SELECT * FROM email_verifications
      WHERE id = ? AND email = ? AND purpose = 'register' AND verified_at IS NOT NULL
    `).get(verificationId, check.email);

    if (!ver || new Date(ver.expires_at).getTime() <= Date.now()) {
      return sendJson(res, 400, { error: 'Email verification is required or expired. Please verify your email first.' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(check.email);
    if (existing) {
      return sendJson(res, 409, { error: 'Account already exists. Please sign in.' });
    }

    const userId = `usr-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(body.password);

    db.exec('BEGIN');
    try {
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

      db.prepare('DELETE FROM email_verifications WHERE id = ?').run(verificationId);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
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
      { 'Set-Cookie': setSessionCookieHeader(rawToken) }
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

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      logAuditEvent(db, {
        actorIdentifier: email,
        eventType: 'student_login_failed',
        status: 'failure',
        ...clientMeta,
        metadata: { reason: 'unknown_email' },
      });
      return sendJson(res, 401, { error: 'Invalid email address or password.' });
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

    if (user.account_status !== 'active') {
      return sendJson(res, 403, { error: 'This account is currently inactive. Contact support.' });
    }

    if (!verifyPassword(password, user.password_hash)) {
      logAuditEvent(db, {
        userId: user.id,
        actorIdentifier: email,
        eventType: 'student_login_failed',
        status: 'failure',
        ...clientMeta,
        metadata: { reason: 'bad_password' },
      });
      return sendJson(res, 401, { error: 'Invalid email address or password.' });
    }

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
      { 'Set-Cookie': setSessionCookieHeader(rawToken) }
    );
  }

  // Reset Password
  if (method === 'POST' && pathname === '/api/auth/reset-password') {
    const body = await readJsonBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const verificationId = String(body.verificationId || '').trim();
    const pwCheck = validatePasswordStrength(body.newPassword);
    if (!pwCheck.valid) return sendJson(res, 400, { error: pwCheck.reason });

    const ver = db.prepare(`
      SELECT * FROM email_verifications
      WHERE id = ? AND email = ? AND purpose = 'reset_password' AND verified_at IS NOT NULL
    `).get(verificationId, email);

    if (!ver || new Date(ver.expires_at).getTime() <= Date.now()) {
      return sendJson(res, 400, { error: 'Verification expired or missing. Please request a new reset code.' });
    }

    const user = db.prepare('SELECT id, role FROM users WHERE email = ?').get(email);
    if (!user || user.role !== 'student') {
      return sendJson(res, 404, { error: 'Account not eligible for password reset.' });
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      hashPassword(body.newPassword),
      now,
      user.id
    );
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
    db.prepare('DELETE FROM email_verifications WHERE id = ?').run(verificationId);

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
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookieHeader() });
  }

  // Developer QR Step 1: Inspect & Validate Opaque QR Invitation (Does NOT issue session yet!)
  if (method === 'POST' && pathname === '/api/dev-auth/inspect-qr') {
    const body = await readJsonBody(req);
    const token = extractQrToken(body.qrPayload);
    if (!token || token.length < 16) {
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
      SELECT i.*, d.developer_code, d.email, d.designation, d.account_status, t.name AS team_name
      FROM developer_invitations i
      JOIN developer_accounts d ON d.id = i.developer_account_id
      JOIN developer_teams t ON t.id = d.team_id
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
      return sendJson(res, 403, { error: 'This developer invitation has been revoked by an administrator.' });
    }

    if (inv.single_use && inv.used_at) {
      logAuditEvent(db, {
        actorIdentifier: inv.developer_code,
        eventType: 'dev_qr_replay_blocked',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 403, { error: 'This single-use QR invitation has already been consumed. Request a fresh invitation.' });
    }

    if (new Date(inv.expires_at).getTime() <= Date.now()) {
      logAuditEvent(db, {
        actorIdentifier: inv.developer_code,
        eventType: 'dev_qr_expired',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 403, { error: 'This developer QR invitation has expired.' });
    }

    if (inv.account_status !== 'active') {
      return sendJson(res, 403, { error: 'Developer account is currently suspended.' });
    }

    return sendJson(res, 200, {
      valid: true,
      developerCode: inv.developer_code,
      maskedEmail: maskEmail(inv.email),
      teamName: inv.team_name,
      designation: inv.designation,
      expiresAt: inv.expires_at,
      challengeRequired: true,
    });
  }

  // Developer QR Step 2: Secondary Passcode Verification & Session Issuance
  if (method === 'POST' && pathname === '/api/dev-auth/complete') {
    const body = await readJsonBody(req);
    const token = extractQrToken(body.qrPayload);
    const passcode = String(body.passcode || '').trim();

    if (!token || !passcode) {
      return sendJson(res, 400, { error: 'Both the QR invitation and developer verification passcode are required.' });
    }

    const tokenHash = hashToken(token);
    const inv = db.prepare(`
      SELECT i.*, d.id AS dev_id, d.user_id, d.developer_code, d.email, d.passcode_hash, d.is_admin, d.account_status
      FROM developer_invitations i
      JOIN developer_accounts d ON d.id = i.developer_account_id
      WHERE i.token_hash = ?
    `).get(tokenHash);

    if (!inv || inv.revoked_at || (inv.single_use && inv.used_at) || new Date(inv.expires_at).getTime() <= Date.now()) {
      logAuditEvent(db, {
        actorIdentifier: inv?.developer_code || 'unknown',
        eventType: 'dev_qr_complete_rejected',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 403, { error: 'Developer QR invitation is invalid, expired, revoked, or already used.' });
    }

    if (inv.account_status !== 'active' || !inv.user_id) {
      return sendJson(res, 403, { error: 'Developer account is not active.' });
    }

    if (!verifyPassword(passcode, inv.passcode_hash)) {
      logAuditEvent(db, {
        userId: inv.user_id,
        actorIdentifier: inv.developer_code,
        eventType: 'dev_passcode_failed',
        status: 'failure',
        ...clientMeta,
      });
      return sendJson(res, 401, { error: 'Developer verification passcode is incorrect.' });
    }

    const now = new Date().toISOString();
    db.exec('BEGIN');
    try {
      if (inv.single_use) {
        const resUpdate = db
          .prepare('UPDATE developer_invitations SET used_at = ? WHERE id = ? AND used_at IS NULL')
          .run(now, inv.id);
        if (resUpdate.changes === 0) {
          throw new Error('ALREADY_USED');
        }
      }
      db.prepare('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?').run(now, now, inv.user_id);
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      return sendJson(res, 403, { error: 'Invitation has already been consumed.' });
    }

    const role = inv.is_admin ? 'admin' : 'developer';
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
      { 'Set-Cookie': setSessionCookieHeader(rawSession) }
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

  // All remaining endpoints require authentication
  const sess = getAuthenticatedSession(req);
  if (!sess) {
    return sendJson(res, 401, { error: 'Authentication required.' });
  }
  const userId = sess.user_id;

  // Upload Profile Avatar
  if (method === 'POST' && pathname === '/api/profile/avatar') {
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
    if (sess.role === 'developer' || sess.role === 'admin') {
      db.prepare('UPDATE developer_accounts SET avatar_url = ? WHERE user_id = ?').run(avatarUrl, userId);
    }

    return sendJson(res, 200, { avatarUrl });
  }

  // Update Profile (First-Time Setup & Account Settings)
  if (method === 'PUT' && pathname === '/api/profile') {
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
    if (!devAccount || devAccount.account_status !== 'active') {
      return sendJson(res, 403, { error: 'Developer account is inactive or missing.' });
    }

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
      if (devAccount.is_admin) {
        allDevelopers = db
          .prepare('SELECT id, developer_code, full_name, designation, email, team_id, account_status FROM developer_accounts')
          .all()
          .map((d) => ({
            id: d.id,
            developerCode: d.developer_code,
            fullName: d.full_name,
            designation: d.designation,
            email: d.email,
            teamId: d.team_id,
            accountStatus: d.account_status,
          }));
        invitations = db
          .prepare(`
            SELECT i.id, i.developer_account_id, i.token_prefix, i.label, i.created_by, i.single_use, i.expires_at, i.used_at, i.revoked_at, i.created_at,
                   d.developer_code, d.full_name
            FROM developer_invitations i
            JOIN developer_accounts d ON d.id = i.developer_account_id
            ORDER BY i.created_at DESC LIMIT 30
          `)
          .all();
        auditEvents = db
          .prepare('SELECT id, actor_identifier, event_type, status, created_at FROM audit_events ORDER BY created_at DESC LIMIT 25')
          .all();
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
        adminData: devAccount.is_admin ? { allDevelopers, invitations, auditEvents } : null,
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
      if (!devAccount.is_admin) {
        return sendJson(res, 403, { error: 'Only MERIDIAN administrators can issue QR invitations.' });
      }
      const body = await readJsonBody(req);
      const targetDevId = String(body.developerAccountId || '').trim();
      const targetDev = db.prepare('SELECT * FROM developer_accounts WHERE id = ?').get(targetDevId);
      if (!targetDev) return sendJson(res, 404, { error: 'Developer account not found.' });

      const ttlMinutes = Math.max(5, Math.min(120, Number(body.ttlMinutes) || 15));
      const rawToken = generateOpaqueToken(28);
      const invId = `inv-${crypto.randomUUID()}`;
      const now = new Date();
      const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000).toISOString();

      db.prepare(`
        INSERT INTO developer_invitations (id, developer_account_id, token_hash, token_prefix, label, created_by, single_use, expires_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
      `).run(
        invId,
        targetDev.id,
        hashToken(rawToken),
        rawToken.slice(0, 8),
        String(body.label || `Admin QR Invite (${ttlMinutes}m)`),
        devAccount.developer_code,
        expiresAt,
        now.toISOString()
      );

      const origin = String(req.headers.origin || 'http://localhost:5173');
      const qrPayload = `${origin}/?devToken=${rawToken}`;
      const qrDataUrl = await QRCode.toDataURL(qrPayload, {
        width: 260,
        margin: 2,
        color: { dark: '#202421', light: '#FCFBF8' },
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
      if (!devAccount.is_admin) {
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

  // Practice Arena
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

  // MERIDIAN Connect (User-created connections & outreach)
  if (method === 'GET' && pathname === '/api/connect') {
    const rows = db.prepare('SELECT * FROM user_connections WHERE user_id = ? ORDER BY updated_at DESC').all(userId);
    return sendJson(res, 200, {
      connections: rows.map((r) => ({
        id: r.id,
        name: r.contact_name,
        role: r.role,
        company: r.organization,
        sharedContext: r.shared_context,
        status: r.status,
        outreachNote: r.outreach_note,
        updatedAt: r.updated_at,
      })),
    });
  }

  if (method === 'POST' && pathname === '/api/connect') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const role = String(body.role || '').trim();
    const company = String(body.company || '').trim();
    if (!name || !role || !company) return sendJson(res, 400, { error: 'Contact name, role, and organization are required.' });
    const id = `ucon-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO user_connections (id, user_id, contact_name, role, organization, shared_context, status, outreach_note, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, userId, name, role, company, String(body.sharedContext || ''), String(body.status || 'Draft Ready'), String(body.outreachNote || ''), now);
    return sendJson(res, 201, { id });
  }

  const connectPatch = pathname.match(/^\/api\/connect\/([^/]+)$/);
  if (method === 'PATCH' && connectPatch) {
    const body = await readJsonBody(req);
    const cur = db.prepare('SELECT * FROM user_connections WHERE id = ? AND user_id = ?').get(connectPatch[1], userId);
    if (!cur) return sendJson(res, 404, { error: 'Connection not found.' });
    db.prepare('UPDATE user_connections SET status = ?, outreach_note = ?, updated_at = ? WHERE id = ?').run(
      String(body.status ?? cur.status),
      String(body.outreachNote ?? cur.outreach_note),
      new Date().toISOString(),
      cur.id
    );
    return sendJson(res, 200, { ok: true });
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
    '.wav': 'audio/wav',
    '.json': 'application/json',
  };
  res.writeHead(200, { 'Content-Type': mimeMap[ext] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (urlObj.pathname.startsWith('/api/')) {
      await handleApi(req, res, urlObj);
      return;
    }
    if (urlObj.pathname.startsWith('/uploads/')) {
      serveUploadedFile(res, urlObj.pathname);
      return;
    }
    serveStaticDist(res, urlObj.pathname);
  } catch (err) {
    console.error('[MERIDIAN API ERROR]', err);
    if (!res.headersSent) {
      const status = err?.message === 'PAYLOAD_TOO_LARGE' ? 413 : err?.message === 'INVALID_JSON' ? 400 : 500;
      sendJson(res, status, { error: 'Internal server error processing request.' });
    }
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`MERIDIAN backend API listening on http://127.0.0.1:${PORT}`);
});
