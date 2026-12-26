import crypto from 'node:crypto';
import { CAREER_TAXONOMY_SEED } from './careerTaxonomy.mjs';
import {
  INDUSTRY_ROLE_PROFILES,
  buildContentCoverageReport,
  buildProfileForSpecialization,
  getAllIndustryCategories,
} from './industryCareerCatalog.mjs';
import { getHandwrittenNotesForTopic } from './handwrittenNotesEngine.mjs';
import { getIndustryResourcesForRole, verifyYouTubeUrlLive } from './youtubeResourceEngine.mjs';
import { generateDynamicStudyContent } from './aiContentGenerator.mjs';

function safeJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export function resolveRoleProfile(db, roleIdOrSpecId) {
  const clean = String(roleIdOrSpecId || '').trim();
  const direct = INDUSTRY_ROLE_PROFILES.find(
    (p) => p.roleId === clean || p.specializationId === clean
  );
  if (direct) return direct;

  const specId = clean.startsWith('role-') ? clean.slice(5) : clean;
  const specRow = db.prepare('SELECT * FROM career_specializations WHERE id = ?').get(specId);
  if (!specRow) return null;
  const catRow = db.prepare('SELECT * FROM career_categories WHERE id = ?').get(specRow.category_id);
  if (!catRow) return null;

  return buildProfileForSpecialization(
    {
      id: specRow.id,
      categoryId: specRow.category_id,
      name: specRow.name,
      aliases: safeJson(specRow.aliases_json, []),
      coreSkills: safeJson(specRow.core_skills_json, []),
      targetRoles: safeJson(specRow.target_roles_json, []),
      summary: specRow.summary,
    },
    {
      id: catRow.id,
      name: catRow.name,
      slug: catRow.slug,
      description: catRow.description,
    }
  );
}

