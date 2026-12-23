import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  GraduationCap,
  LogOut,
  Plus,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import { AcademicInformation, SessionContext } from '../../types/meridian';
import { MeridianLogo } from '../ui/MeridianLogo';
import { StateBanner } from '../ui/Primitives';

interface ProfileSetupPageProps {
  session: SessionContext;
  isEditingExisting?: boolean;
  onSaved: (updated: SessionContext, goToDashboard: boolean) => void;
  onCancelEdit?: () => void;
  onLogout: () => void;
}

const EDUCATION_LEVELS = [
  'Undergraduate',
  'Postgraduate',
  'Diploma / Polytechnic',
  'Doctoral / Research',
  'Working Professional / Continuing Education',
];

const DEGREES = [
  'B.Tech',
  'B.E.',
  'B.Sc.',
  'M.Tech',
  'M.Sc.',
  'Diploma',
  'Other',
];

const DEPARTMENTS = [
  'Computer Science and Engineering',
  'Information Technology',
  'Electronics and Communication Engineering',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Aerospace Engineering',
  'Aviation-related disciplines',
  'Other Engineering Disciplines',
  'Other Academic Fields',
];

const BRANCHES_BY_DEPARTMENT: Record<string, string[]> = {
  'Computer Science and Engineering': [
    'Core Computer Science',
    'Artificial Intelligence & Machine Learning',
    'Data Science & Analytics',
    'Cybersecurity & Networks',
    'Cloud Computing & Distributed Systems',
    'Software Engineering',
    'Internet of Things & Edge Computing',
  ],
  'Information Technology': [
    'Information Technology',
    'Full Stack Web & Mobile Systems',
    'Cloud & DevOps Infrastructure',
    'Enterprise Data Engineering',
    'Information Security',
  ],
  'Electronics and Communication Engineering': [
    'VLSI & Semiconductor Design',
    'Embedded Systems & IoT',
    'Signal Processing & Communication Systems',
    'Robotics & Control Electronics',
    'RF & Microwave Engineering',
  ],
  'Electrical Engineering': [
    'Power Systems & Smart Grids',
    'Power Electronics & Electric Drives',
    'Control Systems & Instrumentation',
    'Renewable Energy Systems',
    'Industrial Automation & PLC',
  ],
  'Mechanical Engineering': [
    'Mechanical Design & CAD/CAM',
    'Automotive & EV Engineering',
    'Thermal & Fluid Engineering',
    'Robotics, Mechatronics & Automation',
    'Manufacturing & Industrial Engineering',
  ],
  'Civil Engineering': [
    'Structural Engineering',
    'Geotechnical Engineering',
    'Transportation & Urban Planning',
    'BIM, Revit & Digital Construction',
    'Environmental & Water Resources',
    'Construction Management & Quantity Surveying',
  ],
  'Aerospace Engineering': [
    'Aerodynamics & Flight Mechanics',
    'Aircraft Design & Structures',
    'Propulsion & Turbomachinery',
    'Computational Fluid Dynamics (CFD)',
    'Avionics & Space Systems',
  ],
  'Aviation-related disciplines': [
    'Aircraft Maintenance Engineering (AME)',
    'Avionics & Flight Instrumentation',
    'Aviation Operations & Flight Dispatch',
    'Airspace Safety & Airport Systems',
  ],
  'Other Engineering Disciplines': [
    'Mechatronics Engineering',
    'Biomedical Engineering',
    'Chemical Engineering',
    'Materials & Metallurgical Engineering',
    'Interdisciplinary Engineering',
  ],
  'Other Academic Fields': [
    'Applied Mathematics & Computing',
    'Physics & Computational Science',
    'Data & Decision Sciences',
    'Technology Management',
    'Other Specialization',
  ],
};

const CAREER_DOMAIN_OPTIONS = [
  'Software Development & Backend',
  'Frontend & Full Stack Engineering',
  'Artificial Intelligence & Machine Learning',
  'Data Science & Analytics',
  'Cloud, DevOps & Cybersecurity',
  'VLSI, Embedded & Robotics',
  'Power Systems & Automation',
  'Mechanical Design & Automotive',
  'Structural, Civil & BIM',
  'Aerospace, CFD & Aviation',
];

