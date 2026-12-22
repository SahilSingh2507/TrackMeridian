import React, { useState } from 'react';
import {
  Compass,
  Radar,
  BookOpen,
  Target,
  Mic,
  Cpu,
  Briefcase,
  Award,
  Users,
  Terminal,
  LayoutGrid,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Play,
  Menu,
  X,
  SlidersHorizontal,
  LogOut,
  Settings,
  User,
} from 'lucide-react';
import { ModuleId, MeridianPreferences, SessionContext } from '../../types/meridian';
import { MeridianLogo } from '../ui/MeridianLogo';
import { AmbientSpaceCanvas, SpaceAmbienceMode } from '../ui/AmbientSpaceCanvas';
import { meridianAudio, WELCOME_PHRASE } from '../../audio/meridianAudio';

function getSpaceModeForModule(moduleId: ModuleId): SpaceAmbienceMode {
  switch (moduleId) {
    case 'roadmap':
      return 'roadmap';
    case 'skills':
      return 'skills';
    case 'practice':
      return 'practice';
    case 'developers':
      return 'developer';
    default:
      return 'dashboard';
  }
}

export interface NavItem {
  id: ModuleId;
  label: string;
  shortDesc: string;
  group: 'Foundation' | 'Studio & Proof' | 'Network & Build';
  icon: React.ComponentType<{ className?: string }>;
  roles?: ('student' | 'developer' | 'admin')[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'home',
    label: 'Overview',
    shortDesc: 'Workspace directory',
    group: 'Foundation',
    icon: LayoutGrid,
  },
  {
    id: 'roadmap',
    label: 'Career Roadmap',
    shortDesc: 'Personalized trajectory & milestones',
    group: 'Foundation',
    icon: Compass,
  },
  {
    id: 'skills',
    label: 'Skill Intelligence',
    shortDesc: 'Proficiency radar & gaps',
    group: 'Foundation',
    icon: Radar,
  },
  {
    id: 'learning',
    label: 'Learning Resource Hub',
    shortDesc: 'Credible courses & reading',
    group: 'Foundation',
    icon: BookOpen,
  },
  {
    id: 'practice',
    label: 'Practice Arena',
    shortDesc: 'Timed drills & analytics',
    group: 'Studio & Proof',
    icon: Target,
  },
  {
    id: 'interview',
    label: 'AI Interview Studio',
    shortDesc: 'Executive mock rooms',
    group: 'Studio & Proof',
    icon: Mic,
  },
  {
    id: 'projects',
    label: 'Project Intelligence Lab',
    shortDesc: 'Repositories & architecture',
    group: 'Studio & Proof',
    icon: Cpu,
  },
  {
    id: 'placements',
    label: 'Internship & Placement Hub',
    shortDesc: 'Roles & application pipeline',
    group: 'Studio & Proof',
    icon: Briefcase,
  },
  {
    id: 'passport',
    label: 'Career Passport',
    shortDesc: 'Verified identity & dossier',
    group: 'Network & Build',
    icon: Award,
  },
  {
    id: 'connect',
    label: 'MERIDIAN CONNECT',
    shortDesc: 'Mentors & intentional outreach',
    group: 'Network & Build',
    icon: Users,
  },
  {
    id: 'developers',
    label: 'MERIDIAN DEVELOPERS',
    shortDesc: 'Private team & QR portal',
    group: 'Network & Build',
    icon: Terminal,
    roles: ['developer', 'admin'],
  },
];