export function computeUserProgression(db, userId, roleProfile) {
  const allTopics = roleProfile.modules.flatMap((m) => m.topics);
  const topicRows = db
    .prepare('SELECT * FROM user_topic_mastery WHERE user_id = ? AND role_id = ?')
    .all(userId, roleProfile.roleId);
  const topicMap = {};
  for (const r of topicRows) {
    topicMap[r.topic_id] = {
      topicId: r.topic_id,
      topicTitle: r.topic_title,
      notesRead: Boolean(r.notes_read),
      exercisesCompleted: safeJson(r.exercises_completed_json, []),
      quizAttempts: r.quiz_attempts,
      bestQuizScore: r.best_quiz_score,
      masteryStatus: r.mastery_status,
      revisionCount: r.revision_count,
      nextRevisionAt: r.next_revision_at,
      lastStudiedAt: r.last_studied_at,
    };
  }

  // Topic & Skill Mastery Score (35% weight)
  let topicPoints = 0;
  let masteredCount = 0;
  let practicedCount = 0;
  let inProgressCount = 0;
  const revisionDue = [];
  const nowMs = Date.now();

  for (const t of allTopics) {
    const prog = topicMap[t.id];
    if (!prog) continue;
    if (prog.masteryStatus === 'mastered') {
      topicPoints += 1;
      masteredCount += 1;
    } else if (prog.masteryStatus === 'practiced') {
      topicPoints += 0.55;
      practicedCount += 1;
    } else if (prog.masteryStatus === 'in_progress') {
      topicPoints += 0.25;
      inProgressCount += 1;
    }
    if (prog.nextRevisionAt && new Date(prog.nextRevisionAt).getTime() <= nowMs) {
      revisionDue.push({
        topicId: t.id,
        topicTitle: t.title,
        nextRevisionAt: prog.nextRevisionAt,
        masteryStatus: prog.masteryStatus,
      });
    }
  }
  const topicPct = allTopics.length ? Math.round((topicPoints / allTopics.length) * 100) : 0;

  // Tool Training Score (25% weight)
  const toolRows = db
    .prepare('SELECT * FROM user_tool_progress WHERE user_id = ? AND role_id = ?')
    .all(userId, roleProfile.roleId);
  const toolMap = {};
  for (const r of toolRows) {
    toolMap[r.tool_name] = {
      toolName: r.tool_name,
      exercisesDone: safeJson(r.exercises_done_json, []),
      projectCompleted: Boolean(r.project_completed),
      updatedAt: r.updated_at,
    };
  }
  let totalToolTasks = 0;
  let doneToolTasks = 0;
  for (const tool of roleProfile.tools) {
    const exCount = (tool.guidedExercises || []).length;
    totalToolTasks += exCount + 1; // exercises + realistic tool project
    const p = toolMap[tool.name];
    if (p) {
      doneToolTasks += Math.min(exCount, p.exercisesDone.length) + (p.projectCompleted ? 1 : 0);
    }
  }
  const toolPct = totalToolTasks ? Math.round((doneToolTasks / totalToolTasks) * 100) : 0;

  // Industry Projects Score (25% weight)
  const projRows = db
    .prepare('SELECT * FROM user_industry_project_progress WHERE user_id = ? AND role_id = ?')
    .all(userId, roleProfile.roleId);
  const projectMap = {};
  for (const r of projRows) {
    projectMap[r.project_id] = {
      projectId: r.project_id,
      completedSteps: safeJson(r.completed_steps_json, []),
      deliverablesChecked: safeJson(r.deliverables_checked_json, []),
      status: r.status,
      reflectionNotes: r.reflection_notes,
      linkedUserProjectId: r.linked_user_project_id,
      updatedAt: r.updated_at,
    };
  }
  let totalProjPoints = 0;
  let doneProjPoints = 0;
  for (const proj of roleProfile.projects) {
    const unitMax = (proj.steps?.length || 1) + (proj.deliverables?.length || 1);
    totalProjPoints += unitMax;
    const p = projectMap[proj.id];
    if (p) {
      doneProjPoints += Math.min(proj.steps?.length || 1, p.completedSteps.length) +
        Math.min(proj.deliverables?.length || 1, p.deliverablesChecked.length);
    }
  }
  const projectPct = totalProjPoints ? Math.round((doneProjPoints / totalProjPoints) * 100) : 0;

  // Placement & Interview Readiness Score (15% weight)
  const placeRow = db
    .prepare('SELECT * FROM user_placement_readiness WHERE user_id = ? AND role_id = ?')
    .get(userId, roleProfile.roleId);
  const placement = placeRow
    ? {
        practicedQuestions: safeJson(placeRow.practiced_questions_json, []),
        caseStudyCompleted: Boolean(placeRow.case_study_completed),
        caseStudyNotes: placeRow.case_study_notes || '',
        toolAssessmentCompleted: Boolean(placeRow.tool_assessment_completed),
        resumeKeywordsChecked: safeJson(placeRow.resume_keywords_checked_json, []),
        projectPitchNotes: placeRow.project_pitch_notes || '',
      }
    : {
        practicedQuestions: [],
        caseStudyCompleted: false,
        caseStudyNotes: '',
        toolAssessmentCompleted: false,
        resumeKeywordsChecked: [],
        projectPitchNotes: '',
      };

  const qTotal = Math.max(1, (roleProfile.placementPrep.interviewQuestions || []).length);
  const kwTotal = Math.max(1, (roleProfile.placementPrep.resumeKeywords || []).length);
  const placementPct = Math.round(
    (
      (Math.min(qTotal, placement.practicedQuestions.length) / qTotal) * 0.4 +
      (placement.caseStudyCompleted ? 0.25 : 0) +
      (placement.toolAssessmentCompleted ? 0.2 : 0) +
      (Math.min(kwTotal, placement.resumeKeywordsChecked.length) / kwTotal) * 0.15
    ) * 100
  );

  const overallReadiness = Math.round(
    topicPct * 0.35 + toolPct * 0.25 + projectPct * 0.25 + placementPct * 0.15
  );

  // User existing skills vs essential skills gap check
  const userProfile = db.prepare('SELECT career_interests_json FROM user_profiles WHERE user_id = ?').get(userId);
  const userSkillsTable = db.prepare('SELECT name, current_score FROM user_skills WHERE user_id = ?').all(userId);
  const interests = userProfile ? safeJson(userProfile.career_interests_json, {}) : {};
  const knownSkillNames = new Set([
    ...(Array.isArray(interests.currentSkills) ? interests.currentSkills : []),
    ...userSkillsTable.filter((s) => s.current_score >= 60).map((s) => s.name),
  ].map((s) => String(s).trim().toLowerCase()));

  const essentialSkills = roleProfile.skillCategories
    .flatMap((c) => c.skills)
    .filter((s) => s.priority === 'essential');

  const skillGapAnalysis = essentialSkills.map((sk) => {
    const skL = sk.name.toLowerCase();
    const matched = [...knownSkillNames].some((k) => skL.includes(k) || k.includes(skL.split(/[(&,]/)[0].trim()));
    return {
      skillName: sk.name,
      priority: sk.priority,
      status: matched || masteredCount >= allTopics.length ? 'Covered / Evidenced' : 'Gap to Close',
    };
  });

  return {
    roleId: roleProfile.roleId,
    roleTitle: roleProfile.roleTitle,
    overallReadiness,
    readinessTier:
      overallReadiness >= 80
        ? 'Interview Ready'
        : overallReadiness >= 50
          ? 'Building Industry Proof'
          : overallReadiness >= 20
            ? 'Core Foundations Active'
            : 'Getting Started',
    criteriaBreakdown: [
      { key: 'topics', label: 'Topic Mastery & Verification Quizzes', weightPercent: 35, scorePercent: topicPct },
      { key: 'tools', label: 'Industry Tools & Guided Labs', weightPercent: 25, scorePercent: toolPct },
      { key: 'projects', label: 'Real Engineering Projects', weightPercent: 25, scorePercent: projectPct },
      { key: 'placement', label: 'Interview, Case Study & Resume Prep', weightPercent: 15, scorePercent: placementPct },
    ],
    stats: {
      totalTopics: allTopics.length,
      masteredCount,
      practicedCount,
      inProgressCount,
      doneToolTasks,
      totalToolTasks,
      completedProjectsCount: Object.values(projectMap).filter((p) => p.status === 'completed').length,
      totalProjectsCount: roleProfile.projects.length,
    },
    topicProgress: topicMap,
    toolProgress: toolMap,
    projectProgress: projectMap,
    placementProgress: placement,
    revisionDue,
    skillGapAnalysis,
    disclaimer:
      'Readiness scores reflect verified study, exercise, project, and assessment evidence on MERIDIAN. Readiness tracking guides preparation and does not guarantee placement or hiring outcomes.',
  };
}

export async function handleIndustryRoadmapRoutes({
  req,
  res,
  pathname,
  method,
  urlObj,
  db,
  userId,
  readJsonBody,
  sendJson,
}) {
  // 1. Public/Authenticated Multidisciplinary Industry Catalog + Coverage Report
  if (method === 'GET' && pathname === '/api/roadmap/industry/catalog') {
    const categories = getAllIndustryCategories(CAREER_TAXONOMY_SEED);
    const rolesByDomain = categories.map((cat) => {
      const roles = cat.specializations.flatMap((sp) => {
        const direct = INDUSTRY_ROLE_PROFILES.find((p) => p.specializationId === sp.id);
        if (direct) {
          return [{
            roleId: direct.roleId,
            roleTitle: direct.roleTitle,
            specializationId: sp.id,
            specializationName: sp.name,
            domainId: cat.id,
            domainName: cat.name,
            domainSlug: cat.slug,
            isBenchmarkRole: direct.isBenchmarkRole,
            headline: direct.headline,
            coreSkills: sp.coreSkills,
          }];
        }
        return (sp.targetRoles || [sp.name]).slice(0, 2).map((rTitle, idx) => ({
          roleId: idx === 0 ? `role-${sp.id}` : `role-${sp.id}-${idx}`,
          roleTitle: rTitle,
          specializationId: sp.id,
          specializationName: sp.name,
          domainId: cat.id,
          domainName: cat.name,
          domainSlug: cat.slug,
          isBenchmarkRole: false,
          headline: sp.summary,
          coreSkills: sp.coreSkills,
        }));
      });

      return {
        categoryId: cat.id,
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        specializationsCount: cat.specializations.length,
        roles,
      };
    });

    return sendJson(res, 200, {
      domains: rolesByDomain,
      benchmarkRoles: INDUSTRY_ROLE_PROFILES.filter((r) => r.isBenchmarkRole).map((r) => ({
        roleId: r.roleId,
        roleTitle: r.roleTitle,
        domainName: r.domainName,
        specializationId: r.specializationId,
        headline: r.headline,
      })),
      coverageReport: buildContentCoverageReport(CAREER_TAXONOMY_SEED),
    });
  }

  // 2. Get full Job Role Blueprint (Skill Map, Modules, Topics, Tools, Projects, Placement Prep, Resources)
  const roleMatch = pathname.match(/^\/api\/roadmap\/industry\/role\/([^/]+)$/);
  if (method === 'GET' && roleMatch) {
    const rawId = decodeURIComponent(roleMatch[1]);
    // Support role-spec-xxx-1 alias mapping back to spec-xxx
    const normalizedId = rawId.replace(/-\d+$/, '');
    const profile = resolveRoleProfile(db, rawId) || resolveRoleProfile(db, normalizedId);
    if (!profile) {
      return sendJson(res, 404, { error: 'Industry job role not found.' });
    }
    const resources = await getIndustryResourcesForRole({
      roleProfile: profile,
      topicTitle: urlObj.searchParams.get('topic') || '',
      db,
    });
    const progression = userId ? computeUserProgression(db, userId, profile) : null;
    return sendJson(res, 200, { roleProfile: profile, resources, progression });
  }

  // 3. Get Handwritten Advanced Notes + Custom SVG Diagram Spec + Topic Quiz
  if (method === 'GET' && pathname === '/api/roadmap/industry/notes') {
    const roleId = urlObj.searchParams.get('roleId') || '';
    const topicId = urlObj.searchParams.get('topicId') || '';
    const profile = resolveRoleProfile(db, roleId) || resolveRoleProfile(db, roleId.replace(/-\d+$/, ''));
    if (!profile) return sendJson(res, 404, { error: 'Role not found.' });

    const allTopics = profile.modules.flatMap((m) => m.topics);
    const topic = allTopics.find((t) => t.id === topicId) || allTopics[0];
    if (!topic) return sendJson(res, 404, { error: 'Topic not found.' });

    const notes = getHandwrittenNotesForTopic({ roleProfile: profile, topic });
    // Strip answer key index from client response? Keep quiz check via POST /progression/topic, or send sanitized quiz
    const sanitizedNotes = {
      ...notes,
      quiz: (notes.quiz || []).map((q) => ({
        id: q.id,
        prompt: q.prompt,
        options: q.options,
      })),
    };
    return sendJson(res, 200, { notes: sanitizedNotes });
  }

  // 4. Industry Resource Engine (YouTube & Practitioner Lookup)
  if (method === 'GET' && pathname === '/api/roadmap/resources') {
    const roleId = urlObj.searchParams.get('roleId') || 'role-aiml-engineer';
    const topic = urlObj.searchParams.get('topic') || '';
    const profile = resolveRoleProfile(db, roleId) || INDUSTRY_ROLE_PROFILES[0];
    const resources = await getIndustryResourcesForRole({ roleProfile: profile, topicTitle: topic, db });
    return sendJson(res, 200, resources);
  }

  // 5. Live YouTube oEmbed / Data API Verification
  if (method === 'POST' && pathname === '/api/roadmap/resources/verify') {
    const body = await readJsonBody(req);
    const result = await verifyYouTubeUrlLive(body.videoUrl);
    return sendJson(res, 200, result);
  }

  // Everything below requires authenticated user
  if (!userId) return false;

  // 6. AIContentGenerator Endpoint
  if (method === 'POST' && pathname === '/api/roadmap/ai-generate') {
    const body = await readJsonBody(req);
    const profile = resolveRoleProfile(db, body.roleId) || INDUSTRY_ROLE_PROFILES[0];
    const generated = await generateDynamicStudyContent({
      mode: body.mode || 'deep_dive_note',
      roleProfile: profile,
      topicTitle: body.topicTitle || '',
      customPrompt: body.customPrompt || '',
      toolName: body.toolName || '',
    });
    return sendJson(res, 200, { generated });
  }

  // 7. Get User Progression & Transparent Readiness Score
  if (method === 'GET' && pathname === '/api/roadmap/progression') {
    const roleId = urlObj.searchParams.get('roleId') || 'role-aiml-engineer';
    const profile = resolveRoleProfile(db, roleId) || resolveRoleProfile(db, roleId.replace(/-\d+$/, ''));
    if (!profile) return sendJson(res, 404, { error: 'Role not found.' });
    return sendJson(res, 200, { progression: computeUserProgression(db, userId, profile) });
  }

  // 8. Update Topic Learning Activity (NEVER marks mastered just for viewing!)
  if (method === 'POST' && pathname === '/api/roadmap/progression/topic') {
    const body = await readJsonBody(req);
    const profile = resolveRoleProfile(db, body.roleId) || resolveRoleProfile(db, String(body.roleId || '').replace(/-\d+$/, ''));
    if (!profile) return sendJson(res, 404, { error: 'Role not found.' });

    const allTopics = profile.modules.flatMap((m) => m.topics);
    const topic = allTopics.find((t) => t.id === body.topicId);
    if (!topic) return sendJson(res, 404, { error: 'Topic not found.' });

    const existing = db
      .prepare('SELECT * FROM user_topic_mastery WHERE user_id = ? AND role_id = ? AND topic_id = ?')
      .get(userId, profile.roleId, topic.id);

    const now = new Date().toISOString();
    let notesRead = existing ? existing.notes_read : 0;
    let exercisesCompleted = existing ? safeJson(existing.exercises_completed_json, []) : [];
    let quizAttempts = existing ? existing.quiz_attempts : 0;
    let bestQuizScore = existing ? existing.best_quiz_score : 0;
    let revisionCount = existing ? existing.revision_count : 0;
    let nextRevisionAt = existing?.next_revision_at || null;
    let quizFeedback = null;

    if (body.action === 'mark_notes_read') {
      notesRead = 1;
    } else if (body.action === 'toggle_exercise') {
      const idx = Number(body.exerciseIndex);
      if (Number.isInteger(idx) && idx >= 0 && idx < topic.exercises.length) {
        if (exercisesCompleted.includes(idx)) {
          exercisesCompleted = exercisesCompleted.filter((i) => i !== idx);
        } else {
          exercisesCompleted = [...exercisesCompleted, idx];
        }
      }
    } else if (body.action === 'submit_quiz') {
      const notes = getHandwrittenNotesForTopic({ roleProfile: profile, topic });
      const quiz = notes.quiz || [];
      const answers = body.answers || {};
      let correct = 0;
      const details = quiz.map((q) => {
        const chosen = Number(answers[q.id]);
        const ok = chosen === q.correctIndex;
        if (ok) correct += 1;
        return {
          questionId: q.id,
          isCorrect: ok,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        };
      });
      const score = quiz.length ? Math.round((correct / quiz.length) * 100) : 100;
      quizAttempts += 1;
      bestQuizScore = Math.max(bestQuizScore, score);
      if (score >= 70) {
        revisionCount += 1;
        const days = revisionCount === 1 ? 3 : revisionCount === 2 ? 7 : 21;
        nextRevisionAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
      }
      quizFeedback = { score, correct, total: quiz.length, passed: score >= 70, details };
    } else if (body.action === 'complete_revision') {
      revisionCount += 1;
      const days = revisionCount <= 1 ? 3 : revisionCount === 2 ? 7 : 21;
      nextRevisionAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    }

    // Strict Mastery Gate: requires notesRead AND >=1 practical exercise AND bestQuizScore >= 70
    let masteryStatus = 'not_started';
    if (notesRead && exercisesCompleted.length > 0 && bestQuizScore >= 70) {
      masteryStatus = 'mastered';
    } else if (notesRead && (exercisesCompleted.length > 0 || quizAttempts > 0)) {
      masteryStatus = 'practiced';
    } else if (notesRead || exercisesCompleted.length > 0 || quizAttempts > 0) {
      masteryStatus = 'in_progress';
    }

    db.prepare(`
      INSERT INTO user_topic_mastery (
        id, user_id, role_id, topic_id, topic_title, notes_read, exercises_completed_json,
        quiz_attempts, best_quiz_score, mastery_status, revision_count, next_revision_at, last_studied_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, role_id, topic_id) DO UPDATE SET
        notes_read = excluded.notes_read,
        exercises_completed_json = excluded.exercises_completed_json,
        quiz_attempts = excluded.quiz_attempts,
        best_quiz_score = excluded.best_quiz_score,
        mastery_status = excluded.mastery_status,
        revision_count = excluded.revision_count,
        next_revision_at = excluded.next_revision_at,
        last_studied_at = excluded.last_studied_at
    `).run(
      existing?.id || `utm-${crypto.randomUUID()}`,
      userId,
      profile.roleId,
      topic.id,
      topic.title,
      notesRead,
      JSON.stringify(exercisesCompleted),
      quizAttempts,
      bestQuizScore,
      masteryStatus,
      revisionCount,
      nextRevisionAt,
      now
    );

    return sendJson(res, 200, {
      quizFeedback,
      progression: computeUserProgression(db, userId, profile),
    });
  }

  // 9. Update Tool Learning Workspace Progress
  if (method === 'POST' && pathname === '/api/roadmap/progression/tool') {
    const body = await readJsonBody(req);
    const profile = resolveRoleProfile(db, body.roleId) || resolveRoleProfile(db, String(body.roleId || '').replace(/-\d+$/, ''));
    if (!profile) return sendJson(res, 404, { error: 'Role not found.' });

    const tool = profile.tools.find((t) => t.name === body.toolName);
    if (!tool) return sendJson(res, 404, { error: 'Tool not found for this role.' });

    const existing = db
      .prepare('SELECT * FROM user_tool_progress WHERE user_id = ? AND role_id = ? AND tool_name = ?')
      .get(userId, profile.roleId, tool.name);

    let exercisesDone = existing ? safeJson(existing.exercises_done_json, []) : [];
    let projectCompleted = existing ? existing.project_completed : 0;

    if (body.action === 'toggle_exercise') {
      const idx = Number(body.exerciseIndex);
      if (Number.isInteger(idx) && idx >= 0 && idx < (tool.guidedExercises || []).length) {
        exercisesDone = exercisesDone.includes(idx)
          ? exercisesDone.filter((i) => i !== idx)
          : [...exercisesDone, idx];
      }
    } else if (body.action === 'toggle_project') {
      projectCompleted = projectCompleted ? 0 : 1;
    }

    db.prepare(`
      INSERT INTO user_tool_progress (id, user_id, role_id, tool_name, exercises_done_json, project_completed, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, role_id, tool_name) DO UPDATE SET
        exercises_done_json = excluded.exercises_done_json,
        project_completed = excluded.project_completed,
        updated_at = excluded.updated_at
    `).run(
      existing?.id || `utp-${crypto.randomUUID()}`,
      userId,
      profile.roleId,
      tool.name,
      JSON.stringify(exercisesDone),
      projectCompleted,
      new Date().toISOString()
    );

    return sendJson(res, 200, { progression: computeUserProgression(db, userId, profile) });
  }

  // 10. Update Industry Project Progress + Optional Sync to Project Intelligence Lab
  if (method === 'POST' && pathname === '/api/roadmap/progression/project') {
    const body = await readJsonBody(req);
    const profile = resolveRoleProfile(db, body.roleId) || resolveRoleProfile(db, String(body.roleId || '').replace(/-\d+$/, ''));
    if (!profile) return sendJson(res, 404, { error: 'Role not found.' });

    const proj = profile.projects.find((p) => p.id === body.projectId);
    if (!proj) return sendJson(res, 404, { error: 'Project not found.' });

    const existing = db
      .prepare('SELECT * FROM user_industry_project_progress WHERE user_id = ? AND role_id = ? AND project_id = ?')
      .get(userId, profile.roleId, proj.id);

    let completedSteps = existing ? safeJson(existing.completed_steps_json, []) : [];
    let deliverablesChecked = existing ? safeJson(existing.deliverables_checked_json, []) : [];
    let reflectionNotes = existing?.reflection_notes || '';
    let linkedUserProjectId = existing?.linked_user_project_id || null;

    if (body.action === 'toggle_step') {
      const idx = Number(body.index);
      if (Number.isInteger(idx) && idx >= 0 && idx < proj.steps.length) {
        completedSteps = completedSteps.includes(idx)
          ? completedSteps.filter((i) => i !== idx)
          : [...completedSteps, idx];
      }
    } else if (body.action === 'toggle_deliverable') {
      const idx = Number(body.index);
      if (Number.isInteger(idx) && idx >= 0 && idx < proj.deliverables.length) {
        deliverablesChecked = deliverablesChecked.includes(idx)
          ? deliverablesChecked.filter((i) => i !== idx)
          : [...deliverablesChecked, idx];
      }
    } else if (body.action === 'save_notes') {
      reflectionNotes = String(body.reflectionNotes || '');
    } else if (body.action === 'sync_to_project_lab') {
      const readinessPct = Math.max(
        25,
        Math.round(
          ((completedSteps.length + deliverablesChecked.length) /
            Math.max(1, proj.steps.length + proj.deliverables.length)) * 100
        )
      );
      if (!linkedUserProjectId) {
        linkedUserProjectId = `uproj-${crypto.randomUUID()}`;
        const share = Math.max(10, Math.round(100 / Math.max(1, proj.toolsAndSoftware.length)));
        const stack = proj.toolsAndSoftware.map((t) => ({ name: t, share }));
        db.prepare(`
          INSERT INTO user_projects (id, user_id, name, tagline, status, readiness, repo_url, stack_json, architecture_nodes_json, featured_in_passport, created_at)
          VALUES (?, ?, ?, ?, ?, ?, '', ?, ?, 1, ?)
        `).run(
          linkedUserProjectId,
          userId,
          proj.title,
          `${profile.roleTitle} Portfolio Deliverable`,
          readinessPct === 100 ? 'Verified Ready' : 'In Progress',
          readinessPct,
          JSON.stringify(stack),
          JSON.stringify(proj.toolsAndSoftware),
          new Date().toISOString()
        );
      } else {
        db.prepare('UPDATE user_projects SET readiness = ?, status = ? WHERE id = ? AND user_id = ?').run(
          readinessPct,
          readinessPct === 100 ? 'Verified Ready' : 'In Progress',
          linkedUserProjectId,
          userId
        );
      }
    }

    const totalItems = proj.steps.length + proj.deliverables.length;
    const doneItems = completedSteps.length + deliverablesChecked.length;
    const status = doneItems === 0 ? 'not_started' : doneItems >= totalItems ? 'completed' : 'in_progress';

    db.prepare(`
      INSERT INTO user_industry_project_progress (
        id, user_id, role_id, project_id, completed_steps_json, deliverables_checked_json,
        status, reflection_notes, linked_user_project_id, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, role_id, project_id) DO UPDATE SET
        completed_steps_json = excluded.completed_steps_json,
        deliverables_checked_json = excluded.deliverables_checked_json,
        status = excluded.status,
        reflection_notes = excluded.reflection_notes,
        linked_user_project_id = excluded.linked_user_project_id,
        updated_at = excluded.updated_at
    `).run(
      existing?.id || `uipp-${crypto.randomUUID()}`,
      userId,
      profile.roleId,
      proj.id,
      JSON.stringify(completedSteps),
      JSON.stringify(deliverablesChecked),
      status,
      reflectionNotes,
      linkedUserProjectId,
      new Date().toISOString()
    );

    return sendJson(res, 200, {
      linkedUserProjectId,
      progression: computeUserProgression(db, userId, profile),
    });
  }

  // 11. Update Placement Preparation Progress
  if (method === 'POST' && pathname === '/api/roadmap/progression/placement') {
    const body = await readJsonBody(req);
    const profile = resolveRoleProfile(db, body.roleId) || resolveRoleProfile(db, String(body.roleId || '').replace(/-\d+$/, ''));
    if (!profile) return sendJson(res, 404, { error: 'Role not found.' });

    const existing = db
      .prepare('SELECT * FROM user_placement_readiness WHERE user_id = ? AND role_id = ?')
      .get(userId, profile.roleId);

    let practicedQuestions = existing ? safeJson(existing.practiced_questions_json, []) : [];
    let caseStudyCompleted = existing ? existing.case_study_completed : 0;
    let caseStudyNotes = existing?.case_study_notes || '';
    let toolAssessmentCompleted = existing ? existing.tool_assessment_completed : 0;
    let resumeKeywordsChecked = existing ? safeJson(existing.resume_keywords_checked_json, []) : [];
    let projectPitchNotes = existing?.project_pitch_notes || '';

    if (body.action === 'toggle_question') {
      const idx = Number(body.index);
      practicedQuestions = practicedQuestions.includes(idx)
        ? practicedQuestions.filter((i) => i !== idx)
        : [...practicedQuestions, idx];
    } else if (body.action === 'save_case_study') {
      caseStudyCompleted = body.completed ? 1 : 0;
      caseStudyNotes = String(body.notes ?? caseStudyNotes);
    } else if (body.action === 'toggle_tool_assessment') {
      toolAssessmentCompleted = toolAssessmentCompleted ? 0 : 1;
    } else if (body.action === 'toggle_resume_keyword') {
      const kw = String(body.keyword || '');
      resumeKeywordsChecked = resumeKeywordsChecked.includes(kw)
        ? resumeKeywordsChecked.filter((k) => k !== kw)
        : [...resumeKeywordsChecked, kw];
    } else if (body.action === 'save_pitch') {
      projectPitchNotes = String(body.notes || '');
    }

    db.prepare(`
      INSERT INTO user_placement_readiness (
        id, user_id, role_id, practiced_questions_json, case_study_completed,
        case_study_notes, tool_assessment_completed, resume_keywords_checked_json,
        project_pitch_notes, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, role_id) DO UPDATE SET
        practiced_questions_json = excluded.practiced_questions_json,
        case_study_completed = excluded.case_study_completed,
        case_study_notes = excluded.case_study_notes,
        tool_assessment_completed = excluded.tool_assessment_completed,
        resume_keywords_checked_json = excluded.resume_keywords_checked_json,
        project_pitch_notes = excluded.project_pitch_notes,
        updated_at = excluded.updated_at
    `).run(
      existing?.id || `upr-${crypto.randomUUID()}`,
      userId,
      profile.roleId,
      JSON.stringify(practicedQuestions),
      caseStudyCompleted,
      caseStudyNotes,
      toolAssessmentCompleted,
      JSON.stringify(resumeKeywordsChecked),
      projectPitchNotes,
      new Date().toISOString()
    );

    return sendJson(res, 200, { progression: computeUserProgression(db, userId, profile) });
  }

  return false;
}
