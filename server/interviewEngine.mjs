import zlib from 'node:zlib';
import {
  COMPANY_INTERVIEW_PROFILES,
  DOMAIN_INTERVIEW_BLUEPRINTS,
  EXPERIENCE_LEVELS,
  resolveCanonicalDomainId,
} from './interviewDomainCatalog.mjs';
import { CODING_PROBLEMS } from './banks/codingProblems.mjs';
import { evaluateCodeSubmission } from './codeRunner.mjs';

const DIFFICULTY_ORDER = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];

export function stepDifficulty(current, delta) {
  const idx = DIFFICULTY_ORDER.indexOf(current);
  const safeIdx = idx === -1 ? 1 : idx;
  const nextIdx = Math.max(0, Math.min(DIFFICULTY_ORDER.length - 1, safeIdx + delta));
  return DIFFICULTY_ORDER[nextIdx];
}

export function getInitialDifficultyForLevel(levelIdOrLabel) {
  const match = EXPERIENCE_LEVELS.find(
    (l) => l.id === levelIdOrLabel || l.label.toLowerCase() === String(levelIdOrLabel || '').toLowerCase()
  );
  return match?.defaultDifficulty || 'Intermediate';
}

// ==================== LIVE AI SERVICE BRIDGE ====================
async function callLiveAIJson({ systemPrompt, userPrompt, maxTokens = 900 }) {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}\n\nRespond ONLY with valid JSON.` }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: maxTokens,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim();
        if (raw) {
          return { provider: 'gemini_live', data: JSON.parse(raw) };
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          temperature: 0.3,
          max_tokens: maxTokens,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const raw = data?.choices?.[0]?.message?.content?.trim();
        if (raw) {
          return { provider: 'openai_live', data: JSON.parse(raw) };
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  return null;
}

// ==================== RESUME EXTRACTION & PARSING ====================
function decodePdfTextOperators(chunkStr) {
  const tokens = [];
  const parenRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
  let m;
  while ((m = parenRegex.exec(chunkStr)) !== null) {
    const cleaned = m[1]
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, ' ')
      .replace(/\\t/g, ' ')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\');
    if (/[a-zA-Z0-9]/.test(cleaned)) {
      tokens.push(cleaned);
    }
  }
  return tokens.join(' ');
}

export function extractTextFromUploadedResume({ fileName = '', contentBase64 = '', rawText = '' }) {
  if (rawText && String(rawText).trim()) {
    return String(rawText).trim().slice(0, 30000);
  }
  if (!contentBase64) return '';

  const base64Clean = String(contentBase64).replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(base64Clean, 'base64');
  const lower = String(fileName || '').toLowerCase();

  if (lower.endsWith('.pdf') || buffer.subarray(0, 4).toString('ascii') === '%PDF') {
    const latin = buffer.toString('latin1');
    const collected = [];

    // Try inflating compressed FlateDecode streams inside the PDF
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
    let match;
    while ((match = streamRegex.exec(latin)) !== null) {
      const rawBytes = Buffer.from(match[1], 'latin1');
      let decodedStr = '';
      try {
        decodedStr = zlib.inflateSync(rawBytes).toString('latin1');
      } catch {
        try {
          decodedStr = zlib.inflateRawSync(rawBytes).toString('latin1');
        } catch {
          decodedStr = match[1];
        }
      }
      const extracted = decodePdfTextOperators(decodedStr);
      if (extracted) collected.push(extracted);
    }

    if (collected.length === 0) {
      collected.push(decodePdfTextOperators(latin));
    }

    const finalPdfText = collected
      .join('\n')
      .replace(/\s{2,}/g, ' ')
      .replace(/[^\x20-\x7E\n]/g, ' ')
      .trim();

    if (finalPdfText.length >= 40) {
      return finalPdfText.slice(0, 30000);
    }
    return '';
  }

  // Plain text / markdown / docx-xml fallback
  return buffer.toString('utf8').replace(/<[^>]+>/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 30000);
}

const KNOWN_ENGINEERING_TOOLS_AND_SKILLS = [
  // CS & AI
  'Python', 'JavaScript', 'TypeScript', 'C++', 'Java', 'C', 'Rust', 'Go', 'SQL', 'PostgreSQL',
  'MongoDB', 'Redis', 'Kafka', 'Docker', 'Kubernetes', 'AWS', 'GCP', 'React', 'Node.js', 'FastAPI',
  'PyTorch', 'TensorFlow', 'Scikit-Learn', 'LangChain', 'RAG', 'Linux', 'Git',
  // Mechanical
  'SolidWorks', 'CATIA', 'AutoCAD', 'ANSYS', 'ANSYS Fluent', 'Creo', 'Fusion 360', 'OpenFOAM',
  'GD&T', 'FEA', 'CFD', 'Thermodynamics', 'Heat Transfer', 'HVAC', 'Six Sigma', 'Lean Manufacturing',
  // Civil
  'ETABS', 'STAAD.Pro', 'Revit', 'SAP2000', 'PLAXIS', 'Primavera P6', 'Navisworks', 'QGIS',
  'IS 456', 'IS 1893', 'ACI 318', 'Eurocode', 'BOQ', 'Quantity Surveying', 'BIM',
  // Electrical
  'ETAP', 'PSS/E', 'PLECS', 'LTspice', 'MATLAB', 'Simulink', 'AutoCAD Electrical', 'PLC', 'SCADA',
  'Power Electronics', 'Switchgear', 'Protection Relays', 'BMS', 'Inverter', 'HVDC',
  // ECE
  'Verilog', 'SystemVerilog', 'VHDL', 'UVM', 'Vivado', 'Quartus', 'Cadence Virtuoso', 'KiCad',
  'Altium', 'STM32', 'ARM Cortex', 'RTOS', 'FreeRTOS', 'SPI', 'I2C', 'CAN', 'FPGA', 'STA', 'PCB',
  // Aerospace
  'XFLR5', 'NASTRAN', 'Patran', 'STK', 'DO-178C', 'ARINC 429', 'Aerodynamics', 'Propulsion', 'ADCS', 'Orbital Mechanics',
  // Chemical
  'Aspen Plus', 'Aspen HYSYS', 'COMSOL', 'CHEMCAD', 'HAZOP', 'P&ID', 'Distillation', 'CSTR', 'PFR', 'PSM',
];

export async function analyzeResumeContent({ rawText, fileName = '', fallbackAcademic = null }) {
  const cleanText = String(rawText || '').trim();
  if (cleanText.length < 30) {
    throw new Error('Could not extract enough readable text from the resume. Please upload a text-based PDF/TXT or paste your resume text.');
  }

  // Try live AI parsing first when key is configured
  const aiRes = await callLiveAIJson({
    systemPrompt:
      'You are an engineering technical recruiter parsing a candidate resume across all engineering branches (CS, Mechanical, Civil, Electrical, ECE, Aerospace, Chemical). Extract ONLY facts present in the text; never invent skills or projects.',
    userPrompt: `Resume filename: ${fileName}\n\nResume text:\n${cleanText.slice(0, 12000)}\n\nReturn JSON with fields: { "detectedDomain": string, "specialization": string, "education": string[], "skills": string[], "tools": string[], "projects": [{"name": string, "summary": string}], "experienceHighlights": string[], "tailoredQuestions": string[] }`,
    maxTokens: 900,
  });

  if (aiRes?.data && Array.isArray(aiRes.data.skills)) {
    const detectedDomainId = resolveCanonicalDomainId(
      `${aiRes.data.detectedDomain || ''} ${aiRes.data.specialization || ''} ${(aiRes.data.tools || []).join(' ')}`
    );
    return {
      analysisSource: aiRes.provider,
      detectedDomainId,
      detectedDomainName: DOMAIN_INTERVIEW_BLUEPRINTS[detectedDomainId]?.domainName || 'Engineering',
      specialization: String(aiRes.data.specialization || ''),
      education: (aiRes.data.education || []).slice(0, 5),
      skills: (aiRes.data.skills || []).slice(0, 16),
      tools: (aiRes.data.tools || []).slice(0, 12),
      projects: (aiRes.data.projects || []).slice(0, 5),
      experienceHighlights: (aiRes.data.experienceHighlights || []).slice(0, 5),
      tailoredQuestions: (aiRes.data.tailoredQuestions || []).slice(0, 6),
    };
  }

  // Deterministic real text extraction from uploaded resume
  const lower = cleanText.toLowerCase();
  const matchedSkills = [];
  for (const item of KNOWN_ENGINEERING_TOOLS_AND_SKILLS) {
    const escaped = item.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(lower)) {
      matchedSkills.push(item);
    }
  }

  const lines = cleanText
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 12);

  const education = lines
    .filter((l) => /b\.?tech|b\.?e\.?|m\.?tech|bachelor|master|university|institute|college|cgpa|gpa|engineering/i.test(l))
    .slice(0, 4);

  const projectLines = lines
    .filter((l) => /project|designed|built|developed|simulated|fabricated|modeled|implemented|analyzed|controller|system/i.test(l))
    .slice(0, 5)
    .map((l) => ({
      name: l.split(/[:\-–—]/)[0].slice(0, 65).trim(),
      summary: l.slice(0, 180),
    }));

  const experienceHighlights = lines
    .filter((l) => /intern|engineer|trainee|research|lead|club|team|laboratory|plant/i.test(l))
    .slice(0, 4);

  const domainHintText = `${cleanText.slice(0, 3000)} ${fallbackAcademic?.department || ''} ${fallbackAcademic?.branch || ''}`;
  const detectedDomainId = resolveCanonicalDomainId(domainHintText);
  const blueprint = DOMAIN_INTERVIEW_BLUEPRINTS[detectedDomainId];

  const tools = matchedSkills.filter((s) =>
    blueprint.tools.some((t) => t.toLowerCase().includes(s.toLowerCase()) || s.toLowerCase().includes(t.toLowerCase()))
  );
  const remainingSkills = matchedSkills.filter((s) => !tools.includes(s));

  const tailoredQuestions = [];
  if (projectLines[0]) {
    tailoredQuestions.push(
      `Your resume highlights "${projectLines[0].name}". Walk through the governing engineering assumptions, validation methodology, and the biggest failure mode you encountered.`
    );
  }
  if (tools[0]) {
    tailoredQuestions.push(
      `You listed ${tools.slice(0, 2).join(' and ')} in your toolkit. How did you verify that your simulation or tool output matched real-world hand calculations or physical tests?`
    );
  }
  if (matchedSkills[0]) {
    tailoredQuestions.push(
      `Focusing on ${matchedSkills.slice(0, 3).join(', ')}, describe a technical trade-off you had to make under cost, safety, latency, or manufacturing constraints.`
    );
  }
  if (education[0]) {
    tailoredQuestions.push(
      `Connecting your coursework (${education[0].slice(0, 80)}) to ${blueprint.domainName}, which core principle (${blueprint.coreSubjects[0]}) proved most critical in your hands-on work?`
    );
  }

  return {
    analysisSource: 'resume_parser_engine',
    detectedDomainId,
    detectedDomainName: blueprint.domainName,
    specialization: fallbackAcademic?.branch || blueprint.coreSubjects[0],
    education,
    skills: remainingSkills.length ? remainingSkills.slice(0, 14) : matchedSkills.slice(0, 14),
    tools: tools.slice(0, 10),
    projects: projectLines,
    experienceHighlights,
    tailoredQuestions,
  };
}

// ==================== OPENING PROMPT & PRACTICAL SELECTION ====================
export async function buildSessionSetupContext({
  domainId,
  specializationName,
  targetRole,
  experienceLevel,
  interviewMode,
  companyId,
  resumeParsed,
  userProjects = [],
  candidateName = '',
}) {
  const blueprint = DOMAIN_INTERVIEW_BLUEPRINTS[domainId] || DOMAIN_INTERVIEW_BLUEPRINTS['cat-cs-software'];
  const initialDifficulty = getInitialDifficultyForLevel(experienceLevel);
  const company = COMPANY_INTERVIEW_PROFILES.find((c) => c.id === companyId) || null;
  const roleLabel = targetRole || specializationName || `${blueprint.domainName} Engineer`;
  const firstName = String(candidateName || '').trim().split(/\s+/)[0] || 'there';

  // Select practical exercise
  let practical = null;
  if (blueprint.practicalType === 'coding') {
    const matchingProblems = CODING_PROBLEMS.filter((p) => p.difficulty === initialDifficulty);
    const pool = matchingProblems.length ? matchingProblems : CODING_PROBLEMS;
    const chosen = pool[0];
    practical = {
      kind: 'coding',
      problemId: chosen.id,
      title: chosen.title,
      topic: chosen.topic,
      difficulty: chosen.difficulty,
      problemStatement: chosen.problemStatement,
      constraints: chosen.constraints,
      examples: chosen.examples,
      supportedLanguages: chosen.supportedLanguages,
      starterCode: chosen.starterCode,
      lastEvaluation: null,
      submitted: false,
    };
  } else {
    const numPool = blueprint.numericalProblems || [];
    const chosen = numPool.find((n) => n.difficulty === initialDifficulty) || numPool[0];
    if (chosen) {
      practical = {
        kind: 'numerical',
        problemId: chosen.id,
        title: chosen.title,
        topic: chosen.topic,
        difficulty: chosen.difficulty,
        statement: chosen.statement,
        givens: chosen.givens,
        unit: chosen.unit,
        formulaHint: chosen.formulaHint,
        lastEvaluation: null,
        submitted: false,
      };
    }
  }

  // Turn 1: Warm, welcoming Introduction & Calibration from Ananya (Principal Engineering Interviewer)
  let openingPrompt = '';
  let promptSource = 'domain_blueprint';
  const greetingPrefix = `Hello ${firstName}, welcome to the MERIDIAN Interview Studio. I'm Ananya, and I'll be conducting your ${roleLabel} interview today.`;

  if (interviewMode === 'resume_based' && resumeParsed?.tailoredQuestions?.length) {
    openingPrompt = `${greetingPrefix} I've reviewed your resume in ${blueprint.domainName}. To begin, could you briefly introduce yourself and walk me through the hands-on project or tool you're most proud of?`;
    promptSource = 'resume_personalized';
  } else if (interviewMode === 'company_specific' && company) {
    openingPrompt = `${greetingPrefix} Today's session is modeled on ${company.name} (${company.companyType}). Before we dive into technical rounds, tell me briefly about your engineering background and what excites you about solving problems at ${company.name}.`;
    promptSource = 'company_simulation';
  } else {
    openingPrompt = `${greetingPrefix} Take a deep breath and settle in. To start, could you briefly introduce your engineering focus in ${specializationName || blueprint.domainName} and share one real project or technical problem you enjoyed working on recently?`;
  }

  // Optional Live AI enhancement of opening prompt
  const aiOpening = await callLiveAIJson({
    systemPrompt: `You are Ananya, a warm, polite, confident Indian female Principal Engineer interviewing ${firstName} for ${roleLabel} (${blueprint.domainName}, ${initialDifficulty} level). Create a natural spoken greeting + opening introduction question (2–3 sentences).`,
    userPrompt: `Mode: ${interviewMode}\nCompany: ${company ? company.name : 'General Industry'}\nSpecialization: ${specializationName || blueprint.domainName}\nResume context: ${resumeParsed ? (resumeParsed.skills || []).slice(0, 6).join(', ') : 'None'}\n\nReturn JSON: { "openingPrompt": string }`,
    maxTokens: 250,
  });

  if (aiOpening?.data?.openingPrompt) {
    openingPrompt = String(aiOpening.data.openingPrompt).trim();
    promptSource = aiOpening.provider;
  }

  // Precompute Turn 2 Core Technical Question so Turn 1 -> Turn 2 transitions smoothly
  let coreTechnicalQuestion = '';
  if (interviewMode === 'resume_based' && resumeParsed?.tailoredQuestions?.length) {
    coreTechnicalQuestion = resumeParsed.tailoredQuestions[0];
  } else if (interviewMode === 'company_specific' && company) {
    coreTechnicalQuestion = company.openingPrompt;
  } else if (interviewMode === 'behavioral') {
    coreTechnicalQuestion = `Tell me about a time a technical design, safety margin, or test result you uncovered conflicted with a deadline or stakeholder preference. How did you communicate the risk and resolve it?`;
  } else if (interviewMode === 'hr') {
    coreTechnicalQuestion = `What drew you to ${specializationName || blueprint.domainName}, how do you stay sharp on standards like ${blueprint.standards[0]}, and how do you handle pressure during tight project timelines?`;
  } else if (interviewMode === 'project_based' && userProjects.length > 0) {
    const proj = userProjects[0];
    coreTechnicalQuestion = `Let's examine your project "${proj.name}" (${proj.tagline}). Walk me through its core engineering architecture, constraints, and how you validated performance or safety.`;
  } else {
    const modePrompts = blueprint.promptsByMode[interviewMode] || blueprint.promptsByMode.technical;
    coreTechnicalQuestion = modePrompts[initialDifficulty] || modePrompts.Intermediate;
  }

  const whiteboard = {
    kind: blueprint.whiteboardKind,
    title: blueprint.whiteboard.title,
    prompt: blueprint.whiteboard.prompt,
    nodes: blueprint.whiteboard.starterNodes,
    edges: blueprint.whiteboard.starterEdges,
    evaluation: null,
  };

  return {
    blueprint,
    initialDifficulty,
    company,
    openingPrompt,
    coreTechnicalQuestion,
    promptSource,
    practical,
    whiteboard,
  };
}

