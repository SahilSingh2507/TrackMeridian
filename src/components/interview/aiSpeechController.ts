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

const RELAXED_VISEME: VisemeFrame = { open: 0, round: 0, wide: 0.32 };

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
    if (sent.length > 130 && sent.includes(',')) {
      const subParts = sent.split(/,\s+/).map((p) => p.trim()).filter(Boolean);
      subParts.forEach((part, idx) => {
        const isLast = idx === subParts.length - 1;
        chunks.push({
          phrase: isLast ? part : `${part},`,
          pauseMs: isLast ? (isQ ? 260 : 210) : 115,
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
  if ('aáà'.includes(c)) return { open: 0.9, round: 0.12, wide: 0.36 };
  if ('eé'.includes(c)) return { open: 0.56, round: 0.06, wide: 0.78 };
  if ('iíy'.includes(c)) return { open: 0.42, round: 0.04, wide: 0.88 };
  if ('oó'.includes(c)) return { open: 0.76, round: 0.9, wide: 0.05 };
  if ('uwú'.includes(c)) return { open: 0.36, round: 0.94, wide: 0.02 };
  if ('pbm'.includes(c)) return { open: 0.02, round: 0.04, wide: 0.24 };
  if ('fv'.includes(c)) return { open: 0.18, round: 0.05, wide: 0.48 };
  if ('tdnlrszkcgjh'.includes(c)) return { open: 0.34, round: 0.1, wide: 0.48 };
  return { open: 0.25, round: 0.1, wide: 0.35 };
}

interface PhonemeEvent {
  charOffset: number;
  viseme: VisemeFrame;
  weight: number;
}

function buildPhrasePhonemeEvents(phrase: string): PhonemeEvent[] {
  const events: PhonemeEvent[] = [];
  for (let i = 0; i < phrase.length; i++) {
    const ch = phrase[i];
    if (/[a-zA-Z0-9]/.test(ch)) {
      const isVowel = /[aeiouy]/i.test(ch);
      events.push({
        charOffset: i,
        viseme: charToViseme(ch),
        weight: isVowel ? 1.35 : 0.75,
      });
    } else if (/[,;:]/.test(ch)) {
      events.push({ charOffset: i, viseme: { open: 0.04, round: 0, wide: 0.32 }, weight: 1.4 });
    } else if (/[.!?]/.test(ch)) {
      events.push({ charOffset: i, viseme: RELAXED_VISEME, weight: 1.8 });
    } else {
      events.push({ charOffset: i, viseme: { open: 0.12, round: 0.04, wide: 0.34 }, weight: 0.45 });
    }
  }
  return events;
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

    if (/^hi[-_]/i.test(lang) || !/^en/i.test(lang)) return -150;
    if (/\b(rishi|prabhat|ravi|hemant|daniel|alex|fred|thomas|arthur|oliver|george|james|albert|ralph|junior|jester|organ|bubbles|boing|bells|whisper|zarvox|trinoids|male)\b/i.test(name)) {
      return -150;
    }
    if (/espeak|compact/i.test(name)) return -80;

    let score = 0;
    // Keep British English female voices as primary
    if (/en[-_]GB/i.test(lang)) score += 120;
    if (/google uk english female/i.test(name)) score += 55;
    if (/serena|kate|martha|stephanie|sonia|libby|hazel|fiona/i.test(name)) score += 45;
    if (/natural|online|neural|enhanced|premium|siri/i.test(name)) score += 28;
    if (/female|woman/i.test(name)) score += 12;

    if (!/en[-_]GB/i.test(lang)) {
      if (/samantha|karen|ava|allison|victoria|moira|tessa/i.test(name)) score += 24;
      else score += 6;
    }
    return score;
  }

  public pickBritishFemaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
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
    return voices.find((v) => /en[-_]GB/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang)) || voices[0] || null;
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
      callbacks.onViseme?.(RELAXED_VISEME);
      callbacks.onEnd?.();
      return;
    }
    this.cancelled = false;

    try {
      const tts = await meridianApi.synthesizeInterviewSpeech(clean);
      if (this.cancelled) return;
      if (tts.mode === 'audio_base64' && tts.audioBase64) {
        const providerLabels: Record<string, string> = {
          azure_neural: 'Tanya · Azure Sonia Neural (en-GB)',
          google_neural_en_gb: 'Tanya · Google Neural2 (en-GB)',
          elevenlabs: 'Tanya · Studio Neural Voice',
          openai_tts: 'Tanya · British English Neural Voice',
        };
        callbacks.onVoiceInfo?.(
          providerLabels[tts.provider || ''] || 'Tanya · British English Neural Voice'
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
    analyser.smoothingTimeConstant = 0.55;
    src.connect(analyser);
    analyser.connect(this.audioCtx.destination);
    this.activeSource = src;

    const dataArr = new Uint8Array(analyser.frequencyBinCount);
    callbacks.onStart?.();

    const pump = () => {
      if (this.cancelled || !this.activeSource) return;
      analyser.getByteFrequencyData(dataArr);
      let lowBand = 0;
      let midBand = 0;
      let highBand = 0;
      for (let i = 2; i < 8; i++) lowBand += dataArr[i];
      for (let i = 8; i < 20; i++) midBand += dataArr[i];
      for (let i = 20; i < 36; i++) highBand += dataArr[i];

      const open = Math.min(1, (lowBand / 6 + midBand / 12) / 210);
      const wide = Math.min(1, highBand / (16 * 105));
      const round = Math.max(0, (lowBand / (6 * 150)) * 0.8 - wide * 0.45);

      callbacks.onLevel?.(open);
      callbacks.onViseme?.({ open, round, wide });
      this.rafId = requestAnimationFrame(pump);
    };

    src.onended = () => {
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);
      this.rafId = null;
      this.activeSource = null;
      callbacks.onLevel?.(0);
      callbacks.onViseme?.(RELAXED_VISEME);
      callbacks.onEnd?.();
    };

    src.start();
    this.rafId = requestAnimationFrame(pump);
  }

  private speakWithBrowserPhrases(text: string, callbacks: SpeakCallbacks): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
      callbacks.onLevel?.(0);
      callbacks.onViseme?.(RELAXED_VISEME);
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
      const chosen = this.pickBritishFemaleVoice(voices);
      callbacks.onVoiceInfo?.(
        chosen ? `Tanya · ${chosen.name}` : 'Tanya · British English Studio'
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
          callbacks.onViseme?.(RELAXED_VISEME);
          callbacks.onEnd?.();
          return;
        }

        const item = phrases[idx++];
        const utter = new SpeechSynthesisUtterance(item.phrase);
        if (chosen) {
          utter.voice = chosen;
          utter.lang = chosen.lang || 'en-GB';
        } else {
          utter.lang = 'en-GB';
        }
        utter.rate = item.isQuestion ? 0.94 : 0.96;
        utter.pitch = item.isQuestion ? 1.05 : 1.02;
        utter.volume = 0.94;

        const phonemeEvents = buildPhrasePhonemeEvents(item.phrase);
        const totalWeight = phonemeEvents.reduce((s, e) => s + e.weight, 0) || 1;
        const estimatedDurationMs = Math.max(450, (item.phrase.length / 13.8) * 1000);

        let phraseStartedAt = performance.now();
        let anchoredIndex = 0;
        let anchoredAt = performance.now();
        let hasBoundaryEvents = false;

        const stepViseme = () => {
          if (this.cancelled) return;
          const now = performance.now();
          let targetEvent: PhonemeEvent | undefined;

          if (hasBoundaryEvents) {
            const msSinceWord = now - anchoredAt;
            const localChars = Math.floor(msSinceWord / 68);
            const targetChar = Math.min(item.phrase.length - 1, anchoredIndex + localChars);
            targetEvent =
              phonemeEvents.find((ev) => ev.charOffset >= targetChar) ||
              phonemeEvents[phonemeEvents.length - 1];
          } else {
            const progress = Math.min(1, (now - phraseStartedAt) / estimatedDurationMs);
            let acc = 0;
            const targetWeight = progress * totalWeight;
            targetEvent = phonemeEvents[phonemeEvents.length - 1];
            for (const ev of phonemeEvents) {
              acc += ev.weight;
              if (acc >= targetWeight) {
                targetEvent = ev;
                break;
              }
            }
          }

          const v = targetEvent?.viseme || RELAXED_VISEME;
          callbacks.onLevel?.(v.open);
          callbacks.onViseme?.(v);
        };

        utter.onstart = () => {
          phraseStartedAt = performance.now();
          anchoredAt = phraseStartedAt;
          if (this.cadenceTimer !== null) window.clearInterval(this.cadenceTimer);
          this.cadenceTimer = window.setInterval(stepViseme, 32);
        };

        utter.onboundary = (ev) => {
          hasBoundaryEvents = true;
          anchoredIndex = ev.charIndex || 0;
          anchoredAt = performance.now();
          stepViseme();
        };

        utter.onend = () => {
          if (this.cadenceTimer !== null) {
            window.clearInterval(this.cadenceTimer);
            this.cadenceTimer = null;
          }
          callbacks.onLevel?.(0);
          callbacks.onViseme?.(RELAXED_VISEME);
          this.pauseTimer = window.setTimeout(speakNextPhrase, item.pauseMs);
        };

        utter.onerror = () => {
          if (this.cadenceTimer !== null) {
            window.clearInterval(this.cadenceTimer);
            this.cadenceTimer = null;
          }
          callbacks.onLevel?.(0);
          callbacks.onViseme?.(RELAXED_VISEME);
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
