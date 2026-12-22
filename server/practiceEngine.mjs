import crypto from 'node:crypto';

const DIFFICULTY_RANK = {
  Beginner: 1,
  Intermediate: 2,
  Advanced: 3,
  Expert: 4,
};

function safeJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export function sanitizeQuestionForClient(qRow, includeAnswer = false) {
  const base = {
    id: qRow.id,
    categoryId: qRow.category_id,
    domainId: qRow.domain_id,
    topicId: qRow.topic_id,
    department: qRow.department,
    domainName: qRow.domain_name,
    topicName: qRow.topic_name,
    difficulty: qRow.difficulty,
    questionType: qRow.question_type,
    sectionKind: qRow.section_kind,
    prompt: qRow.prompt,
    options: safeJson(qRow.options_json, []),
    tags: safeJson(qRow.tags_json, []),
    estimatedSeconds: qRow.estimated_seconds,
    sourceProvenance: qRow.source_provenance,
  };

  if (includeAnswer) {
    base.correctAnswer = safeJson(qRow.correct_answer_json, null);
    base.explanation = qRow.explanation;
  }
  return base;
}

export function getUserPersonalizationContext(db, userId) {
  const profile = db.prepare('SELECT career_interests_json FROM user_profiles WHERE user_id = ?').get(userId);
  const academic = db.prepare('SELECT department, branch, degree, current_year FROM academic_information WHERE user_id = ?').get(userId);
  const primaryRoadmap = db
    .prepare('SELECT * FROM career_roadmaps WHERE user_id = ? ORDER BY is_primary DESC, created_at DESC LIMIT 1')
    .get(userId);
  const skills = db.prepare('SELECT name, domain, current_score FROM user_skills WHERE user_id = ?').all(userId);

  let completedMilestones = [];
  if (primaryRoadmap) {
    completedMilestones = db
      .prepare(`
        SELECT rm.id, rm.title, rm.skill_name, rm.stage_name
        FROM user_roadmap_progress urp
        JOIN roadmap_milestones rm ON rm.id = urp.milestone_id
        WHERE urp.user_id = ? AND urp.roadmap_id = ? AND urp.completed = 1
      `)
      .all(userId, primaryRoadmap.id);
  }

  const interests = safeJson(profile?.career_interests_json || '{}', {});
  const categories = db.prepare('SELECT * FROM assessment_categories ORDER BY sort_order ASC').all();
  const domains = db.prepare('SELECT * FROM assessment_domains ORDER BY sort_order ASC').all();

  const contextTokens = [
    academic?.department || '',
    academic?.branch || '',
    primaryRoadmap?.title || '',
    primaryRoadmap?.category_name || '',
    primaryRoadmap?.target_role || '',
    ...(Array.isArray(interests.domains) ? interests.domains : []),
    ...(Array.isArray(interests.targetRoles) ? interests.targetRoles : []),
    ...(Array.isArray(interests.currentSkills) ? interests.currentSkills : []),
    ...(Array.isArray(interests.targetSkills) ? interests.targetSkills : []),
    ...skills.map((s) => s.name),
    ...completedMilestones.map((m) => `${m.skill_name} ${m.title}`),
  ]
    .join(' ')
    .toLowerCase();

  // Map academic department to primary assessment category
  const deptText = `${academic?.department || ''} ${academic?.branch || ''} ${primaryRoadmap?.category_name || ''}`.toLowerCase();
  let recommendedCategoryId = 'cat-cse-it';
  if (/ai|machine learning|data science|deep learning|llm|nlp/i.test(deptText)) {
    recommendedCategoryId = 'cat-ai-ml';
  } else if (/electronics|vlsi|embedded|communication|ece/i.test(deptText)) {
    recommendedCategoryId = 'cat-ece';
  } else if (/electrical|power|eee|control/i.test(deptText)) {
    recommendedCategoryId = 'cat-eee';
  } else if (/mechanical|thermal|cad|automotive|robotics/i.test(deptText)) {
    recommendedCategoryId = 'cat-mech';
  } else if (/civil|structural|geotech|bim|construction/i.test(deptText)) {
    recommendedCategoryId = 'cat-civil';
  } else if (/aerospace|aviation|flight|propulsion|cfd/i.test(deptText)) {
    recommendedCategoryId = 'cat-aero';
  }

  // Score domains by relevance to user's roadmap, department, and interests
  const relevantDomains = domains
    .map((dom) => {
      const keywords = safeJson(dom.roadmap_keywords_json, []);
      let relevance = 0;
      if (dom.category_id === recommendedCategoryId) relevance += 3;
      if (dom.category_id === 'cat-cse-it' && recommendedCategoryId === 'cat-ai-ml') relevance += 1;
      for (const kw of keywords) {
        if (contextTokens.includes(String(kw).toLowerCase())) relevance += 2;
      }
      return { ...dom, relevance };
    })
    .filter((d) => d.relevance > 0)
    .sort((a, b) => b.relevance - a.relevance);

  return {
    academic: academic || null,
    primaryRoadmap: primaryRoadmap
      ? {
          id: primaryRoadmap.id,
          title: primaryRoadmap.title,
          categoryName: primaryRoadmap.category_name,
          targetRole: primaryRoadmap.target_role,
          specializationId: primaryRoadmap.specialization_id,
          skillGaps: safeJson(primaryRoadmap.skill_gaps_json, []),
        }
      : null,
    completedMilestones,
    skills,
    categories,
    recommendedCategoryId,
    relevantDomainIds: relevantDomains.map((d) => d.id),
  };
}

