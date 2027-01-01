import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CAREER_TAXONOMY_SEED, CREDIBLE_RESOURCE_LIBRARY } from './careerTaxonomy.mjs';
import { getAllIndustryCategories } from './industryCareerCatalog.mjs';
import { generateOpaqueToken, hashPassword, hashToken } from './security.mjs';
import { ASSESSMENT_CATEGORIES, ASSESSMENT_DOMAINS } from './banks/categoriesAndDomains.mjs';
import { THEORY_QUESTIONS } from './banks/theoryQuestions.mjs';
import { APTITUDE_QUESTIONS } from './banks/aptitudeQuestions.mjs';
import { CODING_PROBLEMS } from './banks/codingProblems.mjs';
import { SEEDED_COMPANIES, SEEDED_OPPORTUNITY_PORTALS } from './connectCompanyCatalog.mjs';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const UPLOADS_DIR = path.resolve(process.cwd(), 'server', 'uploads');
const DB_PATH = process.env.MERIDIAN_DB_PATH
  ? path.resolve(process.env.MERIDIAN_DB_PATH)
  : path.join(DATA_DIR, 'meridian.db');

let dbInstance = null;

export function getUploadsDir() {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  return UPLOADS_DIR;
}

export function getDb() {
  if (dbInstance) return dbInstance;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  getUploadsDir();

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  createSchema(db);
  runMigrations(db);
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
      used_at TEXT,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      window_start INTEGER NOT NULL,
      blocked_until INTEGER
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
      email TEXT UNIQUE,
      full_name TEXT NOT NULL,
      avatar_url TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL,
      branch TEXT NOT NULL DEFAULT '',
      academic_year TEXT NOT NULL DEFAULT '',
      responsible_domain TEXT NOT NULL DEFAULT '',
      session_year TEXT NOT NULL DEFAULT '',
      reporting_senior TEXT NOT NULL DEFAULT 'None',
      working_grade TEXT NOT NULL DEFAULT 'B' CHECK(working_grade IN ('S', 'A', 'B', 'C', 'D')),
      team_status TEXT NOT NULL DEFAULT 'Active' CHECK(team_status IN ('Active', 'Onboarding', 'Inactive', 'On Leave')),
      team_id TEXT NOT NULL REFERENCES developer_teams(id),
      team_lead TEXT NOT NULL DEFAULT 'None',
      designation TEXT NOT NULL,
      is_admin INTEGER NOT NULL DEFAULT 0,
      is_super_admin INTEGER NOT NULL DEFAULT 0,
      is_founder INTEGER NOT NULL DEFAULT 0,
      privilege_label TEXT NOT NULL DEFAULT '',
      passcode_hash TEXT NOT NULL DEFAULT '',
      skills_json TEXT NOT NULL DEFAULT '[]',
      joining_date TEXT NOT NULL,
      contribution_history_json TEXT NOT NULL DEFAULT '[]',
      account_status TEXT NOT NULL DEFAULT 'active' CHECK(account_status IN ('active', 'suspended')),
      claimed_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT '',
      updated_by TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS developer_invitations (
      id TEXT PRIMARY KEY,
      developer_account_id TEXT NOT NULL REFERENCES developer_accounts(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      token_prefix TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL,
      single_use INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT,
      used_at TEXT,
      deactivated_at TEXT,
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

    CREATE TABLE IF NOT EXISTS assessment_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      section_type TEXT NOT NULL DEFAULT 'theory',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS assessment_domains (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL REFERENCES assessment_categories(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      roadmap_keywords_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS assessment_topics (
      id TEXT PRIMARY KEY,
      domain_id TEXT NOT NULL REFERENCES assessment_domains(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      UNIQUE(domain_id, name)
    );

    CREATE TABLE IF NOT EXISTS assessment_questions (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL REFERENCES assessment_categories(id) ON DELETE CASCADE,
      domain_id TEXT NOT NULL REFERENCES assessment_domains(id) ON DELETE CASCADE,
      topic_id TEXT NOT NULL REFERENCES assessment_topics(id) ON DELETE CASCADE,
      department TEXT NOT NULL,
      domain_name TEXT NOT NULL,
      topic_name TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK(difficulty IN ('Beginner', 'Intermediate', 'Advanced', 'Expert')),
      question_type TEXT NOT NULL CHECK(question_type IN ('single', 'multiple', 'numerical', 'scenario', 'application', 'interview', 'troubleshooting')),
      section_kind TEXT NOT NULL CHECK(section_kind IN ('theory', 'aptitude')),
      prompt TEXT NOT NULL,
      options_json TEXT NOT NULL DEFAULT '[]',
      correct_answer_json TEXT NOT NULL,
      explanation TEXT NOT NULL,
      source_provenance TEXT NOT NULL DEFAULT 'MERIDIAN Curated Engineering Bank',
      tags_json TEXT NOT NULL DEFAULT '[]',
      estimated_seconds INTEGER NOT NULL DEFAULT 60,
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coding_problems (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      topic TEXT NOT NULL,
      domain_id TEXT NOT NULL REFERENCES assessment_domains(id) ON DELETE CASCADE,
      department TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK(difficulty IN ('Beginner', 'Intermediate', 'Advanced', 'Expert')),
      problem_statement TEXT NOT NULL,
      constraints_json TEXT NOT NULL DEFAULT '[]',
      examples_json TEXT NOT NULL DEFAULT '[]',
      supported_languages_json TEXT NOT NULL DEFAULT '[]',
      starter_code_json TEXT NOT NULL DEFAULT '{}',
      harness_config_json TEXT NOT NULL DEFAULT '{}',
      expected_complexity TEXT NOT NULL DEFAULT '',
      tags_json TEXT NOT NULL DEFAULT '[]',
      time_limit_ms INTEGER NOT NULL DEFAULT 2000,
      memory_limit_mb INTEGER NOT NULL DEFAULT 128,
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coding_test_cases (
      id TEXT PRIMARY KEY,
      problem_id TEXT NOT NULL REFERENCES coding_problems(id) ON DELETE CASCADE,
      input_data TEXT NOT NULL,
      expected_output TEXT NOT NULL,
      is_hidden INTEGER NOT NULL DEFAULT 0,
      explanation TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS assessment_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      session_type TEXT NOT NULL CHECK(session_type IN ('theory', 'randomized', 'aptitude')),
      mode TEXT NOT NULL DEFAULT 'standard',
      title TEXT NOT NULL,
      config_json TEXT NOT NULL DEFAULT '{}',
      question_ids_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'submitted')),
      total_questions INTEGER NOT NULL DEFAULT 0,
      time_limit_seconds INTEGER NOT NULL DEFAULT 0,
      started_at TEXT NOT NULL,
      submitted_at TEXT,
      score_percent REAL NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      earned_points REAL NOT NULL DEFAULT 0,
      max_points REAL NOT NULL DEFAULT 0,
      time_spent_seconds INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS assessment_answers (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL REFERENCES assessment_sessions(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question_id TEXT NOT NULL REFERENCES assessment_questions(id) ON DELETE CASCADE,
      selected_answer_json TEXT,
      is_correct INTEGER,
      marked_for_review INTEGER NOT NULL DEFAULT 0,
      time_spent_seconds INTEGER NOT NULL DEFAULT 0,
      answered_at TEXT,
      UNIQUE(session_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS coding_submissions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      problem_id TEXT NOT NULL REFERENCES coding_problems(id) ON DELETE CASCADE,
      language TEXT NOT NULL,
      code TEXT NOT NULL,
      mode TEXT NOT NULL CHECK(mode IN ('run', 'submit')),
      status TEXT NOT NULL,
      passed_cases INTEGER NOT NULL DEFAULT 0,
      total_cases INTEGER NOT NULL DEFAULT 0,
      execution_time_ms INTEGER NOT NULL DEFAULT 0,
      memory_kb INTEGER NOT NULL DEFAULT 0,
      stdout_preview TEXT NOT NULL DEFAULT '',
      stderr_preview TEXT NOT NULL DEFAULT '',
      test_results_json TEXT NOT NULL DEFAULT '[]',
      submitted_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS assessment_results (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL UNIQUE REFERENCES assessment_sessions(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      session_type TEXT NOT NULL,
      score_percent REAL NOT NULL,
      correct_count INTEGER NOT NULL,
      total_questions INTEGER NOT NULL,
      topic_breakdown_json TEXT NOT NULL DEFAULT '[]',
      passed_cutoff INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_domain_coverage (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      domain_id TEXT NOT NULL REFERENCES assessment_domains(id) ON DELETE CASCADE,
      theory_attempts INTEGER NOT NULL DEFAULT 0,
      theory_correct INTEGER NOT NULL DEFAULT 0,
      theory_latest_score REAL,
      theory_best_score REAL,
      coding_attempts INTEGER NOT NULL DEFAULT 0,
      coding_solved INTEGER NOT NULL DEFAULT 0,
      coding_best_score REAL,
      highest_difficulty TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Not Started',
      last_assessed_at TEXT,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, domain_id)
    );

    CREATE TABLE IF NOT EXISTS user_performance_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      source_type TEXT NOT NULL CHECK(source_type IN ('theory', 'randomized', 'aptitude', 'coding')),
      source_id TEXT NOT NULL,
      domain_id TEXT,
      topic_name TEXT NOT NULL DEFAULT '',
      difficulty TEXT NOT NULL DEFAULT '',
      score_percent REAL NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      total_count INTEGER NOT NULL DEFAULT 0,
      time_spent_seconds INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_questions_domain ON assessment_questions(domain_id, difficulty, section_kind);
    CREATE INDEX IF NOT EXISTS idx_sessions_assess_user ON assessment_sessions(user_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_coding_sub_user ON coding_submissions(user_id, problem_id, submitted_at DESC);
    CREATE INDEX IF NOT EXISTS idx_perf_history_user ON user_performance_history(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS user_topic_mastery (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      topic_title TEXT NOT NULL,
      notes_read INTEGER NOT NULL DEFAULT 0,
      exercises_completed_json TEXT NOT NULL DEFAULT '[]',
      quiz_attempts INTEGER NOT NULL DEFAULT 0,
      best_quiz_score INTEGER NOT NULL DEFAULT 0,
      mastery_status TEXT NOT NULL DEFAULT 'not_started' CHECK(mastery_status IN ('not_started', 'in_progress', 'practiced', 'mastered')),
      revision_count INTEGER NOT NULL DEFAULT 0,
      next_revision_at TEXT,
      last_studied_at TEXT NOT NULL,
      UNIQUE(user_id, role_id, topic_id)
    );

    CREATE TABLE IF NOT EXISTS user_tool_progress (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_id TEXT NOT NULL,
      tool_name TEXT NOT NULL,
      exercises_done_json TEXT NOT NULL DEFAULT '[]',
      project_completed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, role_id, tool_name)
    );

    CREATE TABLE IF NOT EXISTS user_industry_project_progress (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      completed_steps_json TEXT NOT NULL DEFAULT '[]',
      deliverables_checked_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'not_started' CHECK(status IN ('not_started', 'in_progress', 'completed')),
      reflection_notes TEXT NOT NULL DEFAULT '',
      linked_user_project_id TEXT,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, role_id, project_id)
    );

    CREATE TABLE IF NOT EXISTS user_placement_readiness (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_id TEXT NOT NULL,
      practiced_questions_json TEXT NOT NULL DEFAULT '[]',
      case_study_completed INTEGER NOT NULL DEFAULT 0,
      case_study_notes TEXT NOT NULL DEFAULT '',
      tool_assessment_completed INTEGER NOT NULL DEFAULT 0,
      resume_keywords_checked_json TEXT NOT NULL DEFAULT '[]',
      project_pitch_notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, role_id)
    );

    CREATE TABLE IF NOT EXISTS youtube_resource_cache (
      cache_key TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      fetched_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_topic_mastery_user ON user_topic_mastery(user_id, role_id);

    -- ==================== MERIDIAN CONNECT INTELLIGENCE PLATFORM ====================
    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      secondary_categories_json TEXT NOT NULL DEFAULT '[]',
      is_startup INTEGER NOT NULL DEFAULT 0,
      founding_year INTEGER,
      funding_stage TEXT NOT NULL DEFAULT '',
      size_band TEXT NOT NULL DEFAULT '',
      domains_json TEXT NOT NULL DEFAULT '[]',
      specializations_json TEXT NOT NULL DEFAULT '[]',
      role_types_json TEXT NOT NULL DEFAULT '[]',
      experience_levels_json TEXT NOT NULL DEFAULT '[]',
      required_skills_json TEXT NOT NULL DEFAULT '[]',
      tech_stack_json TEXT NOT NULL DEFAULT '[]',
      location TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      work_modes_json TEXT NOT NULL DEFAULT '[]',
      website_url TEXT NOT NULL DEFAULT '',
      careers_url TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      products_focus TEXT NOT NULL DEFAULT '',
      hiring_signal_status TEXT NOT NULL DEFAULT 'careers_portal',
      verification_confidence TEXT NOT NULL DEFAULT 'public_record',
      public_leaders_json TEXT NOT NULL DEFAULT '[]',
      last_verified_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS company_sources (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      source_name TEXT NOT NULL,
      source_type TEXT NOT NULL,
      source_url TEXT NOT NULL,
      last_verified_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS opportunities (
      id TEXT PRIMARY KEY,
      company_id TEXT REFERENCES companies(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      company_name TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      role_type TEXT NOT NULL DEFAULT 'full_time',
      engineering_domain TEXT NOT NULL DEFAULT '',
      work_mode TEXT NOT NULL DEFAULT 'Hybrid',
      location TEXT NOT NULL DEFAULT '',
      experience_level TEXT NOT NULL DEFAULT '',
      required_skills_json TEXT NOT NULL DEFAULT '[]',
      eligibility_criteria_json TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL DEFAULT '',
      source_name TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'careers_link_only',
      is_stale INTEGER NOT NULL DEFAULT 0,
      last_verified_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_career_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      summary_json TEXT NOT NULL DEFAULT '{}',
      learning_progress_pct INTEGER NOT NULL DEFAULT 0,
      demonstrated_proficiency_pct INTEGER NOT NULL DEFAULT 0,
      career_timing_status TEXT NOT NULL DEFAULT 'developing_skills',
      preferred_work_modes_json TEXT NOT NULL DEFAULT '[]',
      preferred_locations_json TEXT NOT NULL DEFAULT '[]',
      preferred_company_categories_json TEXT NOT NULL DEFAULT '[]',
      target_role_types_json TEXT NOT NULL DEFAULT '[]',
      computed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS company_matches (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      compatibility_score INTEGER NOT NULL DEFAULT 0,
      learning_alignment_score INTEGER NOT NULL DEFAULT 0,
      demonstrated_fit_score INTEGER NOT NULL DEFAULT 0,
      project_relevance_score INTEGER NOT NULL DEFAULT 0,
      timing_status TEXT NOT NULL DEFAULT 'developing_skills',
      status TEXT NOT NULL DEFAULT 'matched' CHECK(status IN ('matched', 'saved', 'shortlisted', 'dismissed')),
      explanation_json TEXT NOT NULL DEFAULT '{}',
      matched_skills_json TEXT NOT NULL DEFAULT '[]',
      missing_skills_json TEXT NOT NULL DEFAULT '[]',
      eligibility_gaps_json TEXT NOT NULL DEFAULT '[]',
      recommended_modules_json TEXT NOT NULL DEFAULT '[]',
      suggested_project_json TEXT NOT NULL DEFAULT '{}',
      outreach_recommendation TEXT NOT NULL DEFAULT '',
      computed_at TEXT NOT NULL,
      UNIQUE(user_id, company_id)
    );

    CREATE TABLE IF NOT EXISTS skill_gaps (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      company_id TEXT REFERENCES companies(id) ON DELETE CASCADE,
      opportunity_id TEXT REFERENCES opportunities(id) ON DELETE CASCADE,
      skill_name TEXT NOT NULL,
      importance TEXT NOT NULL DEFAULT 'important',
      current_evidence_pct INTEGER NOT NULL DEFAULT 0,
      target_pct INTEGER NOT NULL DEFAULT 75,
      roadmap_role_id TEXT NOT NULL DEFAULT '',
      roadmap_module_title TEXT NOT NULL DEFAULT '',
      learning_resource_id TEXT NOT NULL DEFAULT '',
      estimated_hours INTEGER NOT NULL DEFAULT 8,
      practical_project_tip TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS outreach_drafts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
      opportunity_id TEXT REFERENCES opportunities(id) ON DELETE SET NULL,
      contact_id TEXT REFERENCES user_connections(id) ON DELETE SET NULL,
      outreach_mode TEXT NOT NULL DEFAULT 'recruiter',
      goal_type TEXT NOT NULL DEFAULT 'internship_inquiry',
      channel TEXT NOT NULL DEFAULT 'cold_email',
      tone TEXT NOT NULL DEFAULT 'professional',
      subject_line TEXT NOT NULL DEFAULT '',
      body_text TEXT NOT NULL DEFAULT '',
      recipient_name TEXT NOT NULL DEFAULT '',
      recipient_role TEXT NOT NULL DEFAULT '',
      recipient_email TEXT NOT NULL DEFAULT '',
      recipient_verified INTEGER NOT NULL DEFAULT 0,
      ai_reasoning_json TEXT NOT NULL DEFAULT '[]',
      evidence_used_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'approved', 'sent_confirmed')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS outreach_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      draft_id TEXT REFERENCES outreach_drafts(id) ON DELETE SET NULL,
      company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
      company_name TEXT NOT NULL DEFAULT '',
      contact_id TEXT REFERENCES user_connections(id) ON DELETE SET NULL,
      channel TEXT NOT NULL DEFAULT 'cold_email',
      recipient_name TEXT NOT NULL DEFAULT '',
      recipient_email TEXT NOT NULL DEFAULT '',
      subject_line TEXT NOT NULL DEFAULT '',
      body_snapshot TEXT NOT NULL DEFAULT '',
      user_confirmed_sent INTEGER NOT NULL DEFAULT 0,
      delivery_note TEXT NOT NULL DEFAULT '',
      response_status TEXT NOT NULL DEFAULT 'awaiting_reply' CHECK(response_status IN ('awaiting_reply', 'replied', 'interview', 'connected', 'no_response')),
      sent_at TEXT NOT NULL,
      replied_at TEXT,
      response_summary TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS follow_ups (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      outreach_history_id TEXT REFERENCES outreach_history(id) ON DELETE CASCADE,
      application_id TEXT,
      company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
      contact_id TEXT REFERENCES user_connections(id) ON DELETE SET NULL,
      recommended_date TEXT NOT NULL,
      scheduled_date TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'draft_ready', 'completed', 'dismissed')),
      priority TEXT NOT NULL DEFAULT 'medium',
      context_summary TEXT NOT NULL DEFAULT '',
      suggested_draft TEXT NOT NULL DEFAULT '',
      next_best_action TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS connect_applications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      company_id TEXT REFERENCES companies(id) ON DELETE SET NULL,
      opportunity_id TEXT REFERENCES opportunities(id) ON DELETE SET NULL,
      company_name TEXT NOT NULL,
      role_title TEXT NOT NULL,
      opportunity_type TEXT NOT NULL DEFAULT 'internship',
      source_type TEXT NOT NULL DEFAULT 'careers_portal',
      source_url TEXT NOT NULL DEFAULT '',
      last_verified_at TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Discovered' CHECK(status IN ('Discovered', 'Matched', 'Opportunity Found', 'Shortlisted', 'Outreach Drafted', 'Contacted', 'Replied', 'Interview', 'Selected', 'Rejected', 'Closed')),
      applied_date TEXT NOT NULL DEFAULT '',
      job_description TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      response_notes TEXT NOT NULL DEFAULT '',
      interview_stage TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS networking_activities (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      activity_type TEXT NOT NULL,
      entity_type TEXT NOT NULL DEFAULT '',
      entity_id TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_companies_cat ON companies(category, is_startup);
    CREATE INDEX IF NOT EXISTS idx_opps_company ON opportunities(company_id, verification_status);
    CREATE INDEX IF NOT EXISTS idx_matches_user ON company_matches(user_id, compatibility_score DESC);
    CREATE INDEX IF NOT EXISTS idx_outreach_hist_user ON outreach_history(user_id, sent_at DESC);
    CREATE INDEX IF NOT EXISTS idx_connect_apps_user ON connect_applications(user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_followups_user ON follow_ups(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_net_act_user ON networking_activities(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS user_activity_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL CHECK(category IN (
        'Coding Arena',
        'Practice Arena',
        'Learning Hub',
        'Career Roadmap',
        'Projects',
        'Certifications'
      )),
      event_type TEXT NOT NULL,
      title TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      dedupe_key TEXT NOT NULL,
      occurred_at TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      UNIQUE(user_id, dedupe_key)
    );

    CREATE TABLE IF NOT EXISTS user_certifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      issuer TEXT NOT NULL DEFAULT '',
      credential_url TEXT NOT NULL DEFAULT '',
      completed_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_activity_events_user_date ON user_activity_events(user_id, occurred_at DESC);
    CREATE INDEX IF NOT EXISTS idx_user_certs_user ON user_certifications(user_id, completed_at DESC);

    CREATE TABLE IF NOT EXISTS user_interview_resumes (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      file_name TEXT NOT NULL DEFAULT '',
      raw_text TEXT NOT NULL DEFAULT '',
      parsed_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS interview_studio_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      domain_id TEXT NOT NULL,
      domain_name TEXT NOT NULL,
      specialization_id TEXT NOT NULL DEFAULT '',
      specialization_name TEXT NOT NULL DEFAULT '',
      target_role TEXT NOT NULL DEFAULT '',
      experience_level TEXT NOT NULL DEFAULT 'Entry-Level',
      interview_mode TEXT NOT NULL,
      company_id TEXT NOT NULL DEFAULT '',
      company_name TEXT NOT NULL DEFAULT '',
      initial_difficulty TEXT NOT NULL DEFAULT 'Intermediate',
      current_difficulty TEXT NOT NULL DEFAULT 'Intermediate',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed')),
      voice_enabled INTEGER NOT NULL DEFAULT 0,
      turns_json TEXT NOT NULL DEFAULT '[]',
      practical_json TEXT NOT NULL DEFAULT '{}',
      whiteboard_json TEXT NOT NULL DEFAULT '{}',
      report_json TEXT NOT NULL DEFAULT '{}',
      evaluation_source TEXT NOT NULL DEFAULT 'meridian_rubric_engine',
      overall_score INTEGER NOT NULL DEFAULT 0,
      started_at TEXT NOT NULL,
      completed_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_interview_studio_user ON interview_studio_sessions(user_id, started_at DESC);
  `);
}

function runMigrations(db) {
  const cols = db.prepare('PRAGMA table_info(email_verifications)').all();
  if (!cols.some((col) => col.name === 'used_at')) {
    db.exec('ALTER TABLE email_verifications ADD COLUMN used_at TEXT;');
  }

  const connCols = db.prepare('PRAGMA table_info(user_connections)').all().map((c) => c.name);
  const addConnCol = (name, def) => {
    if (!connCols.includes(name)) {
      db.exec(`ALTER TABLE user_connections ADD COLUMN ${name} ${def};`);
    }
  };
  addConnCol('company_id', "TEXT DEFAULT ''");
  addConnCol('contact_type', "TEXT NOT NULL DEFAULT 'mentor'");
  addConnCol('linkedin_url', "TEXT NOT NULL DEFAULT ''");
  addConnCol('public_profile_url', "TEXT NOT NULL DEFAULT ''");
  addConnCol('email_verified_by_user', 'INTEGER NOT NULL DEFAULT 0');
  addConnCol('verified_email', "TEXT NOT NULL DEFAULT ''");
  addConnCol('source_attribution', "TEXT NOT NULL DEFAULT 'User Added'");
  addConnCol('last_verified_at', "TEXT NOT NULL DEFAULT ''");

  const devTableInfo = db.prepare('PRAGMA table_info(developer_accounts)').all();
  const emailCol = devTableInfo.find((c) => c.name === 'email');
  if (emailCol && emailCol.notnull === 1) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN;');
    try {
      db.exec(`
        CREATE TABLE developer_accounts_migrated (
          id TEXT PRIMARY KEY,
          user_id TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
          developer_code TEXT NOT NULL UNIQUE,
          email TEXT UNIQUE,
          full_name TEXT NOT NULL,
          avatar_url TEXT NOT NULL DEFAULT '',
          department TEXT NOT NULL,
          branch TEXT NOT NULL DEFAULT '',
          academic_year TEXT NOT NULL DEFAULT '',
          responsible_domain TEXT NOT NULL DEFAULT '',
          session_year TEXT NOT NULL DEFAULT '',
          reporting_senior TEXT NOT NULL DEFAULT 'None',
          working_grade TEXT NOT NULL DEFAULT 'B' CHECK(working_grade IN ('S', 'A', 'B', 'C', 'D')),
          team_status TEXT NOT NULL DEFAULT 'Active' CHECK(team_status IN ('Active', 'Onboarding', 'Inactive', 'On Leave')),
          team_id TEXT NOT NULL REFERENCES developer_teams(id),
          team_lead TEXT NOT NULL DEFAULT 'None',
          designation TEXT NOT NULL,
          is_admin INTEGER NOT NULL DEFAULT 0,
          is_super_admin INTEGER NOT NULL DEFAULT 0,
          is_founder INTEGER NOT NULL DEFAULT 0,
          passcode_hash TEXT NOT NULL DEFAULT '',
          skills_json TEXT NOT NULL DEFAULT '[]',
          joining_date TEXT NOT NULL,
          contribution_history_json TEXT NOT NULL DEFAULT '[]',
          account_status TEXT NOT NULL DEFAULT 'active' CHECK(account_status IN ('active', 'suspended')),
          claimed_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT '',
          updated_by TEXT NOT NULL DEFAULT ''
        );

        INSERT INTO developer_accounts_migrated (
          id, user_id, developer_code, email, full_name, avatar_url,
          department, branch, academic_year,
          responsible_domain, session_year, reporting_senior, working_grade, team_status,
          team_id, team_lead, designation, is_admin, is_super_admin, is_founder,
          passcode_hash, skills_json, joining_date, contribution_history_json,
          account_status, claimed_at, created_at, updated_at, updated_by
        )
        SELECT
          id, user_id, developer_code, email, full_name, avatar_url,
          department, branch, academic_year,
          branch, academic_year,
          CASE WHEN team_lead = '' THEN 'None' ELSE team_lead END,
          CASE WHEN is_admin = 1 THEN 'A' ELSE 'B' END,
          CASE WHEN account_status = 'active' THEN 'Active' ELSE 'Inactive' END,
          team_id, team_lead, designation, is_admin, 0, 0,
          passcode_hash, skills_json, joining_date, contribution_history_json,
          account_status,
          CASE WHEN user_id IS NOT NULL THEN created_at ELSE NULL END,
          created_at, created_at, 'SYSTEM_MIGRATION'
        FROM developer_accounts;

        DROP TABLE developer_accounts;
        ALTER TABLE developer_accounts_migrated RENAME TO developer_accounts;
      `);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  } else {
    const devCols = devTableInfo.map((c) => c.name);
    const addDevCol = (name, def) => {
      if (!devCols.includes(name)) {
        db.exec(`ALTER TABLE developer_accounts ADD COLUMN ${name} ${def};`);
      }
    };
    addDevCol('responsible_domain', "TEXT NOT NULL DEFAULT ''");
    addDevCol('session_year', "TEXT NOT NULL DEFAULT ''");
    addDevCol('reporting_senior', "TEXT NOT NULL DEFAULT 'None'");
    addDevCol('working_grade', "TEXT NOT NULL DEFAULT 'B'");
    addDevCol('team_status', "TEXT NOT NULL DEFAULT 'Active'");
    addDevCol('is_super_admin', 'INTEGER NOT NULL DEFAULT 0');
    addDevCol('is_founder', 'INTEGER NOT NULL DEFAULT 0');
    addDevCol('privilege_label', "TEXT NOT NULL DEFAULT ''");
    addDevCol('claimed_at', 'TEXT');
    addDevCol('updated_at', "TEXT NOT NULL DEFAULT ''");
    addDevCol('updated_by', "TEXT NOT NULL DEFAULT ''");
  }

  // Ensure a bootstrap Super Admin exists when none is set yet
  const superCnt = db.prepare('SELECT COUNT(*) AS cnt FROM developer_accounts WHERE is_super_admin = 1').get();
  if (superCnt.cnt === 0) {
    db.prepare("UPDATE developer_accounts SET is_super_admin = 1 WHERE developer_code IN ('MER-FOUNDER-001', 'MRD-DEV-002')").run();
  }

  // Remove deprecated seeded profiles (Rohan Kulkarni & Vikram Desai) and update leadership to Founder
  db.exec('BEGIN');
  try {
    db.prepare("DELETE FROM developer_tasks WHERE owner_name IN ('Rohan Kulkarni', 'Vikram Desai') OR assigned_developer_id IN ('dev-001', 'dev-003')").run();
    db.prepare("DELETE FROM developer_updates WHERE author_name IN ('Rohan Kulkarni', 'Vikram Desai')").run();
    db.prepare("DELETE FROM developer_accounts WHERE developer_code IN ('MRD-DEV-001', 'MRD-DEV-003') OR full_name IN ('Rohan Kulkarni', 'Vikram Desai')").run();
    db.prepare("DELETE FROM users WHERE id IN ('usr-dev-001', 'usr-dev-003') OR email IN ('rohan.kulkarni@meridian.dev', 'vikram.desai@meridian.dev')").run();
    db.prepare("UPDATE developer_teams SET lead_name = 'Founder', lead_developer_code = 'MER-FOUNDER-001' WHERE id = 'team-core-platform' OR lead_name LIKE '%Rohan Kulkarni%'").run();
    db.prepare("UPDATE developer_accounts SET team_lead = 'Founder' WHERE team_lead LIKE '%Rohan Kulkarni%'").run();
    db.prepare("UPDATE developer_accounts SET reporting_senior = 'Founder' WHERE reporting_senior LIKE '%Rohan Kulkarni%'").run();
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  // Ensure developer_invitations supports nullable expires_at and deactivated_at for reusable Developer Login QRs
  const invInfo = db.prepare('PRAGMA table_info(developer_invitations)').all();
  const invCols = invInfo.map((c) => c.name);
  const expCol = invInfo.find((c) => c.name === 'expires_at');
  if (expCol && expCol.notnull === 1) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN;');
    try {
      db.exec(`
        CREATE TABLE developer_invitations_migrated (
          id TEXT PRIMARY KEY,
          developer_account_id TEXT NOT NULL REFERENCES developer_accounts(id) ON DELETE CASCADE,
          token_hash TEXT NOT NULL UNIQUE,
          token_prefix TEXT NOT NULL,
          label TEXT NOT NULL DEFAULT '',
          created_by TEXT NOT NULL,
          single_use INTEGER NOT NULL DEFAULT 1,
          expires_at TEXT,
          used_at TEXT,
          deactivated_at TEXT,
          revoked_at TEXT,
          created_at TEXT NOT NULL
        );

        INSERT INTO developer_invitations_migrated (
          id, developer_account_id, token_hash, token_prefix, label, created_by,
          single_use, expires_at, used_at, deactivated_at, revoked_at, created_at
        )
        SELECT
          id, developer_account_id, token_hash, token_prefix, label, created_by,
          single_use, expires_at, used_at, NULL, revoked_at, created_at
        FROM developer_invitations;

        DROP TABLE developer_invitations;
        ALTER TABLE developer_invitations_migrated RENAME TO developer_invitations;
        CREATE INDEX IF NOT EXISTS idx_dev_invitations_dev ON developer_invitations(developer_account_id);
      `);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  } else if (!invCols.includes('deactivated_at')) {
    db.exec('ALTER TABLE developer_invitations ADD COLUMN deactivated_at TEXT;');
  }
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

  const mergedCategories = getAllIndustryCategories(CAREER_TAXONOMY_SEED);
  for (const cat of mergedCategories) {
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
      'Founder',
      'MER-FOUNDER-001',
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
    const seededDevs = [
      {
        userId: 'usr-dev-founder-001',
        devId: 'dev-founder-001',
        code: 'MER-FOUNDER-001',
        email: 'sahil.singh@meridian.dev',
        fullName: 'Sahil Singh',
        department: 'CINTEL',
        branch: 'AI/ML',
        academicYear: '2025–2029',
        teamId: 'team-core-platform',
        teamLead: 'None',
        designation: 'Founder',
        isAdmin: 1,
        isSuperAdmin: 1,
        isFounder: 1,
        workingGrade: 'S',
        passcode: 'MeridianFounder2027',
        skills: ['AI/ML', 'System Architecture', 'Auth & RBAC'],
        joiningDate: '10 January 2027',
        contributions: [],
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
        isSuperAdmin: 0,
        isFounder: 0,
        workingGrade: 'A',
        passcode: 'MRD-UIX-2026',
        skills: ['React 19', 'TypeScript', 'Three.js', 'Design Systems', 'Career Taxonomy'],
        joiningDate: '2025-09-02',
        contributions: [
          { date: '2026-12-19', summary: 'Upgraded MERIDIAN brand geometry and adaptive light/dark marks', module: 'Brand Identity' },
          { date: '2026-12-14', summary: 'Authored multi-discipline career taxonomy & search autocomplete', module: 'Career Engine' },
          { date: '2026-12-03', summary: 'Refined WebGL graduation launch timing and audio controls', module: 'Launch Studio' },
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
        department, branch, academic_year,
        responsible_domain, session_year, reporting_senior, working_grade, team_status,
        team_id, team_lead,
        designation, is_admin, is_super_admin, is_founder, passcode_hash, skills_json, joining_date,
        contribution_history_json, account_status, claimed_at, created_at, updated_at, updated_by
      ) VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, 'SYSTEM_SEED')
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
        d.branch,
        d.academicYear,
        d.teamLead,
        d.workingGrade || 'B',
        d.teamId,
        d.teamLead,
        d.designation,
        d.isAdmin,
        d.isSuperAdmin || 0,
        d.isFounder || 0,
        pwHash,
        JSON.stringify(d.skills),
        d.joiningDate,
        JSON.stringify(d.contributions),
        now,
        now,
        now
      );
    }

    // Seed developer tasks & team updates
    const insertTask = db.prepare(`
      INSERT INTO developer_tasks (id, task_key, team_id, assigned_developer_id, owner_name, title, status, priority, branch, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertTask.run('dt-2', 'MRD-502', 'team-intelligence-ui', 'dev-002', 'Ananya Subramanian', 'Deploy 8-discipline career taxonomy autocomplete & roadmap engine', 'In Review', 'P0', 'feat/dynamic-roadmap-engine', now, now);

    const insertUpdate = db.prepare(`
      INSERT INTO developer_updates (id, team_id, author_name, title, summary, category, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertUpdate.run(
      'du-2',
      'team-intelligence-ui',
      'Ananya Subramanian',
      'Multi-Discipline Career Catalogue Live',
      'Added 90+ specializations across CSE, AI/Data, Programming Languages, ECE, EEE, Mechanical, Civil, and Aerospace engineering.',
      'Release',
      now
    );

    const initialToken = generateOpaqueToken(24);
    db.prepare(`
      INSERT INTO developer_invitations (id, developer_account_id, token_hash, token_prefix, label, created_by, single_use, expires_at, created_at)
      VALUES (?, 'dev-founder-001', ?, ?, 'Initial Founder Login QR', 'SYSTEM_SEED', 0, NULL, ?)
    `).run('inv-seed-001', hashToken(initialToken), initialToken.slice(0, 8), now);

    const seedNotePath = path.join(DATA_DIR, 'seeded-dev-invite.txt');
    fs.writeFileSync(
      seedNotePath,
      `MERIDIAN Local Development Seed Notice (Do not commit to production)\n` +
        `Developer Code: MER-FOUNDER-001\n` +
        `Initial Reusable Login QR Token: ${initialToken}\n` +
        `Generate fresh QR tokens anytime with: node server/cli.mjs create-invite MER-FOUNDER-001\n`,
      { mode: 0o600 }
    );
  }

  seedPracticeArenaData(db, now);
  seedConnectData(db, now);
}

function seedConnectData(db, now) {
  const insCompany = db.prepare(`
    INSERT INTO companies (
      id, slug, name, category, secondary_categories_json, is_startup, founding_year,
      funding_stage, size_band, domains_json, specializations_json, role_types_json,
      experience_levels_json, required_skills_json, tech_stack_json, location, country,
      work_modes_json, website_url, careers_url, description, products_focus,
      hiring_signal_status, verification_confidence, public_leaders_json, last_verified_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      category = excluded.category,
      secondary_categories_json = excluded.secondary_categories_json,
      is_startup = excluded.is_startup,
      founding_year = excluded.founding_year,
      funding_stage = excluded.funding_stage,
      size_band = excluded.size_band,
      domains_json = excluded.domains_json,
      specializations_json = excluded.specializations_json,
      role_types_json = excluded.role_types_json,
      experience_levels_json = excluded.experience_levels_json,
      required_skills_json = excluded.required_skills_json,
      tech_stack_json = excluded.tech_stack_json,
      location = excluded.location,
      country = excluded.country,
      work_modes_json = excluded.work_modes_json,
      website_url = excluded.website_url,
      careers_url = excluded.careers_url,
      description = excluded.description,
      products_focus = excluded.products_focus,
      hiring_signal_status = excluded.hiring_signal_status,
      verification_confidence = excluded.verification_confidence,
      public_leaders_json = excluded.public_leaders_json,
      last_verified_at = excluded.last_verified_at
  `);

  const delSources = db.prepare('DELETE FROM company_sources WHERE company_id = ?');
  const insSource = db.prepare(`
    INSERT INTO company_sources (id, company_id, source_name, source_type, source_url, last_verified_at, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, 'active', '')
  `);

  for (const c of SEEDED_COMPANIES) {
    insCompany.run(
      c.id,
      c.slug,
      c.name,
      c.category,
      JSON.stringify(c.secondaryCategories || []),
      c.isStartup ? 1 : 0,
      c.foundingYear ?? null,
      c.fundingStage || 'Not disclosed',
      c.sizeBand || '',
      JSON.stringify(c.domains || []),
      JSON.stringify(c.specializations || []),
      JSON.stringify(c.roleTypes || []),
      JSON.stringify(c.experienceLevels || []),
      JSON.stringify(c.requiredSkills || []),
      JSON.stringify(c.techStack || []),
      c.location || '',
      c.country || '',
      JSON.stringify(c.workModes || []),
      c.websiteUrl || '',
      c.careersUrl || '',
      c.description || '',
      c.productsFocus || '',
      c.hiringSignalStatus || 'careers_portal',
      c.verificationConfidence || 'public_record',
      JSON.stringify(c.publicLeaders || []),
      c.lastVerifiedAt || now,
      now
    );

    delSources.run(c.id);
    (c.sources || []).forEach((src, idx) => {
      insSource.run(
        `${c.id}-src-${idx + 1}`,
        c.id,
        src.sourceName,
        src.sourceType,
        src.sourceUrl,
        c.lastVerifiedAt || now
      );
    });
  }

  const insOpp = db.prepare(`
    INSERT INTO opportunities (
      id, company_id, user_id, company_name, title, role_type, engineering_domain,
      work_mode, location, experience_level, required_skills_json, eligibility_criteria_json,
      description, source_name, source_url, verification_status, is_stale, last_verified_at, created_at
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      company_name = excluded.company_name,
      title = excluded.title,
      role_type = excluded.role_type,
      engineering_domain = excluded.engineering_domain,
      work_mode = excluded.work_mode,
      location = excluded.location,
      experience_level = excluded.experience_level,
      required_skills_json = excluded.required_skills_json,
      eligibility_criteria_json = excluded.eligibility_criteria_json,
      description = excluded.description,
      source_name = excluded.source_name,
      source_url = excluded.source_url,
      verification_status = excluded.verification_status,
      last_verified_at = excluded.last_verified_at
  `);

  const companyById = new Map(SEEDED_COMPANIES.map((c) => [c.id, c]));
  for (const opp of SEEDED_OPPORTUNITY_PORTALS) {
    const cmp = companyById.get(opp.companyId);
    insOpp.run(
      opp.id,
      opp.companyId,
      cmp?.name || '',
      opp.title,
      opp.roleType,
      opp.engineeringDomain,
      opp.workMode,
      opp.location,
      opp.experienceLevel,
      JSON.stringify(opp.requiredSkills || []),
      JSON.stringify(opp.eligibilityCriteria || []),
      opp.description,
      opp.sourceName,
      opp.sourceUrl,
      opp.verificationStatus,
      opp.lastVerifiedAt || now,
      now
    );
  }
}

function seedPracticeArenaData(db, now) {
  const insCat = db.prepare(`
    INSERT INTO assessment_categories (id, name, slug, description, section_type, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      slug = excluded.slug,
      description = excluded.description,
      section_type = excluded.section_type,
      sort_order = excluded.sort_order
  `);

  const insDom = db.prepare(`
    INSERT INTO assessment_domains (id, category_id, name, slug, description, roadmap_keywords_json, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      category_id = excluded.category_id,
      name = excluded.name,
      slug = excluded.slug,
      description = excluded.description,
      roadmap_keywords_json = excluded.roadmap_keywords_json,
      sort_order = excluded.sort_order
  `);

  const insTopic = db.prepare(`
    INSERT INTO assessment_topics (id, domain_id, name, slug, description, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(domain_id, name) DO UPDATE SET
      slug = excluded.slug,
      sort_order = excluded.sort_order
  `);

  const categoryById = {};
  for (const cat of ASSESSMENT_CATEGORIES) {
    categoryById[cat.id] = cat;
    insCat.run(cat.id, cat.name, cat.slug, cat.description, cat.sectionType, cat.sortOrder);
  }

  const topicIdMap = {};
  const domainById = {};
  for (const dom of ASSESSMENT_DOMAINS) {
    domainById[dom.id] = dom;
    insDom.run(
      dom.id,
      dom.categoryId,
      dom.name,
      dom.slug,
      dom.description,
      JSON.stringify(dom.roadmapKeywords || []),
      dom.sortOrder
    );
    dom.topics.forEach((topicName, idx) => {
      const slug = topicName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const tId = `top-${dom.slug}-${slug}`.slice(0, 64);
      insTopic.run(tId, dom.id, topicName, slug, `${topicName} assessments in ${dom.name}`, idx + 1);
      topicIdMap[`${dom.id}::${topicName}`] = tId;
    });
  }

  const insQuestion = db.prepare(`
    INSERT INTO assessment_questions (
      id, category_id, domain_id, topic_id, department, domain_name, topic_name,
      difficulty, question_type, section_kind, prompt, options_json, correct_answer_json,
      explanation, source_provenance, tags_json, estimated_seconds, is_active, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    ON CONFLICT(id) DO UPDATE SET
      category_id = excluded.category_id,
      domain_id = excluded.domain_id,
      topic_id = excluded.topic_id,
      department = excluded.department,
      domain_name = excluded.domain_name,
      topic_name = excluded.topic_name,
      difficulty = excluded.difficulty,
      question_type = excluded.question_type,
      section_kind = excluded.section_kind,
      prompt = excluded.prompt,
      options_json = excluded.options_json,
      correct_answer_json = excluded.correct_answer_json,
      explanation = excluded.explanation,
      tags_json = excluded.tags_json,
      updated_at = excluded.updated_at
  `);

  const upsertQuestionSet = (questions, sectionKind) => {
    for (const q of questions) {
      const cat = categoryById[q.categoryId];
      const dom = domainById[q.domainId];
      const topicId =
        topicIdMap[`${q.domainId}::${q.topicName}`] ||
        topicIdMap[`${q.domainId}::${dom?.topics?.[0]}`];
      if (!cat || !dom || !topicId) continue;
      insQuestion.run(
        q.id,
        q.categoryId,
        q.domainId,
        topicId,
        cat.name,
        dom.name,
        q.topicName,
        q.difficulty,
        q.questionType,
        sectionKind,
        q.prompt,
        JSON.stringify(q.options || []),
        JSON.stringify(q.correctAnswer),
        q.explanation,
        sectionKind === 'aptitude' ? 'MERIDIAN Placement & Aptitude Bank' : 'MERIDIAN Multidisciplinary Engineering Bank',
        JSON.stringify(q.tags || []),
        q.questionType === 'numerical' ? 90 : 60,
        now
      );
    }
  };

  upsertQuestionSet(THEORY_QUESTIONS, 'theory');
  upsertQuestionSet(APTITUDE_QUESTIONS, 'aptitude');

  const insCoding = db.prepare(`
    INSERT INTO coding_problems (
      id, title, slug, category, topic, domain_id, department, difficulty,
      problem_statement, constraints_json, examples_json, supported_languages_json,
      starter_code_json, harness_config_json, expected_complexity, tags_json,
      time_limit_ms, memory_limit_mb, is_active, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      category = excluded.category,
      topic = excluded.topic,
      domain_id = excluded.domain_id,
      department = excluded.department,
      difficulty = excluded.difficulty,
      problem_statement = excluded.problem_statement,
      constraints_json = excluded.constraints_json,
      examples_json = excluded.examples_json,
      supported_languages_json = excluded.supported_languages_json,
      starter_code_json = excluded.starter_code_json,
      harness_config_json = excluded.harness_config_json,
      expected_complexity = excluded.expected_complexity,
      tags_json = excluded.tags_json,
      time_limit_ms = excluded.time_limit_ms,
      memory_limit_mb = excluded.memory_limit_mb,
      updated_at = excluded.updated_at
  `);

  const delCases = db.prepare('DELETE FROM coding_test_cases WHERE problem_id = ?');
  const insCase = db.prepare(`
    INSERT INTO coding_test_cases (id, problem_id, input_data, expected_output, is_hidden, explanation, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const p of CODING_PROBLEMS) {
    insCoding.run(
      p.id,
      p.title,
      p.slug,
      p.category,
      p.topic,
      p.domainId,
      p.department,
      p.difficulty,
      p.problemStatement,
      JSON.stringify(p.constraints || []),
      JSON.stringify(p.examples || []),
      JSON.stringify(p.supportedLanguages || []),
      JSON.stringify(p.starterCode || {}),
      JSON.stringify(p.harnessConfig || {}),
      p.expectedComplexity || '',
      JSON.stringify(p.tags || []),
      p.timeLimitMs || 2000,
      p.memoryLimitMb || 128,
      now
    );
    delCases.run(p.id);
    p.testCases.forEach((tc, idx) => {
      insCase.run(
        `${p.id}-tc-${idx + 1}`,
        p.id,
        tc.input,
        tc.expectedOutput,
        tc.isHidden ? 1 : 0,
        tc.explanation || '',
        idx + 1
      );
    });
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
