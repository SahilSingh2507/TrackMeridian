import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Compass,
  FileText,
  Layers,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Sparkles,
  StickyNote,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  InterviewDomainBlueprint,
  InterviewStudioSession,
  LanguageRuntimeInfo,
} from '../../types/meridian';
import { StateBanner } from '../ui/Primitives';
import { InterviewerLiveState, InterviewerVideoStage } from './InterviewerVideoStage';
import { aiSpeechController, VisemeFrame } from './aiSpeechController';
import { PracticalWorkspace } from './PracticalWorkspace';
import { EngineeringWhiteboard } from './EngineeringWhiteboard';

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

interface LiveInterviewRoomProps {
  session: InterviewStudioSession;
  domainBlueprint: InterviewDomainBlueprint | null;
  runtimes: Record<string, LanguageRuntimeInfo>;
  candidateName: string;
  initialStream: MediaStream | null;
  initialCameraOn: boolean;
  initialMicOn: boolean;
  onSubmitTurn: (payload: { answerText: string; answerViaVoice: boolean }) => Promise<string | null>;
  onPracticalAction: (
    action: 'run' | 'submit',
    payload: {
      language?: string;
      code?: string;
      customInput?: string;
      numericAnswer?: string;
      derivationNotes?: string;
    }
  ) => Promise<void>;
  onEvaluateWhiteboard: (payload: {
    nodes: NonNullable<InterviewStudioSession['whiteboard']>['nodes'];
    edges: NonNullable<InterviewStudioSession['whiteboard']>['edges'];
    notes: string;
  }) => Promise<void>;
  onEndInterview: () => Promise<void>;
  onPauseExit: () => void;
}

const INTERVIEW_STAGES = [
  { id: 'introduction', label: '1. Introduction & Greeting', desc: 'Warm studio onboarding' },
  { id: 'core_technical', label: '2. Core Engineering Round', desc: 'Domain & role depth' },
  { id: 'adaptive_followup', label: '3. Adaptive Follow-Ups & Lab', desc: 'Difficulty-tuned probes' },
  { id: 'closing', label: '4. Closing & Evaluation', desc: 'Wrap-up & scorecard' },
];

