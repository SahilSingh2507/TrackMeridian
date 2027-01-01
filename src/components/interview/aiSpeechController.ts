import { meridianApi } from '../../services/api';

export interface VisemeFrame {
  open: number;  // 0..1 jaw/lip vertical opening
  round: number; // 0..1 lip rounding (o/u/w)
  wide: number;  // 0..1 lip stretch (e/i/smile)
}

export interface SpeakCallbacks {
  onStart?: () => void;
  onLevel?: (level: number) => void;
  onViseme?: (viseme: VisemeFrame) => void;
  onEnd?: () => void;
  onVoiceInfo?: (label: string) => void;
}

function normalizeTextForSpeech(raw: string): string {
  return String(raw || '')
    .replace(/```[\s\S]*?```/g, ' the code snippet ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/·/g, ', ')
    .replace(/\s*—\s*/g, ', ')
    .replace(/\bp99\b/gi, 'p 99')
    .replace(/\bN·m\b/g, 'newton meters')
    .replace(/\bkN·m\b/g, 'kilonewton meters')
    .replace(/\bm\/s\b/g, 'meters per second')
    .replace(/\bkg\/m³\b/g, 'kilograms per cubic meter')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitConversationalPhrases(text: string): { phrase: string; pauseMs: number; isQuestion: boolean }[] {
  const clean = normalizeTextForSpeech(text);
  if (!clean) return [];

  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: { phrase: string; pauseMs: number; isQuestion: boolean }[] = [];
  for (const sent of sentences) {
    const isQ = sent.endsWith('?');
    if (sent.length > 135 && sent.includes(',')) {
      const subParts = sent.split(/,\s+/).map((p) => p.trim()).filter(Boolean);
      subParts.forEach((part, idx) => {
        const isLast = idx === subParts.length - 1;
        chunks.push({
          phrase: isLast ? part : `${part},`,
          pauseMs: isLast ? (isQ ? 260 : 210) : 110,
          isQuestion: isLast && isQ,
        });
      });
    } else {
      chunks.push({
        phrase: sent,
        pauseMs: isQ ? 260 : 200,
        isQuestion: isQ,
      });
    }
  }
  return chunks;
}

function charToViseme(ch: string): VisemeFrame {
  const c = ch.toLowerCase();
  if ('aáà'.includes(c)) return { open: 0.85, round: 0.15, wide: 0.35 };
  if ('eiéí'.includes(c)) return { open: 0.48, round: 0.05, wide: 0.82 };
  if ('oó'.includes(c)) return { open: 0.72, round: 0.88, wide: 0.05 };
  if ('uwú'.includes(c)) return { open: 0.36, round: 0.92, wide: 0.02 };
  if ('pbm'.includes(c)) return { open: 0.04, round: 0.05, wide: 0.25 };
  if ('fv'.includes(c)) return { open: 0.16, round: 0.05, wide: 0.45 };
  if ('tdnlrsz'.includes(c)) return { open: 0.32, round: 0.1, wide: 0.48 };
  return { open: 0.42, round: 0.2, wide: 0.35 };
}

class AiInterviewSpeechController {
  private audioCtx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private rafId: number | null = null;
  private cadenceTimer: number | null = null;
  private pauseTimer: number | null = null;
  private lockedVoiceName: string | null = null;
  private cancelled = false;

  public scoreVoice(v: SpeechSynthesisVoice): number {
    const name = v.name || '';
    const lang = v.lang || '';

    // Never pick Hindi-only voices (like Lekha hi-IN) or male/novelty/compact voices for English speech
    if (/^hi[-_]/i.test(lang)) return -150;
    if (/\b(rishi|prabhat|ravi|hemant|daniel|alex|fred|thomas|arthur|oliver|george|james|albert|ralph|junior|jester|organ|bubbles|boing|bells|whisper|zarvox|trinoids|male)\b/i.test(name)) {
      return -100;
    }
    if (/espeak|compact/i.test(name)) return -50;

    let score = 0;
    if (/en[-_]IN/i.test(lang)) score += 70;
    if (/neerja/i.test(name)) score += 50;
    if (/isha|veena|sangeeta|aditi|heera|priya|kavya|ananya|aarti/i.test(name)) score += 44;
    if (/natural|online|neural|enhanced|premium|siri/i.test(name)) score += 28;
    if (/google/i.test(name) && /en[-_]IN/i.test(lang)) score += 34;
    if (/female|woman/i.test(name)) score += 12;

    if (!/en[-_]IN/i.test(lang) && /^en/i.test(lang)) {
      if (/google uk english female/i.test(name)) score += 26;
      else if (/samantha|serena|kate|karen|ava|allison|victoria|tessa|moira/i.test(name)) score += 20;
      else score += 4;
    }
    return score;
  }

  public pickIndianFemaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
    if (!voices.length) return null;
    if (this.lockedVoiceName) {
      const locked = voices.find((v) => v.name === this.lockedVoiceName);
      if (locked) return locked;
    }
    const ranked = [...voices].sort((a, b) => this.scoreVoice(b) - this.scoreVoice(a));
    const best = ranked[0] || null;
    if (best && this.scoreVoice(best) > 0) {
      this.lockedVoiceName = best.name;
      return best;
    }
    return voices.find((v) => /^en/i.test(v.lang)) || voices[0] || null;
  }

  public stop(): void {
    this.cancelled = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.cadenceTimer !== null) {
      window.clearInterval(this.cadenceTimer);
      this.cadenceTimer = null;
    }
    if (this.pauseTimer !== null) {
      window.clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }
    if (this.activeSource) {
      try {
        this.activeSource.stop();
      } catch {
        // ignore
      }
      this.activeSource = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public async speak(text: string, enabled: boolean, callbacks: SpeakCallbacks = {}): Promise<void> {
    this.stop();
    const clean = normalizeTextForSpeech(text);
    if (!enabled || !clean) {
      callbacks.onLevel?.(0);
      callbacks.onViseme?.({ open: 0, round: 0, wide: 0.3 });
      callbacks.onEnd?.();
      return;
    }
    this.cancelled = false;

    try {
      const tts = await meridianApi.synthesizeInterviewSpeech(clean);
      if (this.cancelled) return;
      if (tts.mode === 'audio_base64' && tts.audioBase64) {
        const providerLabels: Record<string, string> = {
          azure_neural: 'Ananya · Azure Neerja Neural (en-IN)',
          google_neural_en_in: 'Ananya · Google Neural2 (en-IN)',
          elevenlabs: 'Ananya · Studio Neural Voice',
          openai_tts: 'Ananya · OpenAI HD Voice',
        };
        callbacks.onVoiceInfo?.(
          providerLabels[tts.provider || ''] || 'Ananya · HD Neural Voice (en-IN)'
        );
        await this.playBase64Audio(tts.audioBase64, callbacks);
        return;
      }
    } catch {
      // Gracefully fall back to browser Web Speech API
    }

    if (this.cancelled) return;
    this.speakWithBrowserPhrases(clean, callbacks);
  }

  private async playBase64Audio(base64: string, callbacks: SpeakCallbacks): Promise<void> {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.audioCtx) this.audioCtx = new AudioCtx();
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume().catch(() => {});
    }

    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const audioBuf = await this.audioCtx.decodeAudioData(bytes.buffer);
    if (this.cancelled) return;

    const src = this.audioCtx.createBufferSource();
    src.buffer = audioBuf;
    const analyser = this.audioCtx.createAnalyser();
    analyser.fftSize = 256;
    src.connect(analyser);
    analyser.connect(this.audioCtx.destination);
    this.activeSource = src;

    const dataArr = new Uint8Array(analyser.frequencyBinCount);
    callbacks.onStart?.();

    const pump = () => {
      if (this.cancelled || !this.activeSource) return;
      analyser.getByteFrequencyData(dataArr);
      let lowMid = 0;
      let highMid = 0;
      for (let i = 2; i < 14; i++) lowMid += dataArr[i];
      for (let i = 14; i < 32; i++) highMid += dataArr[i];
      const open = Math.min(1, lowMid / (12 * 135));
      const wide = Math.min(1, highMid / (18 * 115));
      const round = Math.max(0, open * 0.7 - wide * 0.35);

      callbacks.onLevel?.(open);
      callbacks.onViseme?.({ open, round, wide });
      this.rafId = requestAnimationFrame(pump);
    };

    src.onended = () => {
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);
      this.rafId = null;
      this.activeSource = null;
      callbacks.onLevel?.(0);
      callbacks.onViseme?.({ open: 0, round: 0, wide: 0.3 });
      callbacks.onEnd?.();
    };

    src.start();
    this.rafId = requestAnimationFrame(pump);
  }

  private speakWithBrowserPhrases(text: string, callbacks: SpeakCallbacks): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
      callbacks.onLevel?.(0);
      callbacks.onViseme?.({ open: 0, round: 0, wide: 0.3 });
      callbacks.onEnd?.();
      return;
    }

    const synth = window.speechSynthesis;
    const phrases = splitConversationalPhrases(text);
    if (!phrases.length) {
      callbacks.onEnd?.();
      return;
    }

    const startQueue = () => {
      if (this.cancelled) return;
      const voices = synth.getVoices();
      const chosen = this.pickIndianFemaleVoice(voices);
      callbacks.onVoiceInfo?.(
        chosen ? `Ananya · ${chosen.name}` : 'Ananya · Indian English Studio'
      );

      callbacks.onStart?.();
      let idx = 0;

      const speakNextPhrase = () => {
        if (this.cancelled) return;
        if (idx >= phrases.length) {
          if (this.cadenceTimer !== null) {
            window.clearInterval(this.cadenceTimer);
            this.cadenceTimer = null;
          }
          callbacks.onLevel?.(0);
          callbacks.onViseme?.({ open: 0, round: 0, wide: 0.3 });
          callbacks.onEnd?.();
          return;
        }

        const item = phrases[idx++];
        const utter = new SpeechSynthesisUtterance(item.phrase);
        if (chosen) {
          utter.voice = chosen;
          utter.lang = chosen.lang || 'en-IN';
        } else {
          utter.lang = 'en-IN';
        }
        utter.rate = item.isQuestion ? 0.94 : 0.96;
        utter.pitch = item.isQuestion ? 1.05 : 1.02;
        utter.volume = 0.94;

        let targetViseme: VisemeFrame = { open: 0.38, round: 0.18, wide: 0.4 };
        let lastWordPulseAt = performance.now();

        if (this.cadenceTimer !== null) window.clearInterval(this.cadenceTimer);
        this.cadenceTimer = window.setInterval(() => {
          if (this.cancelled) return;
          const elapsed = performance.now() - lastWordPulseAt;
          const decay = elapsed < 240 ? 1 : 0.48;
          const wave = 0.72 + Math.sin(performance.now() * 0.025) * 0.28;
          const open = Math.max(0.05, Math.min(0.95, targetViseme.open * decay * wave));
          callbacks.onLevel?.(open);
          callbacks.onViseme?.({
            open,
            round: targetViseme.round * decay,
            wide: targetViseme.wide,
          });
        }, 38);

        utter.onboundary = (ev) => {
          lastWordPulseAt = performance.now();
          const ch = item.phrase.charAt(ev.charIndex || 0) || 'a';
          targetViseme = charToViseme(ch);
        };

        utter.onend = () => {
          if (this.cadenceTimer !== null) {
            window.clearInterval(this.cadenceTimer);
            this.cadenceTimer = null;
          }
          callbacks.onLevel?.(0);
          callbacks.onViseme?.({ open: 0.02, round: 0, wide: 0.35 });
          this.pauseTimer = window.setTimeout(speakNextPhrase, item.pauseMs);
        };

        utter.onerror = () => {
          if (this.cadenceTimer !== null) {
            window.clearInterval(this.cadenceTimer);
            this.cadenceTimer = null;
          }
          speakNextPhrase();
        };

        synth.speak(utter);
      };

      speakNextPhrase();
    };

    if (synth.getVoices().length > 0) {
      startQueue();
    } else {
      let started = false;
      const onVoices = () => {
        if (started) return;
        started = true;
        synth.removeEventListener('voiceschanged', onVoices);
        startQueue();
      };
      synth.addEventListener('voiceschanged', onVoices);
      setTimeout(() => {
        if (!started && !this.cancelled) {
          started = true;
          synth.removeEventListener('voiceschanged', onVoices);
          startQueue();
        }
      }, 240);
    }
  }
}

export const aiSpeechController = new AiInterviewSpeechController();
