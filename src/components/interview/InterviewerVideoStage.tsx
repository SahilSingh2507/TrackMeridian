import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff, Volume2 } from 'lucide-react';
import { VisemeFrame } from './aiSpeechController';

export type InterviewerLiveState = 'ready' | 'speaking' | 'listening' | 'thinking';

interface InterviewerVideoStageProps {
  interviewerState: InterviewerLiveState;
  speechLevel: number;
  viseme: VisemeFrame;
  voiceLabel: string;
  domainName: string;
  candidateStream: MediaStream | null;
  candidateName: string;
  cameraOn: boolean;
  micOn: boolean;
  onToggleCamera?: () => void;
}

const TANYA_FRAMES = {
  base: '/images/tanya-base.jpg',
  speakMid: '/images/tanya-speak-mid.jpg',
  speakOpen: '/images/tanya-speak-open.jpg',
  blink: '/images/tanya-blink.jpg',
};

let offscreenPatchCanvas: HTMLCanvasElement | null = null;

function drawFeatheredImagePatch(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  alpha: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  patchCxNorm: number,
  patchCyNorm: number,
  patchRxNorm: number,
  patchRyNorm: number
) {
  if (alpha <= 0.01 || !img.complete || img.naturalWidth === 0) return;

  const rx = Math.max(8, Math.round(dw * patchRxNorm));
  const ry = Math.max(8, Math.round(dh * patchRyNorm));
  const pw = rx * 2;
  const ph = ry * 2;

  if (!offscreenPatchCanvas) {
    offscreenPatchCanvas = document.createElement('canvas');
  }
  if (offscreenPatchCanvas.width !== pw || offscreenPatchCanvas.height !== ph) {
    offscreenPatchCanvas.width = pw;
    offscreenPatchCanvas.height = ph;
  }
  const pctx = offscreenPatchCanvas.getContext('2d');
  if (!pctx) return;

  const sx = (patchCxNorm - patchRxNorm) * img.naturalWidth;
  const sy = (patchCyNorm - patchRyNorm) * img.naturalHeight;
  const sw = patchRxNorm * 2 * img.naturalWidth;
  const sh = patchRyNorm * 2 * img.naturalHeight;

  pctx.clearRect(0, 0, pw, ph);
  pctx.globalCompositeOperation = 'source-over';
  pctx.drawImage(img, sx, sy, sw, sh, 0, 0, pw, ph);

  // Soft elliptical radial feather mask so patch edges blend invisibly
  pctx.globalCompositeOperation = 'destination-in';
  pctx.save();
  pctx.translate(rx, ry);
  pctx.scale(1, ry / rx);
  const maskGrad = pctx.createRadialGradient(0, 0, rx * 0.45, 0, 0, rx);
  maskGrad.addColorStop(0, 'rgba(0,0,0,1)');
  maskGrad.addColorStop(0.72, 'rgba(0,0,0,0.85)');
  maskGrad.addColorStop(1, 'rgba(0,0,0,0)');
  pctx.fillStyle = maskGrad;
  pctx.beginPath();
  pctx.arc(0, 0, rx, 0, Math.PI * 2);
  pctx.fill();
  pctx.restore();

  const destX = dx + dw * patchCxNorm - rx;
  const destY = dy + dh * patchCyNorm - ry;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.drawImage(offscreenPatchCanvas, destX, destY, pw, ph);
  ctx.restore();
}

