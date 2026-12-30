import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { getUploadsDir, logAuditEvent } from './db.mjs';
import { generateOpaqueToken, hashToken } from './security.mjs';

const VALID_GRADES = new Set(['S', 'A', 'B', 'C', 'D']);
const VALID_TEAM_STATUSES = new Set(['Active', 'Onboarding', 'Inactive', 'On Leave']);

function safeJsonParse(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function resolveAppOrigin(req) {
  const originHeader = String(req.headers.origin || '').trim();
  if (originHeader && /^https?:\/\//i.test(originHeader)) {
    return originHeader.replace(/\/+$/, '');
  }
  const referer = String(req.headers.referer || '').trim();
  if (referer) {
    try {
      const u = new URL(referer);
      return u.origin;
    } catch {
      // ignore invalid referer
    }
  }
  const host = String(req.headers.host || 'localhost:5173').trim();
  const proto = req.headers['x-forwarded-proto'] === 'https' || req.socket?.encrypted ? 'https' : 'http';
  return `${proto}://${host}`;
}

export function formatTeamMemberRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id || null,
    developerCode: row.developer_code,
    email: row.email || '',
    fullName: row.full_name,
    avatarUrl: row.avatar_url || '',
    designation: row.designation,
    responsibleDomain: row.responsible_domain || row.branch || '',
    department: row.department,
    sessionYear: row.session_year || row.academic_year || '',
    reportingSenior: row.reporting_senior || row.team_lead || 'None',
    joiningDate: row.joining_date,
    teamStatus: row.team_status || (row.account_status === 'active' ? 'Active' : 'Inactive'),
    workingGrade: row.working_grade || 'B',
    teamId: row.team_id,
    teamName: row.team_name || '',
    isAdmin: Boolean(row.is_admin || row.is_super_admin),
    isSuperAdmin: Boolean(row.is_super_admin),
    isFounder: Boolean(row.is_founder),
    privilegeLabel: row.privilege_label || '',
    skills: safeJsonParse(row.skills_json, []),
    accountStatus: row.account_status,
    claimedAt: row.claimed_at || null,
    isClaimed: Boolean(row.claimed_at && row.user_id),
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
    updatedBy: row.updated_by || '',
  };
}

