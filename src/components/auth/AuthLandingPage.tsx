import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  Moon,
  Play,
  QrCode,
  ShieldCheck,
  Sun,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import { MeridianPreferences, SessionContext } from '../../types/meridian';
import { MeridianLogo } from '../ui/MeridianLogo';
import { StateBanner } from '../ui/Primitives';
import { meridianAudio } from '../../audio/meridianAudio';

interface AuthLandingPageProps {
  preferences: MeridianPreferences;
  onUpdatePreferences: (patch: Partial<MeridianPreferences>) => void;
  onReplayLaunch: () => void;
  onAuthenticated: (ctx: SessionContext) => void;
  initialDevToken?: string;
}

type StudentMode = 'signin' | 'register' | 'forgot';

export const AuthLandingPage: React.FC<AuthLandingPageProps> = ({
  preferences,
  onUpdatePreferences,
  onReplayLaunch,
  onAuthenticated,
  initialDevToken = '',
}) => {
  // Option A — Student / User state
  const [studentMode, setStudentMode] = useState<StudentMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [verificationId, setVerificationId] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [eligibilityHint, setEligibilityHint] = useState('');
  const [devPreviewOtp, setDevPreviewOtp] = useState('');
  const [studentBusy, setStudentBusy] = useState(false);
  const [studentError, setStudentError] = useState('');
  const [studentSuccess, setStudentSuccess] = useState('');

  // Option B — MERIDIAN DEVELOPERS QR state
  const [qrPayload, setQrPayload] = useState(initialDevToken);
  const [cameraActive, setCameraActive] = useState(false);
  const [devInspectInfo, setDevInspectInfo] = useState<{
    developerCode: string;
    maskedEmail: string;
    teamName: string;
    designation: string;
    expiresAt: string;
  } | null>(null);
  const [devPasscode, setDevPasscode] = useState('');
  const [devBusy, setDevBusy] = useState(false);
  const [devError, setDevError] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  // Auto-inspect if opened directly from a QR code URL (?devToken=...)
  useEffect(() => {
    if (initialDevToken) {
      void handleInspectQr(initialDevToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDevToken]);

  const resetStudentFlow = (nextMode: StudentMode) => {
    setStudentMode(nextMode);
    setPassword('');
    setConfirmPassword('');
    setOtpCode('');
    setVerificationId('');
    setOtpSent(false);
    setOtpVerified(false);
    setEligibilityHint('');
    setDevPreviewOtp('');
    setStudentError('');
    setStudentSuccess('');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentError('');
    setStudentSuccess('');
    setStudentBusy(true);
    try {
      const ctx = await meridianApi.login(email, password);
      onAuthenticated(ctx);
    } catch (err) {
      setStudentError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setStudentBusy(false);
    }
  };

  const handleRequestOtp = async () => {
    setStudentError('');
    setStudentSuccess('');
    setDevPreviewOtp('');
    setStudentBusy(true);
    try {
      const purpose = studentMode === 'forgot' ? 'reset_password' : 'register';
      const res = await meridianApi.requestOtp(email, purpose);
      setVerificationId(res.verificationId);
      setOtpSent(true);
      setEligibilityHint(res.eligibilityLabel);
      if (res.devPreviewOtp) {
        setDevPreviewOtp(res.devPreviewOtp);
      }
      setStudentSuccess(`Verification code sent to ${res.email}.`);
    } catch (err) {
      setStudentError(err instanceof Error ? err.message : 'Failed to send verification code.');
    } finally {
      setStudentBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setStudentError('');
    setStudentBusy(true);
    try {
      await meridianApi.verifyOtp(email, verificationId, otpCode);
      setOtpVerified(true);
      setStudentSuccess('Email verified. Now create your password.');
    } catch (err) {
      setStudentError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setStudentBusy(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentError('');
    if (password !== confirmPassword) {
      setStudentError('Passwords do not match.');
      return;
    }
    setStudentBusy(true);
    try {
      const ctx = await meridianApi.register(email, password, verificationId);
      onAuthenticated(ctx);
    } catch (err) {
      setStudentError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setStudentBusy(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentError('');
    if (password !== confirmPassword) {
      setStudentError('Passwords do not match.');
      return;
    }
    setStudentBusy(true);
    try {
      await meridianApi.resetPassword(email, verificationId, password);
      resetStudentFlow('signin');
      setStudentSuccess('Password updated securely. You may now sign in.');
    } catch (err) {
      setStudentError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setStudentBusy(false);
    }
  };

  // Developer QR Handlers
  const handleInspectQr = async (payloadOverride?: string) => {
    const raw = (payloadOverride ?? qrPayload).trim();
    if (!raw) {
      setDevError('Scan a QR code, upload a QR image, or enter your invitation token.');
      return;
    }
    setDevError('');
    setDevBusy(true);
    try {
      const info = await meridianApi.inspectDeveloperQr(raw);
      setQrPayload(raw);
      setDevInspectInfo(info);
      stopCamera();
    } catch (err) {
      setDevInspectInfo(null);
      setDevError(err instanceof Error ? err.message : 'Invalid QR invitation.');
    } finally {
      setDevBusy(false);
    }
  };

  const handleCompleteDevAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setDevError('');
    setDevBusy(true);
    try {
      const ctx = await meridianApi.completeDeveloperQr(qrPayload, devPasscode);
      onAuthenticated(ctx);
    } catch (err) {
      setDevError(err instanceof Error ? err.message : 'Developer verification failed.');
    } finally {
      setDevBusy(false);
    }
  };

  const startCameraScan = async () => {
    setDevError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setDevError('Camera access is not available in this browser context. You can upload a QR image instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
          scanVideoFrame();
        }
      }, 100);
    } catch {
      setDevError('Camera permission was declined or unavailable. Upload a QR image or paste the invitation token.');
    }
  };

  const scanVideoFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code?.data) {
          void handleInspectQr(code.data);
          return;
        }
      }
    }
    if (streamRef.current) {
      requestAnimationFrame(scanVideoFrame);
    }
  };

  const handleUploadQrImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDevError('');

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setDevError('Could not process QR image.');
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imgData.data, imgData.width, imgData.height);
        if (decoded?.data) {
          void handleInspectQr(decoded.data);
        } else {
          setDevError('No valid QR code found in the selected image.');
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleToggleAudio = async () => {
    const next = !preferences.audioEnabled;
    if (next) {
      await meridianAudio.unlock();
      onUpdatePreferences({ audioEnabled: true });
      meridianAudio.playSignatureAndVoice(true);
    } else {
      meridianAudio.stopAll();
      onUpdatePreferences({ audioEnabled: false });
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      {/* Top Gateway Header */}
      <header className="h-16 px-5 sm:px-10 border-b border-[var(--border-subtle)] flex items-center justify-between">
        <MeridianLogo size="md" subtitle="TrackMeridian Gateway" />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReplayLaunch}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
            <span>Replay Welcome</span>
          </button>

          <button
            type="button"
            onClick={handleToggleAudio}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium border cursor-pointer ${
              preferences.audioEnabled
                ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)]/40 text-[var(--accent-olive-strong)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            {preferences.audioEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {preferences.audioEnabled ? 'Audio On' : 'Audio Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdatePreferences({
                theme: preferences.theme === 'light' ? 'dark' : 'light',
              })
            }
            className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Toggle theme"
          >
            {preferences.theme === 'light' ? (
              <Moon className="w-4 h-4" />
            ) : (
              <Sun className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Split Authentication Surface */}
      <main className="flex-1 px-4 sm:px-8 py-8 sm:py-12 max-w-[1220px] w-full mx-auto flex flex-col justify-center gap-8">
        <div className="max-w-2xl space-y-2 animate-fade-up">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--accent-olive-strong)]">
            Authenticated Access Portal
          </div>
          <h1 className="font-display text-[28px] sm:text-[36px] font-semibold leading-tight">
            Sign in to your personal MERIDIAN workspace.
          </h1>
          <p className="text-[14.5px] text-[var(--text-secondary)] leading-relaxed">
            Every profile, roadmap, milestone, and developer workspace is securely isolated and persisted in your account.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* OPTION A — FOR SRM STUDENTS / USERS */}
          <section
            aria-label="SRM Students and Users Authentication"
            className="lg:col-span-7 m-surface rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6"
          >
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-[0.14em] bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                    Option A · SRM Students &amp; Users
                  </span>
                  <h2 className="mt-2 font-display text-[24px] font-semibold text-[var(--text-primary)]">
                    {studentMode === 'signin'
                      ? 'Welcome Back'
                      : studentMode === 'register'
                        ? 'Create Your Account'
                        : 'Reset Your Password'}
                  </h2>
                  <p className="text-[13.5px] text-[var(--text-secondary)] mt-0.5">
                    {studentMode === 'signin'
                      ? 'Sign in to continue your MERIDIAN journey.'
                      : studentMode === 'register'
                        ? 'Verify your SRM institutional email or Gmail to begin.'
                        : 'Verify your registered email via OTP to set a new password.'}
                  </p>
                </div>
                {studentMode !== 'signin' && (
                  <button
                    type="button"
                    onClick={() => resetStudentFlow('signin')}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Sign In
                  </button>
                )}
              </div>

              {studentError && (
                <StateBanner
                  type="error"
                  title="Authentication Notice"
                  message={studentError}
                />
              )}

              {studentSuccess && (
                <StateBanner
                  type="success"
                  title="Verification Update"
                  message={studentSuccess}
                />
              )}

              {devPreviewOtp && (
                <div className="p-3.5 rounded-2xl bg-[var(--status-warning-bg)] border border-[var(--status-warning)]/25 text-[12.5px] text-[var(--status-warning)] flex items-center justify-between gap-3">
                  <div>
                    <span className="font-semibold">Local Email Sandbox OTP:</span>{' '}
                    <span className="font-mono-tech font-bold tracking-widest text-[14px]">
                      {devPreviewOtp}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOtpCode(devPreviewOtp)}
                    className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-[11.5px] font-medium cursor-pointer"
                  >
                    Fill Code
                  </button>
                </div>
              )}

              {/* SIGN IN FORM */}
              {studentMode === 'signin' && (
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="student-email"
                      className="block text-[12.5px] font-medium text-[var(--text-secondary)]"
                    >
                      Gmail / Institutional Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="student-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@srmist.edu.in or name@gmail.com"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="student-password"
                        className="block text-[12.5px] font-medium text-[var(--text-secondary)]"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => resetStudentFlow('forgot')}
                        className="text-[12px] font-medium text-[var(--accent-olive-strong)] hover:underline cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="student-password"
                        type="password"
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={studentBusy}
                    className="w-full py-3 rounded-xl text-[14px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
                  >
                    {studentBusy ? 'Signing In...' : 'Sign In'}
                  </button>
                </form>
              )}

              {/* REGISTER OR FORGOT PASSWORD FLOW */}
              {studentMode !== 'signin' && (
                <div className="space-y-4">
                  {/* Step 1: Email + Send OTP */}
                  <div className="space-y-1.5">
                    <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                      Gmail / SRM Institutional Email
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          disabled={otpVerified}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="student@srmist.edu.in or user@gmail.com"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] disabled:opacity-70 focus:outline-none focus:border-[var(--accent-olive)]"
                        />
                      </div>
                      {!otpVerified && (
                        <button
                          type="button"
                          disabled={studentBusy || !email.trim()}
                          onClick={handleRequestOtp}
                          className="px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)] disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          {otpSent ? 'Resend OTP' : 'Send Verification OTP'}
                        </button>
                      )}
                    </div>
                    {eligibilityHint && (
                      <div className="text-[11.5px] text-[var(--status-success)] flex items-center gap-1.5 pt-0.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{eligibilityHint}</span>
                      </div>
                    )}
                  </div>

                  {/* Step 2: Enter & Verify OTP */}
                  {otpSent && !otpVerified && (
                    <div className="space-y-1.5">
                      <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                        6-Digit Verification Code
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                          placeholder="Enter 6-digit OTP"
                          className="flex-1 px-4 py-2.5 rounded-xl text-[14px] font-mono-tech tracking-[0.2em] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
                        />
                        <button
                          type="button"
                          disabled={studentBusy || otpCode.length !== 6}
                          onClick={handleVerifyOtp}
                          className="px-5 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--accent-olive)] text-[#FCFBF8] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        >
                          Verify OTP
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Step 3: Set Password */}
                  {otpVerified && (
                    <form
                      onSubmit={
                        studentMode === 'register'
                          ? handleCompleteRegistration
                          : handleCompleteReset
                      }
                      className="space-y-4 pt-2 border-t border-[var(--border-subtle)]"
                    >
                      <div className="space-y-1.5">
                        <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                          {studentMode === 'register' ? 'Create Password' : 'New Password'}
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="At least 8 characters with letters & numbers"
                          className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                          Confirm Password
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter your password"
                          className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={studentBusy}
                        className="w-full py-3 rounded-xl text-[14px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
                      >
                        {studentBusy
                          ? 'Saving...'
                          : studentMode === 'register'
                            ? 'Create Account & Build Profile'
                            : 'Save New Password'}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

            {studentMode === 'signin' && (
              <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-[13px]">
                <span className="text-[var(--text-muted)]">
                  Approved: <span className="font-mono-tech">@srmist.edu.in</span> &amp;{' '}
                  <span className="font-mono-tech">@gmail.com</span>
                </span>
                <button
                  type="button"
                  onClick={() => resetStudentFlow('register')}
                  className="font-semibold text-[var(--accent-olive-strong)] hover:underline cursor-pointer"
                >
                  New User? Create Your Account
                </button>
              </div>
            )}
          </section>

          {/* OPTION B — MERIDIAN DEVELOPERS (PRIVATE QR ACCESS) */}
          <section
            aria-label="MERIDIAN Developers QR Authentication"
            className="lg:col-span-5 rounded-3xl p-6 sm:p-8 border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] flex flex-col justify-between gap-6 shadow-[var(--shadow-card)]"
          >
            <div className="space-y-5">
              <div className="border-b border-[var(--border-subtle)] pb-5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-[0.14em] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
                  Option B · Private Portal
                </span>
                <h2 className="mt-2 font-display text-[22px] font-semibold tracking-wide text-[var(--text-primary)]">
                  MERIDIAN DEVELOPERS
                </h2>
                <p className="text-[13.5px] text-[var(--text-secondary)] mt-0.5">
                  Authorized contributors only.
                </p>
              </div>

              {devError && (
                <StateBanner type="error" title="Developer Access Denied" message={devError} />
              )}

              {!devInspectInfo ? (
                <div className="space-y-4">
                  <div className="rounded-2xl p-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-[13px] font-semibold">
                        <QrCode className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                        <span>QR Invitation Scanner</span>
                      </div>
                      <span className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                        Single-Use Token
                      </span>
                    </div>

                    {cameraActive ? (
                      <div className="space-y-2">
                        <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
                          <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                          <canvas ref={canvasRef} className="hidden" />
                        </div>
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="w-full py-2 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface-muted)] text-[var(--text-primary)] cursor-pointer"
                        >
                          Stop Camera
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={startCameraScan}
                          className="py-2.5 px-3 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Camera className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                          Scan with Camera
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="py-2.5 px-3 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Upload className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                          Upload QR Image
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleUploadQrImage}
                          className="hidden"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                      Or Paste Opaque QR Invitation Token / URL
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={qrPayload}
                        onChange={(e) => setQrPayload(e.target.value)}
                        placeholder="Paste QR URL or opaque token..."
                        className="flex-1 px-3.5 py-2.5 rounded-xl text-[13px] font-mono-tech bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
                      />
                      <button
                        type="button"
                        disabled={devBusy || !qrPayload.trim()}
                        onClick={() => void handleInspectQr()}
                        className="px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                      >
                        {devBusy ? 'Checking...' : 'Validate QR'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleCompleteDevAuth} className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--accent-olive)]/40 space-y-2">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="font-mono-tech font-semibold text-[var(--accent-olive-strong)]">
                        {devInspectInfo.developerCode}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--status-success-bg)] text-[var(--status-success)] font-medium">
                        QR Token Verified
                      </span>
                    </div>
                    <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {devInspectInfo.designation}
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)]">
                      Team: {devInspectInfo.teamName} · Identity: {devInspectInfo.maskedEmail}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="dev-passcode"
                      className="block text-[12.5px] font-medium text-[var(--text-secondary)]"
                    >
                      Secondary Developer Verification Passcode
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="dev-passcode"
                        type="password"
                        required
                        autoFocus
                        value={devPasscode}
                        onChange={(e) => setDevPasscode(e.target.value)}
                        placeholder="Enter assigned developer passcode"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDevInspectInfo(null);
                        setDevPasscode('');
                        setDevError('');
                      }}
                      className="px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] cursor-pointer"
                    >
                      Reset
                    </button>
                    <button
                      type="submit"
                      disabled={devBusy || !devPasscode.trim()}
                      className="flex-1 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      {devBusy ? 'Authenticating...' : 'Authenticate Developer Session'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-muted)] leading-relaxed">
              Developer invitations contain short-lived, single-use opaque tokens and require secondary identity verification. All access attempts are logged.
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
