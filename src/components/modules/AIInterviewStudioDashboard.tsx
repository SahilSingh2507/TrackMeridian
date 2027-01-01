import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  FileText,
  Layers,
  Loader2,
  Mic,
  MicOff,
  Play,
  Send,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  InterviewSessionsHistoryResponse,
  InterviewStudioConfig,
  InterviewStudioSession,
  ParsedResumeProfile,
} from '../../types/meridian';
import {
  MetricTile,
  ModuleSkeleton,
  ProgressBar,
  StateBanner,
  SubNavTabs,
} from '../ui/Primitives';
import { EngineeringWhiteboard } from '../interview/EngineeringWhiteboard';
import { PracticalWorkspace } from '../interview/PracticalWorkspace';
import { InterviewReportView } from '../interview/InterviewReportView';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type StudioTopTab = 'studio' | 'resume' | 'history';
type ActiveRoomPane = 'conversation' | 'practical' | 'whiteboard';

export const AIInterviewStudioDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<InterviewStudioConfig | null>(null);
  const [historyData, setHistoryData] = useState<InterviewSessionsHistoryResponse | null>(null);
  const [topTab, setTopTab] = useState<StudioTopTab>('studio');

  // Setup state
  const [domainId, setDomainId] = useState('cat-cs-software');
  const [specializationId, setSpecializationId] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('Entry-Level (0–2 yrs)');
  const [interviewMode, setInterviewMode] = useState('technical');
  const [companyId, setCompanyId] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  // Resume state
  const [resumeFileName, setResumeFileName] = useState('');
  const [resumeTextDraft, setResumeTextDraft] = useState('');
  const [parsedResume, setParsedResume] = useState<ParsedResumeProfile | null>(null);
  const [analyzingResume, setAnalyzingResume] = useState(false);

  // Active / Report session state
  const [activeSession, setActiveSession] = useState<InterviewStudioSession | null>(null);
  const [inspectingSession, setInspectingSession] = useState<InterviewStudioSession | null>(null);
  const [roomPane, setRoomPane] = useState<ActiveRoomPane>('conversation');

  // Live Conversation & Voice state
  const [answerDraft, setAnswerDraft] = useState('');
  const [answerViaVoice, setAnswerViaVoice] = useState(false);
  const [micListening, setMicListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [submittingTurn, setSubmittingTurn] = useState(false);
  const [runningPractical, setRunningPractical] = useState(false);
  const [submittingPractical, setSubmittingPractical] = useState(false);
  const [evaluatingWb, setEvaluatingWb] = useState(false);
  const [completingSession, setCompletingSession] = useState(false);
  const [launchingSession, setLaunchingSession] = useState(false);

  // History filters
  const [historyDomainFilter, setHistoryDomainFilter] = useState('all');
  const [historyModeFilter, setHistoryModeFilter] = useState('all');

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speakPrompt = useCallback(
    (text: string) => {
      if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 0.98;
        utter.pitch = 1.0;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore speech synthesis failures
      }
    },
    [voiceEnabled]
  );

  const stopMic = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setMicListening(false);
  }, []);

  const loadAll = useCallback(async (domFilter = 'all', modFilter = 'all') => {
    const [cfg, hist] = await Promise.all([
      meridianApi.getInterviewConfig(),
      meridianApi.getInterviewSessions({ domainId: domFilter, mode: modFilter }),
    ]);
    setConfig(cfg);
    setHistoryData(hist);

    setDomainId((prev) => {
      if (prev && cfg.domains.some((d) => d.domainId === prev)) return prev;
      return cfg.personalization.recommendedDomainId || cfg.domains[0]?.domainId || 'cat-cs-software';
    });

    if (cfg.savedResume?.parsed) {
      setParsedResume(cfg.savedResume.parsed);
      setResumeFileName(cfg.savedResume.fileName);
    }
    return { cfg, hist };
  }, []);

  useEffect(() => {
    let mounted = true;
    const hasSpeechRec =
      typeof window !== 'undefined' &&
      Boolean(
        (window as unknown as Record<string, unknown>).SpeechRecognition ||
          (window as unknown as Record<string, unknown>).webkitSpeechRecognition
      );
    setVoiceSupported(hasSpeechRec);

    loadAll()
      .then(({ cfg }) => {
        if (!mounted) return;
        const recDom = cfg.domains.find(
          (d) => d.domainId === cfg.personalization.recommendedDomainId
        );
        if (recDom?.specializations[0]) {
          setSpecializationId((prev) => prev || recDom.specializations[0].id);
          setTargetRole((prev) =>
            prev ||
            cfg.personalization.primaryRoadmap?.targetRole ||
            recDom.specializations[0].targetRoles[0] ||
            recDom.specializations[0].name
          );
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Unable to load AI Interview Studio.');
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
      stopMic();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [loadAll, stopMic]);

  const activeDomain = useMemo(
    () => config?.domains.find((d) => d.domainId === domainId) || config?.domains[0] || null,
    [config, domainId]
  );

  const availableSpecs = useMemo(
    () => activeDomain?.specializations || [],
    [activeDomain]
  );

  const selectedSpec = useMemo(
    () => availableSpecs.find((s) => s.id === specializationId) || availableSpecs[0] || null,
    [availableSpecs, specializationId]
  );

  const relevantCompanies = useMemo(() => {
    if (!config) return [];
    const matched = config.companies.filter((c) => c.domains.includes(domainId));
    const others = config.companies.filter((c) => !c.domains.includes(domainId));
    return [...matched, ...others];
  }, [config, domainId]);

  const handleDomainChange = (nextDomainId: string) => {
    setDomainId(nextDomainId);
    const dom = config?.domains.find((d) => d.domainId === nextDomainId);
    const firstSpec = dom?.specializations[0];
    setSpecializationId(firstSpec?.id || '');
    setTargetRole(firstSpec?.targetRoles[0] || firstSpec?.name || '');
    setCompanyId('');
  };

  const handleToggleMic = () => {
    if (micListening) {
      stopMic();
      return;
    }
    const SpeechRecCtor =
      (window as unknown as Record<string, new () => SpeechRecognitionLike>).SpeechRecognition ||
      (window as unknown as Record<string, new () => SpeechRecognitionLike>).webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setError('Live microphone transcription requires a Web Speech API compatible browser (Chrome/Edge/Safari). You can type your response directly below.');
      return;
    }

    setError('');
    const rec = new SpeechRecCtor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';

    rec.onresult = (event) => {
      let finalSegment = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalSegment += `${res[0]?.transcript || ''} `;
        }
      }
      if (finalSegment.trim()) {
        setAnswerDraft((prev) => `${prev ? `${prev.trim()} ` : ''}${finalSegment.trim()}`);
        setAnswerViaVoice(true);
      }
    };

    rec.onerror = () => {
      setMicListening(false);
    };
    rec.onend = () => {
      setMicListening(false);
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setMicListening(true);
    } catch {
      setError('Unable to access microphone. Check browser mic permissions.');
    }
  };

  const handleResumeFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setNotice('');
    setAnalyzingResume(true);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file.'));
        reader.readAsDataURL(file);
      });
      const res = await meridianApi.analyzeInterviewResume({
        fileName: file.name,
        contentBase64: base64,
      });
      setResumeFileName(res.fileName);
      setParsedResume(res.parsed);
      setDomainId(res.parsed.detectedDomainId);
      setInterviewMode('resume_based');
      setNotice(`Analyzed "${res.fileName}" (${res.parsed.skills.length} skills, ${res.parsed.tools.length} tools detected).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to parse uploaded resume.');
    } finally {
      setAnalyzingResume(false);
      e.target.value = '';
    }
  };

  const handleAnalyzeResumeText = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setAnalyzingResume(true);
    try {
      const res = await meridianApi.analyzeInterviewResume({
        fileName: resumeFileName || 'pasted-resume.txt',
        resumeText: resumeTextDraft,
      });
      setResumeFileName(res.fileName);
      setParsedResume(res.parsed);
      setDomainId(res.parsed.detectedDomainId);
      setInterviewMode('resume_based');
      setNotice(`Resume analyzed (${res.parsed.detectedDomainName}). Personalized questions are ready.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze resume text.');
    } finally {
      setAnalyzingResume(false);
    }
  };

  const handleStartSession = async (overrideMode?: string, overrideCompanyId?: string) => {
    setError('');
    setNotice('');
    setLaunchingSession(true);
    try {
      const modeToUse = overrideMode || interviewMode;
      const compToUse = overrideCompanyId !== undefined ? overrideCompanyId : companyId;
      const res = await meridianApi.createInterviewSession({
        domainId,
        specializationId: selectedSpec?.id || '',
        specializationName: selectedSpec?.name || activeDomain?.domainName || '',
        targetRole: targetRole || selectedSpec?.targetRoles[0] || selectedSpec?.name || '',
        experienceLevel,
        interviewMode: modeToUse,
        companyId: compToUse,
        voiceEnabled,
      });
      setActiveSession(res.session);
      setInspectingSession(null);
      setRoomPane(modeToUse === 'practical' ? 'practical' : 'conversation');
      setAnswerDraft('');
      setAnswerViaVoice(false);
      const opening = res.session.turns[0]?.questionPrompt;
      if (opening) speakPrompt(opening);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to launch interview session.');
    } finally {
      setLaunchingSession(false);
    }
  };

  const handleSubmitTurn = async () => {
    if (!activeSession || submittingTurn) return;
    stopMic();
    setError('');
    setSubmittingTurn(true);
    try {
      const res = await meridianApi.submitInterviewTurn(activeSession.id, {
        answerText: answerDraft,
        answerViaVoice,
      });
      setActiveSession(res.session);
      setAnswerDraft('');
      setAnswerViaVoice(false);
      if (res.turnEvaluation.nextQuestion) {
        speakPrompt(res.turnEvaluation.nextQuestion);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate response.');
    } finally {
      setSubmittingTurn(false);
    }
  };

  const handlePracticalAction = async (
    action: 'run' | 'submit',
    payload: {
      language?: string;
      code?: string;
      customInput?: string;
      numericAnswer?: string;
      derivationNotes?: string;
    }
  ) => {
    if (!activeSession) return;
    setError('');
    if (action === 'run') setRunningPractical(true);
    else setSubmittingPractical(true);
    try {
      const res = await meridianApi.runOrSubmitInterviewPractical(activeSession.id, action, payload);
      setActiveSession(res.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate practical exercise.');
    } finally {
      setRunningPractical(false);
      setSubmittingPractical(false);
    }
  };

  const handleEvaluateWhiteboard = async (payload: {
    nodes: NonNullable<InterviewStudioSession['whiteboard']>['nodes'];
    edges: NonNullable<InterviewStudioSession['whiteboard']>['edges'];
    notes: string;
  }) => {
    if (!activeSession) return;
    setError('');
    setEvaluatingWb(true);
    try {
      const res = await meridianApi.evaluateInterviewWhiteboard(activeSession.id, payload);
      setActiveSession(res.session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate whiteboard diagram.');
    } finally {
      setEvaluatingWb(false);
    }
  };

  const handleCompleteSession = async () => {
    if (!activeSession || completingSession) return;
    stopMic();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setError('');
    setCompletingSession(true);
    try {
      const res = await meridianApi.completeInterviewSession(activeSession.id);
      setActiveSession(null);
      setInspectingSession(res.session);
      await loadAll(historyDomainFilter, historyModeFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to finalize interview report.');
    } finally {
      setCompletingSession(false);
    }
  };

  const handleHistoryFilterChange = async (nextDom: string, nextMod: string) => {
    setHistoryDomainFilter(nextDom);
    setHistoryModeFilter(nextMod);
    try {
      const hist = await meridianApi.getInterviewSessions({ domainId: nextDom, mode: nextMod });
      setHistoryData(hist);
    } catch {
      // ignore
    }
  };

  if (loading) return <ModuleSkeleton />;

  // ==================== DETAILED POST-INTERVIEW REPORT VIEW ====================
  if (inspectingSession && inspectingSession.report) {
    return (
      <InterviewReportView
        session={inspectingSession}
        onStartNew={() => {
          setInspectingSession(null);
          setTopTab('studio');
        }}
        onViewHistory={() => {
          setInspectingSession(null);
          setTopTab('history');
        }}
      />
    );
  }

  // ==================== ACTIVE LIVE INTERVIEW STUDIO ROOM ====================
  if (activeSession) {
    const activeTurn = activeSession.turns[activeSession.turns.length - 1];
    const completedTurns = activeSession.turns.filter((t) => t.answerText && t.evaluation);
    const domainBp =
      config?.domains.find((d) => d.domainId === activeSession.domainId) || activeDomain;

    return (
      <div className="space-y-6 animate-fade-up">
        {/* Live Room Top Bar */}
        <div className="m-surface rounded-3xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
              <span>{activeSession.domainName}</span>
              <span>·</span>
              <span>{activeSession.interviewMode.replace(/_/g, ' ')}</span>
              {activeSession.companyName && (
                <>
                  <span>·</span>
                  <span>{activeSession.companyName}</span>
                </>
              )}
            </div>
            <h2 className="font-display text-[20px] font-semibold text-[var(--text-primary)]">
              {activeSession.targetRole || activeSession.specializationName}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-3 py-1.5 rounded-xl text-[12px] font-mono-tech bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] font-semibold">
              Adaptive Level: {activeSession.currentDifficulty}
            </span>

            <button
              type="button"
              onClick={() => {
                const next = !voiceEnabled;
                setVoiceEnabled(next);
                if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
            >
              {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{voiceEnabled ? 'AI Voice On' : 'Muted'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopMic();
                setActiveSession(null);
              }}
              className="px-3 py-1.5 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] cursor-pointer"
            >
              Save &amp; Pause
            </button>

            <button
              type="button"
              disabled={completingSession}
              onClick={() => void handleCompleteSession()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {completingSession ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>{completingSession ? 'Generating Report...' : 'Finish & Generate Report'}</span>
            </button>
          </div>
        </div>

        {error && <StateBanner type="error" title="Studio Notice" message={error} />}

        <SubNavTabs
          tabs={[
            { id: 'conversation', label: '1. AI Live Conversation', count: completedTurns.length },
            {
              id: 'practical',
              label:
                activeSession.practical?.kind === 'coding'
                  ? '2. Live Coding IDE'
                  : '2. Engineering Numerical Lab',
            },
            { id: 'whiteboard', label: '3. Interactive Engineering Whiteboard' },
          ]}
          activeTab={roomPane}
          onChange={(id) => setRoomPane(id as ActiveRoomPane)}
        />

        {/* PANE 1: LIVE CONVERSATION & ADAPTIVE FOLLOW-UPS */}
        {roomPane === 'conversation' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 m-surface rounded-3xl p-6 space-y-5">
              {/* Previous Evaluated Turns */}
              {completedTurns.length > 0 && (
                <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                  {completedTurns.map((t) => (
                    <div
                      key={t.turnNumber}
                      className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="font-semibold text-[var(--accent-olive-strong)]">
                          Turn {t.turnNumber} · {t.difficulty}
                        </span>
                        <span className="font-mono-tech font-semibold">
                          {t.evaluation?.turnScore}/100
                        </span>
                      </div>
                      <p className="text-[13px] font-medium">{t.questionPrompt}</p>
                      <p className="text-[12.5px] text-[var(--text-secondary)] italic">
                        “{t.answerText}”
                      </p>
                      <p className="text-[12px] text-[var(--accent-olive-strong)]">
                        {t.evaluation?.feedback}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Current AI Interviewer Prompt */}
              {activeTurn && !activeTurn.answerText && (
                <div className="p-5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        Turn {activeTurn.turnNumber} · {activeTurn.difficulty} Question
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakPrompt(activeTurn.questionPrompt)}
                      className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" /> Replay Voice
                    </button>
                  </div>
                  <p className="font-display text-[17px] font-medium leading-snug text-[var(--text-primary)]">
                    {activeTurn.questionPrompt}
                  </p>
                </div>
              )}

              {/* Voice Controls + Response Input */}
              {activeTurn && !activeTurn.answerText ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={handleToggleMic}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium cursor-pointer transition-colors ${
                        micListening
                          ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success)]/40'
                          : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                      }`}
                    >
                      {micListening ? <Mic className="w-4 h-4 animate-pulse" /> : <MicOff className="w-4 h-4" />}
                      <span>
                        {micListening
                          ? 'Listening Live — Speak Your Answer...'
                          : voiceSupported
                            ? 'Speak Answer (Live Voice)'
                            : 'Voice Mic (Type Fallback Ready)'}
                      </span>
                    </button>

                    {micListening && (
                      <div className="flex items-end gap-1 h-5" aria-hidden="true">
                        {[0.4, 0.9, 0.6, 1, 0.5, 0.85].map((h, idx) => (
                          <span
                            key={idx}
                            className="w-1 bg-[var(--accent-olive)] rounded-full animate-pulse"
                            style={{ height: `${Math.round(h * 18)}px` }}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <textarea
                    rows={5}
                    value={answerDraft}
                    onChange={(e) => setAnswerDraft(e.target.value)}
                    placeholder="Speak with the live mic or type your structured engineering response (include governing principles, numbers/units, failure modes, and trade-offs)..."
                    className="w-full p-4 rounded-2xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
                  />

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={submittingTurn}
                      onClick={() => void handleSubmitTurn()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      {submittingTurn ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span>
                        {submittingTurn ? 'Evaluating & Adapting...' : 'Submit Response & Continue'}
                      </span>
                    </button>
                  </div>
                </div>
              ) : (
                <StateBanner
                  type="success"
                  title="Conversational Turns Complete"
                  message="Proceed to Practical Lab or Engineering Whiteboard, or click Finish & Generate Report to receive your full scorecard."
                  actionLabel="Generate Detailed Report"
                  onAction={() => void handleCompleteSession()}
                />
              )}
            </div>

            {/* Domain Rubric Sidebar */}
            <aside className="lg:col-span-4 m-surface rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                <h3 className="font-display text-[15.5px] font-semibold">
                  {activeSession.domainName} Rubric
                </h3>
              </div>
              {domainBp && (
                <div className="space-y-3 text-[12.5px]">
                  <div className="p-3 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1">
                    <div className="font-semibold text-[var(--text-primary)]">Technical Accuracy</div>
                    <p className="text-[var(--text-muted)]">{domainBp.rubricWeights.technicalAccuracy}</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1">
                    <div className="font-semibold text-[var(--text-primary)]">Concepts &amp; Standards</div>
                    <p className="text-[var(--text-muted)]">{domainBp.rubricWeights.engineeringConcepts}</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1">
                    <div className="font-semibold text-[var(--text-primary)]">Problem-Solving</div>
                    <p className="text-[var(--text-muted)]">{domainBp.rubricWeights.problemSolving}</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1">
                    <div className="font-semibold text-[var(--text-primary)]">Key Standards</div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {domainBp.standards.map((st) => (
                        <span
                          key={st}
                          className="px-2 py-0.5 rounded-full text-[11px] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]"
                        >
                          {st}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </div>
        )}

        {/* PANE 2: PRACTICAL CODING IDE OR ENGINEERING NUMERICAL LAB */}
        {roomPane === 'practical' && activeSession.practical && (
          <PracticalWorkspace
            practical={activeSession.practical}
            runtimes={config?.runtimes || {}}
            running={runningPractical}
            submitting={submittingPractical}
            onAction={handlePracticalAction}
          />
        )}

        {/* PANE 3: INTERACTIVE ENGINEERING WHITEBOARD */}
        {roomPane === 'whiteboard' && activeSession.whiteboard && domainBp && (
          <div className="m-surface rounded-3xl p-5 sm:p-6">
            <EngineeringWhiteboard
              title={activeSession.whiteboard.title}
              kind={activeSession.whiteboard.kind}
              prompt={activeSession.whiteboard.prompt}
              nodePalette={domainBp.whiteboard.nodePalette}
              initialNodes={activeSession.whiteboard.nodes}
              initialEdges={activeSession.whiteboard.edges}
              initialNotes={activeSession.whiteboard.notes}
              evaluation={activeSession.whiteboard.evaluation}
              evaluating={evaluatingWb}
              onEvaluate={handleEvaluateWhiteboard}
            />
          </div>
        )}
      </div>
    );
  }

  // ==================== MAIN STUDIO SETUP, RESUME & HISTORY VIEW ====================
  const activeResumable = historyData?.sessions.find((s) => s.status === 'active');
  const completedSessions = (historyData?.sessions || []).filter((s) => s.status === 'completed');

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Studio Header */}
      <div className="m-surface rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
                MERIDIAN AI Interview Studio
              </span>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                {config?.aiCapabilities.providerLabel}
              </span>
            </div>
            <h2 className="font-display text-[24px] sm:text-[29px] font-semibold leading-tight text-[var(--text-primary)]">
              Multidisciplinary Voice, Design, Practical &amp; Company Interviews
            </h2>
            <p className="text-[14px] leading-relaxed text-[var(--text-secondary)] max-w-2xl">
              Calibrated across Computer Science, Mechanical, Civil, Electrical, ECE, Aerospace, and Chemical Engineering—with live voice follow-ups, resume analysis, domain whiteboards, coding/numerical labs, and saved scorecards.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={launchingSession}
              onClick={() => void handleStartSession()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {launchingSession ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>{launchingSession ? 'Preparing Studio...' : 'Launch Calibrated Interview'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTopTab('resume')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[var(--accent-olive-strong)]" />
              <span>{parsedResume ? 'Update Resume' : 'Upload Resume'}</span>
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[210px] lg:min-h-[245px] bg-[var(--bg-surface-muted)] flex items-center justify-center overflow-hidden">
          <img
            src="/images/ai-interview-studio.gif"
            alt="Animated MERIDIAN AI Interview Studio session"
            loading="eager"
            className="w-full h-full object-contain block"
          />
        </div>
      </div>

      {error && <StateBanner type="error" title="Interview Studio Notice" message={error} />}
      {notice && <StateBanner type="success" title="Studio Ready" message={notice} />}

      {activeResumable && (
        <StateBanner
          type="loading"
          title={`Active Session in Progress: ${activeResumable.domainName} · ${activeResumable.targetRole}`}
          message={`${activeResumable.interviewMode.replace(/_/g, ' ')} · Difficulty: ${activeResumable.currentDifficulty}`}
          actionLabel="Resume Interview"
          onAction={() => {
            setActiveSession(activeResumable);
            setRoomPane('conversation');
          }}
        />
      )}

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Mean Readiness Score"
          value={
            historyData?.analytics.overallMeanScore !== null &&
            historyData?.analytics.overallMeanScore !== undefined
              ? `${historyData.analytics.overallMeanScore}/100`
              : '—'
          }
          delta={
            typeof historyData?.analytics.latestDelta === 'number'
              ? `${historyData.analytics.latestDelta >= 0 ? '+' : ''}${historyData.analytics.latestDelta} pts`
              : undefined
          }
          tone="olive"
          hint="Across completed studio sessions"
        />
        <MetricTile
          label="Completed Interviews"
          value={historyData?.analytics.totalCompleted ?? 0}
          hint="Persisted with full reports"
        />
        <MetricTile
          label="Selected Discipline"
          value={activeDomain?.domainName.split(' ')[0] || 'Engineering'}
          hint={selectedSpec?.name || 'All specializations'}
        />
        <MetricTile
          label="Resume Calibration"
          value={parsedResume ? `${parsedResume.skills.length} Skills` : 'Not Uploaded'}
          tone={parsedResume ? 'olive' : 'neutral'}
          hint={parsedResume ? parsedResume.detectedDomainName : 'Upload in Resume Analyzer'}
        />
      </div>

      <SubNavTabs
        tabs={[
          { id: 'studio', label: 'Interview Setup & Company Formats' },
          { id: 'resume', label: 'Resume-Based Analyzer' },
          { id: 'history', label: 'Session History & Progress', count: completedSessions.length },
        ]}
        activeTab={topTab}
        onChange={(id) => setTopTab(id as StudioTopTab)}
      />

      {/* ==================== TAB 1: MULTIDISCIPLINARY STUDIO SETUP ==================== */}
      {topTab === 'studio' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Domain, Specialization, Mode & Experience Configurator */}
            <div className="lg:col-span-7 m-surface rounded-3xl p-6 sm:p-7 space-y-5">
              <div className="space-y-1 border-b border-[var(--border-subtle)] pb-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
                  Domain &amp; Mode Calibration
                </div>
                <h3 className="font-display text-[20px] font-semibold">
                  Configure Your Engineering Interview
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                    Engineering Discipline
                  </label>
                  <select
                    value={domainId}
                    onChange={(e) => handleDomainChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                  >
                    {config?.domains.map((d) => (
                      <option key={d.domainId} value={d.domainId}>
                        {d.domainName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                    Specialization
                  </label>
                  <select
                    value={selectedSpec?.id || ''}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSpecializationId(nextId);
                      const sp = availableSpecs.find((s) => s.id === nextId);
                      if (sp) setTargetRole(sp.targetRoles[0] || sp.name);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                  >
                    {availableSpecs.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                    Target Job Role
                  </label>
                  <input
                    type="text"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g., Structural Design Engineer, RTL Engineer..."
                    className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                    Experience Level (Adaptive Baseline)
                  </label>
                  <select
                    value={experienceLevel}
                    onChange={(e) => setExperienceLevel(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                  >
                    {config?.experienceLevels.map((lvl) => (
                      <option key={lvl.id} value={lvl.label}>
                        {lvl.label} ({lvl.defaultDifficulty})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Interview Mode (9 Domain-Calibrated Modes)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {config?.interviewModes.map((m) => {
                    const active = interviewMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setInterviewMode(m.id)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)]'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                          {m.label}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] line-clamp-2 mt-0.5">
                          {m.description}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                <label className="inline-flex items-center gap-2 text-[13px] text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={voiceEnabled}
                    onChange={(e) => setVoiceEnabled(e.target.checked)}
                    className="accent-[var(--accent-olive)]"
                  />
                  <span>Enable Real-Time Voice Interviewer (Spoken Prompts + Live Mic)</span>
                </label>

                <button
                  type="button"
                  disabled={launchingSession}
                  onClick={() => void handleStartSession()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  {launchingSession ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4" />
                  )}
                  <span>Start Interview Session</span>
                </button>
              </div>
            </div>

            {/* Domain Capabilities Summary */}
            <aside className="lg:col-span-5 m-surface rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                <h3 className="font-display text-[17px] font-semibold">
                  {activeDomain?.domainName} Studio Blueprint
                </h3>
              </div>

              <div className="space-y-3 text-[12.5px]">
                <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">Practical Evaluation Lab</div>
                  <p className="text-[var(--text-secondary)]">
                    {activeDomain?.practicalType === 'coding'
                      ? 'Live multi-language code editor with isolated sandbox execution & hidden test cases.'
                      : 'Analytical numerical & design calculation workspace with unit verification & derivation feedback.'}
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">Interactive Whiteboard</div>
                  <p className="text-[var(--text-secondary)]">{activeDomain?.whiteboardKind}</p>
                </div>

                <div className="p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1.5">
                  <div className="font-semibold text-[var(--text-primary)]">Core Subjects &amp; Tools</div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeDomain?.coreSubjects.map((sub) => (
                      <span
                        key={sub}
                        className="px-2.5 py-0.5 rounded-full text-[11px] bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]"
                      >
                        {sub}
                      </span>
                    ))}
                    {activeDomain?.tools.slice(0, 6).map((tl) => (
                      <span
                        key={tl}
                        className="px-2.5 py-0.5 rounded-full text-[11px] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]"
                      >
                        {tl}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </aside>
          </div>

          {/* Company-Specific Interview Formats */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[var(--accent-olive-strong)]" />
              <h3 className="font-display text-[18px] font-semibold text-[var(--text-primary)]">
                Company-Specific Engineering Simulations
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {relevantCompanies.slice(0, 6).map((comp) => {
                const isDomainMatch = comp.domains.includes(domainId);
                return (
                  <div
                    key={comp.id}
                    className="m-surface rounded-3xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                          <Briefcase className="w-3 h-3" />
                          {comp.companyType}
                        </span>
                        {isDomainMatch && (
                          <span className="text-[11px] font-medium text-[var(--status-success)]">
                            Domain Match
                          </span>
                        )}
                      </div>
                      <h4 className="font-display text-[17px] font-semibold">{comp.name}</h4>
                      <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                        {comp.emphasis}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {comp.rounds.map((r) => (
                          <span
                            key={r}
                            className="px-2 py-0.5 rounded-lg text-[11px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-muted)]"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={launchingSession}
                      onClick={() => {
                        setCompanyId(comp.id);
                        setInterviewMode('company_specific');
                        void handleStartSession('company_specific', comp.id);
                      }}
                      className="w-full py-2.5 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      Simulate {comp.name} Round
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: RESUME-BASED ANALYZER ==================== */}
      {topTab === 'resume' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleAnalyzeResumeText(e)}
            className="lg:col-span-6 m-surface rounded-3xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[var(--accent-olive-strong)]" />
              <h3 className="font-display text-[18px] font-semibold">
                Upload or Paste Your Engineering Resume
              </h3>
            </div>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Supports PDF, TXT, or Markdown resumes across all engineering disciplines. Extracts real education, tools, skills, and projects to generate personalized questions.
            </p>

            <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent-olive)] cursor-pointer transition-colors">
              <Upload className="w-5 h-5 text-[var(--accent-olive-strong)]" />
              <span className="text-[13px] font-medium text-[var(--text-primary)]">
                {analyzingResume
                  ? 'Analyzing Resume...'
                  : 'Choose PDF / TXT / MD Resume File'}
              </span>
              <input
                type="file"
                accept=".pdf,.txt,.md"
                onChange={(e) => void handleResumeFileUpload(e)}
                className="hidden"
              />
            </label>

            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                Or Paste Resume Text Directly
              </label>
              <textarea
                rows={7}
                value={resumeTextDraft}
                onChange={(e) => setResumeTextDraft(e.target.value)}
                placeholder="Paste your education, branch, engineering tools (e.g., SolidWorks, ETABS, Verilog, Aspen Plus, PyTorch), projects, and internships..."
                className="w-full p-3.5 rounded-2xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
              />
            </div>

            <button
              type="submit"
              disabled={analyzingResume || resumeTextDraft.trim().length < 30}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {analyzingResume ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>Analyze &amp; Personalize Questions</span>
            </button>
          </form>

          <div className="lg:col-span-6 m-surface rounded-3xl p-6 space-y-4">
            <h3 className="font-display text-[18px] font-semibold">
              Extracted Resume Intelligence
            </h3>
            {!parsedResume ? (
              <StateBanner
                type="empty"
                title="No Resume Analyzed Yet"
                message="Upload or paste your resume on the left to extract engineering tools, projects, and tailored interview questions."
              />
            ) : (
              <div className="space-y-4 text-[13px]">
                <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-[var(--accent-olive-soft)] border border-[var(--accent-olive)]/30">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                      Detected Engineering Domain
                    </div>
                    <div className="font-display text-[16px] font-semibold">
                      {parsedResume.detectedDomainName}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={launchingSession}
                    onClick={() => void handleStartSession('resume_based')}
                    className="px-3.5 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                  >
                    Start Resume Interview
                  </button>
                </div>

                {parsedResume.skills.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Extracted Skills &amp; Tools
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[...parsedResume.skills, ...parsedResume.tools].map((item) => (
                        <span
                          key={item}
                          className="px-2.5 py-1 rounded-full text-[11.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {parsedResume.projects.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Extracted Projects
                    </div>
                    <div className="space-y-2">
                      {parsedResume.projects.map((p, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                        >
                          <div className="font-semibold text-[var(--text-primary)]">{p.name}</div>
                          <div className="text-[12px] text-[var(--text-secondary)]">{p.summary}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {parsedResume.tailoredQuestions.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Generated Personalized Questions
                    </div>
                    <ul className="space-y-2 list-disc pl-5 text-[12.5px] text-[var(--text-secondary)]">
                      {parsedResume.tailoredQuestions.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SESSION HISTORY & CROSS-DISCIPLINE PROGRESS ==================== */}
      {topTab === 'history' && (
        <div className="space-y-6">
          {/* Progress Breakdown by Domain & Mode */}
          {(historyData?.analytics.domainProgress.length ||
            historyData?.analytics.modeProgress.length) ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="m-surface rounded-3xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                  <h3 className="font-display text-[17px] font-semibold">
                    Progress by Engineering Discipline
                  </h3>
                </div>
                <div className="space-y-3">
                  {historyData?.analytics.domainProgress.map((dp) => (
                    <div key={dp.domainId} className="space-y-1.5">
                      <div className="flex justify-between text-[13px]">
                        <span className="font-medium">{dp.domainName}</span>
                        <span className="font-mono-tech">
                          Avg {dp.avgScore}% · Best {dp.bestScore}% ({dp.count})
                        </span>
                      </div>
                      <ProgressBar value={dp.avgScore} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="m-surface rounded-3xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                  <h3 className="font-display text-[17px] font-semibold">
                    Performance by Interview Mode
                  </h3>
                </div>
                <div className="space-y-3">
                  {historyData?.analytics.modeProgress.map((mp) => (
                    <div key={mp.mode} className="space-y-1.5">
                      <div className="flex justify-between text-[13px]">
                        <span className="font-medium capitalize">
                          {mp.mode.replace(/_/g, ' ')}
                        </span>
                        <span className="font-mono-tech">
                          Avg {mp.avgScore}% ({mp.count})
                        </span>
                      </div>
                      <ProgressBar value={mp.avgScore} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* Filters & Saved Session List */}
          <div className="m-surface rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-[17px] font-semibold">
              Saved Interview Sessions ({historyData?.sessions.length ?? 0})
            </h3>
            <div className="flex flex-wrap gap-2">
              <select
                value={historyDomainFilter}
                onChange={(e) => void handleHistoryFilterChange(e.target.value, historyModeFilter)}
                className="px-3 py-1.5 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              >
                <option value="all">All Engineering Disciplines</option>
                {config?.domains.map((d) => (
                  <option key={d.domainId} value={d.domainId}>
                    {d.domainName}
                  </option>
                ))}
              </select>

              <select
                value={historyModeFilter}
                onChange={(e) => void handleHistoryFilterChange(historyDomainFilter, e.target.value)}
                className="px-3 py-1.5 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              >
                <option value="all">All Modes</option>
                {config?.interviewModes.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!historyData?.sessions.length ? (
            <StateBanner
              type="empty"
              title="No interview sessions saved yet"
              message="Launch your first engineering interview in Interview Setup to track progress across subjects, modes, and companies."
              actionLabel="Open Interview Setup"
              onAction={() => setTopTab('studio')}
            />
          ) : (
            <div className="space-y-4">
              {historyData.sessions.map((s) => (
                <div key={s.id} className="m-surface rounded-3xl p-5 sm:p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)]">
                        <span>{s.domainName}</span>
                        <span>·</span>
                        <span>{s.interviewMode.replace(/_/g, ' ')}</span>
                        {s.companyName && (
                          <>
                            <span>·</span>
                            <span>{s.companyName}</span>
                          </>
                        )}
                        <span className="text-[var(--text-muted)] font-normal">
                          · {new Date(s.startedAt).toLocaleString()}
                        </span>
                      </div>
                      <h4 className="font-display text-[17px] font-semibold">
                        {s.targetRole || s.specializationName}
                      </h4>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-display text-[22px] font-semibold tabular-nums">
                        {s.status === 'completed' ? `${s.overallScore}/100` : 'In Progress'}
                      </span>
                      {s.status === 'completed' && s.report ? (
                        <button
                          type="button"
                          onClick={() => setInspectingSession(s)}
                          className="px-3.5 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                        >
                          Open Full Report
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSession(s);
                            setRoomPane('conversation');
                          }}
                          className="px-3.5 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--accent-olive)] text-[#FCFBF8] cursor-pointer"
                        >
                          Resume
                        </button>
                      )}
                    </div>
                  </div>

                  {s.report && (
                    <>
                      <p className="text-[13px] text-[var(--text-secondary)]">
                        {s.report.executiveSummary}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                        <div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            Technical Accuracy ({s.report.rubricBreakdown.technicalAccuracy}%)
                          </div>
                          <ProgressBar value={s.report.rubricBreakdown.technicalAccuracy} />
                        </div>
                        <div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            Concepts &amp; Standards ({s.report.rubricBreakdown.engineeringConcepts}%)
                          </div>
                          <ProgressBar value={s.report.rubricBreakdown.engineeringConcepts} />
                        </div>
                        <div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            Problem-Solving ({s.report.rubricBreakdown.problemSolving}%)
                          </div>
                          <ProgressBar value={s.report.rubricBreakdown.problemSolving} />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