export function selectQuestionsForSession(db, userId, config) {
  const {
    sessionType = 'theory',
    mode = 'standard',
    categoryId = '',
    domainIds = [],
    excludeDomainIds = [],
    topicNames = [],
    difficulty = 'All',
    questionCount = 10,
    sectionDistribution = null,
  } = config;

  const personal = getUserPersonalizationContext(db, userId);

  const recentIds = new Set(
    db
      .prepare(`
        SELECT question_id FROM assessment_answers
        WHERE user_id = ? AND answered_at IS NOT NULL
        ORDER BY answered_at DESC LIMIT 30
      `)
      .all(userId)
      .map((r) => r.question_id)
  );

  const coverageRows = db.prepare('SELECT * FROM user_domain_coverage WHERE user_id = ?').all(userId);
  const weakDomainIds = new Set(
    coverageRows.filter((c) => c.status === 'Needs Improvement').map((c) => c.domain_id)
  );

  const pickFromPool = (pool, count) => {
    if (pool.length === 0 || count <= 0) return [];
    const fresh = pool.filter((q) => !recentIds.has(q.id));
    const orderedPool = [
      ...shuffleBalancedByDomain(fresh, weakDomainIds, mode === 'weak_topics'),
      ...shuffleBalancedByDomain(
        pool.filter((q) => recentIds.has(q.id)),
        weakDomainIds,
        mode === 'weak_topics'
      ),
    ];
    return orderedPool.slice(0, count);
  };

  // Placement simulation with explicit section distribution
  if (sectionDistribution && typeof sectionDistribution === 'object') {
    const selected = [];
    const usedIds = new Set();
    for (const [domId, targetCount] of Object.entries(sectionDistribution)) {
      let rows = db
        .prepare('SELECT * FROM assessment_questions WHERE is_active = 1 AND domain_id = ?')
        .all(domId);
      if (difficulty && difficulty !== 'All' && difficulty !== 'Mixed') {
        const diffFiltered = rows.filter((r) => r.difficulty === difficulty);
        if (diffFiltered.length > 0) rows = diffFiltered;
      }
      const picked = pickFromPool(rows.filter((r) => !usedIds.has(r.id)), Number(targetCount) || 0);
      for (const q of picked) {
        usedIds.add(q.id);
        selected.push(q);
      }
    }
    return selected;
  }

  let allActive = db.prepare('SELECT * FROM assessment_questions WHERE is_active = 1').all();

  if (sessionType === 'aptitude') {
    allActive = allActive.filter((q) => q.section_kind === 'aptitude');
  } else if (sessionType === 'theory') {
    allActive = allActive.filter((q) => q.section_kind === 'theory');
  } else if (sessionType === 'randomized') {
    allActive = allActive.filter((q) => q.section_kind === 'theory');
  }

  if (categoryId && categoryId !== 'all') {
    allActive = allActive.filter((q) => q.category_id === categoryId);
  }

  const includeSet = new Set(Array.isArray(domainIds) ? domainIds.filter(Boolean) : []);
  const excludeSet = new Set(Array.isArray(excludeDomainIds) ? excludeDomainIds.filter(Boolean) : []);

  if (includeSet.size > 0) {
    allActive = allActive.filter((q) => includeSet.has(q.domain_id));
  } else if (sessionType === 'randomized' && !categoryId && personal.relevantDomainIds.length > 0) {
    const relSet = new Set(personal.relevantDomainIds);
    const roadmapMatched = allActive.filter((q) => relSet.has(q.domain_id));
    if (roadmapMatched.length >= Math.min(4, questionCount)) {
      allActive = roadmapMatched;
    }
  }

  if (excludeSet.size > 0) {
    allActive = allActive.filter((q) => !excludeSet.has(q.domain_id));
  }

  if (Array.isArray(topicNames) && topicNames.length > 0) {
    const topicSet = new Set(topicNames);
    const byTopic = allActive.filter((q) => topicSet.has(q.topic_name));
    if (byTopic.length > 0) allActive = byTopic;
  }

  if (mode === 'weak_topics' && weakDomainIds.size > 0) {
    const weakPool = allActive.filter((q) => weakDomainIds.has(q.domain_id));
    if (weakPool.length >= Math.min(3, questionCount)) {
      allActive = weakPool;
    }
  }

  if (difficulty && difficulty !== 'All' && difficulty !== 'Mixed') {
    const exactDiff = allActive.filter((q) => q.difficulty === difficulty);
    if (exactDiff.length > 0) {
      allActive = exactDiff;
    }
  }

  return pickFromPool(allActive, Math.max(1, Math.min(50, Number(questionCount) || 10)));
}

