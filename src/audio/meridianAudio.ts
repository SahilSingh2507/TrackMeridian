import { WELCOME_VOICE_ASSET } from '../assets/mediaManifest';

/**
 * MERIDIAN Audio & Indian Female Welcome Voice Engine
 *
 * - Optional audio, disabled by default (requires explicit user opt-in).
 * - Exact phrase: "Namaste... Welcome to Track Meridian."
 * - Prioritizes a studio Indian female recording at /audio/meridian-welcome-in.wav (or .m4a).
 * - Falls back strictly to an en-IN female device voice if installed; never substitutes
 *   an exaggerated foreign voice when reporting studio readiness.
 */

export const WELCOME_PHRASE = WELCOME_VOICE_ASSET.dialogue;

class MeridianAudioEngine {
  private ctx: AudioContext | null = null;
  private capBuffer: AudioBuffer | null = null;
  private welcomeBuffer: AudioBuffer | null = null;
  private activeNodes: AudioBufferSourceNode[] = [];
  private isLoaded = false;
  private loadingPromise: Promise<void> | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public async unlock(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      await this.preload();
      return ctx.state === 'running';
    } catch {
      return false;
    }
  }

  public async preload(): Promise<void> {
    if (this.isLoaded) return;
    if (this.loadingPromise) return this.loadingPromise;

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.loadingPromise = (async () => {
      try {
        const capRes = await fetch('/audio/meridian-cap-lift.wav');
        if (capRes.ok) {
          this.capBuffer = await ctx.decodeAudioData(await capRes.arrayBuffer());
        }

        if (WELCOME_VOICE_ASSET.studioRecordingAvailable) {
          const voiceRes = await fetch(WELCOME_VOICE_ASSET.primaryAudioSrc);
          if (voiceRes.ok) {
            this.welcomeBuffer = await ctx.decodeAudioData(await voiceRes.arrayBuffer());
          }
        }
        this.isLoaded = true;
      } catch {
        // Fallback handled gracefully
      }
    })();

    return this.loadingPromise;
  }

  public getVoiceStatus(): {
    studioRecordingReady: boolean;
    indianFemaleDeviceVoice: string | null;
    missingAssetPath: string;
  } {
    let deviceVoiceName: string | null = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const voices = window.speechSynthesis.getVoices();
      const match = this.pickIndianFemaleVoice(voices);
      if (match) deviceVoiceName = match.name;
    }
    return {
      studioRecordingReady: Boolean(this.welcomeBuffer),
      indianFemaleDeviceVoice: deviceVoiceName,
      missingAssetPath: WELCOME_VOICE_ASSET.primaryAudioSrc,
    };
  }

  public playCapLift(enabled: boolean): void {
    if (!enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    if (this.capBuffer) {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = this.capBuffer;
      gain.gain.setValueAtTime(0.24, ctx.currentTime);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      this.activeNodes.push(src);
    }
  }

  public playSignatureAndVoice(enabled: boolean): void {
    if (!enabled) return;
    const ctx = this.ensureContext();

    if (ctx && ctx.state === 'running' && this.welcomeBuffer) {
      const voiceSrc = ctx.createBufferSource();
      voiceSrc.buffer = this.welcomeBuffer;

      const warmth = ctx.createBiquadFilter();
      warmth.type = 'lowshelf';
      warmth.frequency.value = 240;
      warmth.gain.value = 2.0;

      const silk = ctx.createBiquadFilter();
      silk.type = 'highshelf';
      silk.frequency.value = 5800;
      silk.gain.value = -2.2;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 18;
      comp.ratio.value = 3;

      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(0.01, ctx.currentTime);
      voiceGain.gain.linearRampToValueAtTime(0.8, ctx.currentTime + 0.08);

      voiceSrc.connect(warmth);
      warmth.connect(silk);
      silk.connect(comp);
      comp.connect(voiceGain);
      voiceGain.connect(ctx.destination);
      voiceSrc.start(ctx.currentTime + 0.1);
      this.activeNodes.push(voiceSrc);
      return;
    }

    this.speakIndianFemaleFallback();
  }

  private speakIndianFemaleFallback(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();

      const speakNow = () => {
        const voices = synth.getVoices();
        const indianFemale = this.pickIndianFemaleVoice(voices);
        if (!indianFemale) {
          // Do not speak with an unsuited robotic/foreign voice if no Indian female voice is installed
          return;
        }
        const utterance = new SpeechSynthesisUtterance(WELCOME_PHRASE);
        utterance.voice = indianFemale;
        utterance.lang = indianFemale.lang || 'en-IN';
        utterance.rate = 0.88;
        utterance.pitch = 1.03;
        utterance.volume = 0.84;
        synth.speak(utterance);
      };

      if (synth.getVoices().length > 0) {
        speakNow();
      } else {
        const handleVoices = () => {
          synth.removeEventListener('voiceschanged', handleVoices);
          speakNow();
        };
        synth.addEventListener('voiceschanged', handleVoices);
        setTimeout(() => {
          synth.removeEventListener('voiceschanged', handleVoices);
          if (!synth.speaking) speakNow();
        }, 180);
      }
    } catch {
      // Speech synthesis gracefully skipped
    }
  }

  private pickIndianFemaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
    if (!voices.length) return null;
    const indianFemalePatterns = [
      /neerja/i,
      /isha/i,
      /sangeeta/i,
      /veena/i,
      /lekha/i,
      /aditi/i,
      /heera/i,
      /priya/i,
      /kavya/i,
    ];
    for (const pattern of indianFemalePatterns) {
      const match = voices.find((v) => pattern.test(v.name));
      if (match) return match;
    }
    const enInFemale = voices.find(
      (v) =>
        /en[-_]IN/i.test(v.lang) &&
        !/rishi|prabhat|ravi|daniel|male/i.test(v.name)
    );
    return enInFemale ?? null;
  }

  public playSubtleTap(enabled: boolean): void {
    if (!enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public stopAll(): void {
    for (const node of this.activeNodes) {
      try {
        node.stop();
      } catch {
        // already stopped
      }
    }
    this.activeNodes = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }
}

export const meridianAudio = new MeridianAudioEngine();
