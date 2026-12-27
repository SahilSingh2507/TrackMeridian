import React, { useEffect, useState } from 'react';
import { Calendar, ExternalLink, Plus, Save } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { ConnectApplication, OpportunityTrackerStatus } from '../../types/meridian';
import { StateBanner } from '../ui/Primitives';
import { VerificationBadge, formatShortDate } from './connectHelpers';

const TRACKER_STATUSES: OpportunityTrackerStatus[] = [
  'Discovered',
  'Matched',
  'Opportunity Found',
  'Shortlisted',
  'Outreach Drafted',
  'Contacted',
  'Replied',
  'Interview',
  'Selected',
  'Rejected',
  'Closed',
];

export const OpportunityTrackerTab: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [apps, setApps] = useState<ConnectApplication[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [sourceFilter, setSourceFilter] = useState<string>('All');
  const [showAdd, setShowAdd] = useState(false);

  // Add form
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [sourceType, setSourceType] = useState<ConnectApplication['sourceType']>('verified_opening');
  const [sourceUrl, setSourceUrl] = useState('');
  const [opportunityType, setOpportunityType] = useState('internship');
  const [notes, setNotes] = useState('');

  // Edit panel
  const [editStatus, setEditStatus] = useState<OpportunityTrackerStatus>('Shortlisted');
  const [editAppliedDate, setEditAppliedDate] = useState('');
  const [editInterviewStage, setEditInterviewStage] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editResponseNotes, setEditResponseNotes] = useState('');
  const [editJd, setEditJd] = useState('');
  const [notice, setNotice] = useState('');

  const loadApps = async () => {
    setLoading(true);
    try {
      const res = await meridianApi.getConnectApplications();
      setApps(res.applications);
      if (res.applications.length) {
        const target = res.applications.find((a) => a.id === selectedId) || res.applications[0];
        selectApp(target);
      }
    } finally {
      setLoading(false);
    }
  };

  const selectApp = (a: ConnectApplication) => {
    setSelectedId(a.id);
    setEditStatus(a.status);
    setEditAppliedDate(a.appliedDate || '');
    setEditInterviewStage(a.interviewStage || '');
    setEditNotes(a.notes || '');
    setEditResponseNotes(a.responseNotes || '');
    setEditJd(a.jobDescription || '');
  };

  useEffect(() => {
    void loadApps();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !roleTitle.trim()) return;
    await meridianApi.createConnectApplication({
      companyName: companyName.trim(),
      roleTitle: roleTitle.trim(),
      sourceType,
      sourceUrl: sourceUrl.trim(),
      opportunityType,
      status: sourceType === 'verified_opening' ? 'Opportunity Found' : 'Shortlisted',
      notes: notes.trim(),
    });
    setCompanyName('');
    setRoleTitle('');
    setSourceUrl('');
    setNotes('');
    setShowAdd(false);
    setNotice('Opportunity added to tracker.');
    await loadApps();
  };

  const handleSaveSelected = async () => {
    if (!selectedId) return;
    await meridianApi.updateConnectApplication(selectedId, {
      status: editStatus,
      appliedDate: editAppliedDate,
      interviewStage: editInterviewStage,
      notes: editNotes,
      responseNotes: editResponseNotes,
      jobDescription: editJd,
    });
    setNotice('Opportunity progress saved.');
    await loadApps();
  };

  const filtered = apps.filter((a) => {
    if (statusFilter !== 'All' && a.status !== statusFilter) return false;
    if (sourceFilter !== 'All' && a.sourceType !== sourceFilter) return false;
    return true;
  });

  const selected = apps.find((a) => a.id === selectedId) || null;

  if (loading) {
    return <StateBanner type="loading" title="Loading Opportunity Tracker" message="Loading your saved applications, interview stages, and outreach targets..." />;
  }

  return (
    <div className="space-y-5">
      {notice && (
        <StateBanner type="success" title="Tracker Updated" message={notice} actionLabel="Dismiss" onAction={() => setNotice('')} />
      )}

      <div className="m-surface rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-[17px] font-semibold">Live Hiring &amp; Opportunity Tracker</h3>
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            Track opportunities across 11 pipeline statuses while keeping verified openings separate from speculative outreach.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
          >
            <option value="All">All Signal Types</option>
            <option value="verified_opening">Verified Openings</option>
            <option value="careers_portal">Official Careers Portals</option>
            <option value="speculative_outreach">Speculative Networking</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
          >
            <option value="All">All Statuses ({apps.length})</option>
            {TRACKER_STATUSES.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Track Opportunity
          </button>
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="m-surface rounded-3xl p-5 space-y-3">
          <h4 className="font-display text-[15px] font-semibold">Add Opportunity to Pipeline</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company Name *" className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]" />
            <input type="text" required value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder="Role Title *" className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]" />
            <input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="Original Source / Posting URL" className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]" />
            <select value={sourceType} onChange={(e) => setSourceType(e.target.value as ConnectApplication['sourceType'])} className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              <option value="verified_opening">Verified Job Opening</option>
              <option value="careers_portal">Official Careers Portal</option>
              <option value="speculative_outreach">Speculative Networking</option>
            </select>
            <select value={opportunityType} onChange={(e) => setOpportunityType(e.target.value)} className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              <option value="internship">Internship</option>
              <option value="full_time">Full-Time</option>
              <option value="research">Research</option>
              <option value="collaboration">Collaboration</option>
            </select>
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Initial notes" className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]" />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer">Save Opportunity</button>
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl text-[13px] bg-[var(--bg-surface-muted)] cursor-pointer">Cancel</button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <StateBanner
          type="empty"
          title="No tracked opportunities yet"
          message="Shortlist companies from Match Radar, track postings from Hiring Opportunities, or add a role above."
          actionLabel="Add First Opportunity"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-2.5">
            {filtered.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => selectApp(a)}
                className={`w-full text-left m-surface rounded-2xl p-4 space-y-1.5 cursor-pointer ${
                  selected?.id === a.id ? 'border-[var(--accent-olive)]' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[14.5px] font-semibold truncate">{a.roleTitle}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] shrink-0">
                    {a.status}
                  </span>
                </div>
                <div className="text-[12.5px] text-[var(--text-secondary)]">{a.companyName}</div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <VerificationBadge
                    status={
                      a.sourceType === 'verified_opening'
                        ? 'verified_active'
                        : a.sourceType === 'careers_portal'
                          ? 'careers_link_only'
                          : 'speculative'
                    }
                  />
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Verified {formatShortDate(a.lastVerifiedAt)}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {selected && (
            <div className="lg:col-span-7 m-surface rounded-3xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="font-display text-[18px] font-semibold">{selected.roleTitle}</h4>
                  <div className="text-[13px] text-[var(--text-secondary)]">
                    {selected.companyName} · {selected.opportunityType}
                  </div>
                </div>
                {selected.sourceUrl && (
                  <a href={selected.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] text-[var(--accent-olive-strong)]">
                    Source Link <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">Pipeline Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as OpportunityTrackerStatus)}
                    className="w-full px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                  >
                    {TRACKER_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">Application Date</label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="date"
                      value={editAppliedDate}
                      onChange={(e) => setEditAppliedDate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">Interview Progress</label>
                  <input
                    type="text"
                    value={editInterviewStage}
                    onChange={(e) => setEditInterviewStage(e.target.value)}
                    placeholder="e.g. OA / Round 1 / Final"
                    className="w-full px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">Attached Job Description / Link Notes</label>
                <textarea
                  rows={3}
                  value={editJd}
                  onChange={(e) => setEditJd(e.target.value)}
                  placeholder="Paste JD text or key requirements..."
                  className="w-full p-3 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">Personal Notes</label>
                  <textarea rows={3} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} className="w-full p-3 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">Recorded Responses</label>
                  <textarea rows={3} value={editResponseNotes} onChange={(e) => setEditResponseNotes(e.target.value)} className="w-full p-3 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]" />
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleSaveSelected()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
              >
                <Save className="w-4 h-4" /> Save Tracker Updates
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