function shuffleBalancedByDomain(questions, weakDomainIds, prioritizeWeak) {
  const buckets = new Map();
  for (const q of questions) {
    if (!buckets.has(q.domain_id)) buckets.set(q.domain_id, []);
    buckets.get(q.domain_id).push(q);
  }
  for (const arr of buckets.values()) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
  const domainKeys = Array.from(buckets.keys()).sort((a, b) => {
    if (prioritizeWeak) {
      const aWeak = weakDomainIds.has(a) ? 0 : 1;
      const bWeak = weakDomainIds.has(b) ? 0 : 1;
      if (aWeak !== bWeak) return aWeak - bWeak;
    }
    return Math.random() - 0.5;
  });

  const result = [];
  let added = true;
  while (added) {
    added = false;
    for (const key of domainKeys) {
      const arr = buckets.get(key);
      if (arr && arr.length > 0) {
        result.push(arr.shift());
        added = true;
      }
    }
  }
  return result;
}

export function gradeQuestionAnswer(questionRow, selectedAnswer) {
  const correct = safeJson(questionRow.correct_answer_json, null);
  if (!correct || selectedAnswer === null || selectedAnswer === undefined) {
    return { attempted: false, isCorrect: false };
  }

  if (correct.kind === 'single') {
    const idx = selectedAnswer.index;
    if (idx === null || idx === undefined || idx === '') {
      return { attempted: false, isCorrect: false };
    }
    return { attempted: true, isCorrect: Number(idx) === Number(correct.index) };
  }

  if (correct.kind === 'multiple') {
    const arr = Array.isArray(selectedAnswer.indices)
      ? Array.from(new Set(selectedAnswer.indices.map(Number))).sort((a, b) => a - b)
      : [];
    if (arr.length === 0) return { attempted: false, isCorrect: false };
    const expected = Array.from(new Set((correct.indices || []).map(Number))).sort((a, b) => a - b);
    const match =
      arr.length === expected.length && arr.every((val, idx) => val === expected[idx]);
    return { attempted: true, isCorrect: match };
  }

  if (correct.kind === 'numerical') {
    const raw = selectedAnswer.value;
    if (raw === null || raw === undefined || String(raw).trim() === '') {
      return { attempted: false, isCorrect: false };
    }
    const num = Number(String(raw).replace(/[,%₹\s]/g, ''));
    if (!Number.isFinite(num)) return { attempted: true, isCorrect: false };
    const tol = typeof correct.tolerance === 'number' ? correct.tolerance : 0.05;
    return { attempted: true, isCorrect: Math.abs(num - Number(correct.value)) <= tol };
  }

  return { attempted: false, isCorrect: false };
}

