import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Ban,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  KeyRound,
  Loader2,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Upload,
  User,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { meridianApi } from '../../../services/api';
import {
  DeveloperWorkspaceData,
  TeamMemberRecord,
  TeamStatus,
  WorkingGrade,
} from '../../../types/meridian';
import { MetricTile, StateBanner } from '../../ui/Primitives';

interface TeamAdminConsoleProps {
  currentMemberId: string;
  isSuperAdmin: boolean;
  initialAdminData: NonNullable<DeveloperWorkspaceData['adminData']>;
  onWorkspaceRefresh: () => Promise<void>;
}

interface GeneratedQrState {
  member: TeamMemberRecord;
  invitationId: string;
  qrDataUrl: string;
  qrPayload: string;
  tokenPrefix: string;
  singleUse: boolean;
  expiresAt: string | null;
  deactivated: boolean;
  revoked: boolean;
}

const WORKING_GRADES: WorkingGrade[] = ['S', 'A', 'B', 'C', 'D'];
const TEAM_STATUSES: TeamStatus[] = ['Active', 'Onboarding', 'On Leave', 'Inactive'];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatHumanDate(isoDate: string): string {
  const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return isoDate;
  const year = m[1];
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (monthIdx < 0 || monthIdx > 11) return isoDate;
  return `${day} ${MONTH_NAMES[monthIdx]} ${year}`;
}

function gradeBadgeClass(grade: WorkingGrade): string {
  switch (grade) {
    case 'S':
      return 'bg-[#1F2420] text-[#F7F4EA] border border-[#6E7A5C]';
    case 'A':
      return 'bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] border border-[var(--accent-olive)]/40';
    case 'B':
      return 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border border-[var(--border-subtle)]';
    case 'C':
      return 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-transparent';
    case 'D':
      return 'bg-[var(--status-error-bg)] text-[var(--status-error)] border border-transparent';
  }
}

