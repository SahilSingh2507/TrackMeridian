import { meridianApi } from '../../services/api';

export interface SpeakCallbacks {
  onStart?: () => void;
  onLevel?: (level: number) => void;
  onEnd?: () => void;
  onVoiceInfo?: (label: string) => void;
}

class AiInterviewSpeechController {
  private audioCtx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private rafId: number | null = null;
  private cadenceTimer: number | null = null;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private cancelled = false;

  public pickIndianFemaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
    if (!voices.length) return null;
    const preferredPatterns = [
      /neerja/i,
      /isha/i,
      /veena/i,
      /sangeeta/i,
      /lekha/i,
      /aditi/i,
      /heera/i,
      /priya/i,
      /kavya/i,
      /ananya/i,
    ];
    for (const pat of preferredPatterns) {
      const found = voices.find((v) => pat.test(v.name));
      if (found) return found;
    }
    const enInFemale = voices.find(
      (v) => /en[-_]IN/i.test(v.lang) && !/rishi|prabhat|ravi|male/i.test(v.name)
    );
    if (enInFemale) return enInFemale;

    const enInAny = voices.find((v) => /en[-_]IN/i.test(v.lang));
    if (enInAny) return enInAny;

    const softEnglishFemale = voices.find(
      (v) =>
        /^en/i.test(v.lang) &&
        /samantha|karen|serena|victoria|ava|allison|kate|moira|tessa|female/i.test(v.name)
    );
    return softEnglishFemale || voices.find((v) => /^en/i.test(v.lang)) || voices[0] || null;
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
    this.currentUtterance = null;
  }

  public async speak(text: string, enabled: boolean, callbacks: SpeakCallbacks = {}): Promise<void> {
    this.stop();
    const clean = String(text || '').trim();
    if (!enabled || !clean) {
      callbacks.onLevel?.(0);
      callbacks.onEnd?.();
      return;
    }
    this.cancelled = false;

    try {
      const tts = await meridianApi.synthesizeInterviewSpeech(clean);
      if (this.cancelled) return;
      if (tts.mode === 'audio_base64' && tts.audioBase64) {
        callbacks.onVoiceInfo?.(tts.provider === 'elevenlabs' ? 'Ananya · ElevenLabs AI Voice' : 'Ananya · OpenAI Neural Voice');
        await this.playBase64Audio(tts.audioBase64, callbacks);
        return;
      }
    } catch {
      // Gracefully fall back to browser Web Speech API
    }

    if (this.cancelled) return;
    this.speakWithBrowserSpeech(clean, callbacks);
  }

  private async playBase64Audio(base64: string, callbacks: SpeakCallbacks): Promise<void> {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      this.speakWithBrowserSpeech('', callbacks);
      return;
    }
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
      let sum = 0;
      for (let i = 0; i < 24; i++) sum += dataArr[i];
      const norm = Math.min(1, sum / (24 * 145));
      callbacks.onLevel?.(norm);
      this.rafId = requestAnimationFrame(pump);
    };

    src.onended = () => {
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);
      this.rafId = null;
      this.activeSource = null;
      callbacks.onLevel?.(0);
      callbacks.onEnd?.();
    };

    src.start();
    this.rafId = requestAnimationFrame(pump);
  }

  private speakWithBrowserSpeech(text: string, callbacks: SpeakCallbacks): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
      callbacks.onLevel?.(0);
      callbacks.onEnd?.();
      return;
    }

    const synth = window.speechSynthesis;
    const launchUtterance = () => {
      if (this.cancelled) return;
      const voices = synth.getVoices();
      const chosen = this.pickIndianFemaleVoice(voices);
      callbacks.onVoiceInfo?.(
        chosen ? `Ananya · ${chosen.name} (${chosen.lang})` : 'Ananya · Indian English Studio'
      );

      const utter = new SpeechSynthesisUtterance(text);
      if (chosen) {
        utter.voice = chosen;
        utter.lang = chosen.lang || 'en-IN';
      } else {
        utter.lang = 'en-IN';
      }
      utter.rate = 0.94;
      utter.pitch = 1.04;
      utter.volume = 0.92;
      this.currentUtterance = utter;

      let syllablePulse = 0.35;
      let lastBoundaryAt = performance.now();

      utter.onstart = () => {
        callbacks.onStart?.();
        if (this.cadenceTimer !== null) window.clearInterval(this.cadenceTimer);
        this.cadenceTimer = window.setInterval(() => {
          if (this.cancelled) return;
          const sinceBoundary = performance.now() - lastBoundaryAt;
          const base = sinceBoundary < 260 ? 0.65 : 0.32;
          syllablePulse = Math.max(
            0.08,
            Math.min(0.95, base + Math.sin(performance.now() * 0.022) * 0.28)
          );
          callbacks.onLevel?.(syllablePulse);
        }, 45);
      };

      utter.onboundary = () => {
        lastBoundaryAt = performance.now();
        syllablePulse = 0.85;
      };

      utter.onend = () => {
        if (this.cadenceTimer !== null) {
          window.clearInterval(this.cadenceTimer);
          this.cadenceTimer = null;
        }
        this.currentUtterance = null;
        callbacks.onLevel?.(0);
        callbacks.onEnd?.();
      };

      utter.onerror = () => {
        if (this.cadenceTimer !== null) {
          window.clearInterval(this.cadenceTimer);
          this.cadenceTimer = null;
        }
        this.currentUtterance = null;
        callbacks.onLevel?.(0);
        callbacks.onEnd?.();
      };

      synth.speak(utter);
    };

    if (synth.getVoices().length > 0) {
      launchUtterance();
    } else {
      const onVoices = () => {
        synth.removeEventListener('voiceschanged', onVoices);
        launchUtterance();
      };
      synth.addEventListener('voiceschanged', onVoices);
      setTimeout(() => {
        synth.removeEventListener('voiceschanged', onVoices);
        if (!this.cancelled && !this.currentUtterance) launchUtterance();
      }, 220);
    }
  }
}

export const aiSpeechController = new AiInterviewSpeechController();
