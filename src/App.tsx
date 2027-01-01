import React, { useCallback, useEffect, useState } from 'react';
import { LaunchSequence } from './components/launch/LaunchSequence';
import { AuthLandingPage } from './components/auth/AuthLandingPage';
import { ProfileSetupPage } from './components/auth/ProfileSetupPage';
import { AppShell } from './components/layout/AppShell';
import { HomeOverview } from './components/modules/HomeOverview';
import { CareerRoadmapDashboard } from './components/modules/CareerRoadmapDashboard';
import { SkillIntelligenceDashboard } from './components/modules/SkillIntelligenceDashboard';
import { LearningHubDashboard } from './components/modules/LearningHubDashboard';
import { PracticeArenaDashboard } from './components/modules/PracticeArenaDashboard';
import { AIInterviewStudioDashboard } from './components/modules/AIInterviewStudioDashboard';
import { ProjectIntelligenceDashboard } from './components/modules/ProjectIntelligenceDashboard';
import { PlacementHubDashboard } from './components/modules/PlacementHubDashboard';
import { CareerPassportDashboard } from './components/modules/CareerPassportDashboard';
import { MeridianConnectDashboard } from './components/modules/MeridianConnectDashboard';
import { MeridianDevelopersDashboard } from './components/modules/MeridianDevelopersDashboard';
import { ModuleSkeleton } from './components/ui/Primitives';
import { StarryNightCanvas } from './components/ui/StarryNightCanvas';
import { CursorAmbientOrb } from './components/ui/CursorAmbientOrb';
import { meridianApi } from './services/api';
import {
  CareerCategory,
  CareerSpecialization,
  MeridianPreferences,
  ModuleId,
  SessionContext,
} from './types/meridian';

const STORAGE_KEY = 'meridian_preferences_v1';

const DEFAULT_PREFERENCES: MeridianPreferences = {
  theme: 'light',
  audioEnabled: false,
  reducedMotionOverride: false,
};

function loadPreferences(): MeridianPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<MeridianPreferences>;
    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      audioEnabled: Boolean(parsed.audioEnabled),
      reducedMotionOverride: Boolean(parsed.reducedMotionOverride),
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function getInitialDevToken(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('devToken') || params.get('onboardToken') || params.get('token') || '';
  } catch {
    return '';
  }
}

