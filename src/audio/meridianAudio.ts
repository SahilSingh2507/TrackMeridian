/**
 * MERIDIAN Audio & Welcome Voice Engine
 *
 * - Optional audio, disabled by default (requires explicit user opt-in).
 * - Uses original synthesized acoustic WAV assets (/audio/meridian-cap-lift.wav
 *   and /audio/meridian-signature.wav) paired with Web Audio gain control.
 * - Speaks the exact phrase: "Namaste, welcome to TrackMeridian." using the
 *   highest-clarity natural female voice available on the user's device,
 *   ducking the harmonic bed gently beneath the spoken phrase.
 */

export const WELCOME_PHRASE = 'Namaste, welcome to TrackMeridian.';

class MeridianAudioEngine {
  private ctx: AudioContext | null = null;
  private capBuffer: AudioBuffer | null = null;
  private signatureBuffer: AudioBuffer | null = null;
  private activeNodes: AudioBufferSourceNode[] = [];
  private isLoaded = false;
  private loadingPromise: Promise<void> | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {
        // Autoplay restriction handled gracefully
      });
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
        const [capRes, sigRes] = await Promise.all([
          fetch('/audio/meridian-cap-lift.wav'),
          fetch('/audio/meridian-signature.wav'),
        ]);
        if (capRes.ok) {
          const capArr = await capRes.arrayBuffer();
          this.capBuffer = await ctx.decodeAudioData(capArr);
        }
        if (sigRes.ok) {
          const sigArr = await sigRes.arrayBuffer();
          this.signatureBuffer = await ctx.decodeAudioData(sigArr);
        }
        this.isLoaded = true;
      } catch {
        // Fallback to procedural Web Audio tone if decode fails
      }
    })();

    return this.loadingPromise;
  }

  public playCapLift(enabled: boolean): void {
    if (!enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    if (this.capBuffer) {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = this.capBuffer;
      gain.gain.setValueAtTime(0.45, ctx.currentTime);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      this.activeNodes.push(src);
    }
  }

  public playSignatureAndVoice(enabled: boolean): void {
    if (!enabled) return;
    const ctx = this.ensureContext();

    if (ctx && ctx.state === 'running') {
      if (this.signatureBuffer) {
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = this.signatureBuffer;
        // Gently swell, then duck slightly while voice speaks, then bloom out
        gain.gain.setValueAtTime(0.01, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 0.35);
        gain.gain.linearRampToValueAtTime(0.28, ctx.currentTime + 1.0);
        gain.gain.linearRampToValueAtTime(0.42, ctx.currentTime + 2.8);
        gain.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 3.55);
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start();
        this.activeNodes.push(src);
      } else {
        this.playFallbackChord(ctx);
      }
    }

    this.speakWelcomePhrase();
  }

  private playFallbackChord(ctx: AudioContext): void {
    const freqs = [293.66, 440.0, 659.25, 739.99];
    const now = ctx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.linearRampToValueAtTime(0.07, now + idx * 0.09 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + 2.5);
    });
  }

  public speakWelcomePhrase(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();

      const speakNow = () => {
        const utterance = new SpeechSynthesisUtterance(WELCOME_PHRASE);
        const voices = synth.getVoices();
        const selectedVoice = this.pickWarmFemaleVoice(voices);
        if (selectedVoice) {
          utterance.voice = selectedVoice;
          utterance.lang = selectedVoice.lang;
        } else {
          utterance.lang = 'en-IN';
        }
        utterance.rate = 0.94;
        utterance.pitch = 1.02;
        utterance.volume = 0.9;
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
      // Speech synthesis gracefully skipped when unavailable
    }
  }

  private pickWarmFemaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
    if (!voices.length) return null;

    // Ranked preference for natural, warm, clear female voices (non-robotic)
    const preferredPatterns = [
      /ava.*premium/i,
      /zoe.*premium/i,
      /samantha.*enhanced/i,
      /microsoft aria/i,
      /microsoft ava/i,
      /microsoft neerja/i,
      /isha/i,
      /sangeeta/i,
      /veena/i,
      /neerja/i,
      /lekha/i,
      /google uk english female/i,
      /samantha/i,
      /karen/i,
      /moira/i,
      /tessa/i,
      /allison/i,
      /kate/i,
      /serena/i,
      /female/i,
    ];

    const englishOrIndian = voices.filter(
      (v) => v.lang.startsWith('en') || v.lang.startsWith('hi-IN')
    );
    const pool = englishOrIndian.length ? englishOrIndian : voices;

    for (const pattern of preferredPatterns) {
      const match = pool.find((v) => pattern.test(v.name));
      if (match) return match;
    }

    // Avoid novelty or known male default names if possible
    const nonMale = pool.find(
      (v) => !/(daniel|rishi|alex|fred|albert|ralph|junior|bruce|thomas|oliver)/i.test(v.name)
    );
    return nonMale ?? pool[0];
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
    gain.gain.setValueAtTime(0.025, now);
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