interface AppShellProps {
  session: SessionContext;
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  preferences: MeridianPreferences;
  onUpdatePreferences: (patch: Partial<MeridianPreferences>) => void;
  onReplayLaunch: () => void;
  onEditProfile: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  session,
  activeModule,
  onSelectModule,
  preferences,
  onUpdatePreferences,
  onReplayLaunch,
  onEditProfile,
  onLogout,
  children,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);

  const userRole = session.user?.role || 'student';
  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(userRole)
  );
  const currentNav = visibleNavItems.find((item) => item.id === activeModule) ?? visibleNavItems[0];
  const groups: NavItem['group'][] = ['Foundation', 'Studio & Proof', 'Network & Build'];

  const displayName =
    session.developerProfile?.fullName ||
    session.profile?.fullName ||
    session.user?.email?.split('@')[0] ||
    'MERIDIAN User';

  const avatarUrl =
    session.developerProfile?.avatarUrl || session.profile?.avatarUrl || '';

  const subtitleText =
    userRole === 'developer' || userRole === 'admin'
      ? `${session.developerProfile?.developerCode || 'DEV'} · ${session.developerProfile?.designation || 'Core Team'}`
      : [session.academic?.degree, session.academic?.currentYear].filter(Boolean).join(' · ') ||
        session.user?.email ||
        'Student Account';

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'M';

  const handleToggleAudio = async () => {
    const next = !preferences.audioEnabled;
    if (next) {
      await meridianAudio.unlock();
      onUpdatePreferences({ audioEnabled: true });
      meridianAudio.playSubtleTap(true);
    } else {
      meridianAudio.stopAll();
      onUpdatePreferences({ audioEnabled: false });
    }
  };

  const handlePreviewVoice = async () => {
    await meridianAudio.unlock();
    onUpdatePreferences({ audioEnabled: true });
    meridianAudio.playSignatureAndVoice(true);
  };

  const voiceStatus = meridianAudio.getVoiceStatus();

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 pt-6 pb-5 flex items-center justify-between border-b border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => {
            onSelectModule(userRole === 'developer' || userRole === 'admin' ? 'developers' : 'home');
            setMobileNavOpen(false);
          }}
          className="cursor-pointer text-left"
        >
          <MeridianLogo size="sm" />
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="MERIDIAN Workspaces">
        {groups.map((group) => {
          const groupItems = visibleNavItems.filter((item) => item.group === group);
          if (!groupItems.length) return null;
          return (
            <div key={group} className="space-y-1">
              <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                {group}
              </div>
              {groupItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === activeModule;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      meridianAudio.playSubtleTap(preferences.audioEnabled);
                      onSelectModule(item.id);
                      setMobileNavOpen(false);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] shadow-xs font-medium'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] border border-transparent'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[var(--accent-olive-strong)]' : 'text-[var(--text-muted)]'
                      }`}
                    />
                    <span className="text-[13.5px] truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Authenticated Bottom Profile Card */}
      <div className="p-4 border-t border-[var(--border-subtle)] space-y-2">
        <button
          type="button"
          onClick={() => {
            onSelectModule(userRole === 'developer' || userRole === 'admin' ? 'developers' : 'passport');
            setMobileNavOpen(false);
          }}
          className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors text-left cursor-pointer"
        >
          <div className="w-9 h-9 rounded-full overflow-hidden bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] font-display font-semibold text-[13px] flex items-center justify-center shrink-0">
            {avatarUrl ? (
              <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
            ) : initials ? (
              initials
            ) : (
              <User className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
              {displayName}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] truncate">
              {subtitleText}
            </div>
          </div>
        </button>

        <div className="flex gap-2">
          {userRole === 'student' && (
            <button
              type="button"
              onClick={() => {
                onEditProfile();
                setMobileNavOpen(false);
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              Profile
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--status-error)] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <aside className="hidden lg:block w-[264px] shrink-0 bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-black/30" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-50 w-[280px] max-w-[85vw] bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] h-full">
            {SidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col relative">
        <AmbientSpaceCanvas
          mode={getSpaceModeForModule(activeModule)}
          theme={preferences.theme}
          reducedMotion={preferences.reducedMotionOverride}
          className="fixed inset-0 z-0"
        />
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[var(--text-muted)]">
                <span>MERIDIAN</span>
                <span>/</span>
                <span>{currentNav.group}</span>
              </div>
              <h1 className="font-display text-[17px] sm:text-[18px] font-semibold text-[var(--text-primary)] truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={onReplayLaunch}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
              title="Replay MERIDIAN Launch Sequence"
            >
              <Play className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
              <span>Launch</span>
            </button>

            <button
              type="button"
              onClick={() => setAudioMenuOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium border transition-colors cursor-pointer ${
                preferences.audioEnabled
                  ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)]/40 text-[var(--accent-olive-strong)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              aria-expanded={audioMenuOpen}
              aria-label="Audio and motion settings"
            >
              {preferences.audioEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              <span className="hidden md:inline">
                {preferences.audioEnabled ? 'Audio On' : 'Audio Off'}
              </span>
              <SlidersHorizontal className="w-3 h-3 opacity-70" />
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdatePreferences({
                  theme: preferences.theme === 'light' ? 'dark' : 'light',
                })
              }
              className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
              aria-label={`Switch to ${preferences.theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {preferences.theme === 'light' ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4" />
              )}
            </button>

            {audioMenuOpen && (
              <div className="absolute right-0 top-12 w-80 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-elevated)] p-4 z-50 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-[14px] font-semibold text-[var(--text-primary)]">
                      Audio &amp; Launch Experience
                    </h3>
                    <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
                      Welcome voice is optional and disabled by default.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAudioMenuOpen(false)}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    aria-label="Close settings"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-[var(--bg-surface-muted)] space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[13px] font-medium text-[var(--text-primary)]">
                        Welcome Voice &amp; Chime
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)] italic">
                        “{WELCOME_PHRASE}”
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleAudio}
                      className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                        preferences.audioEnabled
                          ? 'bg-[var(--accent-olive)] text-[#FCFBF8]'
                          : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {preferences.audioEnabled ? 'Enabled' : 'Off'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handlePreviewVoice}
                    className="w-full py-2 px-3 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-primary)] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
                    Preview Welcome Voice
                  </button>

                  {!voiceStatus.studioRecordingReady && !voiceStatus.indianFemaleDeviceVoice && (
                    <p className="text-[11px] leading-snug text-[var(--status-warning)]">
                      Indian female studio recording not yet placed at{' '}
                      <span className="font-mono-tech">{voiceStatus.missingAssetPath}</span>.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-1 border-t border-[var(--border-subtle)]">
                  <div>
                    <div className="text-[13px] font-medium text-[var(--text-primary)]">
                      Reduced Motion
                    </div>
                    <div className="text-[11.5px] text-[var(--text-muted)]">
                      Simplified launch &amp; transitions
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePreferences({
                        reducedMotionOverride: !preferences.reducedMotionOverride,
                      })
                    }
                    className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                      preferences.reducedMotionOverride
                        ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                        : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {preferences.reducedMotionOverride ? 'On' : 'Auto'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAudioMenuOpen(false);
                    onReplayLaunch();
                  }}
                  className="w-full py-2 rounded-xl text-[12.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Play className="w-3.5 h-3.5" />
                  Replay Cinematic Launch
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="relative z-10 flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1380px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