function generateNextMemberId(db, { isFounderDesignation }) {
  if (isFounderDesignation) {
    const existing = db
      .prepare("SELECT developer_code FROM developer_accounts WHERE developer_code LIKE 'MER-FOUNDER-%'")
      .all();
    let maxNum = 0;
    for (const r of existing) {
      const m = String(r.developer_code || '').match(/^MER-FOUNDER-(\d+)$/);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
    return `MER-FOUNDER-${String(maxNum + 1).padStart(3, '0')}`;
  }

  const existing = db
    .prepare("SELECT developer_code FROM developer_accounts WHERE developer_code LIKE 'MER-TEAM-%'")
    .all();
  let maxNum = 0;
  for (const r of existing) {
    const m = String(r.developer_code || '').match(/^MER-TEAM-(\d+)$/);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return `MER-TEAM-${String(maxNum + 1).padStart(3, '0')}`;
}

async function createQrInvitationForMember(db, req, actorDev, targetDev, ttlMinutes, label) {
  const isClaimedDeveloper = Boolean(targetDev.claimed_at && targetDev.user_id);
  const safeTtl = Math.max(5, Math.min(10080, Number(ttlMinutes) || 1440));
  const rawToken = generateOpaqueToken(32);
  const invId = `inv-${crypto.randomUUID()}`;
  const now = new Date();
  const expiresAt = isClaimedDeveloper
    ? null
    : new Date(now.getTime() + safeTtl * 60 * 1000).toISOString();
  const singleUse = isClaimedDeveloper ? 0 : 1;
  const safeLabel =
    String(label || '').trim() ||
    (isClaimedDeveloper ? 'Reusable Developer Login QR' : `Member Onboarding QR (${safeTtl}m)`);

  db.prepare(`
    INSERT INTO developer_invitations (
      id, developer_account_id, token_hash, token_prefix, label, created_by, single_use, expires_at, created_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    invId,
    targetDev.id,
    hashToken(rawToken),
    rawToken.slice(0, 8),
    safeLabel,
    actorDev.developer_code,
    singleUse,
    expiresAt,
    now.toISOString()
  );

  const origin = resolveAppOrigin(req);
  const qrPayload = `${origin}/?devToken=${rawToken}`;
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#181C19', light: '#FCFBF8' },
  });

  return {
    invitation: {
      id: invId,
      developerAccountId: targetDev.id,
      developerCode: targetDev.developer_code,
      fullName: targetDev.full_name,
      tokenPrefix: rawToken.slice(0, 8),
      label: safeLabel,
      singleUse: Boolean(singleUse),
      expiresAt,
      createdAt: now.toISOString(),
    },
    qrPayload,
    qrDataUrl,
  };
}

export async function handleTeamAdminRoutes({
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
}) {
  if (!pathname.startsWith('/api/developer/admin')) {
    return false;
  }

  const isAuthorizedAdmin = Boolean(devAccount.is_admin || devAccount.is_super_admin || devAccount.is_founder);
  const isSuperAdmin = Boolean(devAccount.is_super_admin || devAccount.is_founder);

  if (!isAuthorizedAdmin) {
    logAuditEvent(db, {
      userId,
      actorIdentifier: devAccount.developer_code,
      eventType: 'unauthorized_admin_console_access',
      status: 'failure',
      ...clientMeta,
      metadata: { path: pathname, method },
    });
    sendJson(res, 403, { error: 'Access denied. Authorized MERIDIAN administrator privileges required.' });
    return true;
  }

  // POST /api/developer/admin/upload-photo
  if (method === 'POST' && pathname === '/api/developer/admin/upload-photo') {
    const body = await readJsonBody(req, 6 * 1024 * 1024);
    const dataUrl = String(body.dataUrl || '');
    const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      sendJson(res, 400, { error: 'Please upload a valid PNG, JPEG, or WebP image.' });
      return true;
    }
    const ext = match[2] === 'jpeg' || match[2] === 'jpg' ? 'jpg' : match[2];
    const buffer = Buffer.from(match[3], 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      sendJson(res, 400, { error: 'Member photograph must be 4 MB or smaller.' });
      return true;
    }

    const uploadsDir = getUploadsDir();
    const filename = `member-${crypto.randomUUID().slice(0, 12)}.${ext}`;
    fs.writeFileSync(path.join(uploadsDir, filename), buffer);
    const photoUrl = `/uploads/${filename}`;

    logAuditEvent(db, {
      userId,
      actorIdentifier: devAccount.developer_code,
      eventType: 'team_member_photo_uploaded',
      status: 'success',
      ...clientMeta,
      metadata: { filename },
    });

    sendJson(res, 200, { photoUrl });
    return true;
  }

  // GET /api/developer/admin/members
  if (method === 'GET' && pathname === '/api/developer/admin/members') {
    const search = String(urlObj.searchParams.get('search') || '').trim().toLowerCase();
    const statusFilter = String(urlObj.searchParams.get('status') || '').trim();
    const gradeFilter = String(urlObj.searchParams.get('grade') || '').trim().toUpperCase();
    const deptFilter = String(urlObj.searchParams.get('department') || '').trim().toLowerCase();

    const rows = db
      .prepare(`
        SELECT d.*, t.name AS team_name
        FROM developer_accounts d
        LEFT JOIN developer_teams t ON t.id = d.team_id
        ORDER BY d.is_founder DESC, d.is_super_admin DESC, d.created_at DESC
      `)
      .all();

    let members = rows.map(formatTeamMemberRow);

    if (search) {
      members = members.filter((m) =>
        [
          m.fullName,
          m.developerCode,
          m.designation,
          m.responsibleDomain,
          m.department,
          m.sessionYear,
          m.reportingSenior,
          m.email,
        ]
          .join(' ')
          .toLowerCase()
          .includes(search)
      );
    }
    if (statusFilter && statusFilter !== 'All') {
      members = members.filter((m) => m.teamStatus === statusFilter);
    }
    if (gradeFilter && VALID_GRADES.has(gradeFilter)) {
      members = members.filter((m) => m.workingGrade === gradeFilter);
    }
    if (deptFilter && deptFilter !== 'all') {
      members = members.filter((m) => m.department.toLowerCase().includes(deptFilter));
    }

    const teams = db.prepare('SELECT id, name, focus_area FROM developer_teams ORDER BY name ASC').all();
    const invitations = db
      .prepare(`
        SELECT i.id, i.developer_account_id, i.token_prefix, i.label, i.created_by, i.single_use, i.expires_at, i.used_at, i.deactivated_at, i.revoked_at, i.created_at,
               d.developer_code, d.full_name
        FROM developer_invitations i
        JOIN developer_accounts d ON d.id = i.developer_account_id
        ORDER BY i.created_at DESC LIMIT 50
      `)
      .all();

    const auditEvents = db
      .prepare('SELECT id, actor_identifier, event_type, status, metadata_json, created_at FROM audit_events ORDER BY created_at DESC LIMIT 50')
      .all()
      .map((ev) => ({
        ...ev,
        metadata: safeJsonParse(ev.metadata_json, {}),
      }));

    sendJson(res, 200, {
      members,
      teams,
      invitations,
      auditEvents,
      callerCapabilities: {
        isAdmin: isAuthorizedAdmin,
        isSuperAdmin,
      },
    });
    return true;
  }

  // POST /api/developer/admin/members
  if (method === 'POST' && pathname === '/api/developer/admin/members') {
    const body = await readJsonBody(req);
    const fullName = String(body.fullName || '').trim();
    const avatarUrl = String(body.avatarUrl || '').trim();
    const designation = String(body.designation || '').trim();
    const responsibleDomain = String(body.responsibleDomain || '').trim();
    const department = String(body.department || '').trim();
    const sessionYear = String(body.sessionYear || '').trim();
    const reportingSenior = String(body.reportingSenior || 'None').trim() || 'None';
    const joiningDate = String(body.joiningDate || '').trim();
    const teamStatus = VALID_TEAM_STATUSES.has(body.teamStatus) ? body.teamStatus : 'Active';
    const workingGrade = VALID_GRADES.has(String(body.workingGrade || '').toUpperCase())
      ? String(body.workingGrade).toUpperCase()
      : 'B';
    const rawEmail = String(body.email || '').trim().toLowerCase();
    const skills = Array.isArray(body.skills)
      ? body.skills.map((s) => String(s).trim()).filter(Boolean).slice(0, 12)
      : [];

    if (!fullName || !designation || !responsibleDomain || !department || !sessionYear || !joiningDate) {
      sendJson(res, 400, {
        error: 'Full Name, Designation, Responsible Domain, Department, Session Year, and Joining Date are required.',
      });
      return true;
    }

    if (avatarUrl && !avatarUrl.startsWith('/uploads/')) {
      sendJson(res, 400, { error: 'Invalid profile photograph path.' });
      return true;
    }

    if (rawEmail && !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(rawEmail)) {
      sendJson(res, 400, { error: 'Please provide a valid email address or leave email blank for onboarding.' });
      return true;
    }

    if (rawEmail) {
      const existingEmail = db
        .prepare('SELECT id FROM developer_accounts WHERE lower(email) = ? UNION SELECT id FROM users WHERE lower(email) = ?')
        .get(rawEmail, rawEmail);
      if (existingEmail) {
        sendJson(res, 409, { error: 'An account with this email address already exists.' });
        return true;
      }
    }

    const requestedAdminRole = String(body.adminRole || '').trim();
    const isCustomPrivilege = requestedAdminRole === 'custom';
    const customPrivilegeLabel = isCustomPrivilege ? String(body.customPrivilegeLabel || '').trim() : '';

    if (isCustomPrivilege && !customPrivilegeLabel) {
      sendJson(res, 400, { error: 'Please enter a custom privilege designation.' });
      return true;
    }
    if (customPrivilegeLabel.length > 80) {
      sendJson(res, 400, { error: 'Custom privilege designation must be 80 characters or fewer.' });
      return true;
    }

    // Security invariant: 'custom' privilege labels NEVER grant admin, super-admin, or founder permissions.
    // Only explicit authorized adminRole ('admin' / 'super_admin') or Founder designation grants permissions.
    const isFounderRole =
      !isCustomPrivilege && (Boolean(body.isFounder) || designation.toLowerCase() === 'founder');
    const wantsAdmin =
      !isCustomPrivilege &&
      (Boolean(body.isAdmin) || requestedAdminRole === 'admin' || requestedAdminRole === 'super_admin' || isFounderRole);
    const wantsSuperAdmin =
      !isCustomPrivilege &&
      (Boolean(body.isSuperAdmin) || requestedAdminRole === 'super_admin' || isFounderRole);

    if (wantsAdmin && !isSuperAdmin) {
      logAuditEvent(db, {
        userId,
        actorIdentifier: devAccount.developer_code,
        eventType: 'unauthorized_admin_privilege_escalation',
        status: 'failure',
        ...clientMeta,
        metadata: { action: 'create_member_with_admin', targetName: fullName },
      });
      sendJson(res, 403, { error: 'Only Founder/Super Admin can authorize administrators.' });
      return true;
    }

    let teamId = String(body.teamId || '').trim();
    const customTeamName = String(body.customTeamName || '').trim();
    if (teamId === '__custom__' || (!teamId && customTeamName)) {
      if (!customTeamName) {
        sendJson(res, 400, { error: 'Please enter a custom team or guild name.' });
        return true;
      }
      if (customTeamName.length > 100) {
        sendJson(res, 400, { error: 'Custom team or guild name must be 100 characters or fewer.' });
        return true;
      }
      const existingTeam = db
        .prepare('SELECT id FROM developer_teams WHERE lower(name) = ?')
        .get(customTeamName.toLowerCase());
      if (existingTeam) {
        teamId = existingTeam.id;
      } else {
        const slug = customTeamName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 28) || 'custom';
        teamId = `team-${slug}-${crypto.randomUUID().slice(0, 6)}`;
        db.prepare(`
          INSERT INTO developer_teams (id, name, description, lead_name, lead_developer_code, focus_area, responsibilities_json, created_at)
          VALUES (?, ?, ?, 'Founder', 'MER-FOUNDER-001', ?, '[]', ?)
        `).run(
          teamId,
          customTeamName,
          `MERIDIAN ${customTeamName} guild.`,
          responsibleDomain || 'Engineering',
          new Date().toISOString()
        );
      }
    } else if (!teamId) {
      const defaultTeam = db.prepare('SELECT id FROM developer_teams ORDER BY created_at ASC LIMIT 1').get();
      teamId = defaultTeam?.id || 'team-core-platform';
    } else {
      const teamExists = db.prepare('SELECT id FROM developer_teams WHERE id = ?').get(teamId);
      if (!teamExists) {
        sendJson(res, 400, { error: 'Selected team does not exist.' });
        return true;
      }
    }

    const now = new Date().toISOString();
    const memberId = `dev-${crypto.randomUUID().slice(0, 12)}`;
    let generatedCode = '';

    db.exec('BEGIN');
    try {
      generatedCode = generateNextMemberId(db, { isFounderDesignation: isFounderRole });
      const accountStatus = teamStatus === 'Inactive' ? 'suspended' : 'active';
      db.prepare(`
        INSERT INTO developer_accounts (
          id, user_id, developer_code, email, full_name, avatar_url,
          department, branch, academic_year,
          responsible_domain, session_year, reporting_senior, working_grade, team_status,
          team_id, team_lead, designation, is_admin, is_super_admin, is_founder, privilege_label,
          passcode_hash, skills_json, joining_date, contribution_history_json,
          account_status, claimed_at, created_at, updated_at, updated_by
        ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, '[]', ?, NULL, ?, ?, ?)
      `).run(
        memberId,
        generatedCode,
        rawEmail || null,
        fullName,
        avatarUrl,
        department,
        responsibleDomain,
        sessionYear,
        responsibleDomain,
        sessionYear,
        reportingSenior,
        workingGrade,
        teamStatus,
        teamId,
        reportingSenior,
        designation,
        wantsAdmin ? 1 : 0,
        wantsSuperAdmin ? 1 : 0,
        isFounderRole ? 1 : 0,
        customPrivilegeLabel,
        JSON.stringify(skills),
        joiningDate,
        accountStatus,
        now,
        now,
        devAccount.developer_code
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const created = db
      .prepare('SELECT d.*, t.name AS team_name FROM developer_accounts d LEFT JOIN developer_teams t ON t.id = d.team_id WHERE d.id = ?')
      .get(memberId);

    logAuditEvent(db, {
      userId,
      actorIdentifier: devAccount.developer_code,
      eventType: 'team_member_created',
      status: 'success',
      ...clientMeta,
      metadata: {
        targetMemberId: generatedCode,
        fullName,
        designation,
        department,
        responsibleDomain,
        workingGrade,
        isAdmin: wantsAdmin,
        isSuperAdmin: wantsSuperAdmin,
        privilegeLabel: customPrivilegeLabel || undefined,
      },
    });

    sendJson(res, 201, { member: formatTeamMemberRow(created) });
    return true;
  }

  // Match /api/developer/admin/members/:id routes
  const memberDetailMatch = pathname.match(/^\/api\/developer\/admin\/members\/([^/]+)$/);
  if (memberDetailMatch) {
    const targetId = decodeURIComponent(memberDetailMatch[1]);
    const target = db
      .prepare('SELECT d.*, t.name AS team_name FROM developer_accounts d LEFT JOIN developer_teams t ON t.id = d.team_id WHERE d.id = ?')
      .get(targetId);

    if (!target) {
      sendJson(res, 404, { error: 'Team member profile not found.' });
      return true;
    }

    if (method === 'GET') {
      const invitations = db
        .prepare(`
          SELECT id, token_prefix, label, created_by, single_use, expires_at, used_at, revoked_at, created_at
          FROM developer_invitations
          WHERE developer_account_id = ?
          ORDER BY created_at DESC LIMIT 20
        `)
        .all(target.id);
      sendJson(res, 200, { member: formatTeamMemberRow(target), invitations });
      return true;
    }

    if (method === 'PUT' || method === 'PATCH') {
      if ((target.is_super_admin || target.is_founder || target.is_admin) && !isSuperAdmin && target.id !== devAccount.id) {
        logAuditEvent(db, {
          userId,
          actorIdentifier: devAccount.developer_code,
          eventType: 'unauthorized_admin_modification_attempt',
          status: 'failure',
          ...clientMeta,
          metadata: { targetMemberId: target.developer_code },
        });
        sendJson(res, 403, { error: 'Only Founder/Super Admin can modify administrator profiles.' });
        return true;
      }

      const body = await readJsonBody(req);
      const fullName = String(body.fullName ?? target.full_name).trim();
      const avatarUrl = body.avatarUrl !== undefined ? String(body.avatarUrl || '').trim() : target.avatar_url;
      const designation = String(body.designation ?? target.designation).trim();
      const responsibleDomain = String(body.responsibleDomain ?? (target.responsible_domain || target.branch)).trim();
      const department = String(body.department ?? target.department).trim();
      const sessionYear = String(body.sessionYear ?? (target.session_year || target.academic_year)).trim();
      const reportingSenior = String(body.reportingSenior ?? (target.reporting_senior || target.team_lead || 'None')).trim() || 'None';
      const joiningDate = String(body.joiningDate ?? target.joining_date).trim();
      const teamStatus = VALID_TEAM_STATUSES.has(body.teamStatus)
        ? body.teamStatus
        : target.team_status || 'Active';
      const workingGrade = VALID_GRADES.has(String(body.workingGrade ?? target.working_grade).toUpperCase())
        ? String(body.workingGrade ?? target.working_grade).toUpperCase()
        : target.working_grade || 'B';
      const teamId = String(body.teamId ?? target.team_id).trim() || target.team_id;
      const skills = Array.isArray(body.skills)
        ? body.skills.map((s) => String(s).trim()).filter(Boolean).slice(0, 12)
        : safeJsonParse(target.skills_json, []);

      if (!fullName || !designation || !responsibleDomain || !department || !sessionYear || !joiningDate) {
        sendJson(res, 400, { error: 'Required member profile fields cannot be empty.' });
        return true;
      }
      if (avatarUrl && !avatarUrl.startsWith('/uploads/')) {
        sendJson(res, 400, { error: 'Invalid profile photograph path.' });
        return true;
      }

      let nextEmail = target.email;
      if (body.email !== undefined && !target.claimed_at) {
        const rawEmail = String(body.email || '').trim().toLowerCase();
        if (rawEmail) {
          if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(rawEmail)) {
            sendJson(res, 400, { error: 'Invalid email format.' });
            return true;
          }
          const conflict = db
            .prepare('SELECT id FROM developer_accounts WHERE lower(email) = ? AND id != ? UNION SELECT id FROM users WHERE lower(email) = ?')
            .get(rawEmail, target.id, rawEmail);
          if (conflict) {
            sendJson(res, 409, { error: 'Email is already assigned to another account.' });
            return true;
          }
          nextEmail = rawEmail;
        } else {
          nextEmail = null;
        }
      }

      const now = new Date().toISOString();
      const accountStatus = teamStatus === 'Inactive' ? 'suspended' : 'active';

      db.exec('BEGIN');
      try {
        db.prepare(`
          UPDATE developer_accounts SET
            full_name = ?,
            avatar_url = ?,
            email = ?,
            designation = ?,
            responsible_domain = ?,
            branch = ?,
            department = ?,
            session_year = ?,
            academic_year = ?,
            reporting_senior = ?,
            team_lead = ?,
            joining_date = ?,
            team_status = ?,
            working_grade = ?,
            team_id = ?,
            skills_json = ?,
            account_status = ?,
            updated_at = ?,
            updated_by = ?
          WHERE id = ?
        `).run(
          fullName,
          avatarUrl,
          nextEmail,
          designation,
          responsibleDomain,
          responsibleDomain,
          department,
          sessionYear,
          sessionYear,
          reportingSenior,
          reportingSenior,
          joiningDate,
          teamStatus,
          workingGrade,
          teamId,
          JSON.stringify(skills),
          accountStatus,
          now,
          devAccount.developer_code,
          target.id
        );

        if (target.user_id) {
          db.prepare('UPDATE user_profiles SET full_name = ?, avatar_url = ?, updated_at = ? WHERE user_id = ?').run(
            fullName,
            avatarUrl,
            now,
            target.user_id
          );
          db.prepare('UPDATE users SET account_status = ?, updated_at = ? WHERE id = ?').run(
            accountStatus,
            now,
            target.user_id
          );
          if (accountStatus === 'suspended') {
            db.prepare('DELETE FROM sessions WHERE user_id = ?').run(target.user_id);
          }
        }
        if (accountStatus === 'suspended') {
          db.prepare('UPDATE developer_invitations SET revoked_at = ? WHERE developer_account_id = ? AND used_at IS NULL AND revoked_at IS NULL').run(
            now,
            target.id
          );
        }
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }

      const updated = db
        .prepare('SELECT d.*, t.name AS team_name FROM developer_accounts d LEFT JOIN developer_teams t ON t.id = d.team_id WHERE d.id = ?')
        .get(target.id);

      logAuditEvent(db, {
        userId,
        actorIdentifier: devAccount.developer_code,
        eventType: 'team_member_updated',
        status: 'success',
        ...clientMeta,
        metadata: {
          targetMemberId: target.developer_code,
          designation,
          teamStatus,
          workingGrade,
        },
      });

      sendJson(res, 200, { member: formatTeamMemberRow(updated) });
      return true;
    }
  }

  // PATCH /api/developer/admin/members/:id/status
  const statusMatch = pathname.match(/^\/api\/developer\/admin\/members\/([^/]+)\/status$/);
  if (method === 'PATCH' && statusMatch) {
    const targetId = decodeURIComponent(statusMatch[1]);
    const target = db.prepare('SELECT * FROM developer_accounts WHERE id = ?').get(targetId);
    if (!target) {
      sendJson(res, 404, { error: 'Team member not found.' });
      return true;
    }
    if (target.id === devAccount.id) {
      sendJson(res, 400, { error: 'You cannot deactivate your own active administrator account.' });
      return true;
    }
    if ((target.is_super_admin || target.is_founder || target.is_admin) && !isSuperAdmin) {
      logAuditEvent(db, {
        userId,
        actorIdentifier: devAccount.developer_code,
        eventType: 'unauthorized_admin_status_change',
        status: 'failure',
        ...clientMeta,
        metadata: { targetMemberId: target.developer_code },
      });
      sendJson(res, 403, { error: 'Only Founder/Super Admin can change status of administrator accounts.' });
      return true;
    }

    const body = await readJsonBody(req);
    const nextTeamStatus = VALID_TEAM_STATUSES.has(body.teamStatus)
      ? body.teamStatus
      : body.active === false
        ? 'Inactive'
        : 'Active';
    const nextAccountStatus = nextTeamStatus === 'Inactive' ? 'suspended' : 'active';
    const now = new Date().toISOString();

    db.exec('BEGIN');
    try {
      db.prepare('UPDATE developer_accounts SET team_status = ?, account_status = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(
        nextTeamStatus,
        nextAccountStatus,
        now,
        devAccount.developer_code,
        target.id
      );
      if (target.user_id) {
        db.prepare('UPDATE users SET account_status = ?, updated_at = ? WHERE id = ?').run(
          nextAccountStatus,
          now,
          target.user_id
        );
        if (nextAccountStatus === 'suspended') {
          db.prepare('DELETE FROM sessions WHERE user_id = ?').run(target.user_id);
        }
      }
      if (nextAccountStatus === 'suspended') {
        db.prepare('UPDATE developer_invitations SET revoked_at = ? WHERE developer_account_id = ? AND used_at IS NULL AND revoked_at IS NULL').run(
          now,
          target.id
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    logAuditEvent(db, {
      userId,
      actorIdentifier: devAccount.developer_code,
      eventType: nextAccountStatus === 'suspended' ? 'team_member_deactivated' : 'team_member_reactivated',
      status: 'success',
      ...clientMeta,
      metadata: { targetMemberId: target.developer_code, teamStatus: nextTeamStatus },
    });

    const updated = db
      .prepare('SELECT d.*, t.name AS team_name FROM developer_accounts d LEFT JOIN developer_teams t ON t.id = d.team_id WHERE d.id = ?')
      .get(target.id);
    sendJson(res, 200, { member: formatTeamMemberRow(updated) });
    return true;
  }

  // PATCH /api/developer/admin/members/:id/authorization (Founder / Super Admin ONLY)
  const authMatch = pathname.match(/^\/api\/developer\/admin\/members\/([^/]+)\/authorization$/);
  if (method === 'PATCH' && authMatch) {
    if (!isSuperAdmin) {
      logAuditEvent(db, {
        userId,
        actorIdentifier: devAccount.developer_code,
        eventType: 'unauthorized_admin_privilege_escalation',
        status: 'failure',
        ...clientMeta,
        metadata: { targetId: authMatch[1] },
      });
      sendJson(res, 403, { error: 'Only Founder/Super Admin can authorize or revoke administrators.' });
      return true;
    }

    const targetId = decodeURIComponent(authMatch[1]);
    const target = db.prepare('SELECT * FROM developer_accounts WHERE id = ?').get(targetId);
    if (!target) {
      sendJson(res, 404, { error: 'Team member not found.' });
      return true;
    }
    if (target.id === devAccount.id) {
      sendJson(res, 400, { error: 'Cannot modify your own Super Admin authorization.' });
      return true;
    }

    const body = await readJsonBody(req);
    const nextIsAdmin = Boolean(body.isAdmin);
    const nextIsSuperAdmin = body.isSuperAdmin !== undefined ? Boolean(body.isSuperAdmin) : Boolean(target.is_super_admin);
    const effectiveIsAdmin = nextIsAdmin || nextIsSuperAdmin;
    const now = new Date().toISOString();

    db.exec('BEGIN');
    try {
      db.prepare('UPDATE developer_accounts SET is_admin = ?, is_super_admin = ?, updated_at = ?, updated_by = ? WHERE id = ?').run(
        effectiveIsAdmin ? 1 : 0,
        nextIsSuperAdmin ? 1 : 0,
        now,
        devAccount.developer_code,
        target.id
      );
      if (target.user_id) {
        const nextRole = effectiveIsAdmin ? 'admin' : 'developer';
        db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(nextRole, now, target.user_id);
        db.prepare('UPDATE sessions SET role = ? WHERE user_id = ?').run(nextRole, target.user_id);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    logAuditEvent(db, {
      userId,
      actorIdentifier: devAccount.developer_code,
      eventType: effectiveIsAdmin ? 'team_admin_authorized' : 'team_admin_revoked',
      status: 'success',
      ...clientMeta,
      metadata: {
        targetMemberId: target.developer_code,
        isAdmin: effectiveIsAdmin,
        isSuperAdmin: nextIsSuperAdmin,
      },
    });

    const updated = db
      .prepare('SELECT d.*, t.name AS team_name FROM developer_accounts d LEFT JOIN developer_teams t ON t.id = d.team_id WHERE d.id = ?')
      .get(target.id);
    sendJson(res, 200, { member: formatTeamMemberRow(updated) });
    return true;
  }

  // POST /api/developer/admin/members/:id/qr/generate
  const qrGenMatch = pathname.match(/^\/api\/developer\/admin\/members\/([^/]+)\/qr\/generate$/);
  if (method === 'POST' && qrGenMatch) {
    const targetId = decodeURIComponent(qrGenMatch[1]);
    const target = db.prepare('SELECT * FROM developer_accounts WHERE id = ?').get(targetId);
    if (!target) {
      sendJson(res, 404, { error: 'Team member not found.' });
      return true;
    }
    if (target.account_status !== 'active' || target.team_status === 'Inactive') {
      sendJson(res, 400, { error: 'Cannot generate QR code for an inactive or suspended member.' });
      return true;
    }

    const body = await readJsonBody(req);
    const issued = await createQrInvitationForMember(
      db,
      req,
      devAccount,
      target,
      body.ttlMinutes,
      body.label
    );

    logAuditEvent(db, {
      userId,
      actorIdentifier: devAccount.developer_code,
      eventType: 'dev_qr_invitation_issued',
      status: 'success',
      ...clientMeta,
      metadata: {
        targetDeveloper: target.developer_code,
        invitationId: issued.invitation.id,
        expiresAt: issued.invitation.expiresAt,
      },
    });

    sendJson(res, 201, issued);
    return true;
  }

  // POST /api/developer/admin/members/:id/qr/regenerate
  const qrRegenMatch = pathname.match(/^\/api\/developer\/admin\/members\/([^/]+)\/qr\/regenerate$/);
  if (method === 'POST' && qrRegenMatch) {
    const targetId = decodeURIComponent(qrRegenMatch[1]);
    const target = db.prepare('SELECT * FROM developer_accounts WHERE id = ?').get(targetId);
    if (!target) {
      sendJson(res, 404, { error: 'Team member not found.' });
      return true;
    }
    if (target.account_status !== 'active' || target.team_status === 'Inactive') {
      sendJson(res, 400, { error: 'Cannot regenerate QR code for an inactive or suspended member.' });
      return true;
    }

    const body = await readJsonBody(req);
    const now = new Date().toISOString();
    const revokeRes = db
      .prepare('UPDATE developer_invitations SET revoked_at = ? WHERE developer_account_id = ? AND used_at IS NULL AND revoked_at IS NULL')
      .run(now, target.id);

    const issued = await createQrInvitationForMember(
      db,
      req,
      devAccount,
      target,
      body.ttlMinutes,
      body.label || 'Regenerated Single-Use QR'
    );

    logAuditEvent(db, {
      userId,
      actorIdentifier: devAccount.developer_code,
      eventType: 'dev_qr_invitation_regenerated',
      status: 'success',
      ...clientMeta,
      metadata: {
        targetDeveloper: target.developer_code,
        revokedPreviousCount: revokeRes.changes,
        invitationId: issued.invitation.id,
      },
    });

    sendJson(res, 201, {
      ...issued,
      revokedPreviousCount: revokeRes.changes,
    });
    return true;
  }

  return false;
}
