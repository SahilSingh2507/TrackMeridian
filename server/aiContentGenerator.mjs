// AIContentGenerator Engine
// Supports live LLM synthesis when GEMINI_API_KEY or OPENAI_API_KEY is configured in .env,
// and falls back cleanly to a deterministic, domain-grounded engineering synthesizer
// without inventing unverified links or hallucinated statistics.

export async function generateDynamicStudyContent({
  mode = 'deep_dive_note',
  roleProfile,
  topicTitle,
  customPrompt = '',
  toolName = '',
}) {
  const cleanTopic = String(topicTitle || roleProfile.specializationName || roleProfile.roleTitle).trim();
  const cleanPrompt = String(customPrompt || '').trim();
  const geminiKey = process.env.GEMINI_API_KEY;

  if (geminiKey) {
    try {
      const systemInstruction =
        `You are a senior ${roleProfile.roleTitle} (${roleProfile.domainName}) mentor writing rigorous, practical engineering notes. ` +
        `Never invent URLs or fake YouTube videos. Include physical intuition, exact equations with units, industry standards (${(roleProfile.industryStandards || []).join(', ')}), and common mistakes.`;

      const userPrompt =
        mode === 'custom_numerical'
          ? `Create a realistic solved engineering numerical problem for "${cleanTopic}" (${roleProfile.roleTitle}). Show Given, To Find, Formula, Step-by-Step Solution with units, and Sanity Check. ${cleanPrompt}`
          : mode === 'interview_drill'
            ? `Create 3 senior-level technical interview questions and detailed expected answers for a ${roleProfile.roleTitle} candidate on "${cleanTopic}". Include common traps candidates fall into. ${cleanPrompt}`
            : mode === 'tool_exercise'
              ? `Create a hands-on practical workflow exercise using ${toolName || roleProfile.tools?.[0]?.name || 'industry tools'} for "${cleanTopic}" (${roleProfile.roleTitle}), with verification checks. ${cleanPrompt}`
              : `Write a concise, advanced handwritten-notebook style engineering deep-dive on "${cleanTopic}" for a ${roleProfile.roleTitle}. Cover first principles, governing equations, industry failure modes, and interview framing. ${cleanPrompt}`;

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemInstruction}\n\n${userPrompt}` }] }],
          generationConfig: { temperature: 0.35, maxOutputTokens: 1200 },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('\n').trim();
        if (text) {
          return {
            generatorMode: 'live_ai',
            providerLabel: 'Gemini Live Engineering Synthesis',
            mode,
            topicTitle: cleanTopic,
            title: `${cleanTopic} — Generated ${mode.replace(/_/g, ' ')}`,
            sections: [
              { heading: 'Generated Engineering Brief', body: text },
            ],
            disclaimer: 'AI-synthesized technical explanation. Always verify numerical design margins against official standards and hand calculations.',
          };
        }
      }
    } catch {
      // Fall through cleanly to deterministic domain synthesizer
    }
  }

  // Deterministic Domain-Grounded Engineering Synthesizer (zero hallucinated URLs)
  const std = (roleProfile.industryStandards || ['Industry Design Standards'])[0];
  const primaryTool = toolName || roleProfile.tools?.[0]?.name || 'Domain Simulation Tool';

  if (mode === 'custom_numerical') {
    return {
      generatorMode: 'domain_engine',
      providerLabel: 'MERIDIAN Domain Engineering Engine (Structured)',
      mode,
      topicTitle: cleanTopic,
      title: `Practice Numerical Drill — ${cleanTopic}`,
      sections: [
        {
          heading: 'Problem Statement',
          body: `As a junior ${roleProfile.roleTitle}, perform a worst-case boundary check for "${cleanTopic}" under 1.25x nominal operating load while maintaining compliance with ${std}. ${cleanPrompt ? `Focus note: ${cleanPrompt}` : ''}`,
        },
        {
          heading: 'Step-by-Step Verification Framework',
          body:
            `1. State governing assumptions (steady vs transient, linear vs nonlinear material/model, unit consistency in SI).\n` +
            `2. Compute nominal operating point from first-principles conservation/equilibrium equations.\n` +
            `3. Apply the 1.25x worst-case factor or code load combination (${std}) and verify safety/stability margin >= 1.5x.\n` +
            `4. Cross-check your hand number against ${primaryTool} output—investigate any discrepancy > 5% before signing off.`,
        },
      ],
      disclaimer: 'Structured engineering verification template (set GEMINI_API_KEY in .env to enable custom free-form LLM problem generation).',
    };
  }

  if (mode === 'interview_drill') {
    return {
      generatorMode: 'domain_engine',
      providerLabel: 'MERIDIAN Domain Engineering Engine (Structured)',
      mode,
      topicTitle: cleanTopic,
      title: `Targeted Interview Drill — ${cleanTopic}`,
      sections: [
        {
          heading: `Q1. First-Principles Sensitivity (${roleProfile.roleTitle})`,
          body: `Question: "In ${cleanTopic}, if your primary design parameter changes by +20%, what fails first—and how do you catch it before running ${primaryTool}?"\n\nWhat interviewers look for: Identify the dominant term in the governing equation, state whether failure is sudden/brittle or gradual, and describe a 30-second manual sanity check.`,
        },
        {
          heading: `Q2. Standards & Verification Rigor (${std})`,
          body: `Question: "Walk me through how you validated ${cleanTopic} against ${std} in your project."\n\nWhat interviewers look for: Specific load/corner cases, safety margins, and concrete before/after metrics rather than generic textbook definitions.`,
        },
      ],
      disclaimer: 'Role-calibrated interview drill derived from MERIDIAN industry rubrics.',
    };
  }

  if (mode === 'tool_exercise') {
    return {
      generatorMode: 'domain_engine',
      providerLabel: 'MERIDIAN Domain Engineering Engine (Structured)',
      mode,
      topicTitle: cleanTopic,
      title: `Guided ${primaryTool} Lab — ${cleanTopic}`,
      sections: [
        {
          heading: 'Lab Setup & Boundary Hygiene',
          body: `Open ${primaryTool} and configure strict SI/code units aligned to ${std}. Before solving/compiling, explicitly write down expected order-of-magnitude output values on paper.`,
        },
        {
          heading: 'Execution & Sanity Audit',
          body: `1. Build a minimal baseline model for ${cleanTopic}.\n2. Run a sensitivity/convergence check (vary mesh density, time step, clock corner, or reflux ratio by ±15%).\n3. Verify residuals, conservation/balance closure, or timing slack before exporting artifacts.`,
        },
      ],
      disclaimer: 'Tool exercise synthesized from verified industry workflow steps.',
    };
  }

  return {
    generatorMode: 'domain_engine',
    providerLabel: 'MERIDIAN Domain Engineering Engine (Structured)',
    mode,
    topicTitle: cleanTopic,
    title: `Advanced Engineering Margin Note — ${cleanTopic}`,
    sections: [
      {
        heading: 'Why Entry-Level Engineers Miss This in Industry',
        body: `In academic exercises on ${cleanTopic}, parameters are clean and steady-state. In real ${roleProfile.domainName} roles, manufacturing tolerances, worst-case environmental corners, transient spikes, and ${std} safety factors force conservative design choices. ${cleanPrompt ? `Custom focus: ${cleanPrompt}` : ''}`,
      },
      {
        heading: '3-Step Design Review Checklist',
        body:
          `• Invariant Check: Does mass, energy, charge, force equilibrium, or timing slack close cleanly?\n` +
          `• Failure Mode Check: What happens at 1.5x load, min/max temperature, or upstream outage?\n` +
          `• Tool Cross-Check: Does ${primaryTool} agree with a 2-minute hand calculation within 5%?`,
      },
    ],
    disclaimer: 'Grounded domain synthesis (configure GEMINI_API_KEY in .env for live generative expansions).',
  };
}
