import { CREDIBLE_RESOURCE_LIBRARY } from './careerTaxonomy.mjs';

export const ROADMAP_STAGE_TEMPLATES = [
  { order: 1, name: 'Foundation', description: 'Core mathematical, theoretical, and tooling prerequisites for the discipline.' },
  { order: 2, name: 'Core Concepts', description: 'Primary principles, architectures, and analytical models defining this field.' },
  { order: 3, name: 'Intermediate Skills', description: 'Applied workflows, domain standards, and multi-component integration.' },
  { order: 4, name: 'Advanced Skills', description: 'Optimization, reliability, edge cases, and production-grade engineering depth.' },
  { order: 5, name: 'Practical Projects', description: 'End-to-end builds demonstrating real problem-solving and measurable outputs.' },
  { order: 6, name: 'Portfolio Development', description: 'Documentation, verification artifacts, benchmarks, and public proof of craft.' },
  { order: 7, name: 'Industry Readiness', description: 'Code/design reviews, safety/compliance standards, observability, and workflow rigor.' },
  { order: 8, name: 'Interview and Career Preparation', description: 'Role-calibrated technical defense, scenario drills, and placement readiness.' },
];

function pickCredibleResources(specName, categoryName, aliases = []) {
  const haystack = `${specName} ${categoryName} ${aliases.join(' ')}`.toLowerCase();
  const scored = CREDIBLE_RESOURCE_LIBRARY.map((res) => {
    let score = 0;
    for (const d of res.domains) {
      if (haystack.includes(d)) score += 3;
    }
    return { res, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.res);

  if (scored.length >= 2) return scored.slice(0, 4);
  // Fallback to MIT OCW & NPTEL if engineering discipline has fewer direct hits
  const fallbacks = CREDIBLE_RESOURCE_LIBRARY.filter((r) =>
    ['res-mit-ocw', 'res-nptel', 'res-python-docs'].includes(r.id)
  );
  return [...scored, ...fallbacks].slice(0, 4);
}

function getDomainFlavor(categorySlug, specName) {
  const s = specName.toLowerCase();
  if (categorySlug === 'ai-and-data' || s.includes('python for ai') || s.includes('python for data')) {
    return {
      foundationTopic: 'Linear Algebra, Probability & Scientific Python',
      coreTopic: `${specName} Core Models & Evaluation Theory`,
      intermediateTopic: 'Data Pipelines, Feature Engineering & Experiment Tracking',
      advancedTopic: 'Model Optimization, Latency Profiling & Alignment/Drift Guardrails',
      project1: `End-to-End ${specName} Pipeline with Reproducible Benchmarks`,
      project2: `Evaluated Production Service for ${specName}`,
      portfolioArtifact: 'Model Cards, Ablation Tables & Reproducible Evaluation Suite',
      industryTopic: 'MLOps Governance, Bias/Failure Audits & Inference Cost Budgets',
      interviewTopic: `${specName} Case Study, Math Intuition & Systems Design Defense`,
      labTool: 'PyTorch / Python / Jupyter / Evaluation Harness',
    };
  }
  if (categorySlug === 'electronics-communication') {
    return {
      foundationTopic: 'Circuit Analysis, Digital Logic & Signals Fundamentals',
      coreTopic: `${specName} Architecture & Simulation Modeling`,
      intermediateTopic: 'Hardware Description / Schematic Capture & Timing Closure',
      advancedTopic: 'Verification, Signal Integrity & Power/Area Optimization',
      project1: `Simulated & Verified ${specName} Subsystem Prototype`,
      project2: `Hardware-Validated ${specName} Capstone Board or IP Core`,
      portfolioArtifact: 'Waveforms, Timing Reports, Schematics & Testbench Coverage Logs',
      industryTopic: 'DFT/DFM Standards, Lab Bring-up & Hardware Verification Sign-off',
      interviewTopic: `${specName} Timing, Circuit Trade-offs & Debug Walkthrough`,
      labTool: 'Verilog/SystemVerilog, SPICE, KiCad or Oscilloscope/Logic Analyzer',
    };
  }
  if (categorySlug === 'electrical-engineering') {
    return {
      foundationTopic: 'Circuit Theory, Electromagnetics & Control Math',
      coreTopic: `${specName} Analytical Modeling & Simulation`,
      intermediateTopic: 'Converter / Machine / Grid Subsystem Design & Protection',
      advancedTopic: 'Closed-Loop Stability, Harmonics & Thermal Derating',
      project1: `Closed-Loop ${specName} Simulation & Parameter Study`,
      project2: `Standards-Compliant ${specName} System Design Dossier`,
      portfolioArtifact: 'Load-Flow / Bode Plots, Sizing Calculations & Protection Coordination Sheets',
      industryTopic: 'IEEE/IEC Safety Standards, Fault Tolerance & Commissioning Checks',
      interviewTopic: `${specName} Stability Analysis, Protection & Hardware Scenarios`,
      labTool: 'MATLAB/Simulink, LTspice, ETAP or PLC Workbench',
    };
  }
  if (categorySlug === 'mechanical-engineering') {
    return {
      foundationTopic: 'Statics, Mechanics of Materials & Engineering Drawing (GD&T)',
      coreTopic: `${specName} Principles, Kinematics & Material Selection`,
      intermediateTopic: 'Parametric CAD Modeling, Tolerance Stack-Up & DFM',
      advancedTopic: 'Structural/Thermal FEA Validation & Failure Mode Analysis',
      project1: `Parametric Assembly & Tolerance Study for ${specName}`,
      project2: `FEA-Validated ${specName} Engineering Prototype Package`,
      portfolioArtifact: '3D Assemblies, GD&T Manufacturing Drawings, BOM & FEA Stress Reports',
      industryTopic: 'DFMEA, Manufacturing Process Capability & ISO/ASME Standards',
      interviewTopic: `${specName} Design Critique, Material Trade-offs & GD&T Defense`,
      labTool: 'SolidWorks / CATIA / FreeCAD / ANSYS / Engineering Calculations',
    };
  }
  if (categorySlug === 'civil-engineering') {
    return {
      foundationTopic: 'Structural Mechanics, Geotechnics & Construction Materials',
      coreTopic: `${specName} Governing Codes & Analytical Methods`,
      intermediateTopic: 'Digital Modeling, Load Combinations & Quantity Estimation',
      advancedTopic: 'Seismic/Serviceability Checks, Clash Resolution & Lifecycle Value',
      project1: `Code-Compliant ${specName} Analysis & Drawing Package`,
      project2: `Multi-Discipline ${specName} Infrastructure Design Dossier`,
      portfolioArtifact: 'Design Calculation Sheets, CAD/BIM Models, BOQ & Code Compliance Summary',
      industryTopic: 'IS/ACI/Eurocode Compliance, Site QA/QC & Construction Safety (HSE)',
      interviewTopic: `${specName} Load Path Reasoning, Code Checks & Site Problem Solving`,
      labTool: 'AutoCAD / Revit / ETABS / STAAD.Pro / QGIS / Primavera',
    };
  }
  if (categorySlug === 'aerospace-aviation') {
    return {
      foundationTopic: 'Fluid Mechanics, Flight Physics & Orbital/Aerothermodynamic Math',
      coreTopic: `${specName} Governing Equations & Performance Envelopes`,
      intermediateTopic: 'Computational Modeling, Mesh/Grid Convergence & Stability Modes',
      advancedTopic: 'Multi-Disciplinary Trade Studies & Safety-Critical Redundancy',
      project1: `Validated ${specName} Sizing & Simulation Study`,
      project2: `Mission-Calibrated ${specName} Flight Vehicle Subsystem Report`,
      portfolioArtifact: 'Performance Polars, Convergence Studies, Verification Plots & Trade Matrix',
      industryTopic: 'Airworthiness Certification (DO-178C / FAR / EASA) & Systems V-Model',
      interviewTopic: `${specName} First-Principles Derivation & Design Trade-off Defense`,
      labTool: 'OpenFOAM / XFLR5 / MATLAB / Python Scientific Stack',
    };
  }
  // Default: Computer Science, Software, and Programming Languages
  return {
    foundationTopic: `${specName} Language Semantics, Tooling & Problem Solving`,
    coreTopic: `Core ${specName} Architecture, Data Modeling & Clean Abstractions`,
    intermediateTopic: 'API Boundaries, Persistence, Concurrency & Automated Testing',
    advancedTopic: 'Performance Profiling, Fault Tolerance & Security Hardening',
    project1: `Production-Structured ${specName} Core Service / Application`,
    project2: `Observable, Tested ${specName} Flagship Capstone`,
    portfolioArtifact: 'Architecture Diagrams, Automated Test Suite, Benchmarks & Clean README',
    industryTopic: 'Code Review Standards, CI/CD, Observability & Threat Modeling (OWASP)',
    interviewTopic: `${specName} Architecture Defense, Coding & Trade-off Walkthrough`,
    labTool: 'Git, Automated Test Runner, Profiler & Containerized Runtime',
  };
}

export function generatePersonalizedRoadmap({
  specialization,
  category,
  existingSkills = [],
  experienceLevel = 'Beginner',
  academicStage = 'Undergraduate',
  targetRole,
  weeklyHours = 10,
  targetTimeline = '16 weeks',
}) {
  const specName = specialization.name;
  const catName = category.name;
  const coreSkills = specialization.coreSkills || [];
  const aliases = specialization.aliases || [];
  const normalizedExisting = new Set(
    existingSkills.map((s) => String(s).trim().toLowerCase()).filter(Boolean)
  );

  const levelMultiplier =
    experienceLevel === 'Advanced' ? 0.72 : experienceLevel === 'Intermediate' ? 0.88 : 1.08;

  const scaleHours = (base) => Math.max(3, Math.round(base * levelMultiplier));
  const resources = pickCredibleResources(specName, catName, aliases);
  const flavor = getDomainFlavor(category.slug, specName);

  const primarySkillsList = coreSkills.length
    ? coreSkills
    : [`${specName} Fundamentals`, 'Applied Analysis', 'System Integration'];

  const skillGapList = primarySkillsList.filter(
    (sk) =>
      ![...normalizedExisting].some(
        (ex) => sk.toLowerCase().includes(ex) || ex.includes(sk.toLowerCase())
      )
  );

  const milestonesSpec = [
    // Stage 1: Foundation
    {
      stageOrder: 1,
      skillName: primarySkillsList[0] || flavor.foundationTopic,
      title: flavor.foundationTopic,
      learningObjectives: [
        `Establish rock-solid command of first principles underlying ${specName}.`,
        `Configure a reproducible local workspace (${flavor.labTool}).`,
        `Eliminate conceptual gaps before advancing to complex ${catName} workflows.`,
      ],
      prerequisites: existingSkills.length
        ? [`Builds on your background: ${existingSkills.slice(0, 3).join(', ')}`]
        : ['Basic engineering mathematics and logical problem solving'],
      resources: resources.slice(0, 2),
      practicalExercises: [
        `Complete 3 foundational lab drills applying ${primarySkillsList[0] || specName} from scratch.`,
        `Document core formulas, invariants, or syntax patterns in your own reference notes.`,
      ],
      projectRecommendations: [
        `Mini-lab: Build a self-contained ${specName} baseline diagnostic or starter module.`,
      ],
      estimatedHours: scaleHours(12),
      completionCriteria: 'Pass baseline problem set cleanly without relying on copy-paste solutions.',
      assessments: ['20-minute concept check', 'Worked foundational exercise verification'],
    },
    // Stage 2: Core Concepts
    {
      stageOrder: 2,
      skillName: primarySkillsList[1] || flavor.coreTopic,
      title: flavor.coreTopic,
      learningObjectives: [
        `Master the core abstractions, governing models, and data/design flows in ${specName}.`,
        `Compare standard approaches and understand failure modes or assumptions.`,
      ],
      prerequisites: [flavor.foundationTopic],
      resources: resources.slice(0, 3),
      practicalExercises: [
        `Implement or model two contrasting ${specName} approaches and measure key trade-offs.`,
        `Trace an end-to-end execution or physical load path step by step.`,
      ],
      projectRecommendations: [
        `Core sandbox: Re-create a simplified reference implementation of a standard ${specName} component.`,
      ],
      estimatedHours: scaleHours(16),
      completionCriteria: 'Explain core trade-offs clearly and verify model/module behavior against expected outputs.',
      assessments: ['Architecture/theory breakdown note', 'Core unit or simulation verification'],
    },
    // Stage 3: Intermediate Skills
    {
      stageOrder: 3,
      skillName: primarySkillsList[2] || flavor.intermediateTopic,
      title: flavor.intermediateTopic,
      learningObjectives: [
        `Integrate multiple ${specName} components into a cohesive subsystem.`,
        `Apply disciplined validation, testing, and domain standards (${academicStage} level calibration).`,
      ],
      prerequisites: [flavor.coreTopic],
      resources: resources.slice(1, 4).length ? resources.slice(1, 4) : resources.slice(0, 2),
      practicalExercises: [
        `Wire together an end-to-end workflow incorporating validation, error/boundary handling, and metrics.`,
        `Audit an existing open-source or reference ${specName} sample for bottlenecks.`,
      ],
      projectRecommendations: [
        `Subsystem integration exercise addressing ${skillGapList[0] || specName} skill gap.`,
      ],
      estimatedHours: scaleHours(18),
      completionCriteria: 'Subsystem passes edge-case checks with repeatable metrics and clean structure.',
      assessments: ['Edge-case stress check', 'Subsystem peer/self-review rubric'],
    },
    // Stage 4: Advanced Skills
    {
      stageOrder: 4,
      skillName: primarySkillsList[3] || flavor.advancedTopic,
      title: flavor.advancedTopic,
      learningObjectives: [
        `Diagnose performance bottlenecks, numerical/timing instability, or reliability constraints in ${specName}.`,
        `Design for scale, safety margins, and maintainability under realistic constraints.`,
      ],
      prerequisites: [flavor.intermediateTopic],
      resources: resources.slice(0, 3),
      practicalExercises: [
        `Profile or stress-test a design under 5x load / worst-case boundary conditions.`,
        `Eliminate the top 2 bottlenecks and record before/after measurements.`,
      ],
      projectRecommendations: [
        `Optimization study comparing baseline vs hardened ${specName} implementation.`,
      ],
      estimatedHours: scaleHours(20),
      completionCriteria: 'Quantified improvement documented with reproducible benchmark methodology.',
      assessments: ['Failure-domain analysis memo', 'Quantified optimization benchmark'],
    },
    // Stage 5: Practical Projects
    {
      stageOrder: 5,
      skillName: `${specName} Applied Build`,
      title: flavor.project1,
      learningObjectives: [
        `Translate theory into a working, verifiable ${specName} build aligned to ${targetRole || specName}.`,
        `Make deliberate engineering trade-offs and justify every architectural decision.`,
      ],
      prerequisites: [flavor.intermediateTopic, flavor.advancedTopic],
      resources: resources.slice(0, 2),
      practicalExercises: [
        'Write a 1-page design spec before implementation with explicit success metrics.',
        'Build automated verification checks or test cases covering normal and boundary inputs.',
      ],
      projectRecommendations: [
        flavor.project1,
        flavor.project2,
      ],
      estimatedHours: scaleHours(24),
      completionCriteria: 'Working end-to-end project running reliably with documented tests and reproducible setup.',
      assessments: ['Design spec review', 'End-to-end functional demo & verification log'],
    },
    // Stage 6: Portfolio Development
    {
      stageOrder: 6,
      skillName: 'Technical Documentation & Proof',
      title: flavor.portfolioArtifact,
      learningObjectives: [
        `Package your ${specName} work so hiring managers and senior engineers can verify depth in 3 minutes.`,
        `Present clear diagrams, trade-offs, benchmarks, and verifiable outcomes.`,
      ],
      prerequisites: [flavor.project1],
      resources: resources.slice(0, 2),
      practicalExercises: [
        'Publish clean architecture/system diagrams and reproducible run/verification instructions.',
        'Add concise summary metrics to your MERIDIAN Project Lab and Career Passport.',
      ],
      projectRecommendations: [
        `Case study dossier for "${flavor.project1}" ready for ${targetRole || specName} applications.`,
      ],
      estimatedHours: scaleHours(10),
      completionCriteria: 'External reviewer can understand scope, design choices, and verification proof effortlessly.',
      assessments: ['Portfolio clarity checklist', '3-minute executive walkthrough'],
    },
    // Stage 7: Industry Readiness
    {
      stageOrder: 7,
      skillName: primarySkillsList[4] || 'Production & Standards Rigor',
      title: flavor.industryTopic,
      learningObjectives: [
        `Adopt real industry practices: peer reviews, standards compliance, observability, and security/safety.`,
        `Understand how ${specName} teams collaborate across design, verification, and release cycles.`,
      ],
      prerequisites: [flavor.portfolioArtifact],
      resources: resources.slice(0, 3),
      practicalExercises: [
        'Run a structured self-audit against industry checklists (security, safety, reproducibility, maintainability).',
        'Practice writing concise engineering RFCs / technical decision records.',
      ],
      projectRecommendations: [
        `Add full compliance/observability/audit checklist to your flagship ${specName} project.`,
      ],
      estimatedHours: scaleHours(10),
      completionCriteria: 'All flagship artifacts meet production review hygiene without critical gaps.',
      assessments: ['Standards & compliance audit', 'Technical decision record review'],
    },
    // Stage 8: Interview and Career Preparation
    {
      stageOrder: 8,
      skillName: `${targetRole || specName} Readiness`,
      title: flavor.interviewTopic,
      learningObjectives: [
        `Articulate your ${specName} projects, trade-offs, and core fundamentals under live interview conditions.`,
        `Calibrate responses for ${targetRole || specName} within your ${targetTimeline} horizon (${weeklyHours}h/week).`,
      ],
      prerequisites: [flavor.industryTopic],
      resources: resources.slice(0, 2),
      practicalExercises: [
        `Complete 2 timed drills in Practice Arena targeting ${catName} reasoning.`,
        `Conduct a 30-minute mock defense in AI Interview Studio walking through ${flavor.project1}.`,
      ],
      projectRecommendations: [
        `Role-specific interview prep sheet for ${targetRole || specName}.`,
      ],
      estimatedHours: scaleHours(12),
      completionCriteria: 'Score >= 80% on mock technical defense and explain project trade-offs cleanly.',
      assessments: ['Practice Arena timed drill', 'AI Interview Studio mock evaluation'],
    },
  ];

  const totalHours = milestonesSpec.reduce((s, m) => s + m.estimatedHours, 0);
  const estimatedWeeks = Math.max(4, Math.ceil(totalHours / Math.max(2, Number(weeklyHours) || 10)));

  return {
    title: `${specName} Roadmap`,
    categoryName: catName,
    targetRole: targetRole || specialization.targetRoles?.[0] || specName,
    experienceLevel,
    academicStage,
    weeklyHours: Number(weeklyHours) || 10,
    targetTimeline: targetTimeline || `${estimatedWeeks} weeks`,
    skillGaps: skillGapList,
    stages: ROADMAP_STAGE_TEMPLATES,
    milestones: milestonesSpec,
  };
}

export function searchCareerSpecializations(specializations, categoriesById, rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) {
    return specializations.slice(0, 24).map((sp) => ({
      ...sp,
      categoryName: categoriesById[sp.categoryId]?.name || '',
      categorySlug: categoriesById[sp.categoryId]?.slug || '',
      matchScore: 1,
    }));
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const results = [];

  for (const sp of specializations) {
    const cat = categoriesById[sp.categoryId];
    const nameL = sp.name.toLowerCase();
    const catNameL = (cat?.name || '').toLowerCase();
    const aliasesL = (sp.aliases || []).map((a) => a.toLowerCase());
    const skillsL = (sp.coreSkills || []).map((s) => s.toLowerCase());
    const rolesL = (sp.targetRoles || []).map((r) => r.toLowerCase());

    let score = 0;

    if (nameL === q) score += 120;
    else if (nameL.startsWith(q)) score += 90;
    else if (nameL.includes(q)) score += 65;

    for (const alias of aliasesL) {
      if (alias === q) score += 95;
      else if (alias.startsWith(q)) score += 70;
      else if (alias.includes(q)) score += 45;
    }

    // Token matching across name, aliases, skills, roles, category
    let allTokensMatched = true;
    for (const tok of tokens) {
      const inName = nameL.includes(tok);
      const inAlias = aliasesL.some((a) => a.includes(tok));
      const inSkill = skillsL.some((s) => s.includes(tok));
      const inRole = rolesL.some((r) => r.includes(tok));
      const inCat = catNameL.includes(tok);
      if (inName) score += 30;
      else if (inAlias) score += 24;
      else if (inRole) score += 18;
      else if (inSkill) score += 14;
      else if (inCat) score += 8;
      else allTokensMatched = false;
    }

    if (allTokensMatched && score > 0) {
      score += 20;
    }

    // Avoid unrelated suggestions when query is short/specific like "ai" or "python"
    if (q === 'ai' || q === 'ml') {
      const isDirectAi =
        nameL.includes('ai') ||
        nameL.includes('artificial intelligence') ||
        nameL.includes('machine learning') ||
        nameL.includes('deep learning') ||
        nameL.includes('nlp') ||
        nameL.includes('computer vision') ||
        aliasesL.includes(q);
      if (!isDirectAi) continue;
    }

    if (score >= 18) {
      results.push({
        ...sp,
        categoryName: cat?.name || '',
        categorySlug: cat?.slug || '',
        matchScore: score,
      });
    }
  }

  results.sort((a, b) => b.matchScore - a.matchScore || a.name.localeCompare(b.name));
  return results.slice(0, 18);
}