// ==================== ADAPTIVE TURN EVALUATION & FOLLOW-UP ====================
export async function evaluateTurnAndGenerateFollowUp({
  session,
  questionPrompt,
  answerText,
  turnNumber,
  resumeParsed,
}) {
  const blueprint =
    DOMAIN_INTERVIEW_BLUEPRINTS[session.domain_id] || DOMAIN_INTERVIEW_BLUEPRINTS['cat-cs-software'];
  const currentDiff = session.current_difficulty || 'Intermediate';

  // Try Live AI evaluation first when API key exists
  const nextTurnNumAi = turnNumber + 1;
  const aiNextStage =
    nextTurnNumAi === 2 ? 'core_technical' : nextTurnNumAi >= 5 ? 'closing' : 'adaptive_followup';

  const aiEval = await callLiveAIJson({
    systemPrompt:
      `You are Ananya, a warm, polite, confident Indian female Principal Engineer interviewing a candidate for "${session.target_role || session.specialization_name || blueprint.domainName}" (${currentDiff} level, mode: ${session.interview_mode}, stage: ${aiNextStage}). ` +
      `Grade strictly on technical accuracy, engineering concepts/standards (${blueprint.standards.join(', ')}), problem-solving trade-offs, communication clarity, answer structure, and practical understanding. ` +
      `Speak naturally with polite acknowledgement and generate a relevant, spoken-style follow-up question.`,
    userPrompt:
      `Turn #${turnNumber}\nQuestion asked: ${questionPrompt}\nCandidate answer: ${answerText}\n` +
      `Resume skills (if any): ${(resumeParsed?.skills || []).join(', ')}\n\n` +
      `Return JSON: { "scores": { "technicalAccuracy": 0-100, "engineeringConcepts": 0-100, "problemSolving": 0-100, "communicationClarity": 0-100, "answerStructure": 0-100, "practicalUnderstanding": 0-100 }, "demonstratedConcepts": string[], "missedConcepts": string[], "feedback": string, "difficultyDelta": -1|0|1, "nextQuestion": string }`,
    maxTokens: 750,
  });

  if (aiEval?.data?.scores && aiEval.data.nextQuestion) {
    const sc = aiEval.data.scores;
    const clamp = (v) => Math.max(20, Math.min(98, Math.round(Number(v) || 65)));
    const normalizedScores = {
      technicalAccuracy: clamp(sc.technicalAccuracy),
      engineeringConcepts: clamp(sc.engineeringConcepts),
      problemSolving: clamp(sc.problemSolving),
      communicationClarity: clamp(sc.communicationClarity),
      answerStructure: clamp(sc.answerStructure),
      practicalUnderstanding: clamp(sc.practicalUnderstanding),
    };
    const turnScore = Math.round(
      Object.values(normalizedScores).reduce((a, b) => a + b, 0) / 6
    );
    const delta = Number(aiEval.data.difficultyDelta) || (turnScore >= 82 ? 1 : turnScore < 58 ? -1 : 0);
    const nextDifficulty = stepDifficulty(currentDiff, delta);

    return {
      evaluationSource: aiEval.provider,
      scores: normalizedScores,
      turnScore,
      demonstratedConcepts: (aiEval.data.demonstratedConcepts || []).slice(0, 6),
      missedConcepts: (aiEval.data.missedConcepts || []).slice(0, 6),
      feedback: String(aiEval.data.feedback || ''),
      nextDifficulty,
      nextStage: aiNextStage,
      nextQuestion: String(aiEval.data.nextQuestion).trim(),
    };
  }

  // Deterministic Domain-Grounded Evaluation Engine
  const lower = answerText.toLowerCase();
  const words = answerText.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const matchedDomainKeywords = blueprint.keywords.filter((kw) => lower.includes(kw.toLowerCase()));
  const missedDomainKeywords = blueprint.keywords
    .filter((kw) => !lower.includes(kw.toLowerCase()))
    .slice(0, 5);

  const hasQuantitative = /\d+(\.\d+)?\s*(ms|s|hz|khz|mhz|kv|v|a|ma|mw|kw|mpa|gpa|kn|mm|m|kg|°c|k|%|rpm|bar|mol|l\/min|fps|rps)/i.test(answerText);
  const hasTradeoffs = /trade-?off|versus|vs\.?|margin|safety|constraint|limitation|cost|bottleneck|risk|failure|worst-case/i.test(answerText);
  const hasStructure = /first|second|step|assumption|therefore|verify|check|finally|situation|task|action|result|because/i.test(answerText);
  const hasStandardsOrTools = [...blueprint.standards, ...blueprint.tools].some((st) =>
    lower.includes(st.toLowerCase().split(' ')[0])
  );

  const conceptRatio = Math.min(1, matchedDomainKeywords.length / 5);
  const lengthFactor = Math.min(18, Math.floor(wordCount / 7));

  const technicalAccuracy = Math.min(
    95,
    46 + Math.round(conceptRatio * 28) + (hasQuantitative ? 12 : 0) + Math.min(9, Math.floor(wordCount / 14))
  );
  const engineeringConcepts = Math.min(
    95,
    45 + Math.round(conceptRatio * 30) + (hasStandardsOrTools ? 11 : 0) + Math.min(9, Math.floor(wordCount / 15))
  );
  const problemSolving = Math.min(
    95,
    44 + (hasTradeoffs ? 22 : 6) + Math.round(conceptRatio * 18) + Math.min(11, Math.floor(wordCount / 12))
  );
  const communicationClarity = Math.min(
    95,
    54 + lengthFactor + (wordCount >= 35 ? 10 : 0) + (hasStructure ? 8 : 0)
  );
  const answerStructure = Math.min(
    95,
    48 + (hasStructure ? 24 : 8) + Math.min(14, Math.floor(wordCount / 10)) + (hasQuantitative ? 6 : 0)
  );
  const practicalUnderstanding = Math.min(
    95,
    44 + (hasStandardsOrTools ? 18 : 4) + (hasQuantitative ? 14 : 4) + (hasTradeoffs ? 12 : 2)
  );

  const scores = {
    technicalAccuracy,
    engineeringConcepts,
    problemSolving,
    communicationClarity,
    answerStructure,
    practicalUnderstanding,
  };
  const turnScore = Math.round(Object.values(scores).reduce((a, b) => a + b, 0) / 6);

  const delta = turnScore >= 80 ? 1 : turnScore < 58 ? -1 : 0;
  const nextDifficulty = stepDifficulty(currentDiff, delta);

  const feedbackParts = [];
  if (matchedDomainKeywords.length > 0) {
    feedbackParts.push(`Good technical grounding on: ${matchedDomainKeywords.slice(0, 4).join(', ')}.`);
  } else {
    feedbackParts.push(`Response remained general—anchor answers in ${blueprint.domainName} terminology and governing principles.`);
  }
  if (!hasQuantitative) {
    feedbackParts.push('Add concrete numbers, units, or engineering margins to quantify your claims.');
  }
  if (!hasTradeoffs) {
    feedbackParts.push('Explicitly call out design trade-offs, failure modes, or safety factors.');
  }
  if (delta > 0) {
    feedbackParts.push(`Adaptive difficulty stepped UP to ${nextDifficulty}.`);
  } else if (delta < 0) {
    feedbackParts.push(`Adaptive difficulty stepped DOWN to ${nextDifficulty} to reinforce fundamentals.`);
  }

  // Build natural conversational transition + adaptive follow-up question by interview stage
  const nextTurnNum = turnNumber + 1;
  const nextStage =
    nextTurnNum === 2
      ? 'core_technical'
      : nextTurnNum >= 5
        ? 'closing'
        : 'adaptive_followup';

  let nextQuestion = '';
  const probeConcept = missedDomainKeywords[0] || blueprint.coreSubjects[turnNumber % blueprint.coreSubjects.length];

  if (turnNumber === 1) {
    const storedCore = JSON.parse(session.whiteboard_json || '{}')?.coreTechnicalQuestion;
    const modePool = blueprint.promptsByMode[session.interview_mode] || blueprint.promptsByMode.technical;
    const coreQ = storedCore || modePool[nextDifficulty] || modePool.Intermediate;
    nextQuestion = `Thank you for that clear introduction. Let's move into the core engineering round now. ${coreQ}`;
  } else if (nextStage === 'closing') {
    nextQuestion = `We're approaching the closing segment of our interview. Reflecting on ${blueprint.domainName} and ${blueprint.standards[0]}, tell me about a time you had to defend a critical engineering assumption under uncertainty, or any questions you'd like to discuss before we wrap up.`;
  } else if (session.interview_mode === 'behavioral' || session.interview_mode === 'hr') {
    nextQuestion =
      turnNumber === 2
        ? 'Thank you. Going one layer deeper—what measurable engineering outcome changed because of your decision, and how did you verify it afterward?'
        : 'How did you align teammates or senior engineers who held a conflicting view, and what standard or process did you put in place afterward?';
  } else if (session.interview_mode === 'resume_based' && resumeParsed?.tailoredQuestions?.[turnNumber - 1]) {
    nextQuestion = `That's helpful context. Looking at another item from your resume: ${resumeParsed.tailoredQuestions[turnNumber - 1]}`;
  } else if (delta > 0) {
    nextQuestion = `Great clarity on that. Let's step up to ${nextDifficulty} level: suppose operating load or scale increases 2.5× under worst-case conditions—how do "${probeConcept}" and ${blueprint.standards[0]} margins constrain your design?`;
  } else if (delta < 0) {
    nextQuestion = `I appreciate your perspective. Let's look at this from first principles at ${nextDifficulty} level: how does "${probeConcept}" govern stability, safety margin, or correctness in this scenario?`;
  } else {
    const modePool = blueprint.promptsByMode[session.interview_mode] || blueprint.promptsByMode.core_subjects;
    nextQuestion =
      turnNumber === 2
        ? `Good explanation. As a follow-up, how would you verify that behavior using ${blueprint.tools[0]} and a quick hand calculation—specifically watching "${probeConcept}"?`
        : modePool[nextDifficulty] || modePool.Intermediate;
  }

  return {
    evaluationSource: 'meridian_rubric_engine',
    scores,
    turnScore,
    demonstratedConcepts: matchedDomainKeywords.slice(0, 6),
    missedConcepts: missedDomainKeywords.slice(0, 4),
    feedback: feedbackParts.join(' '),
    nextDifficulty,
    nextStage,
    nextQuestion,
  };
}

