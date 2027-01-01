import crypto from 'node:crypto';
import {
  COMPANY_INTERVIEW_PROFILES,
  DOMAIN_INTERVIEW_BLUEPRINTS,
  EXPERIENCE_LEVELS,
  INTERVIEW_MODES,
  resolveCanonicalDomainId,
} from './interviewDomainCatalog.mjs';
import {
  analyzeResumeContent,
  buildDetailedInterviewReport,
  buildSessionSetupContext,
  evaluatePracticalExercise,
  evaluateTurnAndGenerateFollowUp,
  evaluateWhiteboardDesign,
  extractTextFromUploadedResume,
} from './interviewEngine.mjs';
import { getLanguageRuntimes } from './codeRunner.mjs';

function safeJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function formatStudioSession(row) {
  return {
    id: row.id,
    domainId: row.domain_id,
    domainName: row.domain_name,
    specializationId: row.specialization_id,
    specializationName: row.specialization_name,
    targetRole: row.target_role,
    experienceLevel: row.experience_level,
    interviewMode: row.interview_mode,
    companyId: row.company_id,
    companyName: row.company_name,
    initialDifficulty: row.initial_difficulty,
    currentDifficulty: row.current_difficulty,
    status: row.status,
    voiceEnabled: Boolean(row.voice_enabled),
    turns: safeJson(row.turns_json, []),
    practical: safeJson(row.practical_json, null),
    whiteboard: safeJson(row.whiteboard_json, null),
    report: safeJson(row.report_json, null),
    evaluationSource: row.evaluation_source,
    overallScore: row.overall_score,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    updatedAt: row.updated_at,
  };
}

function getSpecializationsByCanonicalDomain(db) {
  const cats = db.prepare('SELECT id, name FROM career_categories').all();
  const specs = db.prepare('SELECT id, category_id, name, core_skills_json, target_roles_json, summary FROM career_specializations').all();
  const grouped = {};
  for (const key of Object.keys(DOMAIN_INTERVIEW_BLUEPRINTS)) {
    grouped[key] = [];
  }
  for (const sp of specs) {
    const cat = cats.find((c) => c.id === sp.category_id);
    const canonicalId = resolveCanonicalDomainId(
      `${sp.category_id} ${cat?.name || ''} ${sp.name}`
    );
    if (!grouped[canonicalId]) grouped[canonicalId] = [];
    grouped[canonicalId].push({
      id: sp.id,
      name: sp.name,
      coreSkills: safeJson(sp.core_skills_json, []),
      targetRoles: safeJson(sp.target_roles_json, []),
      summary: sp.summary,
    });
  }
  return grouped;
}