export function computeCoverageStatus({ theoryAttempts, theoryLatestScore, codingAttempts, codingSolved }) {
  if (theoryAttempts === 0 && codingAttempts === 0) return 'Not Started';
  if (theoryAttempts < 3 && codingSolved === 0 && codingAttempts < 2) {
    return 'In Progress';
  }

  const hasTheory = theoryAttempts >= 3 && typeof theoryLatestScore === 'number';
  const hasCoding = codingAttempts > 0;
  const codingScore = hasCoding ? (codingSolved > 0 ? 100 : 25) : null;

  let combined = 0;
  if (hasTheory && codingScore !== null) {
    combined = Math.round(theoryLatestScore * 0.55 + codingScore * 0.45);
  } else if (hasTheory) {
    combined = Math.round(theoryLatestScore);
  } else if (codingScore !== null) {
    combined = codingScore;
  }

  if (combined >= 75 && (!hasTheory || theoryLatestScore >= 70)) {
    return 'Strong Performance';
  }
  if (combined < 55 || (hasTheory && theoryLatestScore < 55)) {
    return 'Needs Improvement';
  }
  return 'Assessed';
}

export function updateDomainCoverageForUser(db, userId, domainIds) {
  const uniqueIds = Array.from(new Set(domainIds.filter(Boolean)));
  const now = new Date().toISOString();

  for (const domainId of uniqueIds) {
    const theoryRows = db
      .prepare(`
        SELECT aa.is_correct, aa.answered_at, aq.difficulty, sess.submitted_at, sess.score_percent
        FROM assessment_answers aa
        JOIN assessment_questions aq ON aq.id = aa.question_id
        JOIN assessment_sessions sess ON sess.id = aa.session_id
        WHERE aa.user_id = ? AND aq.domain_id = ? AND sess.status = 'submitted'
        ORDER BY sess.submitted_at DESC
      `)
      .all(userId, domainId);

    const theoryAttempts = theoryRows.length;
    const theoryCorrect = theoryRows.filter((r) => r.is_correct === 1).length;

    // Group by session to calculate latest and best domain session scores
    const bySession = new Map();
    for (const r of theoryRows) {
      const key = r.submitted_at || now;
      if (!bySession.has(key)) bySession.set(key, { total: 0, correct: 0 });
      const entry = bySession.get(key);
      entry.total += 1;
      if (r.is_correct === 1) entry.correct += 1;
    }
    const sessionScores = Array.from(bySession.values()).map((s) =>
      Math.round((s.correct / Math.max(1, s.total)) * 100)
    );
    const theoryLatestScore = sessionScores.length > 0 ? sessionScores[0] : null;
    const theoryBestScore = sessionScores.length > 0 ? Math.max(...sessionScores) : null;

    const codingRows = db
      .prepare(`
        SELECT cs.problem_id, cs.status, cs.passed_cases, cs.total_cases, cs.submitted_at, cp.difficulty
        FROM coding_submissions cs
        JOIN coding_problems cp ON cp.id = cs.problem_id
        WHERE cs.user_id = ? AND cp.domain_id = ? AND cs.mode = 'submit'
        ORDER BY cs.submitted_at DESC
      `)
      .all(userId, domainId);

    const codingAttempts = codingRows.length;
    const solvedProblemIds = new Set(
      codingRows.filter((c) => c.status === 'Accepted').map((c) => c.problem_id)
    );
    const codingSolved = solvedProblemIds.size;
    const codingBestScore =
      codingRows.length > 0
        ? Math.max(
            ...codingRows.map((c) =>
              c.total_cases > 0 ? Math.round((c.passed_cases / c.total_cases) * 100) : 0
            )
          )
        : null;

    let highestDifficulty = '';
    let maxRank = 0;
    for (const r of [...theoryRows, ...codingRows]) {
      const rank = DIFFICULTY_RANK[r.difficulty] || 0;
      if (rank > maxRank) {
        maxRank = rank;
        highestDifficulty = r.difficulty;
      }
    }

    const status = computeCoverageStatus({
      theoryAttempts,
      theoryLatestScore,
      codingAttempts,
      codingSolved,
    });

    const latestDates = [theoryRows[0]?.submitted_at, codingRows[0]?.submitted_at].filter(Boolean).sort();
    const lastAssessedAt = latestDates.length > 0 ? latestDates[latestDates.length - 1] : null;

    db.prepare(`
      INSERT INTO user_domain_coverage (
        id, user_id, domain_id, theory_attempts, theory_correct, theory_latest_score, theory_best_score,
        coding_attempts, coding_solved, coding_best_score, highest_difficulty, status, last_assessed_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, domain_id) DO UPDATE SET
        theory_attempts = excluded.theory_attempts,
        theory_correct = excluded.theory_correct,
        theory_latest_score = excluded.theory_latest_score,
        theory_best_score = excluded.theory_best_score,
        coding_attempts = excluded.coding_attempts,
        coding_solved = excluded.coding_solved,
        coding_best_score = excluded.coding_best_score,
        highest_difficulty = excluded.highest_difficulty,
        status = excluded.status,
        last_assessed_at = excluded.last_assessed_at,
        updated_at = excluded.updated_at
    `).run(
      `udc-${crypto.randomUUID()}`,
      userId,
      domainId,
      theoryAttempts,
      theoryCorrect,
      theoryLatestScore,
      theoryBestScore,
      codingAttempts,
      codingSolved,
      codingBestScore,
      highestDifficulty,
      status,
      lastAssessedAt,
      now
    );

    // Sync with Skill Intelligence only when sufficient real evidence exists
    if (theoryAttempts >= 3 || codingSolved >= 1) {
      const domRow = db.prepare('SELECT name FROM assessment_domains WHERE id = ?').get(domainId);
      if (domRow) {
        const evidenceScore = Math.round(
          typeof theoryLatestScore === 'number' && typeof codingBestScore === 'number'
            ? theoryLatestScore * 0.55 + codingBestScore * 0.45
            : typeof theoryLatestScore === 'number'
              ? theoryLatestScore
              : codingBestScore || 0
        );
        const existingSkill = db
          .prepare('SELECT id, current_score FROM user_skills WHERE user_id = ? AND LOWER(name) = LOWER(?)')
          .get(userId, domRow.name);
        if (existingSkill) {
          const delta = evidenceScore - existingSkill.current_score;
          db.prepare(`
            UPDATE user_skills
            SET current_score = ?, delta = ?, recommendation = ?, last_assessed_at = ?
            WHERE id = ?
          `).run(
            evidenceScore,
            delta,
            status === 'Needs Improvement'
              ? `Practice Arena identified gaps in ${domRow.name}. Revisit fundamentals and retry.`
              : `Verified via Practice Arena (${status}).`,
            now,
            existingSkill.id
          );
        } else {
          db.prepare(`
            INSERT INTO user_skills (id, user_id, name, domain, current_score, target_score, delta, recommendation, last_assessed_at)
            VALUES (?, ?, ?, 'Practice Arena', ?, 85, 0, ?, ?)
          `).run(
            `usk-${crypto.randomUUID()}`,
            userId,
            domRow.name,
            evidenceScore,
            `Assessed in Practice Arena (${status}).`,
            now
          );
        }
      }
    }
  }
}

