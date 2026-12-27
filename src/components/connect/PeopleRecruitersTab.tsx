import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus, Send, Trash2, Users } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { ConnectCompany, ConnectProfile } from '../../types/meridian';
import { StateBanner } from '../ui/Primitives';

interface PeopleRecruitersTabProps {
  onOpenOutreach: (
    company: ConnectCompany | null,
    contact?: ConnectProfile | null,
    mode?: 'recruiter' | 'founder' | 'mentor'
  ) => void;
}

export const PeopleRecruitersTab: React.FC<PeopleRecruitersTabProps> = ({ onOpenOutreach }) => {
  const [loading, setLoading] = useState(true);
  const [contacts, setContacts] = useState<ConnectProfile[]>([]);
  const [companies, setCompanies] = useState<ConnectCompany[]>([]);
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [company, setCompany] = useState('');
  const [contactType, setContactType] = useState<ConnectProfile['contactType']>('recruiter');
  const [sharedContext, setSharedContext] = useState('');
  const [publicProfileUrl, setPublicProfileUrl] = useState('');
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [conRes, cmpRes] = await Promise.all([
        meridianApi.getConnections(),
        meridianApi.discoverCompanies({}),
      ]);
      setContacts(conRes.connections);
      setCompanies(cmpRes.companies.map((c) => c.company));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !role.trim() || !company.trim()) return;
    await meridianApi.createConnection({
      name: name.trim(),
      role: role.trim(),
      company: company.trim(),
      contactType,
      sharedContext: sharedContext.trim(),
      publicProfileUrl: publicProfileUrl.trim(),
      verifiedEmail: verifiedEmail.trim(),
      emailVerifiedByUser: Boolean(verifiedEmail.trim()),
      sourceAttribution: 'User Verified Contact',
    });
    setName('');
    setRole('');
    setCompany('');
    setSharedContext('');
    setPublicProfileUrl('');
    setVerifiedEmail('');
    setShowAdd(false);
    setNotice('Contact saved safely.');
    await loadData();
  };

  const handleDelete = async (id: string) => {
    await meridianApi.deleteConnection(id);
    setNotice('Contact removed.');
    await loadData();
  };

  const publicLeadersList = companies.flatMap((c) =>
    c.publicLeaders.map((l) => ({ company: c, leader: l }))
  );

  if (loading) {
    return <StateBanner type="loading" title="Loading People & Recruiters" message="Fetching your saved contacts and verified public leadership directory..." />;
  }

  return (
    <div className="space-y-6">
      {notice && (
        <StateBanner type="success" title="Contacts Updated" message={notice} actionLabel="Dismiss" onAction={() => setNotice('')} />
      )}

      <div className="m-surface rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-[17px] font-semibold">People, Recruiters &amp; Founder Connect</h3>
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            Manage real recruiters, alumni, mentors, and verified public company leaders. MERIDIAN never fabricates personal email addresses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Verified Contact
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="m-surface rounded-3xl p-5 space-y-3">
          <h4 className="font-display text-[15px] font-semibold">Add Real Contact</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name *" className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]" />
            <input type="text" required value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role / Title *" className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]" />
            <input type="text" required value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Organization *" className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]" />
            <select value={contactType} onChange={(e) => setContactType(e.target.value as ConnectProfile['contactType'])} className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
              <option value="recruiter">Recruiter</option>
              <option value="founder">Founder</option>
              <option value="engineer">Engineer</option>
              <option value="mentor">Mentor</option>
              <option value="alumni">Alumni</option>
            </select>
            <input type="url" value={publicProfileUrl} onChange={(e) => setPublicProfileUrl(e.target.value)} placeholder="LinkedIn / Public Profile URL" className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]" />
            <input type="email" value={verifiedEmail} onChange={(e) => setVerifiedEmail(e.target.value)} placeholder="Verified Email (only if known)" className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]" />
          </div>
          <input type="text" value={sharedContext} onChange={(e) => setSharedContext(e.target.value)} placeholder="Shared context (e.g. SRM Alumni, met at conference)" className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]" />
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer">Save Contact</button>
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-xl text-[13px] bg-[var(--bg-surface-muted)] cursor-pointer">Cancel</button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Saved User Contacts */}
        <div className="lg:col-span-6 space-y-3">
          <h4 className="font-display text-[15px] font-semibold">Your Saved Network ({contacts.length})</h4>
          {contacts.length === 0 ? (
            <StateBanner
              type="empty"
              title="No saved contacts yet"
              message="Add recruiters, mentors, alumni, or founders you've researched or met."
              actionLabel="Add Contact"
              onAction={() => setShowAdd(true)}
            />
          ) : (
            <div className="space-y-3">
              {contacts.map((c) => (
                <div key={c.id} className="m-surface rounded-2xl p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-[15px] font-semibold">{c.name}</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--bg-surface-muted)] capitalize">
                          {c.contactType || 'mentor'}
                        </span>
                      </div>
                      <div className="text-[12.5px] text-[var(--text-secondary)]">
                        {c.role} · {c.company}
                      </div>
                      {c.sharedContext && <div className="text-[11.5px] text-[var(--text-muted)]">{c.sharedContext}</div>}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(c.id)}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--status-error)] cursor-pointer"
                      aria-label="Delete contact"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                    <div className="flex items-center gap-3 text-[11.5px]">
                      <span className="px-2 py-0.5 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">{c.status}</span>
                      {c.publicProfileUrl && (
                        <a href={c.publicProfileUrl} target="_blank" rel="noreferrer" className="text-[var(--accent-olive-strong)] inline-flex items-center gap-1">
                          Profile <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenOutreach(
                          companies.find((cmp) => cmp.name.toLowerCase() === c.company.toLowerCase()) || null,
                          c,
                          c.contactType === 'founder' ? 'founder' : c.contactType === 'recruiter' ? 'recruiter' : 'mentor'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                    >
                      <Send className="w-3 h-3" /> Outreach Studio
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Public Founder & Leadership Directory */}
        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <h4 className="font-display text-[15px] font-semibold">Verified Public Founders &amp; Leaders ({publicLeadersList.length})</h4>
          </div>
          <div className="space-y-2.5">
            {publicLeadersList.map(({ company: cmp, leader }, idx) => (
              <div key={`${cmp.id}-${idx}`} className="m-surface rounded-2xl p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="font-display text-[14.5px] font-semibold">{leader.name}</div>
                  <div className="text-[12px] text-[var(--text-secondary)]">{leader.role} · {cmp.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">Source: {leader.source}</div>
                </div>
                <div className="flex items-center gap-2">
                  {leader.profileUrl && (
                    <a href={leader.profileUrl} target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onOpenOutreach(
                        cmp,
                        {
                          id: '',
                          name: leader.name,
                          role: leader.role,
                          company: cmp.name,
                          sharedContext: leader.source,
                          status: 'Draft Ready',
                          outreachNote: '',
                          updatedAt: '',
                        },
                        'founder'
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                  >
                    <Send className="w-3 h-3" /> Draft
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
