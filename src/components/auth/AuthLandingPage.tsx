import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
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
import { ApiError, meridianApi } from '../../services/api';
import { MeridianPreferences, QrInspectResponse, SessionContext } from '../../types/meridian';
import { MeridianLogo } from '../ui/MeridianLogo';
import { StateBanner } from '../ui/Primitives';
import { meridianAudio } from '../../audio/meridianAudio';

interface AuthLandingPageProps {
  preferences: MeridianPreferences;
  onUpdatePreferences: (patch: Partial<MeridianPreferences>) => void;
  onReplayLaunch: () => void;
  onAuthenticated: (ctx: SessionContext) => void;
  initialDevToken?: string;
  initialNotice?: string;
}

type StudentMode = 'signin' | 'register' | 'forgot';

const APPROVED_SRM_DOMAINS = new Set([
  'srmist.edu.in',
  'srmuniv.edu.in',
  'srmap.edu.in',
  'srmuniversity.ac.in',
  'ktr.srmist.edu.in',
]);

function validateEmailClient(raw: string, requireEligibleDomain: boolean): string | null {
  const email = raw.trim().toLowerCase();
  if (!email) {
    return 'Please enter your email address.';
  }
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) {
    return 'Please enter a valid email address.';
  }
  if (!requireEligibleDomain) return null;

  const domain = email.split('@')[1] || '';
  const isSrm =
    APPROVED_SRM_DOMAINS.has(domain) ||
    domain.endsWith('.srmist.edu.in') ||
    domain.endsWith('.srmap.edu.in');
  const isGmail = domain === 'gmail.com' || domain === 'googlemail.com';
  if (!isSrm && !isGmail) {
    return 'Use an approved SRM institutional email (@srmist.edu.in, @srmap.edu.in, @srmuniv.edu.in) or a Gmail address (@gmail.com).';
  }
  return null;
}