function getYearOptions(degree: string): string[] {
  if (degree === 'M.Tech' || degree === 'M.Sc.') {
    return ['1st Year', '2nd Year', 'Graduated / Alumni'];
  }
  if (degree === 'Diploma') {
    return ['1st Year', '2nd Year', '3rd Year', 'Completed'];
  }
  return ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Final Year / Graduating', 'Alumni'];
}

export const ProfileSetupPage: React.FC<ProfileSetupPageProps> = ({
  session,
  isEditingExisting = false,
  onSaved,
  onCancelEdit,
  onLogout,
}) => {
  const existingProfile = session.profile;
  const existingAcademic = session.academic;

  const [fullName, setFullName] = useState(existingProfile?.fullName || '');
  const [mobileNumber, setMobileNumber] = useState(existingProfile?.mobileNumber || '');
  const [avatarUrl, setAvatarUrl] = useState(existingProfile?.avatarUrl || '');
  const [pendingImageDataUrl, setPendingImageDataUrl] = useState<string>('');
  const [location, setLocation] = useState(existingProfile?.location || 'Chennai / India');
  const [availability, setAvailability] = useState(
    existingProfile?.availability || 'Open to Internships & Full-Time Roles'
  );

  const [educationLevel, setEducationLevel] = useState(
    existingAcademic?.educationLevel || 'Undergraduate'
  );
  const [degree, setDegree] = useState(existingAcademic?.degree || 'B.Tech');
  const [department, setDepartment] = useState(
    existingAcademic?.department || 'Computer Science and Engineering'
  );
  const [branch, setBranch] = useState(
    existingAcademic?.branch || 'Core Computer Science'
  );
  const [currentYear, setCurrentYear] = useState(existingAcademic?.currentYear || '3rd Year');
  const [institutionName, setInstitutionName] = useState(
    existingAcademic?.institutionName ||
      (session.user?.isSrmVerified ? 'SRM Institute of Science and Technology' : '')
  );

  const [selectedDomains, setSelectedDomains] = useState<string[]>(
    existingProfile?.careerInterests?.domains || []
  );
  const [targetRoles, setTargetRoles] = useState<string[]>(
    existingProfile?.careerInterests?.targetRoles || []
  );
  const [currentSkills, setCurrentSkills] = useState<string[]>(
    existingProfile?.careerInterests?.currentSkills || []
  );
  const [targetSkills, setTargetSkills] = useState<string[]>(
    existingProfile?.careerInterests?.targetSkills || []
  );
  const [deferInterests, setDeferInterests] = useState<boolean>(
    Boolean(existingProfile?.careerInterests?.deferred)
  );

  const [roleDraft, setRoleDraft] = useState('');
  const [curSkillDraft, setCurSkillDraft] = useState('');
  const [tgtSkillDraft, setTgtSkillDraft] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const fileRef = useRef<HTMLInputElement | null>(null);

  const availableBranches = useMemo(() => {
    const base = BRANCHES_BY_DEPARTMENT[department] || ['General'];
    if (degree === 'M.Tech' || degree === 'M.Sc.') {
      return [...base.map((b) => (b.startsWith('Advanced') ? b : `${b}`)), 'Research Thesis Track'];
    }
    return base;
  }, [department, degree]);

  const yearOptions = useMemo(() => getYearOptions(degree), [degree]);

  const handleDepartmentChange = (nextDept: string) => {
    setDepartment(nextDept);
    const nextBranches = BRANCHES_BY_DEPARTMENT[nextDept] || ['General'];
    if (!nextBranches.includes(branch)) {
      setBranch(nextBranches[0]);
    }
  };

  const handleDegreeChange = (nextDegree: string) => {
    setDegree(nextDegree);
    const nextYears = getYearOptions(nextDegree);
    if (!nextYears.includes(currentYear)) {
      setCurrentYear(nextYears[0]);
    }
    if (nextDegree === 'M.Tech' || nextDegree === 'M.Sc.') {
      setEducationLevel('Postgraduate');
    } else if (nextDegree === 'Diploma') {
      setEducationLevel('Diploma / Polytechnic');
    } else if (['B.Tech', 'B.E.', 'B.Sc.'].includes(nextDegree)) {
      setEducationLevel('Undergraduate');
    }
  };

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please select a PNG, JPEG, or WebP profile picture.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError('Profile picture must be 3 MB or smaller.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      setPendingImageDataUrl(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const toggleDomain = (domain: string) => {
    setSelectedDomains((prev) =>
      prev.includes(domain) ? prev.filter((d) => d !== domain) : [...prev, domain]
    );
  };

  const addChip = (
    value: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    clearInput: () => void
  ) => {
    const clean = value.trim();
    if (!clean) return;
    setter((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    clearInput();
  };

  const handleSave = async (goToDashboard: boolean) => {
    setError('');
    setSavedNotice('');
    if (!fullName.trim()) {
      setError('Please enter your Full Name.');
      return;
    }
    if (!mobileNumber.trim()) {
      setError('Please enter your Mobile Number.');
      return;
    }

    setSaving(true);
    try {
      let finalAvatarUrl = avatarUrl;
      if (pendingImageDataUrl) {
        const uploaded = await meridianApi.uploadAvatar(pendingImageDataUrl);
        finalAvatarUrl = uploaded.avatarUrl;
        setAvatarUrl(uploaded.avatarUrl);
        setPendingImageDataUrl('');
      }

      const academic: AcademicInformation = {
        educationLevel,
        degree,
        department,
        branch,
        currentYear,
        institutionName: institutionName.trim(),
      };

      const updated = await meridianApi.saveProfile({
        fullName: fullName.trim(),
        mobileNumber: mobileNumber.trim(),
        avatarUrl: finalAvatarUrl,
        location: location.trim(),
        availability: availability.trim(),
        academic,
        careerInterests: {
          domains: deferInterests ? [] : selectedDomains,
          targetRoles: deferInterests ? [] : targetRoles,
          currentSkills: deferInterests ? [] : currentSkills,
          targetSkills: deferInterests ? [] : targetSkills,
          deferred: deferInterests,
        },
      });

      setSavedNotice('Profile saved securely.');
      onSaved(updated, goToDashboard);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const previewSrc = pendingImageDataUrl || avatarUrl;

  return (
    <div className="min-h-screen bg-transparent text-[var(--text-primary)]">
      <header className="h-16 px-5 sm:px-10 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/82 backdrop-blur-md flex items-center justify-between">
        <MeridianLogo size="md" />
        <div className="flex items-center gap-3">
          {isEditingExisting && onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="px-3.5 py-1.5 rounded-xl text-[13px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] cursor-pointer"
            >
              Back to Workspace
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-[980px] mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-8 animate-fade-up">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#132242]/80 border border-[#7FA8E8]/35 text-[#DCE9FF] text-[11px] font-semibold uppercase tracking-[0.14em] backdrop-blur-sm">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isEditingExisting ? 'Account Profile Settings' : 'First-Time Onboarding'}</span>
          </div>
          <h1 className="font-display text-[30px] sm:text-[36px] font-semibold text-[#F4F7FF] drop-shadow-sm">
            Let&apos;s Build Your Profile
          </h1>
          <p className="text-[15px] text-[#C3D3EE]">
            Tell us a little about yourself so we can personalize your MERIDIAN experience.
          </p>
        </div>

        {error && <StateBanner type="error" title="Profile Validation" message={error} />}
        {savedNotice && <StateBanner type="success" title="Saved" message={savedNotice} />}

        {/* Section A — Personal Information */}
        <section className="m-surface rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-4">
            <User className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <h2 className="font-display text-[18px] font-semibold">
              Section A — Personal Information
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Avatar Upload & Preview */}
            <div className="md:col-span-4 flex flex-col items-center gap-3 p-5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]">
              <div className="w-28 h-28 rounded-full overflow-hidden border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] flex items-center justify-center">
                {previewSrc ? (
                  <img
                    src={previewSrc}
                    alt="Profile preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-10 h-10 text-[var(--text-muted)]" />
                )}
              </div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
                {previewSrc ? 'Replace Photo' : 'Upload Profile Picture'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarFile}
                className="hidden"
              />
              <p className="text-[11px] text-center text-[var(--text-muted)]">
                PNG, JPG, or WebP up to 3 MB. Previewed before saving.
              </p>
            </div>

            <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Email Address (Verified)
                </label>
                <input
                  type="email"
                  disabled
                  value={session.user?.email || ''}
                  className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[var(--text-muted)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="City / Campus"
                  className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                  Current Availability
                </label>
                <input
                  type="text"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  placeholder="e.g. Summer Internship 2026"
                  className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section B — Academic Information */}
        <section className="m-surface rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] pb-4">
            <GraduationCap className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <h2 className="font-display text-[18px] font-semibold">
              Section B — Academic Information
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                Education Level
              </label>
              <select
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
              >
                {EDUCATION_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                Degree
              </label>
              <select
                value={degree}
                onChange={(e) => handleDegreeChange(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
              >
                {DEGREES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                Academic Department
              </label>
              <select
                value={department}
                onChange={(e) => handleDepartmentChange(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                Branch / Specialization
              </label>
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
              >
                {availableBranches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                Current Academic Year
              </label>
              <select
                value={currentYear}
                onChange={(e) => setCurrentYear(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                Institution Name
              </label>
              <input
                type="text"
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                placeholder="e.g. SRM Institute of Science and Technology"
                className="w-full px-4 py-2.5 rounded-xl text-[14px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
              />
            </div>
          </div>
        </section>

        {/* Section C — Career Interests */}
        <section className="m-surface rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h2 className="font-display text-[18px] font-semibold">
                Section C — Career Interests
              </h2>
              <p className="text-[12.5px] text-[var(--text-muted)]">
                Helps pre-calibrate your Career Roadmap generator.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[12.5px] cursor-pointer">
              <input
                type="checkbox"
                checked={deferInterests}
                onChange={(e) => setDeferInterests(e.target.checked)}
                className="accent-[#78836B]"
              />
              <span>Complete this section later</span>
            </label>
          </div>

          {!deferInterests && (
            <div className="space-y-6">
              <div className="space-y-2.5">
                <label className="block text-[13px] font-medium text-[var(--text-secondary)]">
                  Interested Career Domains
                </label>
                <div className="flex flex-wrap gap-2">
                  {CAREER_DOMAIN_OPTIONS.map((dom) => {
                    const active = selectedDomains.includes(dom);
                    return (
                      <button
                        key={dom}
                        type="button"
                        onClick={() => toggleDomain(dom)}
                        className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                          active
                            ? 'bg-[var(--accent-olive)] border-[var(--accent-olive)] text-[#FCFBF8]'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                        {dom}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Target Roles */}
                <div className="space-y-2">
                  <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                    Target Professional Roles
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={roleDraft}
                      onChange={(e) => setRoleDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addChip(roleDraft, setTargetRoles, () => setRoleDraft(''));
                        }
                      }}
                      placeholder="e.g. ML Engineer"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                    />
                    <button
                      type="button"
                      onClick={() => addChip(roleDraft, setTargetRoles, () => setRoleDraft(''))}
                      className="p-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {targetRoles.map((r) => (
                      <span
                        key={r}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]"
                      >
                        {r}
                        <button
                          type="button"
                          onClick={() => setTargetRoles((p) => p.filter((x) => x !== r))}
                          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Current Skills */}
                <div className="space-y-2">
                  <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                    Skills You Currently Possess
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={curSkillDraft}
                      onChange={(e) => setCurSkillDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addChip(curSkillDraft, setCurrentSkills, () => setCurSkillDraft(''));
                        }
                      }}
                      placeholder="e.g. Python, SQL"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        addChip(curSkillDraft, setCurrentSkills, () => setCurSkillDraft(''))
                      }
                      className="p-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {currentSkills.map((sk) => (
                      <span
                        key={sk}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]"
                      >
                        {sk}
                        <button
                          type="button"
                          onClick={() => setCurrentSkills((p) => p.filter((x) => x !== sk))}
                          className="cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Target Skills */}
                <div className="space-y-2">
                  <label className="block text-[12.5px] font-medium text-[var(--text-secondary)]">
                    Skills You Want to Develop
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={tgtSkillDraft}
                      onChange={(e) => setTgtSkillDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addChip(tgtSkillDraft, setTargetSkills, () => setTgtSkillDraft(''));
                        }
                      }}
                      placeholder="e.g. PyTorch, VLSI"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        addChip(tgtSkillDraft, setTargetSkills, () => setTgtSkillDraft(''))
                      }
                      className="p-2 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {targetSkills.map((sk) => (
                      <span
                        key={sk}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]"
                      >
                        {sk}
                        <button
                          type="button"
                          onClick={() => setTargetSkills((p) => p.filter((x) => x !== sk))}
                          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Section D — Account Completion */}
        <section className="m-surface rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-[16px] font-semibold">
              Section D — Account Completion
            </h3>
            <p className="text-[12.5px] text-[var(--text-muted)]">
              Your profile and academic details are saved privately to your authenticated account.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(false)}
              className="px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 cursor-pointer"
            >
              <span>{saving ? 'Saving...' : 'Continue to Dashboard'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