export async function handleInterviewRoutes({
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
  // 1. Studio Configuration & User Personalization Defaults
  if (method === 'GET' && pathname === '/api/interview/config') {
    const academic = db.prepare('SELECT * FROM academic_information WHERE user_id = ?').get(userId);
    const primaryRoadmap = db
      .prepare('SELECT * FROM career_roadmaps WHERE user_id = ? ORDER BY is_primary DESC, created_at DESC LIMIT 1')
      .get(userId);
    const projects = db
      .prepare('SELECT id, name, tagline, stack_json FROM user_projects WHERE user_id = ? ORDER BY created_at DESC LIMIT 5')
      .all(userId);
    const resumeRow = db
      .prepare('SELECT file_name, parsed_json, updated_at FROM user_interview_resumes WHERE user_id = ?')
      .get(userId);

    const recommendedDomainId = resolveCanonicalDomainId(
      `${primaryRoadmap?.category_name || ''} ${academic?.department || ''} ${academic?.branch || ''}`
    );

    const specsByDomain = getSpecializationsByCanonicalDomain(db);
    const domains = Object.values(DOMAIN_INTERVIEW_BLUEPRINTS).map((bp) => ({
      domainId: bp.domainId,
      domainName: bp.domainName,
      practicalType: bp.practicalType,
      whiteboardKind: bp.whiteboardKind,
      standards: bp.standards,
      coreSubjects: bp.coreSubjects,
      tools: bp.tools,
      rubricWeights: bp.rubricWeights,
      whiteboard: {
        title: bp.whiteboard.title,
        prompt: bp.whiteboard.prompt,
        nodePalette: bp.whiteboard.nodePalette,
      },
      specializations: specsByDomain[bp.domainId] || [],
    }));

    return sendJson(res, 200, {
      domains,
      interviewModes: INTERVIEW_MODES,
      experienceLevels: EXPERIENCE_LEVELS,
      companies: COMPANY_INTERVIEW_PROFILES,
      runtimes: getLanguageRuntimes(),
      personalization: {
        recommendedDomainId,
        department: academic?.department || '',
        branch: academic?.branch || '',
        primaryRoadmap: primaryRoadmap
          ? {
              id: primaryRoadmap.id,
              title: primaryRoadmap.title,
              targetRole: primaryRoadmap.target_role,
              specializationId: primaryRoadmap.specialization_id,
              experienceLevel: primaryRoadmap.experience_level,
            }
          : null,
        projects: projects.map((p) => ({
          id: p.id,
          name: p.name,
          tagline: p.tagline,
          stack: safeJson(p.stack_json, []),
        })),
      },
      savedResume: resumeRow
        ? {
            fileName: resumeRow.file_name,
            parsed: safeJson(resumeRow.parsed_json, null),
            updatedAt: resumeRow.updated_at,
          }
        : null,
      aiCapabilities: {
        liveAiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
        neuralTtsConfigured: Boolean(
          process.env.AZURE_SPEECH_KEY ||
            process.env.GOOGLE_TTS_API_KEY ||
            process.env.GEMINI_API_KEY ||
            process.env.ELEVENLABS_API_KEY ||
            process.env.OPENAI_API_KEY
        ),
        providerLabel: process.env.GEMINI_API_KEY
          ? 'Gemini Live Engine'
          : process.env.OPENAI_API_KEY
            ? 'OpenAI Live Engine'
            : 'MERIDIAN Domain Rubric & Execution Engine',
      },
    });
  }

  // 2. Resume Upload & Engineering Analysis
  if (method === 'POST' && pathname === '/api/interview/resume/analyze') {
    const body = await readJsonBody(req);
    const fileName = String(body.fileName || 'resume.txt').trim();
    const extractedText = extractTextFromUploadedResume({
      fileName,
      contentBase64: body.contentBase64 || '',
      rawText: body.resumeText || '',
    });

    if (!extractedText || extractedText.length < 30) {
      return sendJson(res, 400, {
        error: 'Unable to read enough text from this file. Upload a text-based PDF/TXT/MD or paste your resume content directly.',
      });
    }

    const academic = db.prepare('SELECT * FROM academic_information WHERE user_id = ?').get(userId);
    const parsed = await analyzeResumeContent({
      rawText: extractedText,
      fileName,
      fallbackAcademic: academic,
    });

    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO user_interview_resumes (user_id, file_name, raw_text, parsed_json, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        file_name = excluded.file_name,
        raw_text = excluded.raw_text,
        parsed_json = excluded.parsed_json,
        updated_at = excluded.updated_at
    `).run(userId, fileName, extractedText, JSON.stringify(parsed), now);

    return sendJson(res, 200, {
      fileName,
      parsed,
      updatedAt: now,
    });
  }

  // 2b. AI Text-to-Speech Synthesis (Azure Neerja Neural / Google Cloud en-IN Neural2 / ElevenLabs / OpenAI / Browser en-IN fallback)
  if (method === 'POST' && pathname === '/api/interview/tts') {
    const body = await readJsonBody(req);
    const text = String(body.text || '').trim().slice(0, 1500);
    if (!text) return sendJson(res, 400, { error: 'Text is required for TTS.' });

    // 1. Azure AI Speech (en-IN-NeerjaNeural — natural, warm Indian English female)
    const azureKey = process.env.AZURE_SPEECH_KEY;
    const azureRegion = process.env.AZURE_SPEECH_REGION || 'centralindia';
    const azureVoice = process.env.AZURE_SPEECH_VOICE || 'en-IN-NeerjaNeural';
    if (azureKey) {
      try {
        const escaped = text
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\.\s+/g, '. <break time="190ms"/> ')
          .replace(/\?\s+/g, '? <break time="240ms"/> ');
        const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="en-IN"><voice name="${azureVoice}"><mstts:express-as style="friendly" styledegree="0.85"><prosody rate="-3%" pitch="+1%">${escaped}</prosody></mstts:express-as></voice></speak>`;
        const ttsRes = await fetch(`https://${azureRegion}.tts.speech.microsoft.com/cognitiveservices/v1`, {
          method: 'POST',
          headers: {
            'Ocp-Apim-Subscription-Key': azureKey,
            'Content-Type': 'application/ssml+xml',
            'X-Microsoft-OutputFormat': 'audio-24khz-96kbitrate-mono-mp3',
          },
          body: ssml,
        });
        if (ttsRes.ok) {
          const buf = Buffer.from(await ttsRes.arrayBuffer());
          return sendJson(res, 200, {
            mode: 'audio_base64',
            provider: 'azure_neural',
            mimeType: 'audio/mpeg',
            audioBase64: buf.toString('base64'),
          });
        }
      } catch {
        // Fall through cleanly
      }
    }

    // 2. Google Cloud Text-to-Speech (en-IN-Neural2-A / en-IN-Chirp3-HD-Aoede)
    const googleTtsKey = process.env.GOOGLE_TTS_API_KEY || process.env.GEMINI_API_KEY;
    if (googleTtsKey) {
      try {
        const gRes = await fetch(
          `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(googleTtsKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              input: { text },
              voice: {
                languageCode: 'en-IN',
                name: process.env.GOOGLE_TTS_VOICE || 'en-IN-Neural2-A',
                ssmlGender: 'FEMALE',
              },
              audioConfig: {
                audioEncoding: 'MP3',
                speakingRate: 0.96,
                pitch: 0.5,
              },
            }),
          }
        );
        if (gRes.ok) {
          const gData = await gRes.json();
          if (gData?.audioContent) {
            return sendJson(res, 200, {
              mode: 'audio_base64',
              provider: 'google_neural_en_in',
              mimeType: 'audio/mpeg',
              audioBase64: gData.audioContent,
            });
          }
        }
      } catch {
        // Fall through cleanly
      }
    }

    // 3. ElevenLabs Neural TTS
    const elevenKey = process.env.ELEVENLABS_API_KEY;
    const elevenVoiceId = process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM';
    if (elevenKey) {
      try {
        const ttsRes = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(elevenVoiceId)}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'xi-api-key': elevenKey,
            Accept: 'audio/mpeg',
          },
          body: JSON.stringify({
            text,
            model_id: 'eleven_multilingual_v2',
            voice_settings: { stability: 0.55, similarity_boost: 0.78 },
          }),
        });
        if (ttsRes.ok) {
          const buf = Buffer.from(await ttsRes.arrayBuffer());
          return sendJson(res, 200, {
            mode: 'audio_base64',
            provider: 'elevenlabs',
            mimeType: 'audio/mpeg',
            audioBase64: buf.toString('base64'),
          });
        }
      } catch {
        // Fall through cleanly
      }
    }

    // 4. OpenAI Neural TTS (gpt-4o-mini-tts)
    const openaiKey = process.env.OPENAI_API_KEY;
    if (openaiKey) {
      try {
        const ttsRes = await fetch('https://api.openai.com/v1/audio/speech', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini-tts',
            voice: 'nova',
            input: text,
            instructions: 'Speak in warm, polite, clear, fluent English with a natural educated Indian female accent, measured conversational cadence, and natural breathing pauses.',
          }),
        });
        if (ttsRes.ok) {
          const buf = Buffer.from(await ttsRes.arrayBuffer());
          return sendJson(res, 200, {
            mode: 'audio_base64',
            provider: 'openai_tts',
            mimeType: 'audio/mpeg',
            audioBase64: buf.toString('base64'),
          });
        }
      } catch {
        // Fall through cleanly
      }
    }

    return sendJson(res, 200, {
      mode: 'browser_speech',
      preferredLang: 'en-IN',
      voicePersona: 'Ananya (Indian English Female)',
    });
  }

  // 3. List Sessions & Cross-Discipline History Analytics
  if (method === 'GET' && pathname === '/api/interview/sessions') {
    const domainFilter = urlObj.searchParams.get('domainId') || 'all';
    const modeFilter = urlObj.searchParams.get('mode') || 'all';

    const rows = db
      .prepare('SELECT * FROM interview_studio_sessions WHERE user_id = ? ORDER BY started_at DESC')
      .all(userId);

    const formatted = rows.map(formatStudioSession);
    const completed = formatted.filter((s) => s.status === 'completed');

    // Cross-domain & mode progress breakdown
    const domainStatsMap = {};
    const modeStatsMap = {};
    for (const s of completed) {
      if (!domainStatsMap[s.domainId]) {
        domainStatsMap[s.domainId] = { domainId: s.domainId, domainName: s.domainName, count: 0, totalScore: 0, bestScore: 0 };
      }
      domainStatsMap[s.domainId].count += 1;
      domainStatsMap[s.domainId].totalScore += s.overallScore;
      domainStatsMap[s.domainId].bestScore = Math.max(domainStatsMap[s.domainId].bestScore, s.overallScore);

      if (!modeStatsMap[s.interviewMode]) {
        modeStatsMap[s.interviewMode] = { mode: s.interviewMode, count: 0, totalScore: 0 };
      }
      modeStatsMap[s.interviewMode].count += 1;
      modeStatsMap[s.interviewMode].totalScore += s.overallScore;
    }

    const domainProgress = Object.values(domainStatsMap).map((d) => ({
      ...d,
      avgScore: Math.round(d.totalScore / d.count),
    }));
    const modeProgress = Object.values(modeStatsMap).map((m) => ({
      ...m,
      avgScore: Math.round(m.totalScore / m.count),
    }));

    const filtered = formatted.filter((s) => {
      if (domainFilter !== 'all' && s.domainId !== domainFilter) return false;
      if (modeFilter !== 'all' && s.interviewMode !== modeFilter) return false;
      return true;
    });

    const latestTwo = completed.slice(0, 2);
    const scoreDelta =
      latestTwo.length === 2 ? latestTwo[0].overallScore - latestTwo[1].overallScore : null;

    return sendJson(res, 200, {
      sessions: filtered,
      analytics: {
        totalCompleted: completed.length,
        activeCount: formatted.filter((s) => s.status === 'active').length,
        overallMeanScore: completed.length
          ? Math.round(completed.reduce((sum, s) => sum + s.overallScore, 0) / completed.length)
          : null,
        latestDelta: scoreDelta,
        domainProgress,
        modeProgress,
      },
    });
  }

  // 4. Create New Adaptive Interview Session
  if (method === 'POST' && pathname === '/api/interview/sessions') {
    const body = await readJsonBody(req);
    const domainId = DOMAIN_INTERVIEW_BLUEPRINTS[body.domainId]
      ? body.domainId
      : resolveCanonicalDomainId(body.domainId || '');
    const interviewMode = INTERVIEW_MODES.some((m) => m.id === body.interviewMode)
      ? body.interviewMode
      : 'technical';
    const specializationId = String(body.specializationId || '').trim();
    const specializationName = String(body.specializationName || '').trim();
    const targetRole = String(body.targetRole || '').trim();
    const experienceLevel = String(body.experienceLevel || 'Entry-Level (0–2 yrs)').trim();
    const companyId = String(body.companyId || '').trim();
    const voiceEnabled = Boolean(body.voiceEnabled);

    const resumeRow = db
      .prepare('SELECT parsed_json FROM user_interview_resumes WHERE user_id = ?')
      .get(userId);
    const resumeParsed = resumeRow ? safeJson(resumeRow.parsed_json, null) : null;

    const userProjects = db
      .prepare('SELECT name, tagline, stack_json FROM user_projects WHERE user_id = ? ORDER BY created_at DESC LIMIT 3')
      .all(userId);
    const profileRow = db
      .prepare('SELECT full_name FROM user_profiles WHERE user_id = ?')
      .get(userId);

    const setup = await buildSessionSetupContext({
      domainId,
      specializationName,
      targetRole,
      experienceLevel,
      interviewMode,
      companyId,
      resumeParsed,
      userProjects,
      candidateName: profileRow?.full_name || '',
    });

    const id = `isess-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const initialTurns = [
      {
        turnNumber: 1,
        stage: 'introduction',
        difficulty: setup.initialDifficulty,
        questionPrompt: setup.openingPrompt,
        promptSource: setup.promptSource,
        answerText: '',
        answerViaVoice: false,
        evaluation: null,
        createdAt: now,
      },
    ];
    const wbPayload = {
      ...(setup.whiteboard || {}),
      coreTechnicalQuestion: setup.coreTechnicalQuestion,
    };

    db.prepare(`
      INSERT INTO interview_studio_sessions (
        id, user_id, domain_id, domain_name, specialization_id, specialization_name,
        target_role, experience_level, interview_mode, company_id, company_name,
        initial_difficulty, current_difficulty, status, voice_enabled,
        turns_json, practical_json, whiteboard_json, report_json,
        evaluation_source, overall_score, started_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, '{}', ?, 0, ?, ?)
    `).run(
      id,
      userId,
      domainId,
      setup.blueprint.domainName,
      specializationId,
      specializationName,
      targetRole || specializationName || setup.blueprint.domainName,
      experienceLevel,
      interviewMode,
      setup.company?.id || '',
      setup.company?.name || '',
      setup.initialDifficulty,
      setup.initialDifficulty,
      voiceEnabled ? 1 : 0,
      JSON.stringify(initialTurns),
      JSON.stringify(setup.practical || {}),
      JSON.stringify(wbPayload),
      setup.promptSource,
      now,
      now
    );

    const created = db.prepare('SELECT * FROM interview_studio_sessions WHERE id = ?').get(id);
    return sendJson(res, 201, { session: formatStudioSession(created) });
  }

  // Session-specific subroutes: /api/interview/sessions/:id/...
  const sessMatch = pathname.match(/^\/api\/interview\/sessions\/([^/]+)(?:\/(.*))?$/);
  if (sessMatch) {
    const sessId = sessMatch[1];
    const subAction = sessMatch[2] || '';
    const sessionRow = db
      .prepare('SELECT * FROM interview_studio_sessions WHERE id = ? AND user_id = ?')
      .get(sessId, userId);
    if (!sessionRow) return sendJson(res, 404, { error: 'Interview session not found.' });

    if (method === 'GET' && !subAction) {
      return sendJson(res, 200, { session: formatStudioSession(sessionRow) });
    }

    // 5. Submit Turn & Generate Adaptive Follow-Up
    if (method === 'POST' && subAction === 'turn') {
      if (sessionRow.status !== 'active') {
        return sendJson(res, 409, { error: 'This interview session is already completed.' });
      }
      const body = await readJsonBody(req);
      const answerText = String(body.answerText || '').trim();
      const answerViaVoice = Boolean(body.answerViaVoice);
      if (answerText.length < 12) {
        return sendJson(res, 400, { error: 'Please provide a more complete answer (at least 12 characters).' });
      }

      const turns = safeJson(sessionRow.turns_json, []);
      const currentTurnIdx = turns.length - 1;
      const currentTurn = turns[currentTurnIdx];
      if (!currentTurn) {
        return sendJson(res, 400, { error: 'No active question turn found.' });
      }

      const resumeRow = db
        .prepare('SELECT parsed_json FROM user_interview_resumes WHERE user_id = ?')
        .get(userId);
      const resumeParsed = resumeRow ? safeJson(resumeRow.parsed_json, null) : null;

      const evalRes = await evaluateTurnAndGenerateFollowUp({
        session: sessionRow,
        questionPrompt: currentTurn.questionPrompt,
        answerText,
        turnNumber: currentTurn.turnNumber,
        resumeParsed,
      });

      const now = new Date().toISOString();
      turns[currentTurnIdx] = {
        ...currentTurn,
        answerText,
        answerViaVoice,
        answeredAt: now,
        evaluation: {
          evaluationSource: evalRes.evaluationSource,
          scores: evalRes.scores,
          turnScore: evalRes.turnScore,
          demonstratedConcepts: evalRes.demonstratedConcepts,
          missedConcepts: evalRes.missedConcepts,
          feedback: evalRes.feedback,
        },
      };

      // Append adaptive follow-up turn
      if (turns.length < 6) {
        turns.push({
          turnNumber: turns.length + 1,
          stage: evalRes.nextStage || 'adaptive_followup',
          difficulty: evalRes.nextDifficulty,
          questionPrompt: evalRes.nextQuestion,
          promptSource: evalRes.evaluationSource,
          answerText: '',
          answerViaVoice: false,
          evaluation: null,
          createdAt: now,
        });
      }

      db.prepare(`
        UPDATE interview_studio_sessions
        SET turns_json = ?, current_difficulty = ?, evaluation_source = ?, updated_at = ?
        WHERE id = ? AND user_id = ?
      `).run(
        JSON.stringify(turns),
        evalRes.nextDifficulty,
        evalRes.evaluationSource,
        now,
        sessId,
        userId
      );

      const updated = db.prepare('SELECT * FROM interview_studio_sessions WHERE id = ?').get(sessId);
      return sendJson(res, 200, {
        session: formatStudioSession(updated),
        turnEvaluation: evalRes,
      });
    }

    // 6. Run / Submit Practical Coding or Numerical Exercise
    if (method === 'POST' && (subAction === 'practical/run' || subAction === 'practical/submit')) {
      const body = await readJsonBody(req);
      const isSubmit = subAction === 'practical/submit';
      const evalRes = await evaluatePracticalExercise({
        session: sessionRow,
        mode: isSubmit ? 'submit' : 'run',
        language: body.language,
        code: body.code,
        customInput: body.customInput,
        numericAnswer: body.numericAnswer,
        derivationNotes: body.derivationNotes,
      });

      const practical = safeJson(sessionRow.practical_json, {});
      const updatedPractical = {
        ...practical,
        lastEvaluation: evalRes,
        submitted: isSubmit ? true : Boolean(practical.submitted),
        lastCode: body.code !== undefined ? String(body.code) : practical.lastCode,
        lastLanguage: body.language !== undefined ? String(body.language) : practical.lastLanguage,
        lastNumericAnswer: body.numericAnswer !== undefined ? String(body.numericAnswer) : practical.lastNumericAnswer,
        lastDerivationNotes: body.derivationNotes !== undefined ? String(body.derivationNotes) : practical.lastDerivationNotes,
      };

      const now = new Date().toISOString();
      db.prepare(`
        UPDATE interview_studio_sessions
        SET practical_json = ?, updated_at = ?
        WHERE id = ? AND user_id = ?
      `).run(JSON.stringify(updatedPractical), now, sessId, userId);

      const updated = db.prepare('SELECT * FROM interview_studio_sessions WHERE id = ?').get(sessId);
      return sendJson(res, 200, {
        session: formatStudioSession(updated),
        practicalEvaluation: evalRes,
      });
    }

    // 7. Save & Evaluate Interactive Engineering Whiteboard
    if (method === 'POST' && subAction === 'whiteboard') {
      const body = await readJsonBody(req);
      const wbEval = await evaluateWhiteboardDesign({
        session: sessionRow,
        nodes: body.nodes,
        edges: body.edges,
        notes: body.notes,
      });

      const whiteboard = safeJson(sessionRow.whiteboard_json, {});
      const updatedWhiteboard = {
        ...whiteboard,
        nodes: Array.isArray(body.nodes) ? body.nodes : whiteboard.nodes || [],
        edges: Array.isArray(body.edges) ? body.edges : whiteboard.edges || [],
        notes: body.notes !== undefined ? String(body.notes) : whiteboard.notes || '',
        evaluation: wbEval,
      };

      const now = new Date().toISOString();
      db.prepare(`
        UPDATE interview_studio_sessions
        SET whiteboard_json = ?, updated_at = ?
        WHERE id = ? AND user_id = ?
      `).run(JSON.stringify(updatedWhiteboard), now, sessId, userId);

      const updated = db.prepare('SELECT * FROM interview_studio_sessions WHERE id = ?').get(sessId);
      return sendJson(res, 200, {
        session: formatStudioSession(updated),
        whiteboardEvaluation: wbEval,
      });
    }

    // 8. Complete Session & Generate Detailed Interview Report
    if (method === 'POST' && subAction === 'complete') {
      const report = await buildDetailedInterviewReport(sessionRow);
      const now = new Date().toISOString();

      db.prepare(`
        UPDATE interview_studio_sessions
        SET status = 'completed', report_json = ?, overall_score = ?, evaluation_source = ?, completed_at = ?, updated_at = ?
        WHERE id = ? AND user_id = ?
      `).run(
        JSON.stringify(report),
        report.overallScore,
        report.evaluationSource,
        now,
        now,
        sessId,
        userId
      );

      // Sync summary into user_interviews for backward compatibility with Workspace Summary & Career Passport
      const modeLabel = INTERVIEW_MODES.find((m) => m.id === sessionRow.interview_mode)?.label || sessionRow.interview_mode;
      const durationMinutes = Math.max(
        4,
        Math.min(60, Math.round((Date.now() - new Date(sessionRow.started_at).getTime()) / 60000) || 12)
      );
      db.prepare(`
        INSERT INTO user_interviews (id, user_id, title, mode, duration, overall_score, clarity, structure, depth, summary_note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          overall_score = excluded.overall_score,
          clarity = excluded.clarity,
          structure = excluded.structure,
          depth = excluded.depth,
          summary_note = excluded.summary_note
      `).run(
        sessId,
        userId,
        `${sessionRow.domain_name} · ${modeLabel}${sessionRow.company_name ? ` (${sessionRow.company_name})` : ''}`,
        `${sessionRow.domain_name} · ${modeLabel}`,
        `${durationMinutes} min`,
        report.overallScore,
        report.rubricBreakdown.communicationClarity || report.overallScore,
        report.rubricBreakdown.answerStructure || report.overallScore,
        report.rubricBreakdown.technicalAccuracy || report.overallScore,
        report.executiveSummary,
        now
      );

      const updated = db.prepare('SELECT * FROM interview_studio_sessions WHERE id = ?').get(sessId);
      return sendJson(res, 200, {
        session: formatStudioSession(updated),
        report,
      });
    }
  }

  return false;
}
