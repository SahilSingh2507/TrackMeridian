import crypto from 'node:crypto';

function safeJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export function toLocalDateKey(isoOrDate, timeZone = '', offsetMinutes = 0) {
  const dateObj = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(dateObj.getTime())) return '';

  if (timeZone) {
    try {
      const formatted = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(dateObj);
      if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
        return formatted;
      }
    } catch {
      // Invalid IANA timezone string; fall back to offsetMinutes
    }
  }

  const offsetMs = Number.isFinite(Number(offsetMinutes)) ? Number(offsetMinutes) * 60000 : 0;
  const shifted = new Date(dateObj.getTime() - offsetMs);
  return shifted.toISOString().slice(0, 10);
}

export function addDaysToDateKey(dateKey, deltaDays) {
  const [y, m, d] = String(dateKey).split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function computeIntensityLevel(count) {
  if (!count || count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count <= 4) return 3;
  return 4;
}

/**
 * Synchronizes qualifying completed MERIDIAN activities for a user into `user_activity_events`.
 * - Strictly ignores passive lesson/note views or incomplete attempts.
 * - Uses UNIQUE(user_id, dedupe_key) to prevent duplicate events from inflating counts.
 */
export function syncUserActivityEvents(db, userId) {
  const now = new Date().toISOString();

  const insertEvent = db.prepare(`
    INSERT OR IGNORE INTO user_activity_events (
      id, user_id, category, event_type, title, entity_id, dedupe_key, occurred_at, metadata_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const deleteByDedupe = db.prepare(
    'DELETE FROM user_activity_events WHERE user_id = ? AND dedupe_key = ?'
  );

  // 1. Coding Arena: Accepted coding submissions (deduplicated per problem)
  const acceptedCoding = db
    .prepare(`
      SELECT cs.problem_id, MIN(cs.submitted_at) AS first_accepted_at, cp.title, cp.difficulty, cs.language
      FROM coding_submissions cs
      JOIN coding_problems cp ON cp.id = cs.problem_id
      WHERE cs.user_id = ? AND cs.mode = 'submit' AND cs.status = 'Accepted'
      GROUP BY cs.problem_id
    `)
    .all(userId);

  for (const row of acceptedCoding) {
    insertEvent.run(
      `uae-${crypto.randomUUID()}`,
      userId,
      'Coding Arena',
      'coding_accepted',
      `Solved "${row.title}" (${row.language})`,
      row.problem_id,
      `coding:${row.problem_id}`,
      row.first_accepted_at,
      JSON.stringify({ difficulty: row.difficulty, language: row.language }),
      now
    );
  }

  // 2. Practice Arena: Submitted assessment sessions & completed legacy drills
  const submittedAssessments = db
    .prepare(`
      SELECT id, session_type, title, score_percent, total_questions, correct_count, submitted_at
      FROM assessment_sessions
      WHERE user_id = ? AND status = 'submitted' AND submitted_at IS NOT NULL
    `)
    .all(userId);

  for (const sess of submittedAssessments) {
    insertEvent.run(
      `uae-${crypto.randomUUID()}`,
      userId,
      'Practice Arena',
      'assessment_submitted',
      `Completed "${sess.title}" (${Math.round(sess.score_percent)}%)`,
      sess.id,
      `assessment:${sess.id}`,
      sess.submitted_at,
      JSON.stringify({
        sessionType: sess.session_type,
        scorePercent: Math.round(sess.score_percent),
        correctCount: sess.correct_count,
        totalQuestions: sess.total_questions,
      }),
      now
    );
  }

  const legacyAttempts = db
    .prepare(`
      SELECT question_id, category, MIN(created_at) AS first_at
      FROM user_practice_attempts
      WHERE user_id = ? AND is_correct = 1
      GROUP BY question_id
    `)
    .all(userId);

  for (const att of legacyAttempts) {
    insertEvent.run(
      `uae-${crypto.randomUUID()}`,
      userId,
      'Practice Arena',
      'practice_drill_passed',
      `Completed ${att.category} practice drill`,
      att.question_id,
      `practice_q:${att.question_id}`,
      att.first_at,
      JSON.stringify({ category: att.category }),
      now
    );
  }

  // 3. Learning Hub: Completed lessons/resources (progress >= 100 ONLY; viewing < 100 does NOT count)
  const learningRows = db
    .prepare(`
      SELECT uli.resource_id, uli.progress, uli.updated_at, lr.title, lr.resource_type
      FROM user_learning_items uli
      JOIN learning_resources lr ON lr.id = uli.resource_id
      WHERE uli.user_id = ?
    `)
    .all(userId);

  for (const item of learningRows) {
    const dedupeKey = `learning:${item.resource_id}`;
    if (item.progress >= 100) {
      insertEvent.run(
        `uae-${crypto.randomUUID()}`,
        userId,
        'Learning Hub',
        'resource_completed',
        `Completed "${item.title}"`,
        item.resource_id,
        dedupeKey,
        item.updated_at,
        JSON.stringify({ resourceType: item.resource_type }),
        now
      );
    } else {
      deleteByDedupe.run(userId, dedupeKey);
    }
  }

  // Topic Mastery from Industry Roadmap (ONLY practiced/mastered with quiz/exercise proof; NEVER notes_read alone)
  const topicRows = db
    .prepare(`
      SELECT role_id, topic_id, topic_title, mastery_status, best_quiz_score, exercises_completed_json, last_studied_at
      FROM user_topic_mastery
      WHERE user_id = ?
    `)
    .all(userId);

  for (const tm of topicRows) {
    const dedupeKey = `topic_mastery:${tm.role_id}:${tm.topic_id}`;
    const exercises = safeJson(tm.exercises_completed_json, []);
    if (
      (tm.mastery_status === 'mastered' || tm.mastery_status === 'practiced') &&
      (exercises.length > 0 || tm.best_quiz_score > 0)
    ) {
      insertEvent.run(
        `uae-${crypto.randomUUID()}`,
        userId,
        'Learning Hub',
        'topic_mastered',
        `${tm.mastery_status === 'mastered' ? 'Mastered' : 'Practiced'} "${tm.topic_title}"`,
        tm.topic_id,
        dedupeKey,
        tm.last_studied_at,
        JSON.stringify({ roleId: tm.role_id, masteryStatus: tm.mastery_status, bestQuizScore: tm.best_quiz_score }),
        now
      );
    } else {
      deleteByDedupe.run(userId, dedupeKey);
    }
  }

  // 4. Career Roadmap: Completed milestones (completed = 1) & completed tool projects
  const roadmapProgress = db
    .prepare(`
      SELECT urp.milestone_id, urp.completed, urp.completed_at, urp.updated_at,
             rm.title AS milestone_title, rm.skill_name, cr.title AS roadmap_title
      FROM user_roadmap_progress urp
      JOIN roadmap_milestones rm ON rm.id = urp.milestone_id
      JOIN career_roadmaps cr ON cr.id = urp.roadmap_id
      WHERE urp.user_id = ?
    `)
    .all(userId);

  for (const rp of roadmapProgress) {
    const dedupeKey = `roadmap_milestone:${rp.milestone_id}`;
    if (rp.completed === 1) {
      insertEvent.run(
        `uae-${crypto.randomUUID()}`,
        userId,
        'Career Roadmap',
        'milestone_completed',
        `Completed milestone: "${rp.milestone_title}"`,
        rp.milestone_id,
        dedupeKey,
        rp.completed_at || rp.updated_at,
        JSON.stringify({ skillName: rp.skill_name, roadmapTitle: rp.roadmap_title }),
        now
      );
    } else {
      deleteByDedupe.run(userId, dedupeKey);
    }
  }

  const toolRows = db
    .prepare('SELECT role_id, tool_name, project_completed, updated_at FROM user_tool_progress WHERE user_id = ?')
    .all(userId);

  for (const tp of toolRows) {
    const dedupeKey = `tool_project:${tp.role_id}:${tp.tool_name}`;
    if (tp.project_completed === 1) {
      insertEvent.run(
        `uae-${crypto.randomUUID()}`,
        userId,
        'Career Roadmap',
        'tool_lab_completed',
        `Completed ${tp.tool_name} applied lab`,
        tp.tool_name,
        dedupeKey,
        tp.updated_at,
        JSON.stringify({ roleId: tp.role_id }),
        now
      );
    } else {
      deleteByDedupe.run(userId, dedupeKey);
    }
  }

  // 5. Projects: Completed industry projects & completed user portfolio builds
  const indProjects = db
    .prepare('SELECT role_id, project_id, status, updated_at FROM user_industry_project_progress WHERE user_id = ?')
    .all(userId);

  for (const ip of indProjects) {
    const dedupeKey = `industry_project:${ip.role_id}:${ip.project_id}`;
    if (ip.status === 'completed') {
      insertEvent.run(
        `uae-${crypto.randomUUID()}`,
        userId,
        'Projects',
        'industry_project_completed',
        `Completed industry project (${ip.project_id})`,
        ip.project_id,
        dedupeKey,
        ip.updated_at,
        JSON.stringify({ roleId: ip.role_id }),
        now
      );
    } else {
      deleteByDedupe.run(userId, dedupeKey);
    }
  }

  const userProjects = db
    .prepare('SELECT id, name, status, readiness, created_at FROM user_projects WHERE user_id = ?')
    .all(userId);

  for (const up of userProjects) {
    const dedupeKey = `user_project:${up.id}`;
    const isCompleted =
      /completed|verified|shipped|production/i.test(up.status || '') || Number(up.readiness) >= 80;
    if (isCompleted) {
      insertEvent.run(
        `uae-${crypto.randomUUID()}`,
        userId,
        'Projects',
        'project_milestone_completed',
        `Completed project build: "${up.name}" (${up.readiness}%)`,
        up.id,
        dedupeKey,
        up.created_at,
        JSON.stringify({ status: up.status, readiness: up.readiness }),
        now
      );
    }
  }

  // 6. Certifications: 100% completed Career Roadmaps + user-logged verified certifications
  const roadmaps = db.prepare('SELECT id, title, updated_at FROM career_roadmaps WHERE user_id = ?').all(userId);
  for (const rm of roadmaps) {
    const counts = db
      .prepare(`
        SELECT COUNT(*) AS total,
               SUM(CASE WHEN COALESCE(urp.completed, 0) = 1 THEN 1 ELSE 0 END) AS done
        FROM roadmap_milestones rm
        LEFT JOIN user_roadmap_progress urp ON urp.milestone_id = rm.id AND urp.user_id = ?
        WHERE rm.roadmap_id = ?
      `)
      .get(userId, rm.id);
    const dedupeKey = `roadmap_cert:${rm.id}`;
    if (counts.total > 0 && counts.done === counts.total) {
      insertEvent.run(
        `uae-${crypto.randomUUID()}`,
        userId,
        'Certifications',
        'roadmap_credential_earned',
        `Completed full Career Roadmap credential: "${rm.title}"`,
        rm.id,
        dedupeKey,
        rm.updated_at,
        JSON.stringify({ milestonesCount: counts.total }),
        now
      );
    } else {
      deleteByDedupe.run(userId, dedupeKey);
    }
  }

  const certs = db
    .prepare('SELECT id, title, issuer, completed_at FROM user_certifications WHERE user_id = ?')
    .all(userId);
  for (const c of certs) {
    insertEvent.run(
      `uae-${crypto.randomUUID()}`,
      userId,
      'Certifications',
      'certification_completed',
      `Completed certification: "${c.title}"${c.issuer ? ` (${c.issuer})` : ''}`,
      c.id,
      `cert:${c.id}`,
      c.completed_at,
      JSON.stringify({ issuer: c.issuer }),
      now
    );
  }
}

export function getPassportActivityReport(db, userId, { year, timeZone = '', offsetMinutes = 0 } = {}) {
  syncUserActivityEvents(db, userId);

  const todayLocal = toLocalDateKey(new Date(), timeZone, offsetMinutes);
  const currentYear = Number(todayLocal.slice(0, 4)) || new Date().getFullYear();
  const selectedYear = Number(year) >= 2020 && Number(year) <= currentYear + 1 ? Number(year) : currentYear;

  const allEvents = db
    .prepare('SELECT * FROM user_activity_events WHERE user_id = ? ORDER BY occurred_at DESC')
    .all(userId);

  const byDateAllTime = new Map();
  const yearsSet = new Set([currentYear, currentYear - 1]);

  for (const ev of allEvents) {
    const dateKey = toLocalDateKey(ev.occurred_at, timeZone, offsetMinutes);
    if (!dateKey) continue;
    const evYear = Number(dateKey.slice(0, 4));
    if (evYear) yearsSet.add(evYear);

    if (!byDateAllTime.has(dateKey)) {
      byDateAllTime.set(dateKey, []);
    }
    byDateAllTime.get(dateKey).push({
      id: ev.id,
      category: ev.category,
      eventType: ev.event_type,
      title: ev.title,
      occurredAt: ev.occurred_at,
      metadata: safeJson(ev.metadata_json, {}),
    });
  }

  // All-time longest streak across sorted unique active local dates
  const sortedDates = Array.from(byDateAllTime.keys()).sort();
  let longestStreak = 0;
  let running = 0;
  let prevDate = '';
  for (const d of sortedDates) {
    if (prevDate && addDaysToDateKey(prevDate, 1) === d) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevDate = d;
  }

  // Current streak (consecutive days ending today or yesterday in user's local timezone)
  let currentStreak = 0;
  let cursor = todayLocal;
  if (!byDateAllTime.has(cursor)) {
    cursor = addDaysToDateKey(todayLocal, -1);
  }
  while (cursor && byDateAllTime.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  // Selected year summary & day entries
  const yearPrefix = `${selectedYear}-`;
  const days = {};
  let yearTotalActivities = 0;
  let yearTotalActiveDays = 0;

  for (const [dateKey, tasks] of byDateAllTime.entries()) {
    if (!dateKey.startsWith(yearPrefix)) continue;
    yearTotalActiveDays += 1;
    yearTotalActivities += tasks.length;
    const categories = Array.from(new Set(tasks.map((t) => t.category)));
    days[dateKey] = {
      date: dateKey,
      count: tasks.length,
      intensity: computeIntensityLevel(tasks.length),
      categories,
      tasks,
    };
  }

  const availableYears = Array.from(yearsSet).sort((a, b) => b - a);

  return {
    selectedYear,
    availableYears,
    todayLocal,
    stats: {
      totalActiveDays: yearTotalActiveDays,
      currentStreak,
      longestStreak,
      totalActivities: yearTotalActivities,
      allTimeActiveDays: byDateAllTime.size,
      allTimeActivities: allEvents.length,
    },
    days,
  };
}
