import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CAREER_TAXONOMY_SEED, CREDIBLE_RESOURCE_LIBRARY } from './careerTaxonomy.mjs';
import { generateOpaqueToken, hashPassword, hashToken } from './security.mjs';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const UPLOADS_DIR = path.resolve(process.cwd(), 'server', 'uploads');
const DB_PATH = path.join(DATA_DIR, 'meridian.db');

let dbInstance = null;

export function getUploadsDir() {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  return UPLOADS_DIR;
}

export function getDb() {
  if (dbInstance) return dbInstance;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  getUploadsDir();

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  createSchema(db);
  seedSystemData(db);

  dbInstance = db;
  return dbInstance;
}

function createSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'developer', 'admin')),
      is_srm_verified INTEGER NOT NULL DEFAULT 0,
      email_verified INTEGER NOT NULL DEFAULT 0,
      account_status TEXT NOT NULL DEFAULT 'active' CHECK(account_status IN ('active', 'pending', 'suspended')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_login_at TEXT
    );

    CREATE TABLE IF NOT EXISTS email_verifications (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      purpose TEXT NOT NULL CHECK(purpose IN ('register', 'reset_password')),
      expires_at TEXT NOT NULL,
      verified_at TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      ip_address TEXT,
      user_agent TEXT
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL DEFAULT '',
      mobile_number TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      headline TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      availability TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      career_interests_json TEXT NOT NULL DEFAULT '{}',
      passport_slug TEXT NOT NULL DEFAULT '',
      visibility_settings_json TEXT NOT NULL DEFAULT '{"showAvailability":true,"showScores":true}',
      profile_completed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS academic_information (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      education_level TEXT NOT NULL DEFAULT '',
      degree TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL DEFAULT '',
      branch TEXT NOT NULL DEFAULT '',
      current_year TEXT NOT NULL DEFAULT '',
      institution_name TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      theme TEXT NOT NULL DEFAULT 'light' CHECK(theme IN ('light', 'dark')),
      audio_enabled INTEGER NOT NULL DEFAULT 0,
      reduced_motion_override INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS developer_teams (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      lead_name TEXT NOT NULL,
      lead_developer_code TEXT NOT NULL,
      focus_area TEXT NOT NULL,
      responsibilities_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS developer_accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
      developer_code TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      avatar_url TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL,
      branch TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      team_id TEXT NOT NULL REFERENCES developer_teams(id),
      team_lead TEXT NOT NULL,
      designation TEXT NOT NULL,
      is_admin INTEGER NOT NULL DEFAULT 0,
      passcode_hash TEXT NOT NULL,
      skills_json TEXT NOT NULL DEFAULT '[]',
      joining_date TEXT NOT NULL,
      contribution_history_json TEXT NOT NULL DEFAULT '[]',
      account_status TEXT NOT NULL DEFAULT 'active' CHECK(account_status IN ('active', 'suspended')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS developer_invitations (
      id TEXT PRIMARY KEY,
      developer_account_id TEXT NOT NULL REFERENCES developer_accounts(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      token_prefix TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL,
      single_use INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      revoked_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS developer_tasks (
      id TEXT PRIMARY KEY,
      task_key TEXT NOT NULL UNIQUE,
      team_id TEXT NOT NULL REFERENCES developer_teams(id),
      assigned_developer_id TEXT REFERENCES developer_accounts(id) ON DELETE SET NULL,
      owner_name TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('In Progress', 'In Review', 'Shipped', 'Blocked')),
      priority TEXT NOT NULL CHECK(priority IN ('P0', 'P1', 'P2')),
      branch TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS developer_updates (
      id TEXT PRIMARY KEY,
      team_id TEXT NOT NULL REFERENCES developer_teams(id),
      author_name TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      category TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS career_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS career_specializations (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL REFERENCES career_categories(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      aliases_json TEXT NOT NULL DEFAULT '[]',
      core_skills_json TEXT NOT NULL DEFAULT '[]',
      target_roles_json TEXT NOT NULL DEFAULT '[]',
      summary TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS learning_resources (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      provider_or_author TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      url TEXT NOT NULL,
      domains_json TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS career_roadmaps (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      specialization_id TEXT NOT NULL REFERENCES career_specializations(id),
      title TEXT NOT NULL,
      category_name TEXT NOT NULL,
      target_role TEXT NOT NULL,
      experience_level TEXT NOT NULL,
      existing_skills_json TEXT NOT NULL DEFAULT '[]',
      academic_stage TEXT NOT NULL DEFAULT '',
      weekly_hours INTEGER NOT NULL DEFAULT 10,
      target_timeline TEXT NOT NULL DEFAULT '',
      skill_gaps_json TEXT NOT NULL DEFAULT '[]',
      is_primary INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roadmap_stages (
      id TEXT PRIMARY KEY,
      roadmap_id TEXT NOT NULL REFERENCES career_roadmaps(id) ON DELETE CASCADE,
      stage_order INTEGER NOT NULL,
      stage_name TEXT NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS roadmap_milestones (
      id TEXT PRIMARY KEY,
      roadmap_id TEXT NOT NULL REFERENCES career_roadmaps(id) ON DELETE CASCADE,
      stage_id TEXT NOT NULL REFERENCES roadmap_stages(id) ON DELETE CASCADE,
      stage_order INTEGER NOT NULL,
      stage_name TEXT NOT NULL,
      title TEXT NOT NULL,
      skill_name TEXT NOT NULL,
      learning_objectives_json TEXT NOT NULL DEFAULT '[]',
      prerequisites_json TEXT NOT NULL DEFAULT '[]',
      resources_json TEXT NOT NULL DEFAULT '[]',
      practical_exercises_json TEXT NOT NULL DEFAULT '[]',
      project_recommendations_json TEXT NOT NULL DEFAULT '[]',
      estimated_hours INTEGER NOT NULL DEFAULT 8,
      completion_criteria TEXT NOT NULL DEFAULT '',
      assessments_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS user_roadmap_progress (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      roadmap_id TEXT NOT NULL REFERENCES career_roadmaps(id) ON DELETE CASCADE,
      milestone_id TEXT NOT NULL REFERENCES roadmap_milestones(id) ON DELETE CASCADE,
      completed INTEGER NOT NULL DEFAULT 0,
      hours_logged INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      completed_at TEXT,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, milestone_id)
    );

    CREATE TABLE IF NOT EXISTS user_skills (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      domain TEXT NOT NULL,
      current_score INTEGER NOT NULL DEFAULT 0,
      target_score INTEGER NOT NULL DEFAULT 85,
      delta INTEGER NOT NULL DEFAULT 0,
      recommendation TEXT NOT NULL DEFAULT '',
      last_assessed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_projects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      status TEXT NOT NULL,
      readiness INTEGER NOT NULL DEFAULT 50,
      repo_url TEXT NOT NULL DEFAULT '',
      stack_json TEXT NOT NULL DEFAULT '[]',
      architecture_nodes_json TEXT NOT NULL DEFAULT '[]',
      featured_in_passport INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_placements (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      location TEXT NOT NULL,
      fit_score INTEGER NOT NULL DEFAULT 75,
      stage TEXT NOT NULL DEFAULT 'Saved',
      deadline TEXT NOT NULL DEFAULT '',
      compensation_band TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_interviews (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      mode TEXT NOT NULL,
      duration TEXT NOT NULL,
      overall_score INTEGER NOT NULL,
      clarity INTEGER NOT NULL,
      structure INTEGER NOT NULL,
      depth INTEGER NOT NULL,
      summary_note TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_practice_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL,
      category TEXT NOT NULL,
      is_correct INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_learning_items (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      resource_id TEXT NOT NULL REFERENCES learning_resources(id) ON DELETE CASCADE,
      progress INTEGER NOT NULL DEFAULT 0,
      saved INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, resource_id)
    );

    CREATE TABLE IF NOT EXISTS user_connections (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      contact_name TEXT NOT NULL,
      role TEXT NOT NULL,
      organization TEXT NOT NULL,
      shared_context TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Draft Ready',
      outreach_note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_events (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      actor_identifier TEXT NOT NULL,
      event_type TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('success', 'failure')),
      ip_address TEXT,
      user_agent TEXT,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_email_verifications_email ON email_verifications(email, purpose);
    CREATE INDEX IF NOT EXISTS idx_roadmaps_user ON career_roadmaps(user_id);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_events(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_dev_invitations_dev ON developer_invitations(developer_account_id);
  `);
}

function seedSystemData(db) {
  const now = new Date().toISOString();

  // Seed Career Categories & Specializations (idempotent upsert)
  const insertCat = db.prepare(`
    INSERT INTO career_categories (id, name, slug, description, sort_order)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      slug = excluded.slug,
      description = excluded.description,
      sort_order = excluded.sort_order
  `);

  const insertSpec = db.prepare(`
    INSERT INTO career_specializations (id, category_id, name, aliases_json, core_skills_json, target_roles_json, summary)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      category_id = excluded.category_id,
      name = excluded.name,
      aliases_json = excluded.aliases_json,
      core_skills_json = excluded.core_skills_json,
      target_roles_json = excluded.target_roles_json,
      summary = excluded.summary
  `);

  for (const cat of CAREER_TAXONOMY_SEED) {
    insertCat.run(cat.id, cat.name, cat.slug, cat.description, cat.sortOrder);
    for (const sp of cat.specializations) {
      insertSpec.run(
        sp.id,
        cat.id,
        sp.name,
        JSON.stringify(sp.aliases),
        JSON.stringify(sp.coreSkills),
        JSON.stringify(sp.targetRoles),
        sp.summary
      );
    }
  }

  // Seed Credible Learning Resources
  const insertRes = db.prepare(`
    INSERT INTO learning_resources (id, title, provider_or_author, resource_type, url, domains_json, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      provider_or_author = excluded.provider_or_author,
      resource_type = excluded.resource_type,
      url = excluded.url,
      domains_json = excluded.domains_json,
      description = excluded.description
  `);
  for (const r of CREDIBLE_RESOURCE_LIBRARY) {
    insertRes.run(
      r.id,
      r.title,
      r.providerOrSource,
      r.resourceType,
      r.url,
      JSON.stringify(r.domains),
      r.description
    );
  }

  // Seed MERIDIAN Administration-Created Developer Teams & Accounts (only if empty)
  const devCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM developer_accounts').get();
  if (devCountRow.cnt === 0) {
    const insertTeam = db.prepare(`
      INSERT INTO developer_teams (id, name, description, lead_name, lead_developer_code, focus_area, responsibilities_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertTeam.run(
      'team-core-platform',
      'MERIDIAN Core Platform & Security',
      'Owns authentication, role-based access control, database persistence, and developer portal infrastructure.',
      'Rohan Kulkarni',
      'MRD-DEV-001',
      'Backend Architecture & Identity',
      JSON.stringify([
        'Maintain zero-trust authentication & session integrity',
        'Administer developer QR invitation lifecycle and audit telemetry',
        'Optimize SQLite/API query reliability and roadmap persistence',
      ]),
      now
    );

    insertTeam.run(
      'team-intelligence-ui',
      'MERIDIAN Intelligence & Experience',
      'Owns career taxonomy matching, orbital progression visualizations, WebGL launch choreography, and accessibility.',
      'Ananya Subramanian',
      'MRD-DEV-002',
      'Frontend Systems & Career Engine',
      JSON.stringify([
        'Maintain extensible career taxonomy & intelligent search ranking',
        'Deliver high-contrast light/dark design system precision',
        'Ensure WCAG accessibility and responsive motion choreography',
      ]),
      now
    );

    // Create linked developer user records + administrator-maintained developer profiles
    // Note: Default seeded passcodes are only for local verification; admins rotate/issue QR invites.
    const seededDevs = [
      {
        userId: 'usr-dev-001',
        devId: 'dev-001',
        code: 'MRD-DEV-001',
        email: 'rohan.kulkarni@meridian.dev',
        fullName: 'Rohan Kulkarni',
        department: 'Computer Science and Engineering',
        branch: 'Distributed Systems & Security',
        academicYear: '4th Year (B.Tech)',
        teamId: 'team-core-platform',
        teamLead: 'Rohan Kulkarni (Lead)',
        designation: 'Platform Lead & Security Architect',
        isAdmin: 1,
        passcode: 'MRD-SEC-2026',
        skills: ['Node.js', 'SQLite', 'Applied Cryptography', 'Auth & RBAC', 'TypeScript'],
        joiningDate: '2025-08-14',
        contributions: [
          { date: '2026-12-18', summary: 'Implemented single-use QR invitation verification & audit trail', module: 'Auth & Security' },
          { date: '2026-12-11', summary: 'Built scrypt password hashing and signed HTTP-only sessions', module: 'Identity Core' },
          { date: '2026-11-29', summary: 'Designed database schema for multi-roadmap user persistence', module: 'Data Layer' },
        ],
      },
      {
        userId: 'usr-dev-002',
        devId: 'dev-002',
        code: 'MRD-DEV-002',
        email: 'ananya.subramanian@meridian.dev',
        fullName: 'Ananya Subramanian',
        department: 'Computer Science and Engineering',
        branch: 'Artificial Intelligence & Human-Computer Interaction',
        academicYear: '4th Year (B.Tech)',
        teamId: 'team-intelligence-ui',
        teamLead: 'Ananya Subramanian (Lead)',
        designation: 'Experience & Roadmap Systems Lead',
        isAdmin: 1,
        passcode: 'MRD-UIX-2026',
        skills: ['React 19', 'TypeScript', 'Three.js', 'Design Systems', 'Career Taxonomy'],
        joiningDate: '2025-09-02',
        contributions: [
          { date: '2026-12-19', summary: 'Upgraded MERIDIAN brand geometry and adaptive light/dark marks', module: 'Brand Identity' },
          { date: '2026-12-14', summary: 'Authored multi-discipline career taxonomy & search autocomplete', module: 'Career Engine' },
          { date: '2026-12-03', summary: 'Refined WebGL graduation launch timing and audio controls', module: 'Launch Studio' },
        ],
      },
      {
        userId: 'usr-dev-003',
        devId: 'dev-003',
        code: 'MRD-DEV-003',
        email: 'vikram.desai@meridian.dev',
        fullName: 'Vikram Desai',
        department: 'Electronics and Communication Engineering',
        branch: 'Embedded Systems & Edge Telemetry',
        academicYear: '3rd Year (B.Tech)',
        teamId: 'team-core-platform',
        teamLead: 'Rohan Kulkarni',
        designation: 'Systems & Telemetry Contributor',
        isAdmin: 0,
        passcode: 'MRD-SYS-2026',
        skills: ['C++', 'Embedded Linux', 'Python', 'API Testing', 'Observability'],
        joiningDate: '2026-01-19',
        contributions: [
          { date: '2026-12-16', summary: 'Added ECE, EEE, Mechanical, Civil, and Aerospace taxonomy benchmarks', module: 'Engineering Catalogue' },
          { date: '2026-12-08', summary: 'Verified OTP expiry enforcement and replay attack protections', module: 'Security QA' },
        ],
      },
    ];

    const insertUser = db.prepare(`
      INSERT INTO users (id, email, password_hash, role, is_srm_verified, email_verified, account_status, created_at, updated_at)
      VALUES (?, ?, ?, ?, 1, 1, 'active', ?, ?)
    `);
    const insertProfile = db.prepare(`
      INSERT INTO user_profiles (user_id, full_name, headline, location, availability, passport_slug, profile_completed, updated_at)
      VALUES (?, ?, ?, 'SRM Campus · MERIDIAN Core', 'Core Developer', ?, 1, ?)
    `);
    const insertPrefs = db.prepare(`
      INSERT INTO user_preferences (user_id, theme, audio_enabled, reduced_motion_override, updated_at)
      VALUES (?, 'light', 0, 0, ?)
    `);
    const insertDev = db.prepare(`
      INSERT INTO developer_accounts (
        id, user_id, developer_code, email, full_name, avatar_url,
        department, branch, academic_year, team_id, team_lead,
        designation, is_admin, passcode_hash, skills_json, joining_date,
        contribution_history_json, account_status, created_at
      ) VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
    `);

    for (const d of seededDevs) {
      const pwHash = hashPassword(d.passcode);
      insertUser.run(d.userId, d.email, pwHash, d.isAdmin ? 'admin' : 'developer', now, now);
      insertProfile.run(d.userId, d.fullName, `${d.designation} · MERIDIAN`, `meridian.app/dev/${d.code.toLowerCase()}`, now);
      insertPrefs.run(d.userId, now);
      insertDev.run(
        d.devId,
        d.userId,
        d.code,
        d.email,
        d.fullName,
        d.department,
        d.branch,
        d.academicYear,
        d.teamId,
        d.teamLead,
        d.designation,
        d.isAdmin,
        pwHash,
        JSON.stringify(d.skills),
        d.joiningDate,
        JSON.stringify(d.contributions),
        now
      );
    }

    // Seed developer tasks & team updates
    const insertTask = db.prepare(`
      INSERT INTO developer_tasks (id, task_key, team_id, assigned_developer_id, owner_name, title, status, priority, branch, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertTask.run('dt-1', 'MRD-501', 'team-core-platform', 'dev-001', 'Rohan Kulkarni', 'Enforce single-use QR token replay protection & audit events', 'Shipped', 'P0', 'sec/qr-invitation-auth', now, now);
    insertTask.run('dt-2', 'MRD-502', 'team-intelligence-ui', 'dev-002', 'Ananya Subramanian', 'Deploy 8-discipline career taxonomy autocomplete & roadmap engine', 'In Review', 'P0', 'feat/dynamic-roadmap-engine', now, now);
    insertTask.run('dt-3', 'MRD-503', 'team-core-platform', 'dev-003', 'Vikram Desai', 'Verify SRM institutional domain rules & OTP rate limiting', 'In Progress', 'P1', 'chore/srm-domain-guard', now, now);

    const insertUpdate = db.prepare(`
      INSERT INTO developer_updates (id, team_id, author_name, title, summary, category, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertUpdate.run(
      'du-1',
      'team-core-platform',
      'Rohan Kulkarni',
      'Developer QR Security Policy v2 Active',
      'All developer QR invitations now default to 15-minute single-use opaque tokens paired with secondary developer passcode verification.',
      'Security',
      now
    );
    insertUpdate.run(
      'du-2',
      'team-intelligence-ui',
      'Ananya Subramanian',
      'Multi-Discipline Career Catalogue Live',
      'Added 90+ specializations across CSE, AI/Data, Programming Languages, ECE, EEE, Mechanical, Civil, and Aerospace engineering.',
      'Release',
      now
    );

    // Issue one fresh 60-minute demo QR invitation for MRD-DEV-001 (hashed in DB, raw logged once on initial seed)
    const initialToken = generateOpaqueToken(24);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    db.prepare(`
      INSERT INTO developer_invitations (id, developer_account_id, token_hash, token_prefix, label, created_by, single_use, expires_at, created_at)
      VALUES (?, 'dev-001', ?, ?, 'Initial Admin Verification Invite', 'SYSTEM_SEED', 1, ?, ?)
    `).run('inv-seed-001', hashToken(initialToken), initialToken.slice(0, 8), expiresAt, now);

    const seedNotePath = path.join(DATA_DIR, 'seeded-dev-invite.txt');
    fs.writeFileSync(
      seedNotePath,
      `MERIDIAN Local Development Seed Notice (Do not commit to production)\n` +
        `Developer Code: MRD-DEV-001\n` +
        `Passcode: MRD-SEC-2026\n` +
        `Initial Single-Use QR Token: ${initialToken}\n` +
        `Generate fresh QR tokens anytime with: node server/cli.mjs create-invite MRD-DEV-001\n`,
      { mode: 0o600 }
    );
  }
}

export function logAuditEvent(db, { userId = null, actorIdentifier, eventType, status, ipAddress = '', userAgent = '', metadata = {} }) {
  try {
    db.prepare(`
      INSERT INTO audit_events (id, user_id, actor_identifier, event_type, status, ip_address, user_agent, metadata_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      `aud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      userId,
      String(actorIdentifier || 'anonymous'),
      eventType,
      status,
      ipAddress,
      userAgent,
      JSON.stringify(metadata),
      new Date().toISOString()
    );
  } catch {
    // Non-fatal audit logging failure should not crash request
  }
}