function validatePasswordClient(pw: string): string | null {
  if (pw.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) {
    return 'Password must include both letters and at least one number.';
  }
  return null;
}

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const AuthLandingPage: React.FC<AuthLandingPageProps> = ({
  preferences,
  onUpdatePreferences,
  onReplayLaunch,
  onAuthenticated,
  initialDevToken = '',
  initialNotice = '',
}) => {
  // Option A — Student / User state
  const [studentMode, setStudentMode] = useState<StudentMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [verificationId, setVerificationId] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpExpirySeconds, setOtpExpirySeconds] = useState(0);
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0);
  const [eligibilityHint, setEligibilityHint] = useState('');
  const [studentBusy, setStudentBusy] = useState(false);
  const [studentError, setStudentError] = useState(initialNotice);
  const [studentSuccess, setStudentSuccess] = useState('');
  const studentSubmitLockRef = useRef(false);

  // Option B — MERIDIAN DEVELOPERS QR state
  const [qrPayload, setQrPayload] = useState(initialDevToken);
  const [cameraActive, setCameraActive] = useState(false);
  const [devInspectInfo, setDevInspectInfo] = useState<QrInspectResponse | null>(null);
  const [devPasscode, setDevPasscode] = useState('');
  const [onboardMemberId, setOnboardMemberId] = useState('');
  const [onboardFullName, setOnboardFullName] = useState('');
  const [onboardEmail, setOnboardEmail] = useState('');
  const [onboardConfirmPasscode, setOnboardConfirmPasscode] = useState('');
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

  useEffect(() => {
    if (initialNotice) {
      setStudentError(initialNotice);
    }
  }, [initialNotice]);

  useEffect(() => {
    if (otpExpirySeconds <= 0 && resendCooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setOtpExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldownSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpExpirySeconds > 0, resendCooldownSeconds > 0]);

  useEffect(() => {
    if (otpSent && !otpVerified && otpExpirySeconds === 0 && verificationId) {
      setStudentSuccess('');
      setStudentError('Your verification code has expired. Please request a new code.');
    }
  }, [otpSent, otpVerified, otpExpirySeconds, verificationId]);

  const resetStudentFlow = (nextMode: StudentMode) => {
    setStudentMode(nextMode);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setOtpCode('');
    setVerificationId('');
    setOtpSent(false);
    setOtpVerified(false);
    setOtpExpirySeconds(0);
    setResendCooldownSeconds(0);
    setEligibilityHint('');
    setStudentError('');
    setStudentSuccess('');
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (studentSubmitLockRef.current) return;
    const emailErr = validateEmailClient(email, false);
    if (emailErr) {
      setStudentError(emailErr);
      return;
    }
    if (!password) {
      setStudentError('Please enter your password.');
      return;
    }

    studentSubmitLockRef.current = true;
    setStudentError('');
    setStudentSuccess('');
    setStudentBusy(true);
    try {
      const ctx = await meridianApi.login(email.trim().toLowerCase(), password);
      onAuthenticated(ctx);
    } catch (err) {
      setStudentError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to the authentication service. Please try again.'
      );
    } finally {
      studentSubmitLockRef.current = false;
      setStudentBusy(false);
    }
  };

  const handleRequestOtp = async () => {
    if (studentSubmitLockRef.current || resendCooldownSeconds > 0) return;
    const emailErr = validateEmailClient(email, true);
    if (emailErr) {
      setStudentError(emailErr);
      return;
    }

    studentSubmitLockRef.current = true;
    setStudentError('');
    setStudentSuccess('');
    setStudentBusy(true);
    try {
      const purpose = studentMode === 'forgot' ? 'reset_password' : 'register';
      const res = await meridianApi.requestOtp(email.trim().toLowerCase(), purpose);
      setVerificationId(res.verificationId);
      setOtpCode('');
      setOtpSent(true);
      setOtpVerified(false);
      setOtpExpirySeconds(res.expiresInSeconds || 600);
      setResendCooldownSeconds(res.resendCooldownSeconds || 60);
      setEligibilityHint(res.eligibilityLabel);
      setStudentSuccess(`Verification code sent to ${res.email}. Check your inbox.`);
    } catch (err) {
      if (err instanceof ApiError && err.retryAfterSeconds) {
        setResendCooldownSeconds(err.retryAfterSeconds);
      }
      setStudentError(
        err instanceof Error
          ? err.message
          : 'Unable to send the verification email. Please try again shortly.'
      );
    } finally {
      studentSubmitLockRef.current = false;
      setStudentBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (studentSubmitLockRef.current) return;
    if (otpExpirySeconds <= 0) {
      setStudentError('Your verification code has expired. Please request a new code.');
      return;
    }
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setStudentError('Please enter the 6-digit verification code.');
      return;
    }

    studentSubmitLockRef.current = true;
    setStudentError('');
    setStudentSuccess('');
    setStudentBusy(true);
    try {
      const purpose = studentMode === 'forgot' ? 'reset_password' : 'register';
      await meridianApi.verifyOtp(email.trim().toLowerCase(), verificationId, otpCode.trim(), purpose);
      setOtpVerified(true);
      setStudentSuccess(
        studentMode === 'forgot'
          ? 'Email verified. Set your new password below.'
          : 'Email verified. Create your password to complete registration.'
      );
    } catch (err) {
      setStudentError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      studentSubmitLockRef.current = false;
      setStudentBusy(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (studentSubmitLockRef.current) return;
    const pwErr = validatePasswordClient(password);
    if (pwErr) {
      setStudentError(pwErr);
      return;
    }
    if (password !== confirmPassword) {
      setStudentError('Passwords do not match.');
      return;
    }

    studentSubmitLockRef.current = true;
    setStudentError('');
    setStudentBusy(true);
    try {
      const ctx = await meridianApi.register(email.trim().toLowerCase(), password, verificationId);
      onAuthenticated(ctx);
    } catch (err) {
      setStudentError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      studentSubmitLockRef.current = false;
      setStudentBusy(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (studentSubmitLockRef.current) return;
    const pwErr = validatePasswordClient(password);
    if (pwErr) {
      setStudentError(pwErr);
      return;
    }
    if (password !== confirmPassword) {
      setStudentError('Passwords do not match.');
      return;
    }

    studentSubmitLockRef.current = true;
    setStudentError('');
    setStudentBusy(true);
    try {
      await meridianApi.resetPassword(email.trim().toLowerCase(), verificationId, password);
      resetStudentFlow('signin');
      setStudentSuccess('Password updated securely. You may now sign in with your new password.');
    } catch (err) {
      setStudentError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      studentSubmitLockRef.current = false;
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

  const handleClaimOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setDevError('');
    const pwErr = validatePasswordClient(devPasscode);
    if (pwErr) {
      setDevError(pwErr);
      return;
    }
    if (devPasscode !== onboardConfirmPasscode) {
      setDevError('Access passcodes do not match.');
      return;
    }
    setDevBusy(true);
    try {
      const ctx = await meridianApi.claimDeveloperOnboardingQr({
        qrPayload,
        memberId: onboardMemberId.trim().toUpperCase(),
        fullName: onboardFullName.trim(),
        email: onboardEmail.trim().toLowerCase(),
        passcode: devPasscode,
      });
      onAuthenticated(ctx);
    } catch (err) {
      setDevError(err instanceof Error ? err.message : 'Member onboarding verification failed.');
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
    <div className="min-h-screen bg-transparent text-[var(--text-primary)] flex flex-col relative overflow-x-hidden">
      {/* Top Gateway Header */}
      <header className="relative z-10 h-16 px-5 sm:px-10 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/82 backdrop-blur-md flex items-center justify-between">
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
      <main className="relative z-10 flex-1 px-4 sm:px-8 py-8 sm:py-12 max-w-[1220px] w-full mx-auto flex flex-col justify-center gap-8">
        <div className="max-w-2xl space-y-2 animate-fade-up">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#BFD4F7]">
            Authenticated Access Portal
          </div>
          <h1 className="font-display text-[28px] sm:text-[36px] font-semibold leading-tight text-[#F4F7FF] drop-shadow-sm">
            Sign in to your personal MERIDIAN workspace.
          </h1>
          <p className="text-[14.5px] text-[#C3D3EE] leading-relaxed">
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
                        disabled={studentBusy}
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@srmist.edu.in or name@gmail.com"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] disabled:opacity-70 focus:outline-none focus:border-[var(--accent-olive)]"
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
                        disabled={studentBusy}
                        onClick={() => resetStudentFlow('forgot')}
                        className="text-[12px] font-medium text-[var(--accent-olive-strong)] hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="student-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        disabled={studentBusy}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] disabled:opacity-70 focus:outline-none focus:border-[var(--accent-olive)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={studentBusy}
                    className="w-full py-3 rounded-xl text-[14px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-60 transition-opacity inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {studentBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{studentBusy ? 'Signing In...' : 'Sign In'}</span>
                  </button>
                </form>
              )}

              {/* REGISTER OR FORGOT PASSWORD FLOW */}
              {studentMode !== 'signin' && (
                <div className="space-y-4">
                  {/* Step 1: Email + Send OTP */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="student-otp-email"
                      className="block text-[12.5px] font-medium text-[var(--text-secondary)]"
                    >
                      Gmail / SRM Institutional Email
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="student-otp-email"
                          type="email"
                          required
                          disabled={otpVerified || studentBusy}
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="student@srmist.edu.in or user@gmail.com"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] disabled:opacity-70 focus:outline-none focus:border-[var(--accent-olive)]"
                        />
                      </div>
                      {!otpVerified && (
                        <button
                          type="button"
                          disabled={studentBusy || !email.trim() || resendCooldownSeconds > 0}
                          onClick={handleRequestOtp}
                          className="px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                        >
                          {studentBusy && !otpSent && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>
                            {resendCooldownSeconds > 0
                              ? `Resend in ${resendCooldownSeconds}s`
                              : otpSent
                                ? 'Resend OTP'
                                : 'Send Verification OTP'}
                          </span>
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
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="student-otp-code"
                          className="block text-[12.5px] font-medium text-[var(--text-secondary)]"
                        >
                          6-Digit Verification Code
                        </label>
                        <span
                          className={`text-[11.5px] font-mono-tech ${
                            otpExpirySeconds > 0
                              ? 'text-[var(--text-muted)]'
                              : 'text-[var(--status-error)] font-medium'
                          }`}
                        >
                          {otpExpirySeconds > 0
                            ? `Expires in ${formatCountdown(otpExpirySeconds)}`
                            : 'Code expired'}
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          id="student-otp-code"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          disabled={studentBusy}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                          placeholder="Enter 6-digit OTP"
                          className="flex-1 px-4 py-2.5 rounded-xl text-[14px] font-mono-tech tracking-[0.2em] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] disabled:opacity-70 focus:outline-none focus:border-[var(--accent-olive)]"
                        />
                        <button
                          type="button"
                          disabled={studentBusy || otpCode.length !== 6 || otpExpirySeconds <= 0}
                          onClick={handleVerifyOtp}
                          className="px-5 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--accent-olive)] text-[#FCFBF8] hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                        >
                          {studentBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>{studentBusy ? 'Verifying...' : 'Verify OTP'}</span>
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
                        <label
                          htmlFor="student-new-password"
                          className="block text-[12.5px] font-medium text-[var(--text-secondary)]"
                        >
                          {studentMode === 'register' ? 'Create Password' : 'New Password'}
                        </label>
                        <div className="relative">
                          <input
                            id="student-new-password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            disabled={studentBusy}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="At least 8 characters with letters & numbers"
                            className="w-full pl-4 pr-10 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] disabled:opacity-70 focus:outline-none focus:border-[var(--accent-olive)]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="student-confirm-password"
                          className="block text-[12.5px] font-medium text-[var(--text-secondary)]"
                        >
                          Confirm Password
                        </label>
                        <input
                          id="student-confirm-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          disabled={studentBusy}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter your password"
                          className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] disabled:opacity-70 focus:outline-none focus:border-[var(--accent-olive)]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={studentBusy}
                        className="w-full py-3 rounded-xl text-[14px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {studentBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>
                          {studentBusy
                            ? 'Saving...'
                            : studentMode === 'register'
                              ? 'Create Account & Build Profile'
                              : 'Save New Password'}
                        </span>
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
                        QR + Passcode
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
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        disabled={devBusy}
                        value={qrPayload}
                        onChange={(e) => setQrPayload(e.target.value)}
                        placeholder="Paste QR URL or opaque token..."
                        className="flex-1 px-3.5 py-2.5 rounded-xl text-[13px] font-mono-tech bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] disabled:opacity-70 focus:outline-none focus:border-[var(--accent-olive)]"
                      />
                      <button
                        type="button"
                        disabled={devBusy || !qrPayload.trim()}
                        onClick={() => void handleInspectQr()}
                        className="px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                      >
                        {devBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>{devBusy ? 'Checking...' : 'Validate QR'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : devInspectInfo.mode === 'onboarding' ? (
                <form onSubmit={handleClaimOnboarding} className="space-y-3.5">
                  <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--accent-olive)]/40 space-y-1.5">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="font-mono-tech font-semibold text-[var(--accent-olive-strong)]">
                        {devInspectInfo.maskedMemberId}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--status-success-bg)] text-[var(--status-success)] font-medium">
                        Onboarding Token Verified
                      </span>
                    </div>
                    <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                      {devInspectInfo.designation} · {devInspectInfo.department}
                    </div>
                    <div className="text-[12px] text-[var(--text-muted)]">
                      Domain: {devInspectInfo.responsibleDomain} · Session: {devInspectInfo.sessionYear}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-muted)]">
                      Assigned Identity Hint: <span className="font-mono-tech">{devInspectInfo.maskedName}</span>
                      {devInspectInfo.maskedEmail ? ` · ${devInspectInfo.maskedEmail}` : ''}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="onboard-member-id" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Verify Member ID
                      </label>
                      <input
                        id="onboard-member-id"
                        type="text"
                        required
                        autoFocus
                        value={onboardMemberId}
                        onChange={(e) => setOnboardMemberId(e.target.value)}
                        placeholder="e.g. MER-FOUNDER-001"
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] font-mono-tech bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="onboard-full-name" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Verify Full Name
                      </label>
                      <input
                        id="onboard-full-name"
                        type="text"
                        required
                        value={onboardFullName}
                        onChange={(e) => setOnboardFullName(e.target.value)}
                        placeholder="Enter your full name"
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="onboard-email" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                      {devInspectInfo.hasAssignedEmail ? 'Confirm Assigned Email' : 'Your Official / Institutional Email'}
                    </label>
                    <input
                      id="onboard-email"
                      type="email"
                      required
                      value={onboardEmail}
                      onChange={(e) => setOnboardEmail(e.target.value)}
                      placeholder={devInspectInfo.maskedEmail || 'name@srmist.edu.in or name@meridian.dev'}
                      className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="onboard-passcode" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Set Access Passcode
                      </label>
                      <input
                        id="onboard-passcode"
                        type="password"
                        required
                        minLength={8}
                        value={devPasscode}
                        onChange={(e) => setDevPasscode(e.target.value)}
                        placeholder="Min 8 chars (letters + number)"
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="onboard-confirm-passcode" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Confirm Passcode
                      </label>
                      <input
                        id="onboard-confirm-passcode"
                        type="password"
                        required
                        minLength={8}
                        value={onboardConfirmPasscode}
                        onChange={(e) => setOnboardConfirmPasscode(e.target.value)}
                        placeholder="Re-enter passcode"
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDevInspectInfo(null);
                        setDevPasscode('');
                        setOnboardConfirmPasscode('');
                        setOnboardMemberId('');
                        setOnboardFullName('');
                        setOnboardEmail('');
                        setDevError('');
                      }}
                      className="px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] cursor-pointer"
                    >
                      Reset
                    </button>
                    <button
                      type="submit"
                      disabled={devBusy || !onboardMemberId.trim() || !onboardFullName.trim() || !onboardEmail.trim() || !devPasscode.trim()}
                      className="flex-1 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {devBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{devBusy ? 'Claiming Profile...' : 'Verify Identity & Claim Profile'}</span>
                    </button>
                  </div>
                </form>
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
                      className="flex-1 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {devBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{devBusy ? 'Authenticating...' : 'Authenticate Developer Session'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-muted)] leading-relaxed">
              Developer QR login uses cryptographically random opaque tokens paired with secondary identity verification on every login. Onboarding QR invitations for unclaimed profiles remain single-use. All access attempts are logged.
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
