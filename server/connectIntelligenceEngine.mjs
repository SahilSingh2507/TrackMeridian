import crypto from 'node:crypto';
import { INDUSTRY_ROLE_PROFILES } from './industryCareerCatalog.mjs';
import { resolveRoleProfile } from './industryRoadmapRouter.mjs';

function safeJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

const SKILL_ALIASES = {
  'ml': 'machine learning',
  'ai': 'artificial intelligence',
  'dl': 'deep learning',
  'dsa': 'data structures & algorithms',
  'algorithms': 'data structures & algorithms',
  'data structures': 'data structures & algorithms',
  'js': 'javascript',
  'ts': 'typescript',
  'dbms': 'sql',
  'database': 'sql',
  'databases': 'sql',
  'postgresql': 'sql',
  'mysql': 'sql',
  'staad': 'staad.pro',
  'staad pro': 'staad.pro',
  'bim': 'bim / revit',
  'revit': 'bim / revit',
  'rcc': 'rcc design',
  'cad': 'cad (catia / solidworks)',
  'catia': 'cad (catia / solidworks)',
  'solidworks': 'cad (catia / solidworks)',
  'ansys': 'fea / ansys',
  'fea': 'fea / ansys',
  'cfd': 'cfd / thermal',
  'systemverilog': 'verilog / systemverilog',
  'verilog': 'verilog / systemverilog',
  'sta': 'static timing analysis',
  'aspen': 'aspen plus / hysys',
  'hysys': 'aspen plus / hysys',
  'aspen plus': 'aspen plus / hysys',
  'aspen hysys': 'aspen plus / hysys',
  'p&id': 'p&id & hazop safety',
  'hazop': 'p&id & hazop safety',
  'etap': 'etap / pss-e',
  'pss-e': 'etap / pss-e',
  'embedded': 'embedded c',
  'rtos': 'rtos / embedded',
  'freertos': 'rtos / embedded',
  'llm': 'llm systems',
  'llms': 'llm systems',
  'rag': 'llm systems',
};

export function normalizeSkillName(name) {
  const raw = String(name || '').trim().toLowerCase();
  if (!raw) return '';
  if (SKILL_ALIASES[raw]) return SKILL_ALIASES[raw];
  return raw;
}