export function computeRealStreakDays(db, userId) {
  const dates = new Set();
  const addDate = (iso) => {
    if (!iso) return;
    const d = String(iso).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) dates.add(d);
  };

  db.prepare("SELECT submitted_at FROM assessment_sessions WHERE user_id = ? AND status = 'submitted'")
    .all(userId)
    .forEach((r) => addDate(r.submitted_at));
  db.prepare('SELECT submitted_at FROM coding_submissions WHERE user_id = ?')
    .all(userId)
    .forEach((r) => addDate(r.submitted_at));
  db.prepare('SELECT created_at FROM user_practice_attempts WHERE user_id = ?')
    .all(userId)
    .forEach((r) => addDate(r.created_at));

  if (dates.size === 0) return 0;

  const today = new Date();
  const toKey = (dt) => dt.toISOString().slice(0, 10);
  let cursor = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));

  if (!dates.has(toKey(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (!dates.has(toKey(cursor))) return 0;
  }

  let streak = 0;
  while (dates.has(toKey(cursor))) {
    streak++;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export function buildDomainCoverageReport(db, userId) {
  const personal = getUserPersonalizationContext(db, userId);
  const domains = db
    .prepare(`
      SELECT d.*, c.name AS category_name, c.slug AS category_slug, c.section_type
      FROM assessment_domains d
      JOIN assessment_categories c ON c.id = d.category_id
      ORDER BY d.sort_order ASC
    `)
    .all();

  const coverageMap = new Map(
    db.prepare('SELECT * FROM user_domain_coverage WHERE user_id = ?').all(userId).map((r) => [r.domain_id, r])
  );

  const learningResources = db.prepare('SELECT id, title, url, domains_json FROM learning_resources').all();
  const codingProblemCounts = new Map(
    db
      .prepare('SELECT domain_id, COUNT(*) AS cnt FROM coding_problems WHERE is_active = 1 GROUP BY domain_id')
      .all()
      .map((r) => [r.domain_id, r.cnt])
  );
  const questionCounts = new Map(
    db
      .prepare('SELECT domain_id, COUNT(*) AS cnt FROM assessment_questions WHERE is_active = 1 GROUP BY domain_id')
      .all()
      .map((r) => [r.domain_id, r.cnt])
  );

  const relevantSet = new Set(personal.relevantDomainIds);
  const milestoneText = personal.completedMilestones
    .map((m) => `${m.skill_name} ${m.title}`.toLowerCase())
    .join(' ');

  const entries = domains.map((d) => {
    const cov = coverageMap.get(d.id);
    const keywords = safeJson(d.roadmap_keywords_json, []);
    const hasCompletedMilestone = keywords.some((kw) => milestoneText.includes(String(kw).toLowerCase()));
    const isRoadmapAligned = relevantSet.has(d.id);
    const hasCoding = (codingProblemCounts.get(d.id) || 0) > 0;

    const matchingResource = learningResources.find((lr) => {
      const doms = safeJson(lr.domains_json, []).join(' ').toLowerCase();
      return keywords.some((kw) => doms.includes(String(kw).toLowerCase()));
    });

    const theoryStatus = !cov || cov.theory_attempts === 0
      ? 'Not Started'
      : cov.theory_attempts < 3
        ? 'In Progress'
        : (cov.theory_latest_score ?? 0) >= 75
          ? 'Strong Performance'
          : (cov.theory_latest_score ?? 0) < 55
            ? 'Needs Improvement'
            : 'Assessed';

    const codingStatus = !hasCoding
      ? 'Not Applicable'
      : !cov || cov.coding_attempts === 0
        ? 'Not Started'
        : cov.coding_solved > 0
          ? 'Strong Performance'
          : 'In Progress';

    const overallStatus = cov?.status || 'Not Started';

    let recommendedAction = 'Start Theory Assessment';
    if (overallStatus === 'Needs Improvement') {
      recommendedAction = matchingResource
        ? `Revisit "${matchingResource.title}" & retake`
        : 'Review explanations & retry weak topics';
    } else if (theoryStatus === 'Strong Performance' && hasCoding && codingStatus !== 'Strong Performance') {
      recommendedAction = 'Practice Coding Challenges';
    } else if (hasCompletedMilestone && overallStatus === 'Not Started') {
      recommendedAction = 'Verify completed roadmap milestone';
    } else if (overallStatus === 'In Progress') {
      recommendedAction = 'Complete >= 3 questions to establish baseline';
    } else if (overallStatus === 'Strong Performance') {
      recommendedAction = 'Advance to Expert / Mixed Challenge';
    }

    return {
      domainId: d.id,
      domainName: d.name,
      categoryId: d.category_id,
      categoryName: d.category_name,
      sectionType: d.section_type,
      isRoadmapAligned,
      hasCompletedMilestone,
      hasCodingProblems: hasCoding,
      availableQuestions: questionCounts.get(d.id) || 0,
      availableCodingProblems: codingProblemCounts.get(d.id) || 0,
      theoryStatus,
      codingStatus,
      overallStatus,
      theoryAttempts: cov?.theory_attempts || 0,
      theoryCorrect: cov?.theory_correct || 0,
      theoryLatestScore: cov?.theory_latest_score ?? null,
      theoryBestScore: cov?.theory_best_score ?? null,
      codingAttempts: cov?.coding_attempts || 0,
      codingSolved: cov?.coding_solved || 0,
      codingBestScore: cov?.coding_best_score ?? null,
      highestDifficulty: cov?.highest_difficulty || '—',
      lastAssessedAt: cov?.last_assessed_at || null,
      recommendedAction,
      recommendedResource: matchingResource ? { id: matchingResource.id, title: matchingResource.title, url: matchingResource.url } : null,
    };
  });

  return {
    primaryRoadmap: personal.primaryRoadmap,
    completedMilestonesCount: personal.completedMilestones.length,
    entries,
  };
}

export function buildAssessmentRecommendations(db, userId) {
  const coverage = buildDomainCoverageReport(db, userId);
  const recs = [];

  for (const entry of coverage.entries) {
    if (entry.overallStatus === 'Needs Improvement') {
      recs.push({
        id: `rec-weak-${entry.domainId}`,
        priority: 'High',
        targetSection: entry.sectionType === 'aptitude' ? 'aptitude' : 'theory',
        domainId: entry.domainId,
        title: `Strengthen ${entry.domainName}`,
        reason: `Recent assessment score (${entry.theoryLatestScore ?? 0}%) indicates conceptual gaps.`,
        actionLabel: 'Launch Targeted Drill',
      });
    } else if (
      entry.theoryStatus === 'Strong Performance' &&
      entry.hasCodingProblems &&
      entry.codingStatus !== 'Strong Performance'
    ) {
      recs.push({
        id: `rec-code-${entry.domainId}`,
        priority: 'Medium',
        targetSection: 'coding',
        domainId: entry.domainId,
        title: `Apply ${entry.domainName} in Code`,
        reason: `Your ${entry.domainName} theory is strong (${entry.theoryLatestScore}%), while coding implementation is not yet verified.`,
        actionLabel: 'Open Coding Arena',
      });
    } else if (entry.hasCompletedMilestone && entry.overallStatus === 'Not Started') {
      recs.push({
        id: `rec-mile-${entry.domainId}`,
        priority: 'High',
        targetSection: 'theory',
        domainId: entry.domainId,
        title: `Validate ${entry.domainName}`,
        reason: 'Recommended from your completed Career Roadmap milestone.',
        actionLabel: 'Verify Readiness',
      });
    }
  }

  // Fallback personalized recommendations from roadmap/department if user has no attempts yet
  if (recs.length === 0) {
    const aligned = coverage.entries.filter((e) => e.isRoadmapAligned && e.availableQuestions > 0).slice(0, 3);
    for (const e of aligned) {
      recs.push({
        id: `rec-start-${e.domainId}`,
        priority: 'Recommended',
        targetSection: e.hasCodingProblems ? 'coding' : 'theory',
        domainId: e.domainId,
        title: `Baseline Assessment: ${e.domainName}`,
        reason: coverage.primaryRoadmap
          ? `Aligned with your "${coverage.primaryRoadmap.title}" roadmap.`
          : 'Matched to your academic department.',
        actionLabel: 'Start Assessment',
      });
    }
  }

  return recs.slice(0, 6);
}