export const App: React.FC = () => {
  const [preferences, setPreferences] = useState<MeridianPreferences>(loadPreferences);
  const [showLaunch, setShowLaunch] = useState<boolean>(true);
  const [launchKey, setLaunchKey] = useState<number>(0);

  const [sessionLoaded, setSessionLoaded] = useState<boolean>(false);
  const [session, setSession] = useState<SessionContext>({ authenticated: false });
  const [preloadedTaxonomy, setPreloadedTaxonomy] = useState<{
    categories: CareerCategory[];
    specializations: CareerSpecialization[];
  }>({ categories: [], specializations: [] });

  const [editingProfile, setEditingProfile] = useState<boolean>(false);
  const [activeModule, setActiveModule] = useState<ModuleId>('home');
  const [selectedIndustryRoleId, setSelectedIndustryRoleId] = useState<string>('');
  const [initialDevToken, setInitialDevToken] = useState<string>(getInitialDevToken);
  const [authNotice, setAuthNotice] = useState<string>('');

  // Background preload session & career taxonomy during launch animation
  useEffect(() => {
    let mounted = true;
    Promise.all([
      meridianApi.getSession().catch(() => ({ authenticated: false } as SessionContext & { sessionExpired?: boolean })),
      meridianApi
        .getCareerTaxonomy('')
        .catch(() => ({ categories: [], specializations: [], matches: [] })),
    ]).then(([sess, tax]) => {
      if (!mounted) return;
      setSession(sess);
      if (!sess.authenticated && sess.sessionExpired) {
        setAuthNotice('Your session has expired. Please sign in again.');
      }
      if (sess.authenticated && sess.preferences) {
        setPreferences(sess.preferences);
      }
      if (sess.authenticated && (sess.user?.role === 'developer' || sess.user?.role === 'admin')) {
        setActiveModule('developers');
      }
      setPreloadedTaxonomy({
        categories: tax.categories,
        specializations: tax.specializations,
      });
      setSessionLoaded(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onSessionExpired = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string }>).detail;
      setSession({ authenticated: false });
      setEditingProfile(false);
      setActiveModule('home');
      setAuthNotice(detail?.message || 'Your session has expired. Please sign in again.');
    };
    window.addEventListener('meridian:session-expired', onSessionExpired);
    return () => window.removeEventListener('meridian:session-expired', onSessionExpired);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', preferences.theme);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Storage unavailable
    }
  }, [preferences]);

  const updatePreferences = useCallback(
    (patch: Partial<MeridianPreferences>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        if (session.authenticated) {
          void meridianApi.savePreferences(next).catch(() => {});
        }
        return next;
      });
    },
    [session.authenticated]
  );

  const handleAuthenticated = useCallback((ctx: SessionContext) => {
    setAuthNotice('');
    setSession(ctx);
    if (ctx.preferences) {
      setPreferences(ctx.preferences);
    }
    setEditingProfile(false);
    if (ctx.user?.role === 'developer' || ctx.user?.role === 'admin') {
      setActiveModule('developers');
    } else {
      setActiveModule('home');
    }
    // Clean URL devToken param if present
    setInitialDevToken('');
    if (
      window.location.search.includes('devToken=') ||
      window.location.search.includes('onboardToken=')
    ) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await meridianApi.logout();
    } catch {
      // ignore
    }
    setSession({ authenticated: false });
    setEditingProfile(false);
    setActiveModule('home');
  }, []);

  const handleSelectModule = useCallback(
    (nextModule: ModuleId) => {
      const role = session.user?.role || 'student';
      if (nextModule === 'developers' && role !== 'developer' && role !== 'admin') {
        return;
      }
      if (nextModule === activeModule) return;
      setActiveModule(nextModule);
      if (!preferences.reducedMotionOverride) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0 });
      }
    },
    [activeModule, preferences.reducedMotionOverride, session.user?.role]
  );

  const handleReplayLaunch = useCallback(() => {
    setLaunchKey((k) => k + 1);
    setShowLaunch(true);
  }, []);

  const renderActiveModule = () => {
    switch (activeModule) {
      case 'home':
        return (
          <HomeOverview
            session={session}
            onSelectModule={handleSelectModule}
            onReplayLaunch={handleReplayLaunch}
          />
        );
      case 'roadmap':
        return (
          <CareerRoadmapDashboard
            session={session}
            preloadedTaxonomy={preloadedTaxonomy}
            selectedRoleId={selectedIndustryRoleId}
            onSelectRoleId={setSelectedIndustryRoleId}
          />
        );
      case 'skills':
        return <SkillIntelligenceDashboard />;
      case 'learning':
        return (
          <LearningHubDashboard
            session={session}
            selectedRoleId={selectedIndustryRoleId}
            onSelectRoleId={setSelectedIndustryRoleId}
          />
        );
      case 'practice':
        return <PracticeArenaDashboard />;
      case 'interview':
        return (
          <AIInterviewStudioDashboard
            candidateName={
              session.profile?.fullName ||
              session.developerProfile?.fullName ||
              session.user?.email?.split('@')[0] ||
              'Candidate'
            }
          />
        );
      case 'projects':
        return <ProjectIntelligenceDashboard />;
      case 'placements':
        return <PlacementHubDashboard />;
      case 'passport':
        return (
          <CareerPassportDashboard
            session={session}
            onEditProfile={() => setEditingProfile(true)}
          />
        );
      case 'connect':
        return (
          <MeridianConnectDashboard
            onSelectModule={(mod, roleId) => {
              if (roleId) setSelectedIndustryRoleId(roleId);
              handleSelectModule(mod);
            }}
          />
        );
      case 'developers':
        return <MeridianDevelopersDashboard session={session} />;
      default:
        return (
          <HomeOverview
            session={session}
            onSelectModule={handleSelectModule}
            onReplayLaunch={handleReplayLaunch}
          />
        );
    }
  };

  const isDeveloperOrAdmin =
    session.user?.role === 'developer' || session.user?.role === 'admin';
  const needsProfileSetup =
    session.authenticated &&
    !isDeveloperOrAdmin &&
    !session.profile?.profileCompleted;
  const isPracticeArenaActive =
    !showLaunch &&
    sessionLoaded &&
    session.authenticated &&
    !needsProfileSetup &&
    !editingProfile &&
    activeModule === 'practice';

  return (
    <div
      data-module={isPracticeArenaActive ? 'practice' : activeModule}
      className="relative min-h-screen"
    >
      {isPracticeArenaActive ? (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-0 pointer-events-none select-none practice-arena-backdrop transition-colors duration-300"
        />
      ) : (
        <StarryNightCanvas reducedMotion={preferences.reducedMotionOverride} />
      )}
      <CursorAmbientOrb
        theme={preferences.theme}
        reducedMotion={preferences.reducedMotionOverride}
      />
      <div className="relative z-10 min-h-screen">
        {showLaunch && (
          <LaunchSequence
            key={launchKey}
            audioEnabled={preferences.audioEnabled}
            onToggleAudio={(enabled) => updatePreferences({ audioEnabled: enabled })}
            reducedMotionOverride={preferences.reducedMotionOverride}
            onComplete={() => setShowLaunch(false)}
          />
        )}

        {!showLaunch && !sessionLoaded && (
          <div className="min-h-screen bg-transparent p-8 max-w-5xl mx-auto">
            <ModuleSkeleton />
          </div>
        )}

        {!showLaunch && sessionLoaded && !session.authenticated && (
          <AuthLandingPage
            preferences={preferences}
            onUpdatePreferences={updatePreferences}
            onReplayLaunch={handleReplayLaunch}
            onAuthenticated={handleAuthenticated}
            initialDevToken={initialDevToken}
            initialNotice={authNotice}
          />
        )}

        {!showLaunch &&
          sessionLoaded &&
          session.authenticated &&
          (needsProfileSetup || editingProfile) && (
            <ProfileSetupPage
              session={session}
              isEditingExisting={editingProfile && !needsProfileSetup}
              onSaved={(updated, goToDashboard) => {
                setSession(updated);
                if (goToDashboard) setEditingProfile(false);
              }}
              onCancelEdit={() => setEditingProfile(false)}
              onLogout={() => void handleLogout()}
            />
          )}

        {!showLaunch &&
          sessionLoaded &&
          session.authenticated &&
          !needsProfileSetup &&
          !editingProfile && (
            <AppShell
              session={session}
              activeModule={activeModule}
              onSelectModule={handleSelectModule}
              preferences={preferences}
              onUpdatePreferences={updatePreferences}
              onReplayLaunch={handleReplayLaunch}
              onEditProfile={() => setEditingProfile(true)}
              onLogout={() => void handleLogout()}
            >
              {initialDevToken && (
                <div className="mb-5 rounded-2xl border border-[var(--accent-olive)]/40 bg-[var(--accent-olive-soft)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-[13px] text-[var(--text-primary)]">
                    <strong>QR Onboarding / Developer Token Detected:</strong> Sign out of the current session to inspect and claim this QR invitation.
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="px-3.5 py-1.5 rounded-xl text-[12.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                    >
                      Open QR Onboarding
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInitialDevToken('');
                        window.history.replaceState({}, '', window.location.pathname);
                      }}
                      className="px-3 py-1.5 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
              <div key={activeModule} className={preferences.reducedMotionOverride ? '' : 'm-module-enter'}>
                {renderActiveModule()}
              </div>
            </AppShell>
          )}
      </div>
    </div>
  );
};

export default App;