// ==================== PRACTICAL CODING / NUMERICAL EVALUATION ====================
export async function evaluatePracticalExercise({
  session,
  mode = 'submit',
  language,
  code,
  customInput,
  numericAnswer,
  derivationNotes,
}) {
  const blueprint =
    DOMAIN_INTERVIEW_BLUEPRINTS[session.domain_id] || DOMAIN_INTERVIEW_BLUEPRINTS['cat-cs-software'];
  const practical = JSON.parse(session.practical_json || '{}');

  if (blueprint.practicalType === 'coding') {
    const problem = CODING_PROBLEMS.find((p) => p.id === practical.problemId) || CODING_PROBLEMS[0];
    const allCases = Array.isArray(problem.testCases) ? problem.testCases : [];
    const casesToRun =
      mode === 'run' && customInput !== undefined && String(customInput).trim() !== ''
        ? [{ input: String(customInput), expectedOutput: '', isHidden: false, isCustom: true }]
        : mode === 'run'
          ? allCases.filter((tc) => !tc.isHidden)
          : allCases;

    const evalResult = await evaluateCodeSubmission({
      language: language || 'python',
      code: String(code || ''),
      testCases: casesToRun,
      harnessConfig: problem.harnessConfig || {},
      timeLimitMs: problem.timeLimitMs || 2000,
      memoryLimitMb: problem.memoryLimitMb || 128,
    });
    const ratio = evalResult.totalCases > 0 ? evalResult.passedCases / evalResult.totalCases : 0;
    const score = evalResult.status === 'Accepted' ? 96 : Math.round(ratio * 85);

    return {
      kind: 'coding',
      score,
      passed: evalResult.status === 'Accepted',
      evaluation: evalResult,
      summary: `${evalResult.status}: ${evalResult.passedCases}/${evalResult.totalCases} test cases passed in ${evalResult.executionTimeMs}ms.`,
    };
  }

  // Non-CS Engineering Numerical & Derivation Verification
  const problem =
    (blueprint.numericalProblems || []).find((n) => n.id === practical.problemId) ||
    blueprint.numericalProblems?.[0];
  if (!problem) {
    return {
      kind: 'numerical',
      score: 0,
      passed: false,
      summary: 'No practical engineering numerical configured for this session.',
    };
  }

  const parsedNum = Number(String(numericAnswer || '').replace(/[^0-9eE.+\-]/g, ''));
  const hasValidNum = String(numericAnswer || '').trim() !== '' && Number.isFinite(parsedNum);
  const absError = hasValidNum ? Math.abs(parsedNum - problem.expectedValue) : Infinity;
  const relErrorPct = hasValidNum && problem.expectedValue !== 0
    ? Number(((absError / Math.abs(problem.expectedValue)) * 100).toFixed(2))
    : 100;
  const withinTolerance = hasValidNum && absError <= problem.tolerance;

  const notesLower = String(derivationNotes || '').toLowerCase();
  const matchedConcepts = problem.expectedConcepts.filter((c) => notesLower.includes(c.toLowerCase()));
  const missedConcepts = problem.expectedConcepts.filter((c) => !notesLower.includes(c.toLowerCase()));
  const hasUnits = notesLower.includes(problem.unit.toLowerCase()) || /\d+\s*[a-zA-Zµ²³\/]+/.test(String(derivationNotes || ''));

  let score = 0;
  if (withinTolerance) {
    score = 72 + Math.min(20, matchedConcepts.length * 5) + (hasUnits ? 6 : 0);
  } else if (hasValidNum && relErrorPct <= 10) {
    score = 52 + Math.min(18, matchedConcepts.length * 4) + (hasUnits ? 5 : 0);
  } else if (hasValidNum) {
    score = 32 + Math.min(16, matchedConcepts.length * 4);
  } else {
    score = Math.min(25, matchedConcepts.length * 6);
  }
  score = Math.max(0, Math.min(98, score));

  const feedback = withinTolerance
    ? `Accurate engineering calculation (${parsedNum} ${problem.unit} vs analytical ${problem.expectedValue} ${problem.unit}, error ${relErrorPct}%).`
    : hasValidNum
      ? `Calculated value ${parsedNum} ${problem.unit} deviates by ${relErrorPct}% from expected ${problem.expectedValue} ${problem.unit}. Review the governing steps and unit conversions.`
      : 'Please enter a valid numerical answer with units and supporting derivation steps.';

  return {
    kind: 'numerical',
    score,
    passed: withinTolerance,
    submittedValue: hasValidNum ? parsedNum : null,
    expectedValue: mode === 'submit' ? problem.expectedValue : undefined,
    unit: problem.unit,
    relativeErrorPct: hasValidNum ? relErrorPct : null,
    matchedConcepts,
    missedConcepts,
    solutionSteps: mode === 'submit' ? problem.solutionSteps : undefined,
    summary: feedback,
  };
}