export const LiveInterviewRoom: React.FC<LiveInterviewRoomProps> = ({
  session,
  domainBlueprint,
  runtimes,
  candidateName,
  initialStream,
  initialCameraOn,
  initialMicOn,
  onSubmitTurn,
  onPracticalAction,
  onEvaluateWhiteboard,
  onEndInterview,
  onPauseExit,
}) => {
  const [stream, setStream] = useState<MediaStream | null>(initialStream);
  const [cameraOn, setCameraOn] = useState(initialCameraOn);
  const [micMuted, setMicMuted] = useState(!initialMicOn);
  const [speakerOn, setSpeakerOn] = useState(session.voiceEnabled);

  const [interviewerState, setInterviewerState] = useState<InterviewerLiveState>('ready');
  const [speechLevel, setSpeechLevel] = useState(0);
  const [viseme, setViseme] = useState<VisemeFrame>({ open: 0, round: 0, wide: 0.35 });
  const [voiceLabel, setVoiceLabel] = useState('Ananya · Indian English Studio');

  const [answerDraft, setAnswerDraft] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [answerViaVoice, setAnswerViaVoice] = useState(false);
  const [speechRecActive, setSpeechRecActive] = useState(false);
  const [speechRecSupported, setSpeechRecSupported] = useState(false);

  const [rightTab, setRightTab] = useState<'transcript' | 'notes' | 'assistant'>('transcript');
  const [notesDraft, setNotesDraft] = useState('');
  const [workspaceOverlay, setWorkspaceOverlay] = useState<'none' | 'practical' | 'whiteboard'>('none');

  const [submittingTurn, setSubmittingTurn] = useState(false);
  const [runningPractical, setRunningPractical] = useState(false);
  const [submittingPractical, setSubmittingPractical] = useState(false);
  const [evaluatingWb, setEvaluatingWb] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [roomError, setRoomError] = useState('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const spokenTurnRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(initialStream);
  streamRef.current = stream;

  const activeTurn = session.turns[session.turns.length - 1];
  const completedTurns = session.turns.filter((t) => t.answerText && t.evaluation);

  const speakText = useCallback(
    (text: string) => {
      if (!speakerOn || !text) {
        setInterviewerState(micMuted ? 'ready' : 'listening');
        setSpeechLevel(0);
        setViseme({ open: 0, round: 0, wide: 0.35 });
        return;
      }
      void aiSpeechController.speak(text, true, {
        onVoiceInfo: (lbl) => setVoiceLabel(lbl),
        onStart: () => setInterviewerState('speaking'),
        onLevel: (lvl) => setSpeechLevel(lvl),
        onViseme: (v) => setViseme(v),
        onEnd: () => {
          setSpeechLevel(0);
          setViseme({ open: 0, round: 0, wide: 0.35 });
          setInterviewerState(micMuted ? 'ready' : 'listening');
        },
      });
    },
    [speakerOn, micMuted]
  );

  // Speak each new unanswered prompt automatically once when it appears
  useEffect(() => {
    if (activeTurn && !activeTurn.answerText && spokenTurnRef.current !== activeTurn.turnNumber) {
      spokenTurnRef.current = activeTurn.turnNumber;
      speakText(activeTurn.questionPrompt);
    }
  }, [activeTurn, speakText]);

  // Ensure live webcam/mic stream is active on mount & clean up speech on unmount
  useEffect(() => {
    const supported =
      typeof window !== 'undefined' &&
      Boolean(
        (window as unknown as Record<string, unknown>).SpeechRecognition ||
          (window as unknown as Record<string, unknown>).webkitSpeechRecognition
      );
    setSpeechRecSupported(supported);

    let cancelled = false;
    const ensureLiveMedia = async () => {
      if (!initialCameraOn || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        return;
      }
      const cur = streamRef.current;
      const hasLiveVid = cur?.getVideoTracks().some((t) => t.readyState === 'live');
      if (hasLiveVid) {
        cur?.getVideoTracks().forEach((t) => {
          t.enabled = true;
        });
        return;
      }
      try {
        const fresh = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 360 } },
          audio: initialMicOn,
        });
        if (cancelled) {
          fresh.getTracks().forEach((t) => t.stop());
          return;
        }
        setStream(fresh);
        setCameraOn(true);
      } catch {
        setCameraOn(false);
      }
    };
    void ensureLiveMedia();

    return () => {
      cancelled = true;
      aiSpeechController.stop();
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, [initialCameraOn, initialMicOn]);

  // Auto-scroll live transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session.turns.length, interimTranscript, answerDraft]);

  const stopSpeechRecognition = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setSpeechRecActive(false);
    setInterimTranscript('');
  }, []);

  const startSpeechRecognition = useCallback(() => {
    const SpeechRecCtor =
      (window as unknown as Record<string, new () => SpeechRecognitionLike>).SpeechRecognition ||
      (window as unknown as Record<string, new () => SpeechRecognitionLike>).webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setRoomError('Browser speech-to-text is unavailable here. Please type your response in the fallback box below.');
      return;
    }

    setRoomError('');
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }

    const rec = new SpeechRecCtor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-IN';

    rec.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript || '';
        if (res.isFinal) {
          finalChunk += `${text} `;
        } else {
          interimChunk += text;
        }
      }
      if (finalChunk.trim()) {
        setAnswerDraft((prev) => `${prev ? `${prev.trim()} ` : ''}${finalChunk.trim()}`);
        setAnswerViaVoice(true);
      }
      setInterimTranscript(interimChunk.trim());
    };

    rec.onerror = (ev) => {
      if (ev?.error === 'not-allowed') {
        setRoomError('Microphone permission was denied. You can still answer using the text fallback below.');
      }
      setSpeechRecActive(false);
    };

    rec.onend = () => {
      setSpeechRecActive(false);
      setInterimTranscript('');
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setSpeechRecActive(true);
      if (interviewerState !== 'speaking') {
        setInterviewerState('listening');
      }
    } catch {
      setSpeechRecActive(false);
    }
  }, [interviewerState]);

  const handleToggleMic = async () => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);

    if (stream) {
      stream.getAudioTracks().forEach((tr) => {
        tr.enabled = !nextMuted;
      });
    } else if (!nextMuted && navigator.mediaDevices?.getUserMedia) {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setStream(audioStream);
      } catch {
        setRoomError('Microphone unavailable—use the text response fallback below.');
      }
    }

    if (nextMuted) {
      stopSpeechRecognition();
      if (interviewerState === 'listening') setInterviewerState('ready');
    } else if (speechRecSupported) {
      startSpeechRecognition();
    }
  };

  const handleToggleCamera = async () => {
    const nextCam = !cameraOn;
    const liveVideoTracks = (stream?.getVideoTracks() || []).filter((t) => t.readyState === 'live');

    if (!nextCam) {
      liveVideoTracks.forEach((tr) => {
        tr.enabled = false;
      });
      setCameraOn(false);
      return;
    }

    if (liveVideoTracks.length > 0) {
      liveVideoTracks.forEach((tr) => {
        tr.enabled = true;
      });
      // Reassign new MediaStream wrapper reference so React effect re-binds cleanly
      if (stream) {
        setStream(new MediaStream(stream.getTracks()));
      }
      setCameraOn(true);
      setRoomError('');
      return;
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 360 } },
          audio: false,
        });
        const existingAudio = (stream?.getAudioTracks() || []).filter((t) => t.readyState === 'live');
        const combined = new MediaStream([...camStream.getVideoTracks(), ...existingAudio]);
        setStream(combined);
        setCameraOn(true);
        setRoomError('');
      } catch {
        setRoomError('Camera permission denied or no camera device detected. You can continue with audio or text.');
        setCameraOn(false);
      }
    } else {
      setCameraOn(false);
    }
  };

  const handleToggleSpeaker = () => {
    const next = !speakerOn;
    setSpeakerOn(next);
    if (!next) {
      aiSpeechController.stop();
      setSpeechLevel(0);
      setInterviewerState(micMuted ? 'ready' : 'listening');
    }
  };

  const handleSendAnswer = async () => {
    const fullText = `${answerDraft} ${interimTranscript}`.trim();
    if (fullText.length < 12) {
      setRoomError('Please speak or write at least a couple of sentences (12+ characters) before submitting.');
      return;
    }
    stopSpeechRecognition();
    aiSpeechController.stop();
    setRoomError('');
    setSubmittingTurn(true);
    setInterviewerState('thinking');
    try {
      await onSubmitTurn({ answerText: fullText, answerViaVoice });
      setAnswerDraft('');
      setInterimTranscript('');
      setAnswerViaVoice(false);
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Unable to process your response.');
      setInterviewerState('ready');
    } finally {
      setSubmittingTurn(false);
    }
  };

  const handleFinishCall = async () => {
    stopSpeechRecognition();
    aiSpeechController.stop();
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    setCompleting(true);
    setInterviewerState('thinking');
    try {
      await onEndInterview();
    } catch (err) {
      setRoomError(err instanceof Error ? err.message : 'Unable to finalize interview.');
      setCompleting(false);
      setInterviewerState('ready');
    }
  };

  const currentStageId =
    activeTurn?.stage ||
    (completedTurns.length === 0
      ? 'introduction'
      : completedTurns.length === 1
        ? 'core_technical'
        : completedTurns.length >= 4
          ? 'closing'
          : 'adaptive_followup');
  const currentStageIndex = Math.max(
    0,
    INTERVIEW_STAGES.findIndex((s) => s.id === currentStageId)
  );

  return (
    <div className="interview-room-theme interview-room-shell rounded-3xl p-4 sm:p-6 space-y-5 animate-fade-up">
      {/* Top Studio Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#DFBE7D]/20">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#DFBE7D]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>MERIDIAN Live Video Interview Studio</span>
            <span>·</span>
            <span>{session.domainName}</span>
            {session.companyName && (
              <>
                <span>·</span>
                <span>{session.companyName}</span>
              </>
            )}
          </div>
          <h2 className="font-display text-[19px] sm:text-[22px] font-semibold text-[#F6F2E8]">
            {session.targetRole || session.specializationName}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 rounded-full text-[11.5px] font-mono-tech bg-[#68745A]/30 border border-[#A8B797]/40 text-[#F6F2E8]">
            Adaptive Level: {session.currentDifficulty}
          </span>
          <button
            type="button"
            onClick={() => {
              stopSpeechRecognition();
              aiSpeechController.stop();
              streamRef.current?.getTracks().forEach((tr) => tr.stop());
              onPauseExit();
            }}
            className="px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[#272A26] border border-[#DFBE7D]/25 text-[#CBC6B8] hover:text-[#F6F2E8] cursor-pointer"
          >
            Save &amp; Exit Room
          </button>
        </div>
      </div>

      {roomError && <StateBanner type="error" title="Live Studio Notice" message={roomError} />}

      {/* 3-COLUMN LIVE INTERVIEW ROOM LAYOUT */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Interview Flow & Session Details */}
        <aside className="xl:col-span-3 space-y-4">
          <div className="interview-room-card rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-wider text-[#DFBE7D]">
              <Compass className="w-3.5 h-3.5" />
              <span>Interview Flow</span>
            </div>

            <div className="space-y-2">
              {INTERVIEW_STAGES.map((st, idx) => {
                const isDone = idx < currentStageIndex;
                const isCurrent = idx === currentStageIndex;
                return (
                  <div
                    key={st.id}
                    className={`p-2.5 rounded-xl border transition-colors ${
                      isCurrent
                        ? 'bg-[#DFBE7D]/15 border-[#DFBE7D]/50 text-[#F6F2E8]'
                        : isDone
                          ? 'bg-[#68745A]/20 border-[#8EAB86]/35 text-[#CBC6B8]'
                          : 'bg-[#181A17]/70 border-white/10 text-[#989586]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[12px] font-semibold">
                      <span>{st.label}</span>
                      {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-[#8EAB86] shrink-0" />}
                    </div>
                    <div className="text-[11px] opacity-80">{st.desc}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="interview-room-card rounded-2xl p-4 space-y-3 text-[12px]">
            <div className="font-semibold uppercase tracking-wider text-[#DFBE7D] text-[11px]">
              Session Details
            </div>
            <div className="space-y-1.5 text-[#CBC6B8]">
              <div className="flex justify-between gap-2">
                <span className="text-[#989586]">Mode</span>
                <span className="font-medium capitalize text-[#F6F2E8]">
                  {session.interviewMode.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#989586]">Level</span>
                <span className="font-medium text-[#F6F2E8]">{session.experienceLevel}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#989586]">Turns Answered</span>
                <span className="font-mono-tech text-[#F6F2E8]">{completedTurns.length}</span>
              </div>
            </div>

            {/* Quick Workspace Switches: Coding/Numerical Lab & Whiteboard */}
            <div className="pt-2 border-t border-white/10 space-y-2">
              {session.practical && (
                <button
                  type="button"
                  onClick={() =>
                    setWorkspaceOverlay((prev) => (prev === 'practical' ? 'none' : 'practical'))
                  }
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12px] font-medium border cursor-pointer transition-colors ${
                    workspaceOverlay === 'practical'
                      ? 'bg-[#DFBE7D] text-[#181A17] border-[#DFBE7D]'
                      : 'bg-[#272A26] text-[#F6F2E8] border-[#DFBE7D]/25 hover:border-[#DFBE7D]/55'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Code2 className="w-3.5 h-3.5" />
                    {session.practical.kind === 'coding'
                      ? 'Live Coding Workspace'
                      : 'Numerical Design Lab'}
                  </span>
                  <span className="text-[10.5px]">
                    {session.practical.submitted ? 'Done' : 'Open'}
                  </span>
                </button>
              )}

              {session.whiteboard && (
                <button
                  type="button"
                  onClick={() =>
                    setWorkspaceOverlay((prev) => (prev === 'whiteboard' ? 'none' : 'whiteboard'))
                  }
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12px] font-medium border cursor-pointer transition-colors ${
                    workspaceOverlay === 'whiteboard'
                      ? 'bg-[#DFBE7D] text-[#181A17] border-[#DFBE7D]'
                      : 'bg-[#272A26] text-[#F6F2E8] border-[#DFBE7D]/25 hover:border-[#DFBE7D]/55'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    Engineering Whiteboard
                  </span>
                  <span className="text-[10.5px]">
                    {session.whiteboard.evaluation ? `${session.whiteboard.evaluation.score}%` : 'Open'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* CENTER COLUMN: Large AI Video Stage + Controls + Spoken Question & Fallback */}
        <main className="xl:col-span-6 space-y-4">
          <InterviewerVideoStage
            interviewerState={interviewerState}
            speechLevel={speechLevel}
            viseme={viseme}
            voiceLabel={voiceLabel}
            domainName={session.domainName}
            candidateStream={stream}
            candidateName={candidateName}
            cameraOn={cameraOn}
            micOn={!micMuted}
            onToggleCamera={() => void handleToggleCamera()}
          />

          {/* Video Call Control Bar */}
          <div className="interview-room-card rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleToggleMic()}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[12.5px] font-medium border cursor-pointer transition-colors ${
                  !micMuted
                    ? 'bg-[#68745A]/30 border-[#8EAB86]/50 text-[#F6F2E8]'
                    : 'bg-[#8F4A44]/25 border-[#CF827A]/40 text-[#F3E5E3]'
                }`}
              >
                {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{micMuted ? 'Mic Muted' : speechRecActive ? 'Listening Live' : 'Mic On'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleToggleCamera()}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[12.5px] font-medium border cursor-pointer transition-colors ${
                  cameraOn
                    ? 'bg-[#272A26] border-[#DFBE7D]/30 text-[#F6F2E8]'
                    : 'bg-[#272A26]/60 border-white/15 text-[#989586]'
                }`}
              >
                {cameraOn ? <Video className="w-4 h-4 text-[#DFBE7D]" /> : <VideoOff className="w-4 h-4" />}
                <span>{cameraOn ? 'Camera On' : 'Camera Off'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleSpeaker}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[12.5px] font-medium border cursor-pointer transition-colors ${
                  speakerOn
                    ? 'bg-[#272A26] border-[#DFBE7D]/30 text-[#F6F2E8]'
                    : 'bg-[#272A26]/60 border-white/15 text-[#989586]'
                }`}
              >
                {speakerOn ? (
                  <Volume2 className="w-4 h-4 text-[#DFBE7D]" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
                <span>{speakerOn ? 'Speaker On' : 'Speaker Muted'}</span>
              </button>
            </div>

            <button
              type="button"
              disabled={completing}
              onClick={() => void handleFinishCall()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[12.5px] font-semibold bg-[#8F4A44] hover:bg-[#a1554e] text-[#FCFBF8] cursor-pointer disabled:opacity-50"
            >
              {completing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <PhoneOff className="w-4 h-4" />
              )}
              <span>{completing ? 'Evaluating Interview…' : 'End & Evaluate'}</span>
            </button>
          </div>

          {/* Current Question + Natural Spoken/Text Response Input */}
          {activeTurn && !activeTurn.answerText ? (
            <div className="interview-room-card rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#DFBE7D]">
                  Ananya · Turn {activeTurn.turnNumber} ({activeTurn.difficulty})
                </span>
                <button
                  type="button"
                  onClick={() => speakText(activeTurn.questionPrompt)}
                  className="inline-flex items-center gap-1.5 text-[12px] text-[#CBC6B8] hover:text-[#DFBE7D] cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Replay Spoken Question
                </button>
              </div>

              <p className="font-display text-[16.5px] leading-snug text-[#F6F2E8]">
                {activeTurn.questionPrompt}
              </p>

              {/* Live Voice Capture / Text Answer Fallback */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11.5px] text-[#989586]">
                    {speechRecActive
                      ? 'Speaking live — your voice is transcribing automatically below.'
                      : 'Speak with Mic On or type your response in the fallback box:'}
                  </span>
                  {speechRecSupported && (
                    <button
                      type="button"
                      onClick={() =>
                        speechRecActive ? stopSpeechRecognition() : startSpeechRecognition()
                      }
                      className="text-[11.5px] font-medium text-[#DFBE7D] hover:underline cursor-pointer"
                    >
                      {speechRecActive ? 'Pause Dictation' : 'Start Voice Dictation'}
                    </button>
                  )}
                </div>

                <textarea
                  rows={3}
                  value={interimTranscript ? `${answerDraft} ${interimTranscript}`.trim() : answerDraft}
                  onChange={(e) => {
                    setInterimTranscript('');
                    setAnswerDraft(e.target.value);
                  }}
                  placeholder="Speak naturally into your mic—or type your engineering response here as fallback..."
                  className="w-full p-3.5 rounded-2xl text-[13.5px] bg-[#161816] border border-[#DFBE7D]/25 text-[#F6F2E8] placeholder:text-[#777B73] focus:outline-none focus:border-[#DFBE7D]"
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={submittingTurn}
                    onClick={() => void handleSendAnswer()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-semibold bg-gradient-to-r from-[#DFBE7D] to-[#C49D54] text-[#181A17] hover:opacity-95 disabled:opacity-50 cursor-pointer"
                  >
                    {submittingTurn ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>{submittingTurn ? 'Ananya is Thinking…' : 'Send Answer'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="interview-room-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[13.5px] font-semibold text-[#F6F2E8]">
                  Interview Conversation Complete
                </div>
                <p className="text-[12.5px] text-[#CBC6B8]">
                  Complete the Practical Lab or Whiteboard if desired, then generate your final AI evaluation report.
                </p>
              </div>
              <button
                type="button"
                disabled={completing}
                onClick={() => void handleFinishCall()}
                className="px-4 py-2.5 rounded-xl text-[13px] font-semibold bg-gradient-to-r from-[#DFBE7D] to-[#C49D54] text-[#181A17] cursor-pointer"
              >
                Generate Detailed Report
              </button>
            </div>
          )}
        </main>

        {/* RIGHT COLUMN: Live Transcript, Notes & Interview Assistant */}
        <aside className="xl:col-span-3 interview-room-card rounded-2xl p-4 space-y-4">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#161816] border border-white/10">
            {[
              { id: 'transcript', label: 'Transcript', icon: MessageSquare },
              { id: 'notes', label: 'Notes', icon: StickyNote },
              { id: 'assistant', label: 'Assistant', icon: FileText },
            ].map((t) => {
              const Icon = t.icon;
              const active = rightTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRightTab(t.id as typeof rightTab)}
                  className={`py-1.5 px-2 rounded-lg text-[11.5px] font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#2B2E29] text-[#DFBE7D] border border-[#DFBE7D]/30'
                      : 'text-[#989586] hover:text-[#F6F2E8]'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {rightTab === 'transcript' && (
            <div className="space-y-3 max-h-[470px] overflow-y-auto pr-1 text-[12.5px]">
              {session.turns.map((t) => (
                <div key={t.turnNumber} className="space-y-2">
                  <div className="p-3 rounded-xl bg-[#272A26] border border-[#DFBE7D]/20 space-y-1">
                    <div className="flex justify-between text-[10.5px] font-semibold text-[#DFBE7D]">
                      <span>ANANYA (AI)</span>
                      <span>{t.difficulty}</span>
                    </div>
                    <p className="text-[#F6F2E8] leading-relaxed">{t.questionPrompt}</p>
                  </div>

                  {t.answerText && (
                    <div className="p-3 rounded-xl bg-[#181A17] border border-[#8EAB86]/30 space-y-1 ml-3">
                      <div className="flex justify-between text-[10.5px] font-semibold text-[#8EAB86]">
                        <span>{candidateName || 'YOU'} {t.answerViaVoice ? '(Voice)' : ''}</span>
                        {t.evaluation && <span>{t.evaluation.turnScore}/100</span>}
                      </div>
                      <p className="text-[#CBC6B8] leading-relaxed">{t.answerText}</p>
                    </div>
                  )}
                </div>
              ))}

              {interimTranscript && (
                <div className="p-2.5 rounded-xl bg-[#68745A]/20 border border-[#8EAB86]/40 text-[#EAE4D6] italic ml-3">
                  Live speech: “{interimTranscript}…”
                </div>
              )}
              <div ref={transcriptEndRef} />
            </div>
          )}

          {rightTab === 'notes' && (
            <div className="space-y-2">
              <div className="text-[11.5px] text-[#CBC6B8]">
                Private scratchpad for formulas, assumptions, or points to mention:
              </div>
              <textarea
                rows={16}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Jot down governing equations, boundary conditions, complexity notes, or STAR examples..."
                className="w-full p-3 rounded-xl text-[12.5px] bg-[#161816] border border-[#DFBE7D]/20 text-[#F6F2E8] focus:outline-none focus:border-[#DFBE7D]"
              />
            </div>
          )}

          {rightTab === 'assistant' && domainBlueprint && (
            <div className="space-y-3 text-[12px]">
              <div className="p-3 rounded-xl bg-[#161816] border border-[#DFBE7D]/20 space-y-1">
                <div className="font-semibold text-[#DFBE7D]">Domain Rubric Cues</div>
                <p className="text-[#CBC6B8]">{domainBlueprint.rubricWeights.technicalAccuracy}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#161816] border border-[#DFBE7D]/20 space-y-1">
                <div className="font-semibold text-[#DFBE7D]">Standards to Reference</div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {domainBlueprint.standards.map((st) => (
                    <span
                      key={st}
                      className="px-2 py-0.5 rounded-full text-[10.5px] bg-[#272A26] text-[#EAE4D6]"
                    >
                      {st}
                    </span>
                  ))}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#161816] border border-[#DFBE7D]/20 space-y-1">
                <div className="font-semibold text-[#DFBE7D]">Answer Framing Tip</div>
                <p className="text-[#CBC6B8]">
                  State assumptions &amp; units first, commit to a primary design or equation, then call out the dominant failure mode or trade-off.
                </p>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* EXPANDABLE PRACTICAL LAB OR WHITEBOARD WORKSPACE INSIDE LIVE ROOM */}
      {workspaceOverlay === 'practical' && session.practical && (
        <div className="pt-2 border-t border-[#DFBE7D]/20 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[17px] font-semibold text-[#DFBE7D]">
              {session.practical.kind === 'coding'
                ? 'Practical Coding Assessment'
                : 'Engineering Numerical & Design Exercise'}
            </h3>
            <button
              type="button"
              onClick={() => setWorkspaceOverlay('none')}
              className="text-[12px] text-[#CBC6B8] hover:text-[#F6F2E8] cursor-pointer"
            >
              Collapse Panel
            </button>
          </div>
          <PracticalWorkspace
            practical={session.practical}
            runtimes={runtimes}
            running={runningPractical}
            submitting={submittingPractical}
            onAction={async (act, pl) => {
              if (act === 'run') setRunningPractical(true);
              else setSubmittingPractical(true);
              try {
                await onPracticalAction(act, pl);
              } finally {
                setRunningPractical(false);
                setSubmittingPractical(false);
              }
            }}
          />
        </div>
      )}

      {workspaceOverlay === 'whiteboard' && session.whiteboard && domainBlueprint && (
        <div className="pt-2 border-t border-[#DFBE7D]/20 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[17px] font-semibold text-[#DFBE7D]">
              Interactive Engineering Whiteboard
            </h3>
            <button
              type="button"
              onClick={() => setWorkspaceOverlay('none')}
              className="text-[12px] text-[#CBC6B8] hover:text-[#F6F2E8] cursor-pointer"
            >
              Collapse Panel
            </button>
          </div>
          <EngineeringWhiteboard
            title={session.whiteboard.title}
            kind={session.whiteboard.kind}
            prompt={session.whiteboard.prompt}
            nodePalette={domainBlueprint.whiteboard.nodePalette}
            initialNodes={session.whiteboard.nodes}
            initialEdges={session.whiteboard.edges}
            initialNotes={session.whiteboard.notes}
            evaluation={session.whiteboard.evaluation}
            evaluating={evaluatingWb}
            onEvaluate={async (pl) => {
              setEvaluatingWb(true);
              try {
                await onEvaluateWhiteboard(pl);
              } finally {
                setEvaluatingWb(false);
              }
            }}
          />
        </div>
      )}
    </div>
  );
};
