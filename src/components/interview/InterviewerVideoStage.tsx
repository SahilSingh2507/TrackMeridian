import React, { useEffect, useRef } from 'react';
import { Mic, MicOff, Video, VideoOff, Volume2 } from 'lucide-react';

export type InterviewerLiveState = 'ready' | 'speaking' | 'listening' | 'thinking';

interface InterviewerVideoStageProps {
  interviewerState: InterviewerLiveState;
  speechLevel: number;
  voiceLabel: string;
  domainName: string;
  candidateStream: MediaStream | null;
  candidateName: string;
  cameraOn: boolean;
  micOn: boolean;
}

export const InterviewerVideoStage: React.FC<InterviewerVideoStageProps> = ({
  interviewerState,
  speechLevel,
  voiceLabel,
  domainName,
  candidateStream,
  candidateName,
  cameraOn,
  micOn,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const stateRef = useRef(interviewerState);
  const levelRef = useRef(speechLevel);
  stateRef.current = interviewerState;
  levelRef.current = speechLevel;

  // Bind candidate camera stream to floating self-view video element
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (candidateStream && cameraOn) {
      vid.srcObject = candidateStream;
      void vid.play().catch(() => {});
    } else {
      vid.srcObject = null;
    }
  }, [candidateStream, cameraOn]);

  // 60fps Animated Studio Portrait Renderer for Ananya Rao (Principal Engineering Interviewer)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let smoothedMouth = 0;
    let nextBlinkAt = performance.now() + 2600;
    let blinkProgress = 0;

    const render = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 720;
      const h = canvas.clientHeight || 420;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const st = stateRef.current;
      const targetMouth = st === 'speaking' ? Math.max(0.08, levelRef.current) : 0;
      smoothedMouth += (targetMouth - smoothedMouth) * 0.28;

      // Natural blinking cadence
      if (now >= nextBlinkAt) {
        blinkProgress += 0.16;
        if (blinkProgress >= Math.PI) {
          blinkProgress = 0;
          nextBlinkAt = now + 2400 + Math.random() * 2800;
        }
      }
      const eyeOpen = blinkProgress > 0 ? Math.max(0.08, Math.cos(blinkProgress * 0.5) ** 2) : 1;

      const t = now * 0.001;
      const breathY = Math.sin(t * 1.45) * 2.1;
      const nodY =
        st === 'listening'
          ? Math.sin(t * 2.8) * 2.4
          : st === 'speaking'
            ? Math.sin(t * 3.1) * 1.5
            : Math.sin(t * 1.1) * 0.8;
      const headTilt =
        st === 'listening'
          ? Math.sin(t * 1.2) * 0.024
          : st === 'thinking'
            ? -0.025
            : Math.sin(t * 0.8) * 0.012;

      // 1. Studio Graphite Backdrop + Warm Champagne Gold Key + Subtle Purple Rim Lighting
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#161816');
      bgGrad.addColorStop(0.52, '#20221E');
      bgGrad.addColorStop(1, '#141517');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle purple studio rim ambiance (right/back)
      const purpleRim = ctx.createRadialGradient(w * 0.78, h * 0.24, 10, w * 0.78, h * 0.24, w * 0.48);
      purpleRim.addColorStop(0, 'rgba(148, 118, 214, 0.22)');
      purpleRim.addColorStop(0.55, 'rgba(120, 92, 184, 0.07)');
      purpleRim.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = purpleRim;
      ctx.fillRect(0, 0, w, h);

      // Warm champagne gold key light (left/top)
      const goldKey = ctx.createRadialGradient(w * 0.26, h * 0.18, 10, w * 0.26, h * 0.18, w * 0.55);
      goldKey.addColorStop(0, 'rgba(223, 190, 125, 0.18)');
      goldKey.addColorStop(0.5, 'rgba(223, 190, 125, 0.05)');
      goldKey.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = goldKey;
      ctx.fillRect(0, 0, w, h);

      // Soft architectural studio panel lines in background
      ctx.strokeStyle = 'rgba(223, 190, 125, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) {
        const px = (w / 5) * i;
        ctx.beginPath();
        ctx.moveTo(px, 24);
        ctx.lineTo(px, h - 24);
        ctx.stroke();
      }

      // Soft warm acoustic halo behind interviewer when speaking
      const cx = w * 0.48;
      const cy = h * 0.44;
      const scale = Math.min(w / 620, h / 380);

      if (st === 'speaking' || st === 'listening') {
        const ringRadius = (118 + smoothedMouth * 22) * scale;
        const halo = ctx.createRadialGradient(cx, cy - 15 * scale, 20, cx, cy - 15 * scale, ringRadius);
        halo.addColorStop(
          0,
          st === 'speaking'
            ? `rgba(223, 190, 125, ${(0.16 + smoothedMouth * 0.16).toFixed(3)})`
            : 'rgba(130, 150, 114, 0.16)'
        );
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy - 15 * scale, ringRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(cx, h * 0.56 + breathY);
      ctx.scale(scale, scale);

      // 2. Back Hair Silhouette (deep natural dark espresso/black)
      ctx.fillStyle = '#1B1719';
      ctx.beginPath();
      ctx.ellipse(0, -48 + nodY * 0.5, 68, 78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-62, -40);
      ctx.quadraticCurveTo(-76, 35, -52, 92);
      ctx.lineTo(52, 92);
      ctx.quadraticCurveTo(76, 35, 62, -40);
      ctx.closePath();
      ctx.fill();

      // 3. Shoulders, Tailored Graphite Blazer & Warm Ivory Silk Blouse
      // Warm ivory blouse V-neck
      ctx.fillStyle = '#F2ECE0';
      ctx.beginPath();
      ctx.moveTo(-42, 42);
      ctx.lineTo(42, 42);
      ctx.lineTo(26, 138);
      ctx.lineTo(-26, 138);
      ctx.closePath();
      ctx.fill();

      // Graphite tailored blazer
      const blazerGrad = ctx.createLinearGradient(-150, 40, 150, 165);
      blazerGrad.addColorStop(0, '#2C302B');
      blazerGrad.addColorStop(0.5, '#222521');
      blazerGrad.addColorStop(1, '#1A1C19');
      ctx.fillStyle = blazerGrad;
      ctx.beginPath();
      ctx.moveTo(-155, 168);
      ctx.quadraticCurveTo(-142, 60, -56, 44);
      ctx.lineTo(-20, 128);
      ctx.lineTo(0, 148);
      ctx.lineTo(20, 128);
      ctx.lineTo(56, 44);
      ctx.quadraticCurveTo(142, 60, 155, 168);
      ctx.closePath();
      ctx.fill();

      // Champagne gold lapel pin
      ctx.fillStyle = '#DFBE7D';
      ctx.beginPath();
      ctx.arc(-44, 88, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Subtle purple rim highlight on right shoulder
      ctx.strokeStyle = 'rgba(156, 128, 224, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(56, 45);
      ctx.quadraticCurveTo(136, 62, 150, 156);
      ctx.stroke();

      // Neck & subtle chin shadow
      const neckGrad = ctx.createLinearGradient(0, 10, 0, 62);
      neckGrad.addColorStop(0, '#B98362');
      neckGrad.addColorStop(1, '#D59D7B');
      ctx.fillStyle = neckGrad;
      ctx.beginPath();
      ctx.roundRect(-21, 8, 42, 56, 14);
      ctx.fill();

      // Delicate champagne-gold necklace pendant
      ctx.strokeStyle = 'rgba(223, 190, 125, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 52, 24, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.fillStyle = '#DFBE7D';
      ctx.beginPath();
      ctx.arc(0, 76, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // 4. Head, Face & Synchronized Lip Animation
      ctx.save();
      ctx.translate(0, -48 + nodY);
      ctx.rotate(headTilt);

      // Ears & small gold stud earrings
      ctx.fillStyle = '#CA916E';
      ctx.beginPath();
      ctx.ellipse(-49, 6, 7, 13, -0.1, 0, Math.PI * 2);
      ctx.ellipse(49, 6, 7, 13, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#DFBE7D';
      ctx.beginPath();
      ctx.arc(-49, 15, 2.4, 0, Math.PI * 2);
      ctx.arc(49, 15, 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Sculpted face base (warm Indian skin tone with studio key lighting)
      const skinGrad = ctx.createRadialGradient(-14, -18, 12, 0, 0, 74);
      skinGrad.addColorStop(0, '#E3B08E');
      skinGrad.addColorStop(0.65, '#CF9672');
      skinGrad.addColorStop(1, '#B87E5C');
      ctx.fillStyle = skinGrad;
      ctx.beginPath();
      ctx.moveTo(-47, -22);
      ctx.bezierCurveTo(-50, 26, -26, 62, 0, 64);
      ctx.bezierCurveTo(26, 62, 50, 26, 47, -22);
      ctx.bezierCurveTo(46, -62, -46, -62, -47, -22);
      ctx.closePath();
      ctx.fill();

      // Soft cheek warmth
      ctx.fillStyle = 'rgba(214, 118, 102, 0.16)';
      ctx.beginPath();
      ctx.ellipse(-26, 12, 12, 7, 0, 0, Math.PI * 2);
      ctx.ellipse(26, 12, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expressive eyebrows
      const browLift = st === 'speaking' ? -2.2 : st === 'listening' ? -1.4 : st === 'thinking' ? 1.0 : 0;
      ctx.strokeStyle = '#1E1818';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-31, -16 + browLift);
      ctx.quadraticCurveTo(-19, -22 + browLift, -8, -17 + browLift);
      ctx.moveTo(8, -17 + browLift);
      ctx.quadraticCurveTo(19, -22 + browLift, 31, -16 + browLift);
      ctx.stroke();

      // Eyes (warm dark brown irises, specular catchlight, smooth blink)
      const drawEye = (ex: number) => {
        ctx.save();
        ctx.translate(ex, -4);
        ctx.scale(1, eyeOpen);
        // Sclera
        ctx.fillStyle = '#FAF6EE';
        ctx.beginPath();
        ctx.ellipse(0, 0, 10.2, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        // Iris
        ctx.fillStyle = '#2B1D19';
        ctx.beginPath();
        ctx.arc(0, 0, 5.1, 0, Math.PI * 2);
        ctx.fill();
        // Catchlight
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-1.8, -1.8, 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // Upper lash line
        ctx.strokeStyle = '#1A1416';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(ex - 11, -5);
        ctx.quadraticCurveTo(ex, -11 * eyeOpen - 1, ex + 11, -4);
        ctx.stroke();
      };
      drawEye(-20);
      drawEye(20);

      // Small subtle bindi (warm traditional Indian touch)
      ctx.fillStyle = '#7C2929';
      ctx.beginPath();
      ctx.arc(0, -18, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Nose contour
      ctx.strokeStyle = 'rgba(130, 78, 52, 0.48)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.quadraticCurveTo(2.5, 11, 0, 17);
      ctx.quadraticCurveTo(-3.5, 19, -5, 17);
      ctx.stroke();

      // Synchronized Mouth & Lip Movement
      const mouthY = 34;
      const openH = 1.5 + smoothedMouth * 12.5;
      const mouthW = 14 - smoothedMouth * 2.2;

      if (smoothedMouth > 0.08) {
        // Open mouth cavity + upper teeth hint
        ctx.fillStyle = '#4A1E22';
        ctx.beginPath();
        ctx.ellipse(0, mouthY + openH * 0.2, mouthW * 0.85, openH * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#F7F3EA';
        ctx.beginPath();
        ctx.ellipse(0, mouthY - openH * 0.12, mouthW * 0.62, Math.min(3.5, openH * 0.3), 0, 0, Math.PI);
        ctx.fill();
      }

      // Lips
      ctx.strokeStyle = '#9D4F4B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-mouthW, mouthY);
      ctx.quadraticCurveTo(0, mouthY - 3.5 + (st === 'listening' ? 1.5 : 0), mouthW, mouthY);
      ctx.stroke();

      ctx.strokeStyle = '#B45D58';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-mouthW * 0.9, mouthY + 0.5);
      ctx.quadraticCurveTo(0, mouthY + 5 + openH * 0.85, mouthW * 0.9, mouthY + 0.5);
      ctx.stroke();

      // Front Layered Hair & Champagne-Gold Highlight Sheen
      ctx.fillStyle = '#191517';
      ctx.beginPath();
      ctx.moveTo(-54, -18);
      ctx.quadraticCurveTo(-56, -72, 0, -74);
      ctx.quadraticCurveTo(56, -72, 54, -18);
      ctx.quadraticCurveTo(44, -46, 12, -48);
      ctx.quadraticCurveTo(-18, -50, -54, -18);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(223, 190, 125, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-8, -42, 34, Math.PI * 1.15, Math.PI * 1.65);
      ctx.stroke();

      ctx.restore();
      ctx.restore();
      ctx.restore();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const stateBadge = {
    speaking: {
      label: 'Ananya Speaking',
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

  return (
    <div className="relative rounded-3xl overflow-hidden border border-[#DFBE7D]/35 bg-[#151714] shadow-[0_18px_48px_rgba(0,0,0,0.45)]">
      {/* Main AI Interviewer Live Video Canvas */}
      <div className="relative aspect-[16/10] w-full">
        <canvas
          ref={canvasRef}
          aria-label="Ananya Rao, AI Principal Engineering Interviewer live video feed"
          className="w-full h-full block"
        />

        {/* Top-Left Live Interviewer Identity + Voice Indicator */}
        <div className="absolute top-3.5 left-3.5 flex flex-wrap items-center gap-2">
          <div className="px-3 py-1.5 rounded-full bg-[#181A17]/82 backdrop-blur-md border border-[#DFBE7D]/30 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#8EAB86] animate-pulse" />
            <span className="text-[12px] font-semibold text-[#F6F2E8]">
              Ananya Rao · Principal Engineer
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#181A17]/75 backdrop-blur-md border border-white/10 text-[11px] text-[#CBC6B8]">
            <Volume2 className="w-3 h-3 text-[#DFBE7D]" />
            <span className="truncate max-w-[200px]">{voiceLabel}</span>
          </div>
        </div>

        {/* Top-Right Live State Badge (Speaking / Listening / Thinking) */}
        <div className="absolute top-3.5 right-3.5">
          <div
            className={`px-3 py-1.5 rounded-full backdrop-blur-md border text-[11.5px] font-medium flex items-center gap-2 ${stateBadge.pill}`}
          >
            <span className={`w-2 h-2 rounded-full ${stateBadge.dot} animate-pulse`} />
            <span>{stateBadge.label}</span>
          </div>
        </div>

        {/* Bottom-Left Audio Spectrum & Domain Tag */}
        <div className="absolute bottom-3.5 left-3.5 flex items-center gap-2.5">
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
        <div className="absolute bottom-3.5 right-3.5 w-32 sm:w-44 aspect-video rounded-2xl overflow-hidden border border-[#DFBE7D]/45 bg-[#1D1F1B] shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
          {candidateStream && cameraOn ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover -scale-x-100"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#CBC6B8]">
              <VideoOff className="w-4 h-4 text-[#DFBE7D]" />
              <span className="text-[10.5px] font-medium">Camera Off</span>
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
              {cameraOn ? (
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