export const TeamAdminConsole: React.FC<TeamAdminConsoleProps> = ({
  currentMemberId,
  isSuperAdmin,
  initialAdminData,
  onWorkspaceRefresh,
}) => {
  const [subSection, setSubSection] = useState<'team-management' | 'qr-audit'>('team-management');

  const [members, setMembers] = useState<TeamMemberRecord[]>(initialAdminData.allDevelopers || []);
  const [teams, setTeams] = useState(initialAdminData.teams || []);
  const [invitations, setInvitations] = useState(initialAdminData.invitations || []);
  const [auditEvents, setAuditEvents] = useState(initialAdminData.auditEvents || []);

  // Directory filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [gradeFilter, setGradeFilter] = useState<string>('All');
  const [loadingDirectory, setLoadingDirectory] = useState(false);

  // Create Member Form state
  const [showCreateForm, setShowCreateForm] = useState(true);
  const [fullName, setFullName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [designation, setDesignation] = useState('');
  const [responsibleDomain, setResponsibleDomain] = useState('');
  const [department, setDepartment] = useState('');
  const [sessionYear, setSessionYear] = useState('');
  const [reportingSenior, setReportingSenior] = useState('None');
  const [joiningDate, setJoiningDate] = useState('');
  const [teamStatus, setTeamStatus] = useState<TeamStatus>('Active');
  const [workingGrade, setWorkingGrade] = useState<WorkingGrade>('A');
  const [email, setEmail] = useState('');
  const [teamId, setTeamId] = useState(initialAdminData.teams?.[0]?.id || 'team-core-platform');
  const [customTeamName, setCustomTeamName] = useState('');
  const [adminRole, setAdminRole] = useState<'member' | 'admin' | 'super_admin' | 'custom'>('member');
  const [customPrivilegeLabel, setCustomPrivilegeLabel] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [photoUploading, setPhotoUploading] = useState(false);
  const [savingMember, setSavingMember] = useState(false);

  // Edit / View Modals
  const [viewMember, setViewMember] = useState<TeamMemberRecord | null>(null);
  const [editMember, setEditMember] = useState<TeamMemberRecord | null>(null);
  const [editForm, setEditForm] = useState<{
    fullName: string;
    avatarUrl: string;
    designation: string;
    responsibleDomain: string;
    department: string;
    sessionYear: string;
    reportingSenior: string;
    joiningDate: string;
    teamStatus: TeamStatus;
    workingGrade: WorkingGrade;
    teamId: string;
    email: string;
    skillsText: string;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Saved Profile + QR Generation state
  const [selectedMemberForQr, setSelectedMemberForQr] = useState<TeamMemberRecord | null>(null);
  const [qrTtlMinutes, setQrTtlMinutes] = useState(1440);
  const [qrLabel, setQrLabel] = useState('');
  const [generatingQr, setGeneratingQr] = useState(false);
  const [generatedQr, setGeneratedQr] = useState<GeneratedQrState | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const createPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const editPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const refreshAdminData = async (
    overrides?: { search?: string; status?: string; grade?: string }
  ) => {
    setLoadingDirectory(true);
    try {
      const res = await meridianApi.getTeamMembersAdmin({
        search: overrides?.search ?? searchQuery,
        status: overrides?.status ?? statusFilter,
        grade: overrides?.grade ?? gradeFilter,
      });
      setMembers(res.members);
      setTeams(res.teams);
      setInvitations(res.invitations);
      setAuditEvents(res.auditEvents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh Team Management directory.');
    } finally {
      setLoadingDirectory(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshAdminData();
    }, 200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, statusFilter, gradeFilter]);

  const handlePhotoFile = async (
    file: File | undefined,
    onDone: (photoUrl: string) => void
  ) => {
    if (!file) return;
    setError('');
    setPhotoUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const res = await meridianApi.uploadTeamMemberPhoto(dataUrl);
      onDone(res.photoUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload member photograph.');
    } finally {
      setPhotoUploading(false);
    }
  };

  const previewGeneratedMemberId =
    designation.trim().toLowerCase() === 'founder'
      ? 'MER-FOUNDER-001 (system-assigned)'
      : 'MER-TEAM-XXX (system-assigned)';

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSavingMember(true);
    try {
      const effectiveAdminRole =
        isSuperAdmin && designation.trim().toLowerCase() === 'founder' && adminRole === 'member'
          ? 'super_admin'
          : adminRole;
      const res = await meridianApi.createTeamMember({
        fullName: fullName.trim(),
        avatarUrl,
        designation: designation.trim(),
        responsibleDomain: responsibleDomain.trim(),
        department: department.trim(),
        sessionYear: sessionYear.trim(),
        reportingSenior: reportingSenior.trim() || 'None',
        joiningDate: joiningDate.trim(),
        teamStatus,
        workingGrade,
        email: email.trim() || undefined,
        teamId,
        customTeamName: teamId === '__custom__' ? customTeamName.trim() : undefined,
        skills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        adminRole: isSuperAdmin || effectiveAdminRole === 'custom' ? effectiveAdminRole : 'member',
        customPrivilegeLabel: effectiveAdminRole === 'custom' ? customPrivilegeLabel.trim() : undefined,
      });

      setSelectedMemberForQr(res.member);
      setGeneratedQr(null);
      setNotice(
        `Member profile saved: ${res.member.fullName} (${res.member.developerCode}). Use Generate QR Code below to issue their onboarding QR.`
      );

      // Reset form fields
      setFullName('');
      setAvatarUrl('');
      setDesignation('');
      setResponsibleDomain('');
      setDepartment('');
      setSessionYear('');
      setReportingSenior('None');
      setJoiningDate('');
      setTeamStatus('Active');
      setWorkingGrade('A');
      setEmail('');
      setTeamId(teams[0]?.id || 'team-core-platform');
      setCustomTeamName('');
      setAdminRole('member');
      setCustomPrivilegeLabel('');
      setSkillsText('');

      await refreshAdminData();
      await onWorkspaceRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save member profile.');
    } finally {
      setSavingMember(false);
    }
  };

  const openEditModal = (m: TeamMemberRecord) => {
    setEditMember(m);
    setEditForm({
      fullName: m.fullName,
      avatarUrl: m.avatarUrl,
      designation: m.designation,
      responsibleDomain: m.responsibleDomain,
      department: m.department,
      sessionYear: m.sessionYear,
      reportingSenior: m.reportingSenior,
      joiningDate: m.joiningDate,
      teamStatus: m.teamStatus,
      workingGrade: m.workingGrade,
      teamId: m.teamId,
      email: m.email,
      skillsText: m.skills.join(', '),
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMember || !editForm) return;
    setError('');
    setNotice('');
    setSavingEdit(true);
    try {
      const res = await meridianApi.updateTeamMember(editMember.id, {
        fullName: editForm.fullName.trim(),
        avatarUrl: editForm.avatarUrl,
        designation: editForm.designation.trim(),
        responsibleDomain: editForm.responsibleDomain.trim(),
        department: editForm.department.trim(),
        sessionYear: editForm.sessionYear.trim(),
        reportingSenior: editForm.reportingSenior.trim() || 'None',
        joiningDate: editForm.joiningDate.trim(),
        teamStatus: editForm.teamStatus,
        workingGrade: editForm.workingGrade,
        teamId: editForm.teamId,
        email: !editMember.isClaimed ? editForm.email.trim() : undefined,
        skills: editForm.skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setEditMember(null);
      setEditForm(null);
      if (selectedMemberForQr?.id === res.member.id) {
        setSelectedMemberForQr(res.member);
      }
      setNotice(`Updated profile for ${res.member.fullName} (${res.member.developerCode}).`);
      await refreshAdminData();
      await onWorkspaceRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update member profile.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleDeactivate = async (m: TeamMemberRecord) => {
    setError('');
    setNotice('');
    const nextStatus: TeamStatus = m.teamStatus === 'Inactive' ? 'Active' : 'Inactive';
    try {
      const res = await meridianApi.setTeamMemberStatus(m.id, nextStatus);
      setNotice(
        nextStatus === 'Inactive'
          ? `Deactivated ${res.member.fullName} (${res.member.developerCode}) and revoked active sessions.`
          : `Reactivated ${res.member.fullName} (${res.member.developerCode}).`
      );
      if (selectedMemberForQr?.id === res.member.id) {
        setSelectedMemberForQr(res.member);
      }
      await refreshAdminData();
      await onWorkspaceRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change member status.');
    }
  };

  const handleToggleAdminAuth = async (m: TeamMemberRecord) => {
    setError('');
    setNotice('');
    try {
      const res = await meridianApi.setTeamMemberAuthorization(m.id, {
        isAdmin: !m.isAdmin,
        isSuperAdmin: false,
      });
      setNotice(
        res.member.isAdmin
          ? `Authorized ${res.member.fullName} (${res.member.developerCode}) as Team Administrator.`
          : `Revoked administrator privileges for ${res.member.fullName} (${res.member.developerCode}).`
      );
      await refreshAdminData();
      await onWorkspaceRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update administrator privileges.');
    }
  };

  const handleGenerateQr = async (member: TeamMemberRecord, regenerate = false) => {
    setError('');
    setNotice('');
    setGeneratingQr(true);
    setSelectedMemberForQr(member);
    try {
      const res = regenerate
        ? await meridianApi.regenerateMemberQr(member.id, {
            ttlMinutes: qrTtlMinutes,
            label: qrLabel.trim() || undefined,
          })
        : await meridianApi.generateMemberQr(member.id, {
            ttlMinutes: qrTtlMinutes,
            label: qrLabel.trim() || undefined,
          });
      setGeneratedQr({
        member,
        invitationId: res.invitation.id,
        qrDataUrl: res.qrDataUrl,
        qrPayload: res.qrPayload,
        tokenPrefix: res.invitation.tokenPrefix,
        singleUse: res.invitation.singleUse,
        expiresAt: res.invitation.expiresAt,
        deactivated: false,
        revoked: false,
      });
      setQrLabel('');
      setNotice(
        regenerate
          ? `Regenerated ${res.invitation.singleUse ? 'onboarding' : 'reusable login'} QR for ${member.fullName} (${member.developerCode}). Previous unused QR tokens were revoked.`
          : `Generated ${res.invitation.singleUse ? 'single-use onboarding' : 'reusable Developer Login'} QR for ${member.fullName} (${member.developerCode}).`
      );
      await refreshAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate QR invitation.');
    } finally {
      setGeneratingQr(false);
    }
  };

  const handleToggleInvitationStatus = async (invitationId: string, nextActive: boolean) => {
    setError('');
    setNotice('');
    try {
      await meridianApi.setDeveloperInvitationStatus(invitationId, nextActive);
      if (generatedQr?.invitationId === invitationId) {
        setGeneratedQr((prev) => (prev ? { ...prev, deactivated: !nextActive } : null));
      }
      setNotice(nextActive ? 'Developer QR login reactivated.' : 'Developer QR login deactivated.');
      await refreshAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update QR status.');
    }
  };

  const handleRevokeQr = async (invitationId: string) => {
    setError('');
    setNotice('');
    try {
      await meridianApi.revokeDeveloperInvitation(invitationId);
      if (generatedQr?.invitationId === invitationId) {
        setGeneratedQr((prev) => (prev ? { ...prev, revoked: true } : null));
      }
      setNotice('QR invitation revoked immediately.');
      await refreshAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke QR invitation.');
    }
  };

  const handleDownloadQrPng = () => {
    if (!generatedQr) return;
    const link = document.createElement('a');
    link.href = generatedQr.qrDataUrl;
    link.download = `${generatedQr.member.developerCode}-qr-invite.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintQr = () => {
    if (!generatedQr) return;
    const printWin = window.open('', '_blank', 'width=680,height=840');
    if (!printWin) {
      window.print();
      return;
    }
    const m = generatedQr.member;
    const escapeHtml = (val: string) =>
      String(val || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    printWin.document.write(`<!doctype html>
<html>
  <head>
    <title>MERIDIAN QR Credential — ${escapeHtml(m.developerCode)}</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 40px; color: #181C19; background: #fff; }
      .card { max-width: 460px; margin: 0 auto; border: 1px solid #D5D2C8; border-radius: 20px; padding: 28px; text-align: center; }
      .tag { font-size: 11px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #5B644F; }
      h1 { font-size: 22px; margin: 8px 0 4px; }
      .code { font-family: ui-monospace, monospace; font-size: 14px; font-weight: 700; color: #4A543E; margin-bottom: 18px; }
      img.qr { width: 240px; height: 240px; border: 1px solid #E5E2D8; border-radius: 14px; padding: 8px; background: #FCFBF8; }
      .meta { margin-top: 18px; text-align: left; font-size: 13px; border-top: 1px solid #EAE7DD; padding-top: 14px; line-height: 1.7; }
      .note { margin-top: 14px; font-size: 11.5px; color: #666; }
      @media print { body { margin: 0; } .card { border: none; } }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="tag">MERIDIAN · TEAM ONBOARDING CREDENTIAL</div>
      <h1>${escapeHtml(m.fullName)}</h1>
      <div class="code">${escapeHtml(m.developerCode)} · ${escapeHtml(m.designation)}</div>
      <img class="qr" src="${generatedQr.qrDataUrl}" alt="Onboarding QR Code" />
      <div class="meta">
        <div><strong>Department:</strong> ${escapeHtml(m.department)}</div>
        <div><strong>Domain:</strong> ${escapeHtml(m.responsibleDomain)}</div>
        <div><strong>Session:</strong> ${escapeHtml(m.sessionYear)}</div>
        <div><strong>Working Grade:</strong> ${escapeHtml(m.workingGrade)}</div>
        <div><strong>Validity:</strong> ${generatedQr.expiresAt ? escapeHtml(new Date(generatedQr.expiresAt).toLocaleString()) : 'Reusable until revoked/deactivated'}</div>
      </div>
      <div class="note">
        ${generatedQr.singleUse
          ? `Single-use onboarding token (prefix ${escapeHtml(generatedQr.tokenPrefix)}). Scan in the MERIDIAN Developer Portal to verify identity and claim your profile.`
          : `Reusable Developer Login QR (prefix ${escapeHtml(generatedQr.tokenPrefix)}). Requires your Developer Passcode on every login.`}
      </div>
    </div>
    <script>window.onload = function() { window.print(); };</script>
  </body>
</html>`);
    printWin.document.close();
  };

  const handleCopyPayload = async () => {
    if (!generatedQr) return;
    try {
      await navigator.clipboard.writeText(generatedQr.qrPayload);
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const totalCount = members.length;
  const activeCount = members.filter((m) => m.teamStatus === 'Active').length;
  const claimedCount = members.filter((m) => m.isClaimed).length;
  const adminCount = members.filter((m) => m.isAdmin).length;

  return (
    <div className="space-y-6">
      {/* Private Admin Console Header & Sub-Navigation */}
      <div className="m-surface rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-[0.14em] bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin Console · {isSuperAdmin ? 'Founder / Super Admin' : 'Authorized Admin'}</span>
          </div>
          <h3 className="font-display text-[20px] font-semibold mt-1.5">
            MERIDIAN Team Management &amp; QR Governance
          </h3>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Create member profiles, issue single-use cryptographic QR invitations, and audit all administrative changes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubSection('team-management')}
            className={`px-4 py-2 rounded-xl text-[13px] font-medium border cursor-pointer transition-colors ${
              subSection === 'team-management'
                ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
            }`}
          >
            Team Management
          </button>
          <button
            type="button"
            onClick={() => setSubSection('qr-audit')}
            className={`px-4 py-2 rounded-xl text-[13px] font-medium border cursor-pointer transition-colors ${
              subSection === 'qr-audit'
                ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
            }`}
          >
            QR Invitations &amp; Audit ({invitations.length})
          </button>
        </div>
      </div>

      {error && (
        <StateBanner
          type="error"
          title="Admin Console Error"
          message={error}
          actionLabel="Dismiss"
          onAction={() => setError('')}
        />
      )}

      {notice && (
        <StateBanner
          type="success"
          title="Team Management Update"
          message={notice}
          actionLabel="Dismiss"
          onAction={() => setNotice('')}
        />
      )}

      {subSection === 'team-management' && (
        <div className="space-y-6">
          {/* Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricTile label="Total Team Profiles" value={totalCount} hint="Persisted in directory" />
            <MetricTile label="Active Members" value={activeCount} tone="olive" hint="Active team status" />
            <MetricTile label="Onboarded" value={claimedCount} hint={`${totalCount - claimedCount} pending claim`} />
            <MetricTile label="Authorized Admins" value={adminCount} tone="olive" hint="RBAC enforced" />
          </div>

          {/* Create Member Profile + QR Generation Panel */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* B. Create Member Form */}
            <section className="xl:col-span-7 m-surface rounded-3xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div className="flex items-center gap-2.5">
                  <UserPlus className="w-5 h-5 text-[var(--accent-olive-strong)]" />
                  <div>
                    <h4 className="font-display text-[17px] font-semibold">
                      Create Member Profile
                    </h4>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      Member ID is system-generated upon saving.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateForm((v) => !v)}
                  className="px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                >
                  {showCreateForm ? 'Collapse' : 'Expand Form'}
                </button>
              </div>

              {showCreateForm && (
                <form onSubmit={handleCreateMember} className="space-y-4">
                  {/* Photo & System Member ID */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)]">
                    <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt="Member preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-8 h-8 text-[var(--text-muted)]" />
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="text-[12.5px] font-semibold">Profile Photograph</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={photoUploading}
                          onClick={() => createPhotoInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
                        >
                          {photoUploading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
                          )}
                          <span>{photoUploading ? 'Uploading...' : 'Upload Photograph'}</span>
                        </button>
                        {avatarUrl && (
                          <button
                            type="button"
                            onClick={() => setAvatarUrl('')}
                            className="px-2.5 py-1.5 rounded-xl text-[12px] text-[var(--status-error)] bg-[var(--status-error-bg)] cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                        <input
                          ref={createPhotoInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            void handlePhotoFile(f, (url) => setAvatarUrl(url));
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        PNG, JPEG, or WebP up to 4 MB. Stored securely on server.
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label htmlFor="cm-fullname" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Full Name *
                      </label>
                      <input
                        id="cm-fullname"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Sahil Singh"
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Member ID (System Generated)
                      </label>
                      <input
                        type="text"
                        readOnly
                        value={previewGeneratedMemberId}
                        className="w-full px-3.5 py-2 rounded-xl text-[13px] font-mono-tech bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[var(--text-muted)] cursor-not-allowed"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="cm-designation" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Designation *
                      </label>
                      <input
                        id="cm-designation"
                        type="text"
                        required
                        value={designation}
                        onChange={(e) => setDesignation(e.target.value)}
                        placeholder="e.g. Founder or AI/ML Engineer"
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="cm-domain" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Responsible Domain *
                      </label>
                      <input
                        id="cm-domain"
                        type="text"
                        required
                        value={responsibleDomain}
                        onChange={(e) => setResponsibleDomain(e.target.value)}
                        placeholder="e.g. AI/ML"
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="cm-department" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Department *
                      </label>
                      <input
                        id="cm-department"
                        type="text"
                        required
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="e.g. CINTEL"
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="cm-session" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Session Year *
                      </label>
                      <input
                        id="cm-session"
                        type="text"
                        required
                        value={sessionYear}
                        onChange={(e) => setSessionYear(e.target.value)}
                        placeholder="e.g. 2025–2029"
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="cm-senior" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Reporting Senior
                      </label>
                      <input
                        id="cm-senior"
                        type="text"
                        value={reportingSenior}
                        onChange={(e) => setReportingSenior(e.target.value)}
                        placeholder="e.g. None or Founder"
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="cm-joining" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Joining Date *
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="cm-joining"
                          type="text"
                          required
                          value={joiningDate}
                          onChange={(e) => setJoiningDate(e.target.value)}
                          placeholder="e.g. 10 January 2027"
                          className="flex-1 px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                        />
                        <input
                          type="date"
                          aria-label="Pick joining date"
                          onChange={(e) => {
                            if (e.target.value) setJoiningDate(formatHumanDate(e.target.value));
                          }}
                          className="w-10 px-1.5 py-2 rounded-xl text-[12px] bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="cm-status" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Team Status *
                      </label>
                      <select
                        id="cm-status"
                        value={teamStatus}
                        onChange={(e) => setTeamStatus(e.target.value as TeamStatus)}
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      >
                        {TEAM_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="cm-grade" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Working Grade (S/A/B/C/D) *
                      </label>
                      <select
                        id="cm-grade"
                        value={workingGrade}
                        onChange={(e) => setWorkingGrade(e.target.value as WorkingGrade)}
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      >
                        {WORKING_GRADES.map((g) => (
                          <option key={g} value={g}>
                            Grade {g}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="cm-email" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Pre-Assigned Email (Optional)
                      </label>
                      <input
                        id="cm-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Leave blank to set during QR claim"
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="cm-team" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Assigned Guild / Team
                      </label>
                      <select
                        id="cm-team"
                        value={teamId}
                        onChange={(e) => setTeamId(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      >
                        {teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                        <option value="__custom__">Other / Custom</option>
                      </select>
                      {teamId === '__custom__' && (
                        <input
                          id="cm-team-custom"
                          type="text"
                          required
                          value={customTeamName}
                          onChange={(e) => setCustomTeamName(e.target.value)}
                          placeholder="Enter custom team or guild name"
                          className="mt-2 w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                        />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label htmlFor="cm-skills" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Core Skills (comma-separated, optional)
                      </label>
                      <input
                        id="cm-skills"
                        type="text"
                        value={skillsText}
                        onChange={(e) => setSkillsText(e.target.value)}
                        placeholder="e.g. PyTorch, LLM Systems, Architecture"
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="cm-role" className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        Admin Privilege Tier
                      </label>
                      <select
                        id="cm-role"
                        value={adminRole}
                        onChange={(e) =>
                          setAdminRole(e.target.value as 'member' | 'admin' | 'super_admin' | 'custom')
                        }
                        className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      >
                        <option value="member">Team Member (Standard)</option>
                        {isSuperAdmin && <option value="admin">Authorized Administrator</option>}
                        {isSuperAdmin && <option value="super_admin">Founder / Super Admin</option>}
                        <option value="custom">Other / Custom</option>
                      </select>
                      {adminRole === 'custom' && (
                        <input
                          id="cm-role-custom"
                          type="text"
                          required
                          value={customPrivilegeLabel}
                          onChange={(e) => setCustomPrivilegeLabel(e.target.value)}
                          placeholder="Enter custom privilege designation"
                          className="mt-2 w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                        />
                      )}
                      {!isSuperAdmin && (
                        <div className="text-[11px] text-[var(--text-muted)]">
                          Only Founder/Super Admin can authorize admin permissions.
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingMember || photoUploading}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {savingMember ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>{savingMember ? 'Saving Profile...' : 'Save Member Profile'}</span>
                  </button>
                </form>
              )}
            </section>

            {/* D. QR Generation & Credential Panel */}
            <section className="xl:col-span-5 m-surface rounded-3xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
                <div className="flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-[var(--accent-olive-strong)]" />
                  <div>
                    <h4 className="font-display text-[17px] font-semibold">
                      QR Code Generation
                    </h4>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      {selectedMemberForQr?.isClaimed
                        ? 'Reusable Developer Login QR (requires passcode on every login until revoked or deactivated).'
                        : 'Onboarding QR for unclaimed profiles (single-use claim) · Reusable login QR once claimed.'}
                    </p>
                  </div>
                </div>
              </div>

              {!selectedMemberForQr ? (
                <div className="p-6 rounded-2xl bg-[var(--bg-surface-muted)] border border-dashed border-[var(--border-strong)] text-center space-y-2">
                  <QrCode className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
                  <div className="text-[13.5px] font-medium">
                    Save a new member profile or select &ldquo;Generate QR&rdquo; from the directory
                  </div>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    After saving a profile, the Generate QR Code action appears here with PNG download, Print, Revoke, and Regenerate controls.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Selected Member Summary Card */}
                  <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                      {selectedMemberForQr.avatarUrl ? (
                        <img
                          src={selectedMemberForQr.avatarUrl}
                          alt={selectedMemberForQr.fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-6 h-6 text-[var(--text-muted)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-[14.5px] truncate">
                          {selectedMemberForQr.fullName}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${gradeBadgeClass(selectedMemberForQr.workingGrade)}`}>
                          Grade {selectedMemberForQr.workingGrade}
                        </span>
                      </div>
                      <div className="text-[12px] font-mono-tech text-[var(--accent-olive-strong)]">
                        {selectedMemberForQr.developerCode} · {selectedMemberForQr.designation}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)]">
                        {selectedMemberForQr.department} · {selectedMemberForQr.responsibleDomain} · {selectedMemberForQr.teamStatus}
                      </div>
                    </div>
                  </div>

                  {/* TTL (onboarding only) & Label */}
                  <div className={`grid ${selectedMemberForQr.isClaimed ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
                    {!selectedMemberForQr.isClaimed && (
                      <div className="space-y-1">
                        <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                          Onboarding Expiry
                        </label>
                        <select
                          value={qrTtlMinutes}
                          onChange={(e) => setQrTtlMinutes(Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                        >
                          <option value={15}>15 Minutes</option>
                          <option value={60}>1 Hour</option>
                          <option value={1440}>24 Hours</option>
                          <option value={4320}>3 Days</option>
                          <option value={10080}>7 Days</option>
                        </select>
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        {selectedMemberForQr.isClaimed ? 'Login QR Label' : 'Invitation Label'}
                      </label>
                      <input
                        type="text"
                        value={qrLabel}
                        onChange={(e) => setQrLabel(e.target.value)}
                        placeholder={selectedMemberForQr.isClaimed ? 'Reusable Developer Login QR' : 'Onboarding Invite'}
                        className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={generatingQr || selectedMemberForQr.teamStatus === 'Inactive'}
                      onClick={() => void handleGenerateQr(selectedMemberForQr, false)}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      {generatingQr ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <QrCode className="w-4 h-4" />
                      )}
                      <span>Generate QR Code</span>
                    </button>

                    <button
                      type="button"
                      disabled={generatingQr || selectedMemberForQr.teamStatus === 'Inactive'}
                      onClick={() => void handleGenerateQr(selectedMemberForQr, true)}
                      title="Revoke previous unused tokens and issue a fresh QR"
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Regenerate</span>
                    </button>
                  </div>

                  {/* Rendered Generated QR Code */}
                  {generatedQr && generatedQr.member.id === selectedMemberForQr.id && (
                    <div className="p-5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--accent-olive)]/40 flex flex-col items-center gap-3.5 text-center">
                      <div className="flex items-center justify-between w-full text-[11.5px]">
                        <span className="font-mono-tech text-[var(--text-muted)]">
                          Token Prefix: {generatedQr.tokenPrefix}…
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-medium ${
                            generatedQr.revoked
                              ? 'bg-[var(--status-error-bg)] text-[var(--status-error)]'
                              : generatedQr.deactivated
                                ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                                : 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                          }`}
                        >
                          {generatedQr.revoked
                            ? 'Revoked'
                            : generatedQr.deactivated
                              ? 'Deactivated'
                              : generatedQr.singleUse
                                ? 'Single-Use · Active'
                                : 'Reusable Login · Active'}
                        </span>
                      </div>

                      <div className="p-3 rounded-2xl bg-[#FCFBF8] border border-[var(--border-subtle)] shadow-xs">
                        <img
                          src={generatedQr.qrDataUrl}
                          alt={`QR Code for ${generatedQr.member.developerCode}`}
                          className={`w-52 h-52 ${generatedQr.revoked || generatedQr.deactivated ? 'opacity-30 grayscale' : ''}`}
                        />
                      </div>

                      <div className="w-full text-left p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono-tech text-[var(--text-secondary)] truncate">
                          {generatedQr.qrPayload}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopyPayload()}
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--bg-surface-muted)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
                        >
                          {copiedPayload ? (
                            <>
                              <Check className="w-3 h-3 text-[var(--status-success)]" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy URL
                            </>
                          )}
                        </button>
                      </div>

                      <div className="text-[11.5px] text-[var(--text-muted)]">
                        {generatedQr.expiresAt
                          ? `Expires: ${new Date(generatedQr.expiresAt).toLocaleString()}`
                          : 'Permanently reusable across unlimited logins until revoked or deactivated. Passcode required on each scan.'}
                      </div>

                      <div className="w-full grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          onClick={handleDownloadQrPng}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-[12px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
                          <span>Download PNG</span>
                        </button>
                        <button
                          type="button"
                          onClick={handlePrintQr}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-[12px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
                          <span>Print</span>
                        </button>
                        {!generatedQr.revoked && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleToggleInvitationStatus(
                                generatedQr.invitationId,
                                generatedQr.deactivated
                              )
                            }
                            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-[12px] font-medium bg-[var(--status-warning-bg)] text-[var(--status-warning)] cursor-pointer"
                          >
                            <ShieldOff className="w-3.5 h-3.5" />
                            <span>{generatedQr.deactivated ? 'Reactivate' : 'Deactivate'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={generatedQr.revoked}
                          onClick={() => void handleRevokeQr(generatedQr.invitationId)}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-[12px] font-medium bg-[var(--status-error-bg)] text-[var(--status-error)] disabled:opacity-45 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Revoke</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* C. Member Directory */}
          <section className="m-surface rounded-3xl p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h4 className="font-display text-[17px] font-semibold">
                  Member Directory
                </h4>
                <p className="text-[12.5px] text-[var(--text-muted)]">
                  Search, inspect, edit, deactivate, and issue QR invitations for MERIDIAN team members.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, ID, domain, dept..."
                    className="pl-8 pr-3.5 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] w-60"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by status"
                  className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                >
                  <option value="All">All Statuses</option>
                  {TEAM_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value)}
                  aria-label="Filter by working grade"
                  className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                >
                  <option value="All">All Grades</option>
                  {WORKING_GRADES.map((g) => (
                    <option key={g} value={g}>
                      Grade {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadingDirectory && members.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[var(--text-muted)]">
                Loading team directory...
              </div>
            ) : members.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[var(--text-muted)]">
                No team members match the current search and filters.
              </div>
            ) : (
              <div className="space-y-3">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                        {m.avatarUrl ? (
                          <img
                            src={m.avatarUrl}
                            alt={m.fullName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="w-6 h-6 text-[var(--text-muted)]" />
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-[15.5px] font-semibold">
                            {m.fullName}
                          </span>
                          <span className="font-mono-tech text-[11.5px] font-semibold text-[var(--accent-olive-strong)]">
                            {m.developerCode}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${gradeBadgeClass(m.workingGrade)}`}>
                            Grade {m.workingGrade}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                              m.teamStatus === 'Active'
                                ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                                : m.teamStatus === 'Inactive'
                                  ? 'bg-[var(--status-error-bg)] text-[var(--status-error)]'
                                  : 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                            }`}
                          >
                            {m.teamStatus}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                            {m.isClaimed ? 'Onboarded' : 'Pending Claim'}
                          </span>
                          {m.isFounder ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#1F2420] text-[#F7F4EA]">
                              Founder · Super Admin
                            </span>
                          ) : m.isSuperAdmin ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                              Super Admin
                            </span>
                          ) : m.isAdmin ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                              Admin
                            </span>
                          ) : m.privilegeLabel ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                              {m.privilegeLabel}
                            </span>
                          ) : null}
                        </div>

                        <div className="text-[13px] text-[var(--text-secondary)]">
                          <strong>{m.designation}</strong> · {m.responsibleDomain} · {m.department}
                          {m.teamName ? ` · ${m.teamName}` : ''}
                        </div>
                        <div className="text-[12px] text-[var(--text-muted)]">
                          Session: {m.sessionYear} · Joined: {m.joiningDate} · Senior: {m.reportingSenior}
                          {m.email ? ` · ${m.email}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setViewMember(m)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(m)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>

                      <button
                        type="button"
                        disabled={m.teamStatus === 'Inactive'}
                        onClick={() => {
                          setSelectedMemberForQr(m);
                          setGeneratedQr(null);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] disabled:opacity-45 cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        Generate QR
                      </button>

                      {isSuperAdmin && m.id !== currentMemberId && !m.isFounder && (
                        <button
                          type="button"
                          onClick={() => void handleToggleAdminAuth(m)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
                          title="Only Founder/Super Admin can authorize or revoke administrators"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
                          {m.isAdmin ? 'Revoke Admin' : 'Authorize Admin'}
                        </button>
                      )}

                      {m.id !== currentMemberId && (
                        <button
                          type="button"
                          onClick={() => void handleToggleDeactivate(m)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[12px] font-medium cursor-pointer ${
                            m.teamStatus === 'Inactive'
                              ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                              : 'bg-[var(--status-error-bg)] text-[var(--status-error)]'
                          }`}
                        >
                          {m.teamStatus === 'Inactive' ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              Reactivate
                            </>
                          ) : (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              Deactivate
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {subSection === 'qr-audit' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 m-surface rounded-3xl p-6 space-y-3">
            <h4 className="font-display text-[16px] font-semibold">
              QR Invitation Lifecycle (Hashes Only Stored)
            </h4>
            <div className="space-y-2 max-h-[480px] overflow-y-auto">
              {invitations.map((inv) => {
                const status = inv.revoked_at
                  ? 'Revoked'
                  : inv.deactivated_at
                    ? 'Deactivated'
                    : !inv.single_use
                      ? 'Reusable · Active'
                      : inv.used_at
                        ? 'Consumed'
                        : inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()
                          ? 'Expired'
                          : 'Active';
                return (
                  <div
                    key={inv.id}
                    className="p-3 rounded-xl border border-[var(--border-subtle)] flex items-center justify-between gap-3 text-[12.5px]"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">
                        {inv.developer_code} · {inv.full_name}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)] font-mono-tech truncate">
                        Prefix {inv.token_prefix}… · {inv.label} · By {inv.created_by}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {inv.expires_at
                          ? `Expires: ${new Date(inv.expires_at).toLocaleString()}`
                          : 'Reusable Developer Login QR (until revoked/deactivated)'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                          status === 'Active' || status === 'Reusable · Active'
                            ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                            : status === 'Deactivated'
                              ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                              : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]'
                        }`}
                      >
                        {status}
                      </span>
                      {(status === 'Active' || status === 'Reusable · Active' || status === 'Deactivated') && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              void handleToggleInvitationStatus(inv.id, status === 'Deactivated')
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] bg-[var(--status-warning-bg)] text-[var(--status-warning)] cursor-pointer"
                          >
                            <ShieldOff className="w-3 h-3" />
                            {status === 'Deactivated' ? 'Reactivate' : 'Deactivate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRevokeQr(inv.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] bg-[var(--status-error-bg)] text-[var(--status-error)] cursor-pointer"
                          >
                            <Ban className="w-3 h-3" />
                            Revoke
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6 m-surface rounded-3xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-[16px] font-semibold">
                Admin Modification &amp; Security Audit Log
              </h4>
              <Activity className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            </div>
            <div className="space-y-1.5 max-h-[480px] overflow-y-auto">
              {auditEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="px-3 py-2.5 rounded-xl bg-[var(--bg-surface-muted)] flex items-start justify-between gap-2 text-[12px]"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {ev.status === 'success' ? (
                      <ShieldCheck className="w-3.5 h-3.5 text-[var(--status-success)] shrink-0 mt-0.5" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5 text-[var(--status-error)] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-mono-tech font-medium truncate">
                        {ev.event_type} <span className="text-[var(--text-muted)]">({ev.actor_identifier})</span>
                      </div>
                      {ev.metadata && Object.keys(ev.metadata).length > 0 && (
                        <div className="text-[11px] text-[var(--text-muted)] font-mono-tech truncate">
                          {JSON.stringify(ev.metadata)}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                    {new Date(ev.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* View Member Modal */}
      {viewMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="m-surface rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-[var(--shadow-elevated)]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h4 className="font-display text-[18px] font-semibold">Team Member Profile</h4>
              <button
                type="button"
                onClick={() => setViewMember(null)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                {viewMember.avatarUrl ? (
                  <img src={viewMember.avatarUrl} alt={viewMember.fullName} className="w-full h-full object-cover" />
                ) : (
                  <User className="w-8 h-8 text-[var(--text-muted)]" />
                )}
              </div>
              <div>
                <div className="font-display text-[19px] font-semibold">{viewMember.fullName}</div>
                <div className="font-mono-tech text-[13px] text-[var(--accent-olive-strong)]">
                  {viewMember.developerCode}
                </div>
                <div className="text-[13px] text-[var(--text-secondary)]">{viewMember.designation}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-[13px]">
              <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)]">Domain</div>
                <div className="font-medium">{viewMember.responsibleDomain}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)]">Department</div>
                <div className="font-medium">{viewMember.department}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)]">Session Year</div>
                <div className="font-medium">{viewMember.sessionYear}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)]">Joining Date</div>
                <div className="font-medium">{viewMember.joiningDate}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)]">Reporting Senior</div>
                <div className="font-medium">{viewMember.reportingSenior}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)]">Working Grade &amp; Status</div>
                <div className="font-medium">
                  Grade {viewMember.workingGrade} · {viewMember.teamStatus}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)]">Assigned Guild / Team</div>
                <div className="font-medium">{viewMember.teamName || 'None'}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)]">Privilege Tier</div>
                <div className="font-medium">
                  {viewMember.isFounder
                    ? 'Founder / Super Admin'
                    : viewMember.isSuperAdmin
                      ? 'Super Admin'
                      : viewMember.isAdmin
                        ? 'Authorized Administrator'
                        : viewMember.privilegeLabel || 'Team Member (Standard)'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Member Modal */}
      {editMember && editForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveEdit}
            className="m-surface rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-[var(--shadow-elevated)] my-8"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h4 className="font-display text-[18px] font-semibold">
                  Edit Profile · {editMember.developerCode}
                </h4>
                <p className="text-[12px] text-[var(--text-muted)]">
                  All changes are recorded in the admin audit log.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditMember(null);
                  setEditForm(null);
                }}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                {editForm.avatarUrl ? (
                  <img src={editForm.avatarUrl} alt={editForm.fullName} className="w-full h-full object-cover" />
                ) : (
                  <User className="w-7 h-7 text-[var(--text-muted)]" />
                )}
              </div>
              <button
                type="button"
                onClick={() => editPhotoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Change Photograph
              </button>
              <input
                ref={editPhotoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  void handlePhotoFile(f, (url) =>
                    setEditForm((prev) => (prev ? { ...prev, avatarUrl: url } : prev))
                  );
                  e.target.value = '';
                }}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--text-secondary)]">Full Name</label>
                <input
                  type="text"
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--text-secondary)]">Designation</label>
                <input
                  type="text"
                  required
                  value={editForm.designation}
                  onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--text-secondary)]">Responsible Domain</label>
                <input
                  type="text"
                  required
                  value={editForm.responsibleDomain}
                  onChange={(e) => setEditForm({ ...editForm, responsibleDomain: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--text-secondary)]">Department</label>
                <input
                  type="text"
                  required
                  value={editForm.department}
                  onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--text-secondary)]">Session Year</label>
                <input
                  type="text"
                  required
                  value={editForm.sessionYear}
                  onChange={(e) => setEditForm({ ...editForm, sessionYear: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--text-secondary)]">Reporting Senior</label>
                <input
                  type="text"
                  value={editForm.reportingSenior}
                  onChange={(e) => setEditForm({ ...editForm, reportingSenior: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--text-secondary)]">Joining Date</label>
                <input
                  type="text"
                  required
                  value={editForm.joiningDate}
                  onChange={(e) => setEditForm({ ...editForm, joiningDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-[var(--text-secondary)]">Working Grade</label>
                  <select
                    value={editForm.workingGrade}
                    onChange={(e) =>
                      setEditForm({ ...editForm, workingGrade: e.target.value as WorkingGrade })
                    }
                    className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                  >
                    {WORKING_GRADES.map((g) => (
                      <option key={g} value={g}>
                        Grade {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-medium text-[var(--text-secondary)]">Team Status</label>
                  <select
                    value={editForm.teamStatus}
                    onChange={(e) =>
                      setEditForm({ ...editForm, teamStatus: e.target.value as TeamStatus })
                    }
                    className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                  >
                    {TEAM_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => {
                  setEditMember(null);
                  setEditForm(null);
                }}
                className="px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-5 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