function skillMatches(reqSkill, candidateSkill) {
  const a = normalizeSkillName(reqSkill);
  const b = normalizeSkillName(candidateSkill);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 3 && b.length >= 3 && (a.includes(b) || b.includes(a))) return true;
  const aTokens = a.split(/[^a-z0-9+#]+/).filter((t) => t.length >= 2);
  const bTokens = b.split(/[^a-z0-9+#]+/).filter((t) => t.length >= 2);
  const overlap = aTokens.filter((t) => bTokens.includes(t));
  return overlap.length > 0 && overlap.length >= Math.min(aTokens.length, bTokens.length);
}

function inferUserDomains({ academic, roadmaps, interests, skills, projects, domainCoverage }) {
  const text = [
    academic?.department || '',
    academic?.branch || '',
    ...roadmaps.map((r) => `${r.categoryName} ${r.title} ${r.targetRole}`),
    ...(interests.domains || []),
    ...(interests.targetRoles || []),
    ...skills.map((s) => `${s.name} ${s.domain}`),
    ...projects.map((p) => `${p.name} ${p.tagline} ${(p.stack || []).map((s) => s.name).join(' ')}`),
    ...domainCoverage.filter((d) => d.status !== 'Not Started').map((d) => d.domain_name || ''),
  ]
    .join(' ')
    .toLowerCase();

  const detected = [];
  const rules = [
    { domain: 'AI & Machine Learning', rx: /\b(ai|ml|machine learning|deep learning|pytorch|tensorflow|nlp|llm|rag|computer vision|data science)\b/ },
    { domain: 'Computer Science & Software', rx: /\b(software|sde|swe|backend|frontend|full stack|react|typescript|node\.?js|java|dsa|data structures|operating system|algorithms)\b/ },
    { domain: 'Data & Cloud Engineering', rx: /\b(sql|data engineering|cloud|aws|azure|gcp|docker|kubernetes|spark|etl|devops)\b/ },
    { domain: 'Electronics & VLSI (ECE)', rx: /\b(vlsi|verilog|systemverilog|rtl|asic|fpga|cmos|ece|electronics|static timing|semiconductor|analog)\b/ },
    { domain: 'Embedded & IoT Systems', rx: /\b(embedded|rtos|freertos|firmware|microcontroller|iot|arm|stm32|can bus|risc-v)\b/ },
    { domain: 'Electrical & Power Systems (EEE)', rx: /\b(electrical|eee|power systems|power electronics|switchgear|etap|smart grid|substation|motor|bms|battery)\b/ },
    { domain: 'Mechanical & Automotive', rx: /\b(mechanical|cad|solidworks|catia|ansys|fea|thermodynamics|fluid mechanics|automotive|gd&t|dfm|thermal|manufacturing|cnc)\b/ },
    { domain: 'Civil & Infrastructure', rx: /\b(civil|structural|staad|etabs|rcc|geotech|concrete|revit|bim|surveying|highway|bridge|construction)\b/ },
    { domain: 'Aerospace & Defense', rx: /\b(aerospace|aviation|aerodynamics|propulsion|flight mechanics|orbital|cfd|avionics|satellite|rocket|nastran)\b/ },
    { domain: 'Chemical & Process', rx: /\b(chemical|process engineer|aspen|hysys|distillation|reaction engineering|p&id|hazop|mass balance|refining)\b/ },
  ];

  for (const r of rules) {
    if (r.rx.test(text)) detected.push(r.domain);
  }
  if (detected.length === 0) {
    detected.push('Computer Science & Software');
  }
  return detected;
}

export function buildUserCareerProfile(db, userId) {
  const user = db.prepare('SELECT id, email, is_srm_verified FROM users WHERE id = ?').get(userId);
  const profileRow = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(userId);
  const academicRow = db.prepare('SELECT * FROM academic_information WHERE user_id = ?').get(userId);
  const prefsRow = db.prepare('SELECT * FROM user_career_profiles WHERE user_id = ?').get(userId);

  const roadmapsRaw = db
    .prepare('SELECT * FROM career_roadmaps WHERE user_id = ? ORDER BY is_primary DESC, created_at DESC')
    .all(userId);

  const roadmaps = roadmapsRaw.map((r) => {
    const milestones = db
      .prepare(`
        SELECT rm.id, rm.title, rm.skill_name, rm.stage_name, rm.estimated_hours,
               COALESCE(urp.completed, 0) AS completed, COALESCE(urp.hours_logged, 0) AS hours_logged
        FROM roadmap_milestones rm
        LEFT JOIN user_roadmap_progress urp ON urp.milestone_id = rm.id AND urp.user_id = ?
        WHERE rm.roadmap_id = ?
      `)
      .all(userId, r.id);
    const completedCount = milestones.filter((m) => m.completed).length;
    return {
      id: r.id,
      specializationId: r.specialization_id,
      title: r.title,
      categoryName: r.category_name,
      targetRole: r.target_role,
      experienceLevel: r.experience_level,
      existingSkills: safeJson(r.existing_skills_json, []),
      skillGaps: safeJson(r.skill_gaps_json, []),
      isPrimary: Boolean(r.is_primary),
      completedCount,
      totalCount: milestones.length,
      progressPct: milestones.length ? Math.round((completedCount / milestones.length) * 100) : 0,
      milestones,
    };
  });

  // Industry roadmap mastery data (from Career Roadmap Studio)
  const topicMastery = db
    .prepare('SELECT * FROM user_topic_mastery WHERE user_id = ?')
    .all(userId);
  const toolProgress = db
    .prepare('SELECT * FROM user_tool_progress WHERE user_id = ?')
    .all(userId);
  const industryProjects = db
    .prepare('SELECT * FROM user_industry_project_progress WHERE user_id = ?')
    .all(userId);

  const userSkills = db
    .prepare('SELECT * FROM user_skills WHERE user_id = ? ORDER BY current_score DESC')
    .all(userId);

  const userProjects = db
    .prepare('SELECT * FROM user_projects WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId)
    .map((p) => ({
      id: p.id,
      name: p.name,
      tagline: p.tagline,
      status: p.status,
      readiness: p.readiness,
      repoUrl: p.repo_url,
      stack: safeJson(p.stack_json, []),
      architectureNodes: safeJson(p.architecture_nodes_json, []),
      featuredInPassport: Boolean(p.featured_in_passport),
    }));

  const learningItems = db
    .prepare(`
      SELECT uli.*, lr.title, lr.domains_json, lr.resource_type
      FROM user_learning_items uli
      JOIN learning_resources lr ON lr.id = uli.resource_id
      WHERE uli.user_id = ?
    `)
    .all(userId);

  const domainCoverage = db
    .prepare(`
      SELECT udc.*, ad.name AS domain_name, ad.roadmap_keywords_json
      FROM user_domain_coverage udc
      JOIN assessment_domains ad ON ad.id = udc.domain_id
      WHERE udc.user_id = ?
    `)
    .all(userId);

  const codingSubs = db
    .prepare(`
      SELECT cs.problem_id, cs.language, cs.status, cp.title, cp.topic, cp.category, cp.tags_json
      FROM coding_submissions cs
      JOIN coding_problems cp ON cp.id = cs.problem_id
      WHERE cs.user_id = ? AND cs.mode = 'submit'
    `)
    .all(userId);

  const interviews = db
    .prepare('SELECT * FROM user_interviews WHERE user_id = ? ORDER BY created_at DESC')
    .all(userId);

  const interests = safeJson(profileRow?.career_interests_json || '{}', {
    domains: [],
    targetRoles: [],
    currentSkills: [],
    targetSkills: [],
  });

  // Build Skill Evidence Ledger: clearly separating Learning Progress vs Demonstrated Proficiency
  const ledgerMap = new Map();
  const upsertSkill = (rawName, { learning = 0, demonstrated = 0, source = '' }) => {
    const clean = String(rawName || '').trim();
    if (!clean) return;
    const key = normalizeSkillName(clean);
    const existing = ledgerMap.get(key) || {
      name: clean,
      canonicalKey: key,
      learningProgressPct: 0,
      demonstratedProficiencyPct: 0,
      evidenceSources: [],
    };
    existing.learningProgressPct = Math.max(existing.learningProgressPct, Math.min(100, Math.round(learning)));
    existing.demonstratedProficiencyPct = Math.max(existing.demonstratedProficiencyPct, Math.min(100, Math.round(demonstrated)));
    if (source && !existing.evidenceSources.includes(source)) {
      existing.evidenceSources.push(source);
    }
    ledgerMap.set(key, existing);
  };

  // 1. User Skills module (calibrated skills)
  for (const s of userSkills) {
    upsertSkill(s.name, {
      learning: s.current_score,
      demonstrated: s.current_score,
      source: `Skill Intelligence (${s.current_score}%)`,
    });
  }

  // 2. Profile declared current skills (self-declared = learning/familiarity, capped at 45% demonstrated unless backed by projects/tests)
  for (const s of Array.isArray(interests.currentSkills) ? interests.currentSkills : []) {
    upsertSkill(s, {
      learning: 60,
      demonstrated: 45,
      source: 'Declared Profile Skill',
    });
  }
  for (const s of Array.isArray(interests.targetSkills) ? interests.targetSkills : []) {
    upsertSkill(s, {
      learning: 15,
      demonstrated: 0,
      source: 'Target Career Skill',
    });
  }

  // 3. Saved 8-Stage Roadmap milestones
  for (const rm of roadmaps) {
    for (const s of rm.existingSkills) {
      upsertSkill(s, { learning: 55, demonstrated: 45, source: `Roadmap Baseline (${rm.title})` });
    }
    for (const m of rm.milestones) {
      if (m.completed) {
        upsertSkill(m.skill_name, {
          learning: 100,
          demonstrated: 78,
          source: `Completed Milestone: ${m.title}`,
        });
      } else if (m.hours_logged > 0) {
        upsertSkill(m.skill_name, {
          learning: Math.min(75, 25 + m.hours_logged * 10),
          demonstrated: 25,
          source: `In-Progress Milestone (${m.hours_logged}h logged)`,
        });
      }
    }
  }

  // 4. Industry Career Roadmap topic mastery & tool training (strictly separates notes_read vs quiz mastered!)
  for (const tm of topicMastery) {
    const baseLearning = tm.notes_read ? 45 : 20;
    const demonstrated =
      tm.mastery_status === 'mastered'
        ? Math.max(78, tm.best_quiz_score || 80)
        : tm.mastery_status === 'practiced'
          ? Math.max(55, tm.best_quiz_score || 55)
          : 15; // Opening notes alone does NOT imply mastery
    upsertSkill(tm.topic_title, {
      learning: tm.mastery_status === 'mastered' ? 100 : Math.max(baseLearning, tm.best_quiz_score || 0),
      demonstrated,
      source: `Topic ${tm.mastery_status} (${tm.role_id})`,
    });
  }
  for (const tp of toolProgress) {
    const exCount = safeJson(tp.exercises_done_json, []).length;
    const demonstrated = tp.project_completed ? 82 : Math.min(60, exCount * 20);
    upsertSkill(tp.tool_name, {
      learning: Math.min(100, exCount * 25 + (tp.project_completed ? 40 : 0)),
      demonstrated,
      source: tp.project_completed ? `Tool Project Completed (${tp.tool_name})` : `Tool Exercises (${exCount})`,
    });
  }

  // 5. Learning Hub progress (strictly learning progress, NOT demonstrated proficiency)
  for (const li of learningItems) {
    const domains = safeJson(li.domains_json, []);
    for (const d of domains) {
      upsertSkill(d, {
        learning: li.progress || 10,
        demonstrated: li.progress >= 90 ? 35 : 10,
        source: `Learning Hub (${li.progress}% watched/read)`,
      });
    }
  }

  // 6. Practice Arena domain coverage & accepted coding submissions
  for (const dc of domainCoverage) {
    const best = Math.max(dc.theory_best_score || 0, dc.coding_best_score || 0);
    if (best > 0 || dc.theory_attempts > 0 || dc.coding_attempts > 0) {
      upsertSkill(dc.domain_name, {
        learning: Math.max(40, best),
        demonstrated: best,
        source: `Practice Arena (${Math.round(best)}% verified score)`,
      });
    }
  }

  const solvedCoding = codingSubs.filter((c) => c.status === 'Accepted');
  const solvedProblemIds = new Set(solvedCoding.map((c) => c.problem_id));
  for (const c of solvedCoding) {
    upsertSkill(c.language, { learning: 85, demonstrated: 78, source: `Accepted Code (${c.title})` });
    upsertSkill(c.topic, { learning: 80, demonstrated: 75, source: `Coding Solved (${c.title})` });
  }

  // 7. User Projects (real project evidence boosts demonstrated skill proficiency)
  for (const proj of userProjects) {
    const projStrength = proj.readiness >= 70 || /shipped|completed|production|live/i.test(proj.status) ? 80 : Math.max(45, proj.readiness);
    for (const st of proj.stack) {
      upsertSkill(st.name, {
        learning: Math.max(70, projStrength),
        demonstrated: projStrength,
        source: `Project Evidence: ${proj.name} (${proj.readiness}%)`,
      });
    }
  }

  const completedIndustryProjects = industryProjects.filter((p) => p.status === 'completed');

  const skillsLedger = Array.from(ledgerMap.values()).sort(
    (a, b) => b.demonstratedProficiencyPct - a.demonstratedProficiencyPct
  );

  const academic = academicRow
    ? {
        educationLevel: academicRow.education_level,
        degree: academicRow.degree,
        department: academicRow.department,
        branch: academicRow.branch,
        currentYear: academicRow.current_year,
        institutionName: academicRow.institution_name,
      }
    : { educationLevel: '', degree: '', department: '', branch: '', currentYear: '', institutionName: '' };

  const detectedDomains = inferUserDomains({
    academic,
    roadmaps,
    interests,
    skills: userSkills,
    projects: userProjects,
    domainCoverage,
  });

  // Aggregate metrics: learning progress vs demonstrated proficiency
  const roadmapLearning = roadmaps.length ? roadmaps[0].progressPct : 0;
  const avgSkillLearning = skillsLedger.length
    ? Math.round(skillsLedger.reduce((s, k) => s + k.learningProgressPct, 0) / skillsLedger.length)
    : 0;
  const learningProgressPct = Math.round(
    roadmapLearning > 0 && avgSkillLearning > 0
      ? roadmapLearning * 0.45 + avgSkillLearning * 0.55
      : Math.max(roadmapLearning, avgSkillLearning)
  );

  const topDemonstrated = skillsLedger.slice(0, 6);
  const avgDemonstratedSkill = topDemonstrated.length
    ? Math.round(topDemonstrated.reduce((s, k) => s + k.demonstratedProficiencyPct, 0) / topDemonstrated.length)
    : 0;
  const avgProjectReadiness = userProjects.length
    ? Math.round(userProjects.reduce((s, p) => s + p.readiness, 0) / userProjects.length)
    : 0;
  const avgInterviewScore = interviews.length
    ? Math.round(interviews.reduce((s, i) => s + i.overall_score, 0) / interviews.length)
    : 0;

  const demonstratedComponents = [
    avgDemonstratedSkill,
    avgProjectReadiness,
    avgInterviewScore,
    solvedProblemIds.size > 0 ? Math.min(90, 55 + solvedProblemIds.size * 10) : 0,
  ].filter((v) => v > 0);

  const demonstratedProficiencyPct = demonstratedComponents.length
    ? Math.round(demonstratedComponents.reduce((a, b) => a + b, 0) / demonstratedComponents.length)
    : 0;

  // Career Timing Intelligence
  const totalCompletedProjects =
    userProjects.filter((p) => p.readiness >= 65 || /completed|shipped|production/i.test(p.status)).length +
    completedIndustryProjects.length;

  let careerTimingStatus = 'developing_skills';
  let timingHeadline = 'Developing Essential Skills';
  let timingReasoning =
    'Build verified projects and complete core roadmap/practice assessments so companies can evaluate demonstrated proof.';
  let nextGateToReady = 'Complete 1–2 portfolio projects and verify core skills via Practice Arena or Roadmap quizzes.';

  if (demonstratedProficiencyPct >= 62 && totalCompletedProjects >= 1) {
    careerTimingStatus = 'ready_to_apply';
    timingHeadline = 'Ready to Apply & Outreach';
    timingReasoning = `You have ${demonstratedProficiencyPct}% demonstrated proficiency backed by ${totalCompletedProjects} solid project(s) and verified assessments.`;
    nextGateToReady = 'Target high-fit roles, tailor outreach to your strongest project proof, and close remaining nice-to-have gaps.';
  } else if (demonstratedProficiencyPct >= 38 || learningProgressPct >= 50 || userProjects.length >= 1) {
    careerTimingStatus = 'nearly_ready';
    timingHeadline = 'Nearly Ready — Focus on Proof & Gaps';
    timingReasoning = `Your learning trajectory is ${learningProgressPct}% and demonstrated proficiency is ${demonstratedProficiencyPct}%. Strengthening assessment verification or project readiness will unlock stronger matches.`;
    nextGateToReady = 'Raise 1–2 core skills above 70% via Practice Arena / projects before applying to Tier-1 roles.';
  }

  const preferences = prefsRow
    ? {
        preferredWorkModes: safeJson(prefsRow.preferred_work_modes_json, []),
        preferredLocations: safeJson(prefsRow.preferred_locations_json, []),
        preferredCompanyCategories: safeJson(prefsRow.preferred_company_categories_json, []),
        targetRoleTypes: safeJson(prefsRow.target_role_types_json, []),
      }
    : {
        preferredWorkModes: [],
        preferredLocations: [],
        preferredCompanyCategories: [],
        targetRoleTypes: [],
      };

  const summary = {
    userId,
    fullName: profileRow?.full_name || user?.email?.split('@')[0] || 'Student',
    email: user?.email || '',
    isSrmVerified: Boolean(user?.is_srm_verified),
    headline: profileRow?.headline || '',
    location: profileRow?.location || '',
    availability: profileRow?.availability || '',
    bio: profileRow?.bio || '',
    passportSlug: profileRow?.passport_slug || '',
    academic,
    interests,
    detectedDomains,
    primaryRoadmap: roadmaps[0] || null,
    roadmaps,
    skillsLedger,
    projects: userProjects,
    completedProjectsCount: totalCompletedProjects,
    solvedCodingCount: solvedProblemIds.size,
    interviewsCount: interviews.length,
    avgInterviewScore,
    learningItemsCount: learningItems.length,
    learningProgressPct,
    demonstratedProficiencyPct,
    careerTimingStatus,
    timingHeadline,
    timingReasoning,
    nextGateToReady,
    preferences,
    computedAt: new Date().toISOString(),
  };

  // Persist snapshot to user_career_profiles
  db.prepare(`
    INSERT INTO user_career_profiles (
      user_id, summary_json, learning_progress_pct, demonstrated_proficiency_pct,
      career_timing_status, preferred_work_modes_json, preferred_locations_json,
      preferred_company_categories_json, target_role_types_json, computed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      summary_json = excluded.summary_json,
      learning_progress_pct = excluded.learning_progress_pct,
      demonstrated_proficiency_pct = excluded.demonstrated_proficiency_pct,
      career_timing_status = excluded.career_timing_status,
      computed_at = excluded.computed_at
  `).run(
    userId,
    JSON.stringify({
      detectedDomains,
      topSkills: skillsLedger.slice(0, 10),
      completedProjectsCount: totalCompletedProjects,
      solvedCodingCount: solvedProblemIds.size,
      avgInterviewScore,
    }),
    learningProgressPct,
    demonstratedProficiencyPct,
    careerTimingStatus,
    JSON.stringify(preferences.preferredWorkModes),
    JSON.stringify(preferences.preferredLocations),
    JSON.stringify(preferences.preferredCompanyCategories),
    JSON.stringify(preferences.targetRoleTypes),
    summary.computedAt
  );

  return summary;
}

function findRoadmapBridgeForSkill(db, skillName, userDomains) {
  const clean = normalizeSkillName(skillName);
  // Find matching industry role profile
  let matchedRole = INDUSTRY_ROLE_PROFILES.find((rp) => {
    const domainMatch = userDomains.some(
      (d) =>
        d.toLowerCase().includes(rp.domainName.toLowerCase().split(' ')[0]) ||
        rp.domainName.toLowerCase().includes(d.toLowerCase().split(' ')[0])
    );
    const skillInRole = rp.skillCategories.some((cat) =>
      cat.skills.some((sk) => skillMatches(clean, sk.name))
    );
    return skillInRole || domainMatch;
  });

  if (!matchedRole) {
    matchedRole = INDUSTRY_ROLE_PROFILES[0];
  }

  let matchedModuleTitle = matchedRole?.modules?.[0]?.title || 'Core Engineering Foundations';
  let estimatedHours = 12;
  if (matchedRole) {
    for (const mod of matchedRole.modules) {
      const topic = mod.topics.find(
        (t) =>
          skillMatches(clean, t.title) ||
          t.title.toLowerCase().includes(clean.split(' ')[0])
      );
      if (topic) {
        matchedModuleTitle = `${mod.title} · ${topic.title}`;
        estimatedHours = Math.max(4, Math.ceil((topic.estimatedMinutes || 180) / 30) * 2);
        break;
      }
    }
  }

  // Find credible learning resource in DB
  const resources = db.prepare('SELECT id, title, url, domains_json FROM learning_resources').all();
  const matchedResource = resources.find((r) => {
    const hay = `${r.title} ${r.domains_json}`.toLowerCase();
    return hay.includes(clean.split(' ')[0]);
  });

  return {
    roadmapRoleId: matchedRole?.roleId || 'role-aiml-engineer',
    roadmapRoleTitle: matchedRole?.roleTitle || 'Engineering Track',
    roadmapModuleTitle: matchedModuleTitle,
    learningResourceId: matchedResource?.id || '',
    learningResourceTitle: matchedResource?.title || '',
    learningResourceUrl: matchedResource?.url || '',
    estimatedHours,
    practicalProjectTip: `Build a small, verifiable artifact demonstrating ${skillName} (with tests, README, and benchmark metrics) and add it to Project Intelligence Lab.`,
  };
}

export function evaluateCompanyForUser(db, profile, companyRow, existingStatus = 'matched') {
  const domains = safeJson(companyRow.domains_json, []);
  const requiredSkills = safeJson(companyRow.required_skills_json, []);
  const techStack = safeJson(companyRow.tech_stack_json, []);
  const workModes = safeJson(companyRow.work_modes_json, []);
  const roleTypes = safeJson(companyRow.role_types_json, []);
  const secondaryCats = safeJson(companyRow.secondary_categories_json, []);

  // 1. Domain Alignment (0-30)
  const domainOverlap = domains.filter((d) =>
    profile.detectedDomains.some(
      (ud) =>
        ud.toLowerCase() === d.toLowerCase() ||
        ud.toLowerCase().split(' ')[0] === d.toLowerCase().split(' ')[0]
    )
  );
  const domainAlignment = domains.length
    ? Math.min(30, Math.round((domainOverlap.length / Math.min(2, domains.length)) * 30))
    : 10;

  // 2. Skill Evaluation (Demonstrated vs Learning)
  const matchedSkills = [];
  const missingSkills = [];

  for (let i = 0; i < requiredSkills.length; i++) {
    const req = requiredSkills[i];
    const ledgerMatches = profile.skillsLedger.filter((sk) => skillMatches(req, sk.name));
    const bestMatch = ledgerMatches.sort(
      (a, b) => b.demonstratedProficiencyPct - a.demonstratedProficiencyPct
    )[0];

    const demoPct = bestMatch ? bestMatch.demonstratedProficiencyPct : 0;
    const learnPct = bestMatch ? bestMatch.learningProgressPct : 0;

    if (demoPct >= 45 || learnPct >= 60) {
      matchedSkills.push({
        name: req,
        demonstratedPct: demoPct,
        learningPct: learnPct,
        isVerified: demoPct >= 60,
        evidence: bestMatch?.evidenceSources?.[0] || 'Profile alignment',
      });
    } else {
      const importance = i < 3 ? 'critical' : i < 5 ? 'important' : 'nice_to_have';
      const bridge = findRoadmapBridgeForSkill(db, req, profile.detectedDomains);
      missingSkills.push({
        name: req,
        importance,
        currentDemonstratedPct: demoPct,
        currentLearningPct: learnPct,
        gapPct: Math.max(0, 75 - demoPct),
        ...bridge,
      });
    }
  }

  const avgDemo = requiredSkills.length
    ? requiredSkills.reduce((acc, req) => {
        const hit = profile.skillsLedger.find((sk) => skillMatches(req, sk.name));
        return acc + (hit ? hit.demonstratedProficiencyPct : 0);
      }, 0) / requiredSkills.length
    : 40;

  const avgLearn = requiredSkills.length
    ? requiredSkills.reduce((acc, req) => {
        const hit = profile.skillsLedger.find((sk) => skillMatches(req, sk.name));
        return acc + (hit ? hit.learningProgressPct : 0);
      }, 0) / requiredSkills.length
    : 40;

  const demonstratedFitScore = Math.min(35, Math.round((avgDemo / 100) * 35));
  const learningAlignmentScore = Math.min(15, Math.round((avgLearn / 100) * 15));

  // 3. Project & Stack Relevance (0-20)
  const matchingProjects = [];
  for (const proj of profile.projects) {
    const stackNames = (proj.stack || []).map((s) => s.name);
    const allTargets = [...requiredSkills, ...techStack];
    const matchedStack = stackNames.filter((sn) =>
      allTargets.some((t) => skillMatches(t, sn))
    );
    const textHit = domains.some((d) =>
      `${proj.name} ${proj.tagline}`.toLowerCase().includes(d.toLowerCase().split(' ')[0])
    );
    if (matchedStack.length > 0 || textHit) {
      matchingProjects.push({
        projectId: proj.id,
        projectName: proj.name,
        readiness: proj.readiness,
        matchedTech: matchedStack,
        reason: matchedStack.length
          ? `Uses ${matchedStack.join(', ')} aligned with ${companyRow.name}'s stack`
          : `Domain alignment with ${domains[0] || companyRow.name}`,
      });
    }
  }

  const projectRelevanceScore =
    matchingProjects.length > 0
      ? Math.min(
          20,
          10 +
            Math.min(10, matchingProjects.reduce((s, p) => s + p.matchedTech.length * 3, 0))
        )
      : profile.completedProjectsCount > 0 && domainOverlap.length > 0
        ? 8
        : 0;

  const rawScore = domainAlignment + demonstratedFitScore + learningAlignmentScore + projectRelevanceScore;
  const compatibilityScore = Math.max(8, Math.min(96, rawScore));

  // Eligibility & Readiness Gaps
  const eligibilityGaps = [];
  if (domainOverlap.length === 0) {
    eligibilityGaps.push(
      `Primary engineering domain mismatch: ${companyRow.name} focuses on ${domains.join(', ')}.`
    );
  }
  const criticalMissing = missingSkills.filter((m) => m.importance === 'critical');
  if (criticalMissing.length > 0) {
    eligibilityGaps.push(
      `Missing ${criticalMissing.length} core requirement(s): ${criticalMissing.map((m) => m.name).join(', ')}.`
    );
  }
  if (profile.completedProjectsCount === 0) {
    eligibilityGaps.push('No completed portfolio project (≥65% readiness) documented yet in Project Intelligence Lab.');
  }
  if (profile.solvedCodingCount === 0 && domains.some((d) => /Computer Science|AI/i.test(d))) {
    eligibilityGaps.push('No verified coding problem submissions recorded yet in Practice Arena.');
  }

  let timingStatus = 'developing_skills';
  if (compatibilityScore >= 68 && criticalMissing.length === 0 && profile.completedProjectsCount >= 1) {
    timingStatus = 'ready_to_apply';
  } else if (compatibilityScore >= 46) {
    timingStatus = 'nearly_ready';
  }

  // Why it matches
  const reasons = [];
  if (domainOverlap.length > 0) {
    reasons.push(`Aligns with your ${domainOverlap.join(' & ')} trajectory`);
  }
  if (matchedSkills.length > 0) {
    const verifiedTop = matchedSkills.filter((m) => m.isVerified).slice(0, 3);
    const list = (verifiedTop.length ? verifiedTop : matchedSkills.slice(0, 3)).map(
      (m) => `${m.name} (${m.demonstratedPct}% verified)`
    );
    reasons.push(`Demonstrated strength in ${list.join(', ')}`);
  }
  if (matchingProjects.length > 0) {
    reasons.push(
      `Direct project relevance from "${matchingProjects[0].projectName}"`
    );
  }
  if (reasons.length === 0) {
    reasons.push(
      `Exploratory opportunity in ${domains[0] || companyRow.category}; bridge missing skills to raise compatibility`
    );
  }

  // Recommended next learning modules (deduplicated)
  const seenModules = new Set();
  const recommendedModules = [];
  for (const ms of missingSkills.slice(0, 4)) {
    const key = `${ms.roadmapRoleId}:${ms.roadmapModuleTitle}`;
    if (!seenModules.has(key)) {
      seenModules.add(key);
      recommendedModules.push({
        skillName: ms.name,
        roadmapRoleId: ms.roadmapRoleId,
        roadmapRoleTitle: ms.roadmapRoleTitle,
        moduleTitle: ms.roadmapModuleTitle,
        learningResourceId: ms.learningResourceId,
        learningResourceTitle: ms.learningResourceTitle,
        estimatedHours: ms.estimatedHours,
      });
    }
  }

  // Suggested portfolio project
  const primaryMissing = missingSkills[0]?.name || requiredSkills[0] || 'Core System';
  const suggestedProject = {
    title: `${companyRow.name}-Aligned ${domains[0]?.split('&')[0]?.trim() || 'Engineering'} Case Study: ${primaryMissing}`,
    description: `Design and validate a working project combining ${matchedSkills[0]?.name || profile.skillsLedger[0]?.name || 'your core domain'} with ${primaryMissing} targeting ${companyRow.productsFocus || companyRow.name}.`,
    targetSkills: [matchedSkills[0]?.name, ...missingSkills.slice(0, 2).map((m) => m.name)].filter(Boolean),
  };

  // Outreach recommendation
  const isStartup = Boolean(companyRow.is_startup);
  const hasPublicLeaders = safeJson(companyRow.public_leaders_json, []).length > 0;
  const outreachRecommendation =
    timingStatus === 'ready_to_apply'
      ? isStartup && hasPublicLeaders
        ? `Ready for ${roleTypes.includes('internship') ? 'internship/role' : 'direct'} outreach: message a founder or engineering lead referencing your ${matchingProjects[0]?.projectName || 'verified build'} alongside an application on their careers page.`
        : `Ready to apply via ${companyRow.name}'s official careers page, paired with a concise recruiter or alumnus referral request highlighting your verified skills.`
      : isStartup
        ? `Build 1 targeted project addressing ${primaryMissing} first, then reach out to engineers/founders for technical feedback or speculative internship consideration.`
        : `Close the ${primaryMissing} gap in Career Roadmap before formal application; meanwhile, connect with engineers in ${domains[0] || 'this domain'} for guidance.`;

  return {
    companyId: companyRow.id,
    compatibilityScore,
    domainAlignmentScore: domainAlignment,
    demonstratedFitScore,
    learningAlignmentScore,
    projectRelevanceScore,
    timingStatus,
    status: existingStatus,
    whyMatches: reasons,
    explanation: {
      summary: reasons.join('. ') + '.',
      breakdown: {
        domainAlignment,
        demonstratedFit: demonstratedFitScore,
        learningTrajectory: learningAlignmentScore,
        projectRelevance: projectRelevanceScore,
      },
      disclaimer:
        'Compatibility score reflects alignment between your verified MERIDIAN progress/projects and public company profiles. It is an advisory readiness metric, not a guarantee of hiring.',
    },
    matchedSkills,
    missingSkills,
    eligibilityGaps,
    recommendedModules,
    suggestedProject,
    matchingProjects,
    outreachRecommendation,
    meetsEligibility: eligibilityGaps.length === 0,
    domainOverlapCount: domainOverlap.length,
    workModes,
    secondaryCategories: secondaryCats,
  };
}

export function computeAllCompanyMatches(db, userId, profile) {
  const companies = db.prepare('SELECT * FROM companies ORDER BY name ASC').all();
  const savedRows = db
    .prepare('SELECT company_id, status FROM company_matches WHERE user_id = ?')
    .all(userId);
  const statusByCompany = new Map(savedRows.map((r) => [r.company_id, r.status]));

  const now = new Date().toISOString();
  const upsertMatch = db.prepare(`
    INSERT INTO company_matches (
      id, user_id, company_id, compatibility_score, learning_alignment_score,
      demonstrated_fit_score, project_relevance_score, timing_status, status,
      explanation_json, matched_skills_json, missing_skills_json, eligibility_gaps_json,
      recommended_modules_json, suggested_project_json, outreach_recommendation, computed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, company_id) DO UPDATE SET
      compatibility_score = excluded.compatibility_score,
      learning_alignment_score = excluded.learning_alignment_score,
      demonstrated_fit_score = excluded.demonstrated_fit_score,
      project_relevance_score = excluded.project_relevance_score,
      timing_status = excluded.timing_status,
      explanation_json = excluded.explanation_json,
      matched_skills_json = excluded.matched_skills_json,
      missing_skills_json = excluded.missing_skills_json,
      eligibility_gaps_json = excluded.eligibility_gaps_json,
      recommended_modules_json = excluded.recommended_modules_json,
      suggested_project_json = excluded.suggested_project_json,
      outreach_recommendation = excluded.outreach_recommendation,
      computed_at = excluded.computed_at
  `);

  const results = [];
  for (const c of companies) {
    const existingStatus = statusByCompany.get(c.id) || 'matched';
    const match = evaluateCompanyForUser(db, profile, c, existingStatus);
    upsertMatch.run(
      `cm-${userId.slice(-6)}-${c.id}`,
      userId,
      c.id,
      match.compatibilityScore,
      match.learningAlignmentScore,
      match.demonstratedFitScore,
      match.projectRelevanceScore,
      match.timingStatus,
      existingStatus,
      JSON.stringify(match.explanation),
      JSON.stringify(match.matchedSkills),
      JSON.stringify(match.missingSkills),
      JSON.stringify(match.eligibilityGaps),
      JSON.stringify(match.recommendedModules),
      JSON.stringify(match.suggestedProject),
      match.outreachRecommendation,
      now
    );
    results.push({ company: c, match });
  }

  results.sort((a, b) => b.match.compatibilityScore - a.match.compatibilityScore);
  return results;
}

export function simulateCompanyFit(db, profile, { jobDescription = '', company = null, opportunity = null }) {
  const jdText = String(
    jobDescription ||
      (opportunity ? `${opportunity.title}\n${opportunity.description}\n${(opportunity.requiredSkills || []).join(', ')}` : '') ||
      (company ? `${company.name}\n${company.description}\n${(company.requiredSkills || []).join(', ')}` : '')
  ).trim();

  const knownSkillPool = [
    'Python', 'PyTorch', 'TensorFlow', 'Machine Learning', 'Deep Learning', 'NLP', 'LLM Systems',
    'Transformers', 'Computer Vision', 'SQL', 'Data Structures & Algorithms', 'System Design',
    'TypeScript', 'JavaScript', 'React', 'Node.js', 'Java', 'C++', 'Go', 'Rust',
    'Docker', 'Kubernetes', 'AWS', 'Linux', 'Git', 'REST APIs', 'FastAPI',
    'Verilog', 'SystemVerilog', 'Digital Design', 'Static Timing Analysis', 'CMOS VLSI', 'Embedded C', 'RTOS', 'FPGA', 'RISC-V',
    'Structural Analysis', 'RCC Design', 'AutoCAD', 'STAAD.Pro', 'ETABS', 'Geotechnical Engineering', 'BIM / Revit', 'Concrete Technology',
    'CAD (CATIA / SolidWorks)', 'FEA / ANSYS', 'Thermodynamics', 'Fluid Mechanics', 'Strength of Materials', 'GD&T', 'DFM',
    'Power Systems', 'Power Electronics', 'ETAP / PSS-E', 'Switchgear & Protection', 'Control Systems', 'MATLAB / Simulink', 'PLC / SCADA',
    'Aerodynamics', 'Propulsion', 'Flight Mechanics', 'Orbital Mechanics', 'CFD',
    'Material & Energy Balances', 'Chemical Thermodynamics', 'Aspen Plus / HYSYS', 'Distillation & Separation', 'P&ID & HAZOP Safety', 'Reaction Engineering',
  ];

  const lowerJd = jdText.toLowerCase();
  const extractedSkills = [];

  if (opportunity?.requiredSkills?.length) {
    for (const sk of opportunity.requiredSkills) {
      if (!extractedSkills.some((e) => normalizeSkillName(e) === normalizeSkillName(sk))) {
        extractedSkills.push(sk);
      }
    }
  }
  for (const sk of knownSkillPool) {
    const tokens = sk.toLowerCase().split(/[\/,&()]+/).map((t) => t.trim()).filter((t) => t.length >= 2);
    if (tokens.some((t) => lowerJd.includes(t))) {
      if (!extractedSkills.some((e) => normalizeSkillName(e) === normalizeSkillName(sk))) {
        extractedSkills.push(sk);
      }
    }
  }

  if (extractedSkills.length === 0 && company?.requiredSkills?.length) {
    extractedSkills.push(...company.requiredSkills);
  }

  const matchedSkills = [];
  const missingSkills = [];

  for (const req of extractedSkills) {
    const hit = profile.skillsLedger.find((sk) => skillMatches(req, sk.name));
    if (hit && (hit.demonstratedProficiencyPct >= 45 || hit.learningProgressPct >= 60)) {
      matchedSkills.push({
        name: req,
        demonstratedPct: hit.demonstratedProficiencyPct,
        learningPct: hit.learningProgressPct,
        evidence: hit.evidenceSources[0] || 'MERIDIAN Profile',
      });
    } else {
      const bridge = findRoadmapBridgeForSkill(db, req, profile.detectedDomains);
      missingSkills.push({
        name: req,
        importance: missingSkills.length < 3 ? 'critical' : 'important',
        currentDemonstratedPct: hit?.demonstratedProficiencyPct || 0,
        currentLearningPct: hit?.learningProgressPct || 0,
        ...bridge,
      });
    }
  }

  const eligibilityGaps = [];
  const expMatch = lowerJd.match(/(\d+)\+?\s*years?\s*(of\s*)?(experience|exp)/i);
  if (expMatch && Number(expMatch[1]) >= 2) {
    eligibilityGaps.push(
      `Role mentions ${expMatch[1]}+ years of industry experience — as a student/entry-level candidate, target internship/new-grad tracks or highlight equivalent production projects.`
    );
  }
  if (/masters|m\.tech|phd/i.test(lowerJd) && !/b\.tech|b\.e|bachelor|undergraduate/i.test(lowerJd)) {
    eligibilityGaps.push('Posting emphasizes graduate-level degree requirements (M.Tech/MS/PhD); verify eligibility before applying.');
  }
  if (profile.completedProjectsCount === 0) {
    eligibilityGaps.push('Add at least 1 completed project in Project Intelligence Lab to substantiate practical application.');
  }

  const projectRelevance = profile.projects.map((p) => {
    const stackNames = (p.stack || []).map((s) => s.name);
    const hits = stackNames.filter((sn) => extractedSkills.some((es) => skillMatches(es, sn)));
    return {
      projectId: p.id,
      projectName: p.name,
      readiness: p.readiness,
      matchedSkills: hits,
      relevanceLabel: hits.length ? 'Direct Stack Match' : 'General Engineering Evidence',
    };
  });

  const skillRatio = extractedSkills.length
    ? matchedSkills.length / extractedSkills.length
    : 0.35;
  const avgDemo = matchedSkills.length
    ? matchedSkills.reduce((s, m) => s + m.demonstratedPct, 0) / matchedSkills.length
    : 20;
  const fitScore = Math.max(12, Math.min(94, Math.round(skillRatio * 65 + (avgDemo / 100) * 35)));

  let timingVerdict = 'developing_skills';
  if (fitScore >= 68 && eligibilityGaps.length === 0) timingVerdict = 'ready_to_apply';
  else if (fitScore >= 45) timingVerdict = 'nearly_ready';

  const prepRecommendations = [
    ...missingSkills.slice(0, 3).map(
      (m) => `Bridge "${m.name}" via Career Roadmap (${m.roadmapModuleTitle}) — est. ${m.estimatedHours}h.`
    ),
    ...(profile.solvedCodingCount === 0 && extractedSkills.some((s) => /python|java|c\+\+|dsa|sql/i.test(s))
      ? ['Complete 3–5 timed problems in Practice Arena to validate coding proficiency.']
      : []),
    ...(profile.interviewsCount === 0
      ? ['Run 1 mock session in AI Interview Studio tailored to this role before scheduling interviews.']
      : []),
  ];

  return {
    fitScore,
    timingVerdict,
    extractedSkills,
    matchedSkills,
    missingSkills,
    eligibilityGaps,
    projectRelevance,
    prepRecommendations,
    disclaimer:
      'Simulation compares extracted role requirements against your recorded MERIDIAN skills, assessments, and projects. Always read the full official posting for final eligibility.',
  };
}

export async function generatePersonalizedOutreach({
  profile,
  company,
  opportunity = null,
  contact = null,
  mode = 'recruiter',
  goalType = 'internship_inquiry',
  channel = 'cold_email',
  tone = 'professional',
  customContext = '',
}) {
  const topProjects = profile.projects.slice(0, 2);
  const topSkills = profile.skillsLedger
    .filter((s) => s.demonstratedProficiencyPct >= 40)
    .slice(0, 5);
  const targetRole = opportunity?.title || profile.primaryRoadmap?.targetRole || `${company?.domains?.[0] || 'Engineering'} Intern / Junior Engineer`;

  const evidenceUsed = [
    ...topSkills.map((s) => ({
      type: 'skill',
      label: `${s.name} (${s.demonstratedProficiencyPct}% verified)`,
      detail: s.evidenceSources[0] || 'MERIDIAN Skill Evidence',
    })),
    ...topProjects.map((p) => ({
      type: 'project',
      label: `${p.name} (${p.readiness}% readiness)`,
      detail: `${p.tagline} · Stack: ${(p.stack || []).map((s) => s.name).join(', ')}`,
    })),
  ];
  if (profile.primaryRoadmap) {
    evidenceUsed.push({
      type: 'roadmap',
      label: `${profile.primaryRoadmap.title} (${profile.primaryRoadmap.progressPct}% complete)`,
      detail: `${profile.primaryRoadmap.completedCount}/${profile.primaryRoadmap.totalCount} milestones completed`,
    });
  }

  const recipientName = contact?.name || (mode === 'founder' ? 'Founder / Engineering Lead' : mode === 'mentor' ? 'Engineer / Mentor' : 'Recruiting Team');
  const recipientFirst = recipientName.split(' ')[0];
  const companyName = company?.name || contact?.company || 'your team';
  const degreeText = [profile.academic?.degree, profile.academic?.department, profile.academic?.currentYear]
    .filter(Boolean)
    .join(', ') || 'Engineering Student';

  const aiReasoning = [
    topProjects.length
      ? `Selected project "${topProjects[0].name}" because its stack (${(topProjects[0].stack || []).map((s) => s.name).join(', ')}) aligns with ${companyName}'s focus on ${company?.productsFocus || company?.domains?.[0] || 'engineering delivery'}.`
      : `Highlighted your ${profile.detectedDomains[0]} learning trajectory because no completed project is recorded yet — adding a project will make future drafts even stronger.`,
    topSkills.length
      ? `Cited demonstrated proficiency in ${topSkills.slice(0, 3).map((s) => s.name).join(', ')} rather than unverified topic openings.`
      : `Kept skill claims conservative based on your current profile without exaggerating mastery.`,
    mode === 'founder'
      ? `Used founder-oriented framing focused on product execution, technical curiosity, and concrete contribution rather than generic HR phrasing.`
      : mode === 'mentor'
        ? `Used peer/mentor framing focused on learning, specific technical questions, and respect for their time.`
        : `Used recruiter-friendly structure with clear role alignment, concise proof points, and direct call-to-action.`,
  ];

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const prompt = [
        `You are drafting an authentic, zero-fluff ${channel.replace(/_/g, ' ')} message in a ${tone} tone.`,
        `Mode: ${mode}, Goal: ${goalType.replace(/_/g, ' ')}.`,
        `Sender (REAL USER DATA ONLY): Name=${profile.fullName}, Academic=${degreeText}, Institution=${profile.academic?.institutionName || 'University'}.`,
        `Demonstrated Skills: ${topSkills.map((s) => `${s.name} (${s.demonstratedProficiencyPct}%)`).join(', ') || 'Foundational coursework'}.`,
        `Real Projects: ${topProjects.map((p) => `${p.name}: ${p.tagline} [${(p.stack || []).map((s) => s.name).join(', ')}]`).join('; ') || 'None added yet'}.`,
        `Target Company: ${companyName} (${company?.productsFocus || company?.description || ''}).`,
        `Target Role/Focus: ${targetRole}.`,
        `Recipient: ${recipientName} (${contact?.role || mode}).`,
        customContext ? `Extra user context: ${customContext}` : '',
        `STRICT RULES: Never invent fake projects, fake metrics, fake email addresses, or claim an unverified job opening. Return strict JSON: {"subjectLines":["...","...","..."],"bodyText":"...","linkedinShortNote":"..."}`,
      ].join('\n');

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.35, maxOutputTokens: 900, responseMimeType: 'application/json' },
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const data = await res.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const parsed = safeJson(rawText, null);
        if (parsed && Array.isArray(parsed.subjectLines) && typeof parsed.bodyText === 'string') {
          return {
            generatorMode: 'live_ai',
            subjectLines: parsed.subjectLines.slice(0, 3),
            bodyText: parsed.bodyText.trim(),
            linkedinShortNote: String(parsed.linkedinShortNote || '').slice(0, 300),
            aiReasoning,
            evidenceUsed,
          };
        }
      }
    } catch {
      // Graceful fallback to grounded deterministic engine
    }
  }

  // Deterministic, Strictly Grounded Outreach Synthesizer
  const skillsPhrase = topSkills.length
    ? topSkills.slice(0, 3).map((s) => s.name).join(', ')
    : profile.detectedDomains[0];

  const projectSentence = topProjects.length
    ? `Recently, I built "${topProjects[0].name}" (${topProjects[0].tagline}) using ${(topProjects[0].stack || []).slice(0, 3).map((s) => s.name).join(', ') || skillsPhrase}.`
    : `I am currently advancing my hands-on work in ${skillsPhrase} through structured engineering milestones.`;

  const greeting =
    tone === 'friendly'
      ? `Hi ${recipientFirst}, hope your week is going well!`
      : `Hello ${recipientFirst},`;

  const subjectLines =
    mode === 'founder'
      ? [
          `${degreeText.split(',')[0]} exploring ${targetRole} at ${companyName}`,
          `Built with ${topProjects[0]?.stack?.[0]?.name || skillsPhrase} — interested in contributing at ${companyName}`,
          `Quick note from ${profile.fullName} re: ${companyName}'s ${company?.specializations?.[0] || 'engineering'} work`,
        ]
      : mode === 'mentor'
        ? [
            `Brief question on ${company?.specializations?.[0] || profile.detectedDomains[0]} at ${companyName}`,
            `${degreeText.split(',')[0]} seeking 10-min perspective on ${targetRole}`,
            `Appreciated your work at ${companyName} — quick career question`,
          ]
        : [
            `Application / Inquiry: ${targetRole} — ${profile.fullName}`,
            `${degreeText.split(',')[0]} (${skillsPhrase}) — ${targetRole} at ${companyName}`,
            `${goalType === 'referral_request' ? 'Referral Inquiry' : 'Internship Inquiry'}: ${targetRole} at ${companyName}`,
          ];

  let coreParagraph = '';
  if (channel === 'thank_you') {
    coreParagraph = `Thank you for taking the time to review my background and share perspective on ${companyName}. Our conversation reinforced my interest in ${company?.productsFocus || targetRole}, and I would be glad to share any follow-up work on ${topProjects[0]?.name || skillsPhrase}.`;
  } else if (channel === 'linkedin_followup') {
    coreParagraph = `Following up politely on my earlier note regarding ${targetRole} at ${companyName}. Since reaching out, I've continued building in ${skillsPhrase}${topProjects[0] ? ` and refining ${topProjects[0].name}` : ''}. Would welcome any quick guidance when convenient.`;
  } else if (mode === 'founder') {
    coreParagraph = `I've been following ${companyName}'s work on ${company?.productsFocus || company?.description || 'your engineering platform'}. I'm a ${degreeText} focused on ${skillsPhrase}. ${projectSentence} I'd love to explore whether there is room for an engineering intern or project contributor to help your team ship faster.`;
  } else if (mode === 'mentor') {
    coreParagraph = `I'm a ${degreeText} focusing on ${skillsPhrase} and preparing for ${targetRole} roles. ${projectSentence} Seeing your work at ${companyName}, I'd genuinely value 1–2 pointers on what separates strong early-career engineers in ${company?.specializations?.[0] || profile.detectedDomains[0]}.`;
  } else if (goalType === 'referral_request') {
    coreParagraph = `I'm a ${degreeText} preparing to apply for ${targetRole} at ${companyName}. My verified background centers on ${skillsPhrase}. ${projectSentence} If you feel my profile aligns with what your team looks for, I would be grateful for consideration or a referral.`;
  } else {
    coreParagraph = `I'm a ${degreeText} interested in ${targetRole} opportunities at ${companyName}. My core strengths are in ${skillsPhrase}. ${projectSentence} I've reviewed ${companyName}'s work on ${company?.productsFocus || company?.domains?.[0] || 'engineering systems'} and would appreciate the chance to be considered or learn about upcoming student openings.`;
  }

  if (customContext.trim()) {
    coreParagraph += `\n\n${customContext.trim()}`;
  }

  const closing =
    tone === 'concise'
      ? `Thank you for your time.\n${profile.fullName}\n${profile.email}`
      : `Thank you for your time and consideration — happy to share my project notes or MERIDIAN Career Passport if helpful.\n\nBest regards,\n${profile.fullName}\n${degreeText}${profile.academic?.institutionName ? ` · ${profile.academic.institutionName}` : ''}`;

  const bodyText =
    tone === 'concise'
      ? `${greeting}\n\n${coreParagraph}\n\n${closing}`
      : `${greeting}\n\n${coreParagraph}\n\n${closing}`;

  const linkedinShortNote = `Hi ${recipientFirst}, I'm a ${degreeText.split(',')[0]} building in ${skillsPhrase}${topProjects[0] ? ` (${topProjects[0].name})` : ''}. Following ${companyName}'s work closely — would appreciate connecting!`.slice(0, 295);

  return {
    generatorMode: 'domain_engine',
    subjectLines,
    bodyText,
    linkedinShortNote,
    aiReasoning,
    evidenceUsed,
  };
}

