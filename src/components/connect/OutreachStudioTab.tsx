import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  ConnectCompany,
  ConnectOpportunity,
  ConnectOutreachDraft,
  ConnectOutreachHistoryItem,
  ConnectProfile,
  ConnectUserCareerProfile,
} from '../../types/meridian';
import { StateBanner } from '../ui/Primitives';
import { formatShortDate } from './connectHelpers';

interface OutreachStudioTabProps {
  initialCompany?: ConnectCompany | null;
  initialOpportunity?: ConnectOpportunity | null;
  initialContact?: ConnectProfile | null;
  initialOverride?: {
    recipientName?: string;
    recipientRole?: string;
    mode?: 'recruiter' | 'founder' | 'mentor';
  } | null;
}

const GOAL_OPTIONS: Record<'recruiter' | 'founder' | 'mentor', { value: string; label: string }[]> = {
  recruiter: [
    { value: 'internship_inquiry', label: 'Internship Inquiry' },
    { value: 'job_application', label: 'Job Application' },
    { value: 'referral_request', label: 'Referral Request' },
    { value: 'application_follow_up', label: 'Application Follow-up' },
  ],
  founder: [
    { value: 'startup_internship', label: 'Startup Internship' },
    { value: 'technical_collaboration', label: 'Technical Collaboration' },
    { value: 'project_contribution', label: 'Project Contribution' },
    { value: 'early_stage_engineering', label: 'Early-Stage Engineering Opportunity' },
  ],
  mentor: [
    { value: 'technical_mentorship', label: 'Technical Mentorship' },
    { value: 'career_guidance', label: 'Career Guidance' },
    { value: 'industry_advice', label: 'Industry Advice' },
    { value: 'professional_networking', label: 'Professional Networking' },
  ],
};