// ==================== INTERACTIVE WHITEBOARD EVALUATION ====================
export async function evaluateWhiteboardDesign({ session, nodes = [], edges = [], notes = '' }) {
  const blueprint =
    DOMAIN_INTERVIEW_BLUEPRINTS[session.domain_id] || DOMAIN_INTERVIEW_BLUEPRINTS['cat-cs-software'];

  const safeNodes = Array.isArray(nodes) ? nodes : [];
  const safeEdges = Array.isArray(edges) ? edges : [];
  const nodeTypes = new Set(safeNodes.map((n) => String(n.type || '').toLowerCase()));
  const required = blueprint.whiteboard?.requiredConcepts || [];

  const coveredComponents = required.filter((req) => nodeTypes.has(req));
  const missingComponents = required.filter((req) => !nodeTypes.has(req));
  const annotatedNodes = safeNodes.filter((n) => String(n.spec || '').trim().length >= 3).length;
  const connectedCount = safeEdges.length;

  // Optional AI review
  const aiWb = await callLiveAIJson({
    systemPrompt: `You are reviewing a candidate's ${blueprint.whiteboardKind} whiteboard diagram for ${blueprint.domainName}.`,
    userPrompt: `Nodes: ${JSON.stringify(safeNodes)}\nConnections: ${JSON.stringify(safeEdges)}\nCandidate notes: ${notes}\nRequired domain elements: ${required.join(', ')}\n\nReturn JSON: { "score": 0-100, "strengths": string[], "gaps": string[], "feedback": string }`,
    maxTokens: 450,
  });

  if (aiWb?.data && typeof aiWb.data.score === 'number') {
    return {
      evaluationSource: aiWb.provider,
      score: Math.max(25, Math.min(98, Math.round(aiWb.data.score))),
      nodeCount: safeNodes.length,
      edgeCount: connectedCount,
      coveredComponents,
      missingComponents,
      strengths: (aiWb.data.strengths || []).slice(0, 4),
      gaps: (aiWb.data.gaps || []).slice(0, 4),
      feedback: String(aiWb.data.feedback || ''),
    };
  }

  const coverageRatio = required.length > 0 ? coveredComponents.length / required.length : 1;
  const connectivityScore = safeNodes.length > 1 ? Math.min(25, Math.round((connectedCount / (safeNodes.length - 1)) * 25)) : 5;
  const annotationScore = safeNodes.length > 0 ? Math.min(20, Math.round((annotatedNodes / safeNodes.length) * 20)) : 0;
  const notesBonus = String(notes || '').trim().length >= 25 ? 10 : 0;
  const score = Math.max(
    20,
    Math.min(96, Math.round(coverageRatio * 45) + connectivityScore + annotationScore + notesBonus)
  );

  const strengths = [];
  if (coveredComponents.length > 0) {
    strengths.push(`Included key ${blueprint.domainName} blocks: ${coveredComponents.join(', ')}.`);
  }
  if (connectedCount >= Math.max(2, safeNodes.length - 1)) {
    strengths.push('Clear end-to-end signal/load/flow connectivity across blocks.');
  }
  if (annotatedNodes >= Math.ceil(safeNodes.length * 0.6)) {
    strengths.push('Well-annotated engineering ratings/specifications on diagram nodes.');
  }

  const gaps = [];
  if (missingComponents.length > 0) {
    gaps.push(`Missing critical domain components: ${missingComponents.join(', ')}.`);
  }
  if (connectedCount < Math.max(1, safeNodes.length - 1)) {
    gaps.push('Some placed components are isolated—connect all primary flow/load/control paths.');
  }
  if (annotatedNodes < safeNodes.length) {
    gaps.push('Annotate remaining nodes with quantitative design specs (ratings, tolerances, or capacity).');
  }

  return {
    evaluationSource: 'meridian_rubric_engine',
    score,
    nodeCount: safeNodes.length,
    edgeCount: connectedCount,
    coveredComponents,
    missingComponents,
    strengths,
    gaps,
    feedback: `Evaluated ${safeNodes.length} blocks and ${connectedCount} directed links for ${blueprint.whiteboardKind}. ${gaps[0] || 'Solid architectural/engineering completeness.'}`,
  };
}