export const InterviewerVideoStage: React.FC<InterviewerVideoStageProps> = ({
  interviewerState,
  speechLevel,
  viseme,
  voiceLabel,
  domainName,
  candidateStream,
  candidateName,
  cameraOn,
  micOn,
  onToggleCamera,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoPlaying, setVideoPlaying] = useState(false);

  const stateRef = useRef(interviewerState);
  const levelRef = useRef(speechLevel);
  const visemeRef = useRef(viseme);
  stateRef.current = interviewerState;
  levelRef.current = speechLevel;
  visemeRef.current = viseme;

  // Bind candidate live webcam stream reliably to the always-mounted <video> element
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    const videoTracks = candidateStream?.getVideoTracks() || [];
    const hasLiveTrack = videoTracks.some((t) => t.readyState === 'live' && t.enabled);

    if (candidateStream && cameraOn && hasLiveTrack) {
      if (vid.srcObject !== candidateStream) {
        vid.srcObject = candidateStream;
      }
      vid.muted = true;
      vid.playsInline = true;
      if (!vid.paused && vid.readyState >= 2) {
        setVideoPlaying(true);
      }
      const tryPlay = () => {
        void vid
          .play()
          .then(() => setVideoPlaying(true))
          .catch(() => setVideoPlaying(false));
      };
      tryPlay();
      vid.onloadedmetadata = tryPlay;
      vid.onplaying = () => setVideoPlaying(true);
    } else {
      setVideoPlaying(false);
      if (!candidateStream) {
        vid.srcObject = null;
      }
    }
  }, [candidateStream, cameraOn]);

  // 60fps Photorealistic Studio Compositor (Natural breathing, head motion, blinking & lip-sync)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const imgs: Record<keyof typeof TANYA_FRAMES, HTMLImageElement> = {
      base: new Image(),
      speakMid: new Image(),
      speakOpen: new Image(),
      blink: new Image(),
    };
    (Object.keys(TANYA_FRAMES) as (keyof typeof TANYA_FRAMES)[]).forEach((k) => {
      imgs[k].src = TANYA_FRAMES[k];
    });

    let rafId = 0;
    let smoothedOpen = 0;
    let smoothedWide = 0.32;
    let smoothedRound = 0;
    let nextBlinkAt = performance.now() + 2400;
    let blinkProgress = 0;

    const render = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 720;
      const h = canvas.clientHeight || 450;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#151714';
      ctx.fillRect(0, 0, w, h);

      const baseImg = imgs.base;
      if (baseImg.complete && baseImg.naturalWidth > 0) {
        const st = stateRef.current;
        const vis = visemeRef.current;
        const lvl = levelRef.current;
        const t = now * 0.001;

        const isSpeaking = st === 'speaking';
        const targetOpen = isSpeaking
          ? Math.max(0.02, Math.min(1, vis.open * 0.8 + lvl * 0.25))
          : 0;
        const targetWide = isSpeaking ? vis.wide : 0.32;
        const targetRound = isSpeaking ? vis.round : 0;

        const openLerp = targetOpen > smoothedOpen ? 0.58 : 0.52;
        smoothedOpen += (targetOpen - smoothedOpen) * openLerp;
        smoothedWide += (targetWide - smoothedWide) * 0.38;
        smoothedRound += (targetRound - smoothedRound) * 0.38;

        // Natural blinking cadence
        if (now >= nextBlinkAt) {
          blinkProgress += 0.24;
          if (blinkProgress >= Math.PI) {
            blinkProgress = 0;
            nextBlinkAt = now + 2600 + Math.random() * 3200;
          }
        }
        const blinkAlpha = blinkProgress > 0 ? Math.sin(blinkProgress) : 0;

        // Cover-fit image geometry with subtle 2.5D breathing & natural conversational head motion
        const imgAspect = baseImg.naturalWidth / baseImg.naturalHeight;
        const boxAspect = w / h;
        const baseScale = 1.035;
        let dw: number;
        let dh: number;
        if (boxAspect > imgAspect) {
          dw = w * baseScale;
          dh = dw / imgAspect;
        } else {
          dh = h * baseScale;
          dw = dh * imgAspect;
        }

        const breathScale = 1 + Math.sin(t * 1.4) * 0.0045;
        dw *= breathScale;
        dh *= breathScale;

        const swayX =
          st === 'speaking'
            ? Math.sin(t * 1.2) * 3.5
            : st === 'listening'
              ? Math.sin(t * 0.85) * 2.5
              : Math.sin(t * 0.6) * 1.5;
        const nodY =
          st === 'listening'
            ? Math.sin(t * 2.5) * 3.2
            : st === 'speaking'
              ? Math.sin(t * 2.9) * 2.2
              : Math.sin(t * 1.4) * 1.2;
        const headTiltRad =
          st === 'thinking'
            ? -0.012
            : st === 'listening'
              ? Math.sin(t * 1.1) * 0.007
              : Math.sin(t * 0.7) * 0.004;

        const dx = (w - dw) * 0.5 + swayX;
        const dy = (h - dh) * 0.42 + nodY;

        ctx.save();
        ctx.translate(w * 0.5, h * 0.55);
        ctx.rotate(headTiltRad);
        ctx.translate(-w * 0.5, -h * 0.55);

        // 1. Base photorealistic portrait
        ctx.drawImage(baseImg, dx, dy, dw, dh);

        // 2. Feathered natural blinking eyelids overlay
        if (blinkAlpha > 0.02) {
          drawFeatheredImagePatch(ctx, imgs.blink, blinkAlpha, dx, dy, dw, dh, 0.5, 0.345, 0.11, 0.048);
        }

        // 3. Synchronized feathered phoneme-based mouth/jaw speech articulation
        if (smoothedOpen > 0.03) {
          const midAlpha =
            smoothedOpen <= 0.55
              ? Math.min(1, smoothedOpen / 0.42)
              : Math.max(0, 1 - (smoothedOpen - 0.55) / 0.32);
          const openAlpha =
            smoothedOpen > 0.35 ? Math.min(1, (smoothedOpen - 0.35) / 0.45) : 0;
          const mouthStretchScale = 1 + (smoothedWide - 0.35) * 0.09 - smoothedRound * 0.1;

          if (midAlpha > 0.01) {
            drawFeatheredImagePatch(
              ctx,
              imgs.speakMid,
              midAlpha,
              dx,
              dy,
              dw,
              dh,
              0.5,
              0.502,
              0.072 * mouthStretchScale,
              0.048
            );
          }
          if (openAlpha > 0.01) {
            drawFeatheredImagePatch(
              ctx,
              imgs.speakOpen,
              openAlpha,
              dx,
              dy,
              dw,
              dh,
              0.5,
              0.506,
              0.076 * mouthStretchScale,
              0.052
            );
          }
        }

        ctx.restore();

        // Subtle studio lighting vignette (champagne gold & soft purple ambient rim)
        const vignette = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.28, w * 0.5, h * 0.5, w * 0.72);
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, 'rgba(12, 13, 12, 0.38)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, w, h);

        if (st === 'speaking') {
          const rim = ctx.createLinearGradient(0, 0, w, 0);
          rim.addColorStop(0, `rgba(223, 190, 125, ${(0.04 + smoothedOpen * 0.06).toFixed(3)})`);
          rim.addColorStop(0.5, 'rgba(0,0,0,0)');
          rim.addColorStop(1, `rgba(156, 128, 224, ${(0.05 + smoothedOpen * 0.06).toFixed(3)})`);
          ctx.fillStyle = rim;
          ctx.fillRect(0, 0, w, h);
        }
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const stateBadge = {
    speaking: {
      label: 'Tanya Speaking',
      dot: 'bg-[#DFBE7D]',
      pill: 'bg-[#DFBE7D]/20 border-[#DFBE7D]/55 text-[#F6F2E8]',
    },
    listening: {
      label: 'Listening to You',
      dot: 'bg-[#8EAB86]',
      pill: 'bg-[#68745A]/30 border-[#8EAB86]/55 text-[#F6F2E8]',
    },
    thinking: {
      label: 'Analyzing Response…',
      dot: 'bg-[#B39AE8]',
      pill: 'bg-[#7A62B8]/25 border-[#B39AE8]/50 text-[#F6F2E8]',
    },
    ready: {
      label: 'Studio Connected',
      dot: 'bg-[#DFBE7D]',
      pill: 'bg-[#252822]/85 border-[#DFBE7D]/30 text-[#EAE4D6]',
    },
  }[interviewerState];

  const hasLiveVideoTrack =
    Boolean(candidateStream?.getVideoTracks().some((t) => t.readyState === 'live' && t.enabled)) &&
    cameraOn;

  return (
    <div className="relative rounded-3xl overflow-hidden border border-[#DFBE7D]/35 bg-[#151714] shadow-[0_18px_48px_rgba(0,0,0,0.45)]">
      <div className="relative aspect-[16/10] w-full">
        {/* Photorealistic Live Animated Studio Interviewer Canvas */}
        <canvas
          ref={canvasRef}
          aria-label="Tanya, Principal Engineer live photorealistic AI interviewer feed"
          className="w-full h-full block"
        />

        {/* Top-Left Live Interviewer Identity + Voice Indicator */}
        <div className="absolute top-3.5 left-3.5 flex flex-wrap items-center gap-2 pointer-events-none">
          <div className="px-3 py-1.5 rounded-full bg-[#181A17]/82 backdrop-blur-md border border-[#DFBE7D]/30 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#8EAB86] animate-pulse" />
            <span className="text-[12px] font-semibold text-[#F6F2E8]">
              Tanya · Principal Engineer
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#181A17]/75 backdrop-blur-md border border-white/10 text-[11px] text-[#CBC6B8]">
            <Volume2 className="w-3 h-3 text-[#DFBE7D]" />
            <span className="truncate max-w-[210px]">{voiceLabel}</span>
          </div>
        </div>

        {/* Top-Right Live State Badge */}
        <div className="absolute top-3.5 right-3.5 pointer-events-none">
          <div
            className={`px-3 py-1.5 rounded-full backdrop-blur-md border text-[11.5px] font-medium flex items-center gap-2 ${stateBadge.pill}`}
          >
            <span className={`w-2 h-2 rounded-full ${stateBadge.dot} animate-pulse`} />
            <span>{stateBadge.label}</span>
          </div>
        </div>

        {/* Bottom-Left Audio Spectrum & Domain Tag */}
        <div className="absolute bottom-3.5 left-3.5 flex items-center gap-2.5 pointer-events-none">
          <div className="px-3 py-1.5 rounded-xl bg-[#181A17]/82 backdrop-blur-md border border-[#DFBE7D]/25 text-[11.5px] text-[#EAE4D6] flex items-center gap-2">
            <span>{domainName}</span>
            {interviewerState === 'speaking' && (
              <span className="inline-flex items-end gap-0.5 h-3.5" aria-hidden="true">
                {[0.5, 0.9, 0.65, 1, 0.45].map((mul, idx) => (
                  <span
                    key={idx}
                    className="w-0.5 rounded-full bg-[#DFBE7D] transition-all duration-75"
                    style={{ height: `${Math.max(3, Math.round((speechLevel * mul + 0.15) * 14))}px` }}
                  />
                ))}
              </span>
            )}
          </div>
        </div>

        {/* Bottom-Right Floating Candidate Camera Preview (PiP) */}
        <div className="absolute bottom-3.5 right-3.5 w-36 sm:w-48 aspect-video rounded-2xl overflow-hidden border border-[#DFBE7D]/50 bg-[#1D1F1B] shadow-[0_8px_24px_rgba(0,0,0,0.55)]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover -scale-x-100 transition-opacity duration-200 ${
              hasLiveVideoTrack && videoPlaying ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {(!hasLiveVideoTrack || !videoPlaying) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-[#CBC6B8] bg-[#1D1F1B]">
              <VideoOff className="w-4 h-4 text-[#DFBE7D]" />
              <span className="text-[10.5px] font-medium">
                {cameraOn && hasLiveVideoTrack ? 'Connecting Camera…' : 'Camera Off'}
              </span>
              {onToggleCamera && !cameraOn && (
                <button
                  type="button"
                  onClick={onToggleCamera}
                  className="px-2 py-0.5 rounded-lg text-[10px] bg-[#DFBE7D]/20 border border-[#DFBE7D]/45 text-[#DFBE7D] cursor-pointer"
                >
                  Turn On
                </button>
              )}
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 px-2 py-1 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-between text-[10px] text-[#F6F2E8]">
            <span className="truncate font-medium">{candidateName || 'Candidate'}</span>
            <span className="flex items-center gap-1 shrink-0">
              {micOn ? (
                <Mic className="w-2.5 h-2.5 text-[#8EAB86]" />
              ) : (
                <MicOff className="w-2.5 h-2.5 text-[#CF827A]" />
              )}
              {hasLiveVideoTrack ? (
                <Video className="w-2.5 h-2.5 text-[#DFBE7D]" />
              ) : (
                <VideoOff className="w-2.5 h-2.5 text-[#989586]" />
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