export const OutreachStudioTab: React.FC<OutreachStudioTabProps> = ({
  initialCompany,
  initialOpportunity,
  initialContact,
  initialOverride,
}) => {
  const [companies, setCompanies] = useState<ConnectCompany[]>([]);
  const [contacts, setContacts] = useState<ConnectProfile[]>([]);
  const [drafts, setDrafts] = useState<ConnectOutreachDraft[]>([]);
  const [history, setHistory] = useState<ConnectOutreachHistoryItem[]>([]);
  const [profile, setProfile] = useState<ConnectUserCareerProfile | null>(null);

  const [selectedCompanyId, setSelectedCompanyId] = useState(initialCompany?.id || '');
  const [selectedContactId, setSelectedContactId] = useState(initialContact?.id || '');
  const [mode, setMode] = useState<'recruiter' | 'founder' | 'mentor'>(initialOverride?.mode || 'recruiter');
  const [goalType, setGoalType] = useState('internship_inquiry');
  const [channel, setChannel] = useState<'cold_email' | 'linkedin_connect' | 'linkedin_followup' | 'thank_you' | 'referral_request'>('cold_email');
  const [tone, setTone] = useState<'professional' | 'friendly' | 'concise'>('professional');
  const [recipientName, setRecipientName] = useState(initialOverride?.recipientName || initialContact?.name || '');
  const [recipientRole, setRecipientRole] = useState(initialOverride?.recipientRole || initialContact?.role || '');
  const [recipientEmail, setRecipientEmail] = useState(initialContact?.verifiedEmail || '');
  const [customContext, setCustomContext] = useState('');

  // Generated / active draft fields
  const [subjectOptions, setSubjectOptions] = useState<string[]>([]);
  const [subjectLine, setSubjectLine] = useState('');
  const [bodyText, setBodyText] = useState('');
  const [linkedinShortNote, setLinkedinShortNote] = useState('');
  const [aiReasoning, setAiReasoning] = useState<string[]>([]);
  const [evidenceUsed, setEvidenceUsed] = useState<{ type: string; label: string; detail: string }[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);

  // Explicit verification & send approval states (NEVER auto-sent)
  const [recipientVerified, setRecipientVerified] = useState(false);
  const [userApprovedSend, setUserApprovedSend] = useState(false);
  const [deliveryNote, setDeliveryNote] = useState('');

  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; title: string; message: string } | null>(null);

  const loadWorkspace = async () => {
    const [cmpRes, conRes, outRes, profRes] = await Promise.all([
      meridianApi.discoverCompanies({}),
      meridianApi.getConnections(),
      meridianApi.getConnectOutreach(),
      meridianApi.getConnectProfile(),
    ]);
    setCompanies(cmpRes.companies.map((c) => c.company));
    setContacts(conRes.connections);
    setDrafts(outRes.drafts);
    setHistory(outRes.history);
    setProfile(profRes.profile);
  };

  useEffect(() => {
    void loadWorkspace();
  }, []);

  useEffect(() => {
    if (initialCompany) setSelectedCompanyId(initialCompany.id);
    if (initialContact) {
      setSelectedContactId(initialContact.id);
      setRecipientName(initialContact.name);
      setRecipientRole(initialContact.role);
      setRecipientEmail(initialContact.verifiedEmail || '');
    }
    if (initialOverride?.mode) {
      setMode(initialOverride.mode);
      setGoalType(GOAL_OPTIONS[initialOverride.mode][0].value);
    }
    if (initialOverride?.recipientName) setRecipientName(initialOverride.recipientName);
    if (initialOverride?.recipientRole) setRecipientRole(initialOverride.recipientRole);
  }, [initialCompany, initialContact, initialOverride]);

  const handleModeChange = (nextMode: 'recruiter' | 'founder' | 'mentor') => {
    setMode(nextMode);
    setGoalType(GOAL_OPTIONS[nextMode][0].value);
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setNotice(null);
    setUserApprovedSend(false);
    try {
      const res = await meridianApi.generateOutreachDraft({
        companyId: selectedCompanyId || undefined,
        opportunityId: initialOpportunity?.id,
        contactId: selectedContactId || undefined,
        recipientName: recipientName.trim() || undefined,
        recipientRole: recipientRole.trim() || undefined,
        mode,
        goalType,
        channel,
        tone,
        customContext,
      });
      setSubjectOptions(res.generated.subjectLines);
      setSubjectLine(res.generated.subjectLines[0] || '');
      setBodyText(res.generated.bodyText);
      setLinkedinShortNote(res.generated.linkedinShortNote);
      setAiReasoning(res.generated.aiReasoning);
      setEvidenceUsed(res.generated.evidenceUsed);
      setProfile(res.profile);
      setActiveDraftId(null);
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!bodyText.trim()) return;
    if (activeDraftId) {
      await meridianApi.updateOutreachDraft(activeDraftId, {
        subjectLine,
        bodyText,
        recipientName,
        recipientRole,
        recipientEmail,
        recipientVerified,
      });
      setNotice({ type: 'success', title: 'Draft Updated', message: 'Changes saved to your outreach drafts.' });
    } else {
      const res = await meridianApi.saveOutreachDraft({
        companyId: selectedCompanyId || null,
        opportunityId: initialOpportunity?.id || null,
        contactId: selectedContactId || null,
        outreachMode: mode,
        goalType,
        channel,
        tone,
        subjectLine,
        bodyText,
        recipientName: recipientName || 'Target Recipient',
        recipientRole,
        recipientEmail,
        recipientVerified,
        aiReasoning,
        evidenceUsed,
      });
      setActiveDraftId(res.id);
      setNotice({ type: 'success', title: 'Draft Saved', message: 'Draft saved! Note: saved drafts are not counted as sent messages.' });
    }
    await loadWorkspace();
  };

  const handleConfirmSent = async () => {
    if (!recipientVerified) {
      setNotice({
        type: 'error',
        title: 'Recipient Verification Required',
        message: 'Confirm that you have verified the real recipient name and contact channel before logging as sent.',
      });
      return;
    }
    if (!userApprovedSend) {
      setNotice({
        type: 'error',
        title: 'Explicit Approval Required',
        message: 'Check the approval box confirming you reviewed and personally sent or authorized this message.',
      });
      return;
    }
    const targetCompany = companies.find((c) => c.id === selectedCompanyId);
    await meridianApi.confirmOutreachSent({
      draftId: activeDraftId,
      companyId: selectedCompanyId || null,
      companyName: targetCompany?.name || initialCompany?.name || '',
      contactId: selectedContactId || null,
      channel,
      recipientName: recipientName.trim() || 'Verified Recipient',
      recipientEmail: recipientEmail.trim(),
      subjectLine,
      bodyText,
      deliveryNote: deliveryNote.trim() || 'User-confirmed sent via external email/LinkedIn client',
      userApprovedSend: true,
      recipientVerified: true,
    });
    setUserApprovedSend(false);
    setNotice({
      type: 'success',
      title: 'Outreach Logged as Sent',
      message: 'Recorded in Outreach History and scheduled for Follow-up Intelligence (Day +5).',
    });
    await loadWorkspace();
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleUpdateResponse = async (id: string, responseStatus: ConnectOutreachHistoryItem['responseStatus']) => {
    await meridianApi.updateOutreachHistory(id, { responseStatus });
    await loadWorkspace();
  };

  return (
    <div className="space-y-6">
      {notice && (
        <StateBanner
          type={notice.type}
          title={notice.title}
          message={notice.message}
          actionLabel="Dismiss"
          onAction={() => setNotice(null)}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Configuration & Generation */}
        <div className="lg:col-span-5 m-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
            <Sparkles className="w-4 h-4" />
            AI Outreach Studio
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[11.5px] font-medium text-[var(--text-muted)] mb-1">Outreach Mode</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['recruiter', 'founder', 'mentor'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleModeChange(m)}
                    className={`py-2 px-2 rounded-xl text-[12px] font-medium capitalize border cursor-pointer ${
                      mode === m
                        ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-transparent'
                        : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                    }`}
                  >
                    {m === 'mentor' ? 'Engineer / Mentor' : m}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11.5px] font-medium text-[var(--text-muted)] mb-1">Goal</label>
                <select
                  value={goalType}
                  onChange={(e) => setGoalType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                >
                  {GOAL_OPTIONS[mode].map((g) => (
                    <option key={g.value} value={g.value}>{g.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[var(--text-muted)] mb-1">Channel / Format</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as typeof channel)}
                  className="w-full px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                >
                  <option value="cold_email">Cold Email</option>
                  <option value="linkedin_connect">LinkedIn Connection</option>
                  <option value="linkedin_followup">LinkedIn Follow-up</option>
                  <option value="thank_you">Thank-You Note</option>
                  <option value="referral_request">Referral Request</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[var(--text-muted)] mb-1">Target Company</label>
              <select
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              >
                <option value="">Select company (or general outreach)</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.category})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[var(--text-muted)] mb-1">Saved Contact (Optional)</label>
              <select
                value={selectedContactId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setSelectedContactId(cid);
                  const found = contacts.find((c) => c.id === cid);
                  if (found) {
                    setRecipientName(found.name);
                    setRecipientRole(found.role);
                    setRecipientEmail(found.verifiedEmail || '');
                  }
                }}
                className="w-full px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              >
                <option value="">Enter recipient manually below</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} — {c.role} ({c.company})</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Recipient Name (verified)"
                className="px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
              <input
                type="text"
                value={recipientRole}
                onChange={(e) => setRecipientRole(e.target.value)}
                placeholder="Recipient Role / Title"
                className="px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-medium text-[var(--text-muted)] mb-1">Tone</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['professional', 'friendly', 'concise'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    className={`py-1.5 rounded-xl text-[12px] font-medium capitalize border cursor-pointer ${
                      tone === t
                        ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)]/40 text-[var(--accent-olive-strong)]'
                        : 'bg-[var(--bg-surface-muted)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              rows={2}
              value={customContext}
              onChange={(e) => setCustomContext(e.target.value)}
              placeholder="Optional personal context (e.g., attended their tech talk, read engineering blog, SRM alumnus)..."
              className="w-full p-3 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />

            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={generating}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
              {generating ? 'Generating Grounded Draft...' : 'Generate Personalized Outreach'}
            </button>
          </div>

          {/* Grounded Evidence Preview */}
          {profile && (
            <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[11.5px] space-y-1">
              <div className="font-semibold text-[var(--text-primary)]">Profile Grounding Active</div>
              <div className="text-[var(--text-secondary)]">
                Using {profile.fullName} · {profile.projects.length} project(s) · {profile.skillsLedger.filter((s) => s.demonstratedProficiencyPct >= 40).length} verified skill(s).
              </div>
            </div>
          )}
        </div>

        {/* Right: Editor, AI Reasoning, Verification & Send Gate */}
        <div className="lg:col-span-7 space-y-4">
          <div className="m-surface rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-[16px] font-semibold">Draft Editor &amp; Verification</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy(`${subjectLine ? `Subject: ${subjectLine}\n\n` : ''}${bodyText}`)}
                  disabled={!bodyText}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer disabled:opacity-40"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[var(--status-success)]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveDraft()}
                  disabled={!bodyText}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] border border-[var(--accent-olive)]/30 cursor-pointer disabled:opacity-40"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Draft
                </button>
              </div>
            </div>

            {subjectOptions.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-[var(--text-muted)]">Subject Line Options (click to apply):</div>
                <div className="flex flex-wrap gap-1.5">
                  {subjectOptions.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSubjectLine(opt)}
                      className={`text-left text-[11.5px] px-2.5 py-1 rounded-lg border cursor-pointer ${
                        subjectLine === opt
                          ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)]/40 text-[var(--accent-olive-strong)]'
                          : 'bg-[var(--bg-surface-muted)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <input
              type="text"
              value={subjectLine}
              onChange={(e) => setSubjectLine(e.target.value)}
              placeholder="Subject line..."
              className="w-full px-3.5 py-2.5 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />

            <textarea
              rows={9}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              placeholder="Generate a draft on the left or write your personalized outreach message here..."
              className="w-full p-4 rounded-2xl text-[13.5px] leading-relaxed bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />

            {linkedinShortNote && (
              <div className="p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1">
                <div className="flex items-center justify-between text-[11.5px] font-semibold">
                  <span>LinkedIn Short Connection Note ({linkedinShortNote.length}/300 chars)</span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(linkedinShortNote)}
                    className="text-[var(--accent-olive-strong)] cursor-pointer"
                  >
                    Copy Note
                  </button>
                </div>
                <p className="text-[12px] text-[var(--text-secondary)]">{linkedinShortNote}</p>
              </div>
            )}

            {/* Why AI Selected These Achievements */}
            {(aiReasoning.length > 0 || evidenceUsed.length > 0) && (
              <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-2.5">
                <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--accent-olive-strong)]">
                  <ShieldCheck className="w-4 h-4" />
                  Why These Achievements Were Selected
                </div>
                <ul className="space-y-1 text-[12px] text-[var(--text-secondary)]">
                  {aiReasoning.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {evidenceUsed.map((ev, i) => (
                    <span key={i} title={ev.detail} className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                      {ev.label}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Recipient Verification & Explicit User Approval Gate */}
            <div className="p-4 rounded-2xl border border-[var(--status-warning)]/30 bg-[var(--status-warning-bg)]/40 space-y-3">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text-primary)]">
                <AlertTriangle className="w-4 h-4 text-[var(--status-warning)]" />
                Recipient Verification &amp; Explicit Send Confirmation
              </div>
              <p className="text-[12px] text-[var(--text-secondary)]">
                MERIDIAN never guesses email addresses and never auto-sends messages. Verify the real recipient contact details, send via your mail/LinkedIn client, and confirm below to track follow-ups.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="Verified recipient email (optional for LinkedIn)"
                  className="px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                />
                <input
                  type="text"
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="Delivery channel note (e.g. Sent via Gmail / LinkedIn)"
                  className="px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                />
              </div>

              <label className="flex items-start gap-2 text-[12px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={recipientVerified}
                  onChange={(e) => setRecipientVerified(e.target.checked)}
                  className="mt-0.5"
                />
                <span>I have verified the recipient’s real name, organization, and public contact channel/email.</span>
              </label>

              <label className="flex items-start gap-2 text-[12px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={userApprovedSend}
                  onChange={(e) => setUserApprovedSend(e.target.checked)}
                  className="mt-0.5"
                />
                <span>I explicitly approve and confirm that I sent (or am sending) this message personally.</span>
              </label>

              <div className="flex flex-wrap gap-2">
                {recipientEmail && (
                  <a
                    href={`mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subjectLine)}&body=${encodeURIComponent(bodyText)}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                  >
                    Open in Mail Client
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void handleConfirmSent()}
                  disabled={!bodyText.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Confirm &amp; Log as Sent
                </button>
              </div>
            </div>
          </div>

          {/* Saved Drafts & Outreach History */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="m-surface rounded-2xl p-4 space-y-2.5">
              <div className="text-[13px] font-semibold">Saved Drafts ({drafts.length})</div>
              {drafts.length === 0 ? (
                <p className="text-[12px] text-[var(--text-muted)]">No drafts saved yet.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {drafts.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setActiveDraftId(d.id);
                        setSubjectLine(d.subjectLine);
                        setBodyText(d.bodyText);
                        setRecipientName(d.recipientName);
                        setRecipientRole(d.recipientRole);
                        setRecipientEmail(d.recipientEmail);
                        setRecipientVerified(d.recipientVerified);
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-[12px] font-medium">
                        <span className="truncate">{d.recipientName || 'Draft'}</span>
                        <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-[var(--bg-surface)]">{d.status}</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">{d.subjectLine || d.channel}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="m-surface rounded-2xl p-4 space-y-2.5">
              <div className="text-[13px] font-semibold">Confirmed Sent History ({history.length})</div>
              {history.length === 0 ? (
                <p className="text-[12px] text-[var(--text-muted)]">No sent outreach logged yet.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {history.map((h) => (
                    <div key={h.id} className="p-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1.5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-semibold">{h.recipientName}</span>
                        <span className="text-[11px] text-[var(--text-muted)]">{formatShortDate(h.sentAt)}</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {h.companyName} · {h.channel}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <select
                          value={h.responseStatus}
                          onChange={(e) => void handleUpdateResponse(h.id, e.target.value as ConnectOutreachHistoryItem['responseStatus'])}
                          className="px-2 py-1 rounded-lg text-[11px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                        >
                          <option value="awaiting_reply">Awaiting Reply</option>
                          <option value="replied">Replied</option>
                          <option value="connected">Connected</option>
                          <option value="interview">Interview</option>
                          <option value="no_response">No Response</option>
                        </select>
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--status-success)]" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