// ==================== DETAILED INTERVIEW REPORT GENERATOR ====================
export async function buildDetailedInterviewReport(session) {
  const blueprint =
    DOMAIN_INTERVIEW_BLUEPRINTS[session.domain_id] || DOMAIN_INTERVIEW_BLUEPRINTS['cat-cs-software'];
  const turns = JSON.parse(session.turns_json || '[]');
  const practical = JSON.parse(session.practical_json || '{}');
  const whiteboard = JSON.parse(session.whiteboard_json || '{}');

  const answeredTurns = turns.filter((t) => t.answerText && t.evaluation);

  const avgDim = (key) => {
    if (!answeredTurns.length) return 0;
    return Math.round(
      answeredTurns.reduce((sum, t) => sum + (t.evaluation?.scores?.[key] || 0), 0) / answeredTurns.length
    );
  };

  const rubricBreakdown = {
    technicalAccuracy: avgDim('technicalAccuracy'),
    engineeringConcepts: avgDim('engineeringConcepts'),
    problemSolving: avgDim('problemSolving'),
    communicationClarity: avgDim('communicationClarity'),
    answerStructure: avgDim('answerStructure'),
    practicalUnderstanding: avgDim('practicalUnderstanding'),
  };

  const verbalAvg = answeredTurns.length
    ? Math.round(Object.values(rubricBreakdown).reduce((a, b) => a + b, 0) / 6)
    : 0;

  const practicalScore = practical?.lastEvaluation?.score ?? null;
  const whiteboardScore = whiteboard?.evaluation?.score ?? null;

  const scoreParts = [];
  if (answeredTurns.length > 0) scoreParts.push({ w: 0.65, v: verbalAvg });
  if (typeof practicalScore === 'number') scoreParts.push({ w: 0.2, v: practicalScore });
  if (typeof whiteboardScore === 'number') scoreParts.push({ w: 0.15, v: whiteboardScore });

  const totalWeight = scoreParts.reduce((s, p) => s + p.w, 0);
  const overallScore = totalWeight > 0
    ? Math.round(scoreParts.reduce((s, p) => s + p.w * p.v, 0) / totalWeight)
    : 0;

  const demonstratedConcepts = Array.from(
    new Set(answeredTurns.flatMap((t) => t.evaluation?.demonstratedConcepts || []))
  );
  const missedConcepts = Array.from(
    new Set([
      ...answeredTurns.flatMap((t) => t.evaluation?.missedConcepts || []),
      ...(practical?.lastEvaluation?.missedConcepts || []),
      ...(whiteboard?.evaluation?.missingComponents || []),
    ])
  ).slice(0, 8);

  const strengths = [];
  const weaknesses = [];
  for (const [k, val] of Object.entries(rubricBreakdown)) {
    const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
    if (val >= 76) strengths.push(`Strong ${label} (${val}%)`);
    else if (val > 0 && val < 68) weaknesses.push(`Needs sharpening in ${label} (${val}%)`);
  }
  if (practical?.lastEvaluation?.passed) {
    strengths.push(`Passed practical ${practical.kind === 'coding' ? 'coding test suite' : 'engineering numerical verification'}.`);
  } else if (practical?.lastEvaluation) {
    weaknesses.push(practical.lastEvaluation.summary);
  }
  if (whiteboard?.evaluation?.strengths?.length) {
    strengths.push(whiteboard.evaluation.strengths[0]);
  }
  if (whiteboard?.evaluation?.gaps?.length) {
    weaknesses.push(whiteboard.evaluation.gaps[0]);
  }

  const technicalGaps = missedConcepts.map(
    (concept) => `Review "${concept}" within ${blueprint.domainName} (${blueprint.standards[0]}) and practice applying it with quantitative margins.`
  );

  const improvementRoadmap = [
    {
      step: 1,
      focus: missedConcepts[0] ? `Core Concept Recovery: ${missedConcepts[0]}` : `${blueprint.coreSubjects[0]} First Principles`,
      action: `Work through 2 timed first-principles problems in ${blueprint.coreSubjects[0]} and verify units, boundary conditions, and safety factors manually.`,
      estimatedHours: 3,
    },
    {
      step: 2,
      focus: `Tool & Practical Validation (${blueprint.tools[0]})`,
      action:
        blueprint.practicalType === 'coding'
          ? 'Solve 3 edge-case coding problems under time pressure and benchmark time/space complexity.'
          : `Set up a baseline calculation in ${blueprint.tools[0]} and cross-check it within ±5% against hand equations.`,
      estimatedHours: 4,
    },
    {
      step: 3,
      focus: `Design & Standards Mastery (${blueprint.standards[0]})`,
      action: `Practice defending a complete ${blueprint.whiteboardKind} end-to-end on the whiteboard, explicitly stating failure modes and code/standard limits.`,
      estimatedHours: 3,
    },
  ];

  // Try optional Live AI narrative enrichment
  const aiReport = await callLiveAIJson({
    systemPrompt: `Synthesize a concise executive post-interview engineering assessment summary for ${blueprint.domainName} (${session.target_role || session.specialization_name}).`,
    userPrompt: `Overall: ${overallScore}/100. Rubric: ${JSON.stringify(rubricBreakdown)}. Demonstrated: ${demonstratedConcepts.join(', ')}. Missed: ${missedConcepts.join(', ')}. Practical: ${practical?.lastEvaluation?.summary || 'Not attempted'}. Whiteboard: ${whiteboard?.evaluation?.feedback || 'Not evaluated'}.\n\nReturn JSON: { "executiveSummary": string, "strengths": string[], "weaknesses": string[] }`,
    maxTokens: 450,
  });

  const executiveSummary =
    aiReport?.data?.executiveSummary ||
    `Completed ${session.interview_mode.replace(/_/g, ' ')} assessment for ${session.target_role || blueprint.domainName} (${session.current_difficulty} difficulty). Overall readiness scored ${overallScore}/100 across ${answeredTurns.length} evaluated interview turn(s)${typeof practicalScore === 'number' ? `, practical exercise (${practicalScore}/100)` : ''}${typeof whiteboardScore === 'number' ? `, and whiteboard design (${whiteboardScore}/100)` : ''}.`;

  return {
    overallScore,
    readinessBand:
      overallScore >= 85
        ? 'Interview Ready'
        : overallScore >= 70
          ? 'Strong Contender'
          : overallScore >= 55
            ? 'Developing — Needs Targeted Polish'
            : 'Foundation Building',
    evaluationSource: aiReport?.provider || session.evaluation_source || 'meridian_rubric_engine',
    executiveSummary,
    difficultyProgression: {
      initial: session.initial_difficulty,
      final: session.current_difficulty,
      turnsCount: answeredTurns.length,
    },
    rubricBreakdown,
    rubricDescriptors: blueprint.rubricWeights,
    practicalScore,
    practicalSummary: practical?.lastEvaluation?.summary || 'Practical exercise not submitted.',
    whiteboardScore,
    whiteboardSummary: whiteboard?.evaluation?.feedback || 'Whiteboard design not evaluated.',
    demonstratedConcepts,
    missedConcepts,
    strengths: (aiReport?.data?.strengths?.length ? aiReport.data.strengths : strengths).slice(0, 5),
    weaknesses: (aiReport?.data?.weaknesses?.length ? aiReport.data.weaknesses : weaknesses).slice(0, 5),
    technicalGaps,
    improvementRoadmap,
    generatedAt: new Date().toISOString(),
  };
}
