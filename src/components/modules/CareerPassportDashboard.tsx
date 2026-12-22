import React, { useEffect, useState } from 'react';
import { Award, Check, Copy, Eye, ShieldCheck, User } from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  CareerRoadmap,
  EngineeringProject,
  SessionContext,
  SkillMetric,
} from '../../types/meridian';
import { MeridianLogo } from '../ui/MeridianLogo';
import { FeatureVisualMotion } from '../ui/FeatureVisualMotion';
import { ModuleSkeleton, StateBanner, SubNavTabs } from '../ui/Primitives';

interface CareerPassportDashboardProps {
  session: SessionContext;
  onEditProfile: () => void;
}

export const CareerPassportDashboard: React.FC<CareerPassportDashboardProps> = ({
  session,
  onEditProfile,
}) => {
  const [loading, setLoading] = useState(true);
  const [skills, setSkills] = useState<SkillMetric[]>([]);
  const [projects, setProjects] = useState<EngineeringProject[]>([]);
  const [roadmaps, setRoadmaps] = useState<CareerRoadmap[]>([]);
  const [activeTab, setActiveTab] = useState<'dossier' | 'credentials' | 'share'>('dossier');
  const [presentationMode, setPresentationMode] = useState<'editorial' | 'recruiter'>('editorial');
  const [showAvailability, setShowAvailability] = useState(
    session.profile?.visibilitySettings?.showAvailability ?? true
  );
  const [showScores, setShowScores] = useState(
    session.profile?.visibilitySettings?.showScores ?? true
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      meridianApi.getSkills(),
      meridianApi.getProjects(),
      meridianApi.getRoadmaps(),
    ])
      .then(([sk, pr, rm]) => {
        if (!mounted) return;
        setSkills(sk.skills);
        setProjects(pr.projects);
        setRoadmaps(rm.roadmaps);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const profile = session.profile;
  const academic = session.academic;
  const fullName = profile?.fullName || session.user?.email || 'MERIDIAN Member';
  const passportSlug = profile?.passportSlug || 'meridian.app/passport';
  const featuredProjects = projects.filter((p) => p.featuredInPassport);

  const completedRoadmaps = roadmaps.filter((r) => r.completedCount > 0);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://${passportSlug}`);
    } catch {
      // Clipboard fallback
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  if (loading) return <ModuleSkeleton />;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <SubNavTabs
          tabs={[
            { id: 'dossier', label: 'Public Dossier' },
            { id: 'credentials', label: 'Verified Progress' },
            { id: 'share', label: 'Visibility & Share' },
          ]}
          activeTab={activeTab}
          onChange={(id) => setActiveTab(id as typeof activeTab)}
        />

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl p-1 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setPresentationMode('editorial')}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-medium cursor-pointer ${
                presentationMode === 'editorial'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              Editorial View
            </button>
            <button
              type="button"
              onClick={() => setPresentationMode('recruiter')}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-medium cursor-pointer ${
                presentationMode === 'recruiter'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              Recruiter Brief
            </button>
          </div>
          <button
            type="button"
            onClick={onEditProfile}
            className="px-3.5 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] cursor-pointer"
          >
            Edit Profile
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Link Copied' : 'Copy Passport URL'}
          </button>
        </div>
      </div>

      {copied && (
        <StateBanner
          type="success"
          title="Passport link copied to clipboard"
          message={`https://${passportSlug} is ready to share.`}
        />
      )}

      {activeTab === 'dossier' && (
        <div className="m-surface rounded-3xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <FeatureVisualMotion
              kind="passport"
              imageSrc="/images/passport-crest.jpg"
              imageAlt="Minimalist embossed ivory portfolio dossier with bronze medallion seal"
              priority
              className="lg:col-span-4 min-h-[260px]"
            >
              <div className="absolute inset-0 bg-gradient-to-t from-[#171B18]/90 via-[#171B18]/58 to-[#171B18]/42 p-6 flex flex-col justify-between text-[#F5F3EE]">
                <MeridianLogo size="sm" variant="dark" />
                <div className="space-y-2">
                  <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#F5F3EE]/60 bg-[#202421] flex items-center justify-center">
                    {profile?.avatarUrl ? (
                      <img
                        src={profile.avatarUrl}
                        alt={fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-7 h-7 text-[#F5F3EE]" />
                    )}
                  </div>
                  <div className="font-display text-[22px] font-semibold">{fullName}</div>
                  <div className="text-[12.5px] opacity-90">
                    {profile?.location || 'India'} ·{' '}
                    {academic?.institutionName || 'MERIDIAN Member'}
                  </div>
                </div>
              </div>
            </FeatureVisualMotion>

            <div className="lg:col-span-8 p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
                    <ShieldCheck className="w-4 h-4" />
                    {session.user?.isSrmVerified
                      ? 'Verified SRM Institutional Identity'
                      : 'Verified MERIDIAN Identity'}
                  </div>
                  <h2
                    className={`${
                      presentationMode === 'editorial'
                        ? 'font-editorial text-[26px]'
                        : 'font-display text-[22px]'
                    } font-semibold text-[var(--text-primary)]`}
                  >
                    {profile?.headline ||
                      [academic?.degree, academic?.department, academic?.branch]
                        .filter(Boolean)
                        .join(' · ') ||
                      fullName}
                  </h2>
                  {academic?.currentYear && (
                    <div className="text-[13px] text-[var(--text-muted)]">
                      {academic.educationLevel} · {academic.currentYear}
                    </div>
                  )}
                </div>
                {showAvailability && profile?.availability && (
                  <span className="px-3 py-1 rounded-full text-[12px] font-medium bg-[var(--status-success-bg)] text-[var(--status-success)]">
                    {profile.availability}
                  </span>
                )}
              </div>

              {showScores && (
                <div className="space-y-2">
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Tracked Skills
                  </div>
                  {skills.length === 0 ? (
                    <p className="text-[13px] text-[var(--text-muted)]">
                      No skills assessed yet. Add skills in Skill Intelligence or your profile.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {skills.slice(0, 4).map((sk) => (
                        <div
                          key={sk.id}
                          className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]"
                        >
                          <div className="text-[11px] text-[var(--text-muted)] truncate">
                            {sk.name}
                          </div>
                          <div className="font-display text-[22px] font-semibold tabular-nums mt-0.5">
                            {sk.current}%
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-3">
                <h3 className="font-display text-[15px] font-semibold">Featured Portfolio Work</h3>
                {featuredProjects.length === 0 ? (
                  <p className="text-[13px] text-[var(--text-muted)]">
                    No projects featured yet. Add real projects inside Project Intelligence Lab to display them on your dossier.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {featuredProjects.map((proj) => (
                      <div
                        key={proj.id}
                        className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display text-[15px] font-semibold">
                            {proj.name}
                          </span>
                          <span className="text-[11.5px] font-mono-tech text-[var(--accent-olive-strong)]">
                            {proj.readiness}% readiness
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                          {proj.tagline}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'credentials' && (
        <div className="space-y-4">
          {completedRoadmaps.length === 0 ? (
            <StateBanner
              type="empty"
              title="No completed roadmap milestones recorded yet"
              message="Your Career Passport displays only genuine verified milestones and completed roadmaps from your account."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {completedRoadmaps.map((rm) => (
                <div key={rm.id} className="m-surface rounded-2xl p-5 space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] flex items-center justify-center">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-display text-[16px] font-semibold">{rm.title}</h4>
                    <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                      {rm.completedCount} of {rm.totalCount} milestones completed ({rm.readiness}%)
                    </p>
                  </div>
                  <div className="pt-3 border-t border-[var(--border-subtle)] flex justify-between text-[11.5px] font-mono-tech text-[var(--text-muted)]">
                    <span>{rm.loggedHours}h logged</span>
                    <span>{rm.targetRole}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'share' && (
        <div className="m-surface rounded-3xl p-6 space-y-4 max-w-2xl">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <h3 className="font-display text-[16px] font-semibold">Passport Privacy Controls</h3>
          </div>
          <p className="text-[12.5px] text-[var(--text-muted)]">
            Sensitive personal contact details (mobile number and private email) are never exposed on your public dossier.
          </p>

          <label className="flex items-center justify-between p-4 rounded-2xl border border-[var(--border-subtle)] cursor-pointer">
            <div>
              <div className="text-[14px] font-medium">Display Recruiting Availability</div>
              <div className="text-[12px] text-[var(--text-muted)]">
                Show availability window on dossier
              </div>
            </div>
            <input
              type="checkbox"
              checked={showAvailability}
              onChange={(e) => setShowAvailability(e.target.checked)}
              className="w-4 h-4 accent-[#78836B]"
            />
          </label>

          <label className="flex items-center justify-between p-4 rounded-2xl border border-[var(--border-subtle)] cursor-pointer">
            <div>
              <div className="text-[14px] font-medium">Show Skill Benchmarks</div>
              <div className="text-[12px] text-[var(--text-muted)]">
                Include tracked skill scores on dossier
              </div>
            </div>
            <input
              type="checkbox"
              checked={showScores}
              onChange={(e) => setShowScores(e.target.checked)}
              className="w-4 h-4 accent-[#78836B]"
            />
          </label>
        </div>
      )}
    </div>
  );
};