export function buildFollowUpRecommendations(db, userId) {
  const history = db
    .prepare('SELECT * FROM outreach_history WHERE user_id = ? ORDER BY sent_at DESC')
    .all(userId);
  const existingFollowUps = db
    .prepare('SELECT * FROM follow_ups WHERE user_id = ? ORDER BY recommended_date ASC')
    .all(userId);
  const apps = db
    .prepare('SELECT * FROM connect_applications WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId);

  const nowMs = Date.now();
  const byHistoryId = new Map(existingFollowUps.map((f) => [f.outreach_history_id, f]));

  const insFollowUp = db.prepare(`
    INSERT INTO follow_ups (
      id, user_id, outreach_history_id, application_id, company_id, contact_id,
      recommended_date, scheduled_date, status, priority, context_summary,
      suggested_draft, next_best_action, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, '', 'pending', ?, ?, ?, ?, ?, ?)
  `);

  for (const h of history) {
    if (h.response_status !== 'awaiting_reply') continue;
    if (byHistoryId.has(h.id)) continue;
    const sentMs = new Date(h.sent_at).getTime();
    const daysElapsed = Math.floor((nowMs - sentMs) / (1000 * 60 * 60 * 24));
    const recDate = new Date(sentMs + 5 * 24 * 60 * 60 * 1000).toISOString();
    const priority = daysElapsed >= 7 ? 'high' : daysElapsed >= 4 ? 'medium' : 'low';
    const nextAction =
      daysElapsed >= 14
        ? 'Final polite check-in or archive thread and try a second contact at the organization.'
        : daysElapsed >= 5
          ? 'Send a short, value-adding follow-up referencing recent progress or a project update.'
          : 'Wait until Day 5 before following up to respect recipient bandwidth.';
    const first = (h.recipient_name || 'there').split(' ')[0];
    const draft = `Hi ${first},\n\nHope you're doing well. Following up briefly on my note regarding ${h.company_name || 'your team'} ("${h.subject_line || 'earlier message'}"). Happy to share an updated link to my recent project work if helpful. Appreciate your time!\n`;
    const nowIso = new Date().toISOString();
    insFollowUp.run(
      `fu-${crypto.randomUUID()}`,
      userId,
      h.id,
      null,
      h.company_id || null,
      h.contact_id || null,
      recDate,
      priority,
      `Outreach sent to ${h.recipient_name || 'contact'} at ${h.company_name || 'company'} (${daysElapsed} day(s) ago, awaiting reply).`,
      draft,
      nextAction,
      nowIso,
      nowIso
    );
  }

  const allFollowUps = db
    .prepare(`
      SELECT f.*, oh.recipient_name, oh.company_name, oh.subject_line, oh.sent_at, oh.channel, oh.response_status
      FROM follow_ups f
      LEFT JOIN outreach_history oh ON oh.id = f.outreach_history_id
      WHERE f.user_id = ?
      ORDER BY CASE f.status WHEN 'pending' THEN 0 WHEN 'draft_ready' THEN 1 ELSE 2 END, f.recommended_date ASC
    `)
    .all(userId);

  return {
    followUps: allFollowUps.map((f) => {
      const sentMs = f.sent_at ? new Date(f.sent_at).getTime() : Date.now();
      const daysSinceSent = Math.max(0, Math.floor((nowMs - sentMs) / (1000 * 60 * 60 * 24)));
      return {
        id: f.id,
        outreachHistoryId: f.outreach_history_id,
        applicationId: f.application_id,
        companyId: f.company_id,
        contactId: f.contact_id,
        recipientName: f.recipient_name || 'Contact',
        companyName: f.company_name || '',
        subjectLine: f.subject_line || '',
        channel: f.channel || 'cold_email',
        sentAt: f.sent_at || f.created_at,
        daysSinceSent,
        recommendedDate: f.recommended_date,
        scheduledDate: f.scheduled_date,
        status: f.status,
        priority: f.priority,
        contextSummary: f.context_summary,
        suggestedDraft: f.suggested_draft,
        nextBestAction: f.next_best_action,
        dueNow: f.status === 'pending' && new Date(f.recommended_date).getTime() <= nowMs,
      };
    }),
    pendingApplicationCount: apps.filter((a) => ['Contacted', 'Applied', 'Interview'].includes(a.status)).length,
  };
}

export async function fetchLivePublicOpportunities(db, { query = '' } = {}) {
  const now = new Date().toISOString();
  const results = [];
  const errors = [];

  // Mark listings older than 30 days as stale
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('UPDATE opportunities SET is_stale = 1 WHERE last_verified_at < ? AND user_id IS NULL').run(thirtyDaysAgo);

  const upsertPublicOpp = db.prepare(`
    INSERT INTO opportunities (
      id, company_id, user_id, company_name, title, role_type, engineering_domain,
      work_mode, location, experience_level, required_skills_json, eligibility_criteria_json,
      description, source_name, source_url, verification_status, is_stale, last_verified_at, created_at
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified_active', 0, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      location = excluded.location,
      work_mode = excluded.work_mode,
      required_skills_json = excluded.required_skills_json,
      last_verified_at = excluded.last_verified_at,
      is_stale = 0
  `);

  const companies = db.prepare('SELECT id, name FROM companies').all();
  const findCompanyId = (name) => {
    const clean = String(name || '').trim().toLowerCase();
    return companies.find((c) => c.name.toLowerCase() === clean || clean.includes(c.name.toLowerCase()))?.id || null;
  };

  // Source 1: Remotive Public Jobs API (Software / Data / AI / Engineering remote jobs)
  try {
    const url = query
      ? `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=12`
      : 'https://remotive.com/api/remote-jobs?category=software-dev&limit=12';
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = await res.json();
      const jobs = Array.isArray(data?.jobs) ? data.jobs.slice(0, 10) : [];
      for (const job of jobs) {
        if (!job?.title || !job?.company_name || !job?.url) continue;
        const id = `opp-remotive-${job.id}`;
        const skills = Array.isArray(job.tags) ? job.tags.slice(0, 6) : [];
        const roleType = /intern/i.test(job.title) ? 'internship' : 'full_time';
        const domain = /ml|ai|data|python/i.test(`${job.title} ${skills.join(' ')}`)
          ? 'AI & Machine Learning'
          : 'Computer Science & Software';
        upsertPublicOpp.run(
          id,
          findCompanyId(job.company_name),
          job.company_name,
          job.title,
          roleType,
          domain,
          'Remote',
          job.candidate_required_location || 'Remote',
          /intern|junior|entry/i.test(job.title) ? 'Student / Entry Level' : 'General / Check Posting',
          JSON.stringify(skills),
          JSON.stringify(['Verify exact location & eligibility on official Remotive / company posting']),
          String(job.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 420),
          'Remotive Public Job API',
          job.url,
          now,
          now
        );
        results.push({ id, company: job.company_name, title: job.title, source: 'Remotive Public Job API' });
      }
    } else {
      errors.push(`Remotive API returned HTTP ${res.status}`);
    }
  } catch (err) {
    errors.push(`Remotive Public API unavailable (${err?.name === 'TimeoutError' ? 'timeout' : 'network unreachable'})`);
  }

  // Source 2: Arbeitnow Public Job Board API
  try {
    const res = await fetch('https://www.arbeitnow.com/api/job-board-api', {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const data = await res.json();
      const jobs = Array.isArray(data?.data) ? data.data.slice(0, 10) : [];
      for (const job of jobs) {
        if (!job?.title || !job?.company_name || !job?.url) continue;
        const slugHash = crypto.createHash('sha1').update(`${job.slug || job.url}`).digest('hex').slice(0, 12);
        const id = `opp-arbeitnow-${slugHash}`;
        const skills = Array.isArray(job.tags) ? job.tags.slice(0, 6) : [];
        const roleType = /intern|working student/i.test(job.title) ? 'internship' : 'full_time';
        upsertPublicOpp.run(
          id,
          findCompanyId(job.company_name),
          job.company_name,
          job.title,
          roleType,
          /ai|ml|data/i.test(job.title) ? 'AI & Machine Learning' : 'Computer Science & Software',
          job.remote ? 'Remote' : 'Onsite / Hybrid',
          job.location || 'Europe / Remote',
          /intern|junior|working student/i.test(job.title) ? 'Student / Entry Level' : 'Check Posting',
          JSON.stringify(skills),
          JSON.stringify(['Check language & visa/location criteria on source link']),
          String(job.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 420),
          'Arbeitnow Public Job API',
          job.url,
          now,
          now
        );
        results.push({ id, company: job.company_name, title: job.title, source: 'Arbeitnow Public Job API' });
      }
    } else {
      errors.push(`Arbeitnow API returned HTTP ${res.status}`);
    }
  } catch (err) {
    errors.push(`Arbeitnow Public API unavailable (${err?.name === 'TimeoutError' ? 'timeout' : 'network unreachable'})`);
  }

  return {
    syncedCount: results.length,
    syncedItems: results,
    errors,
    status: results.length > 0 ? 'synced' : 'unavailable',
    syncedAt: now,
  };
}
