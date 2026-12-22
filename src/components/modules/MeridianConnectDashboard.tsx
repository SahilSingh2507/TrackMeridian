import React, { useEffect, useState } from 'react';
import { Plus, Send, Users } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { ConnectProfile } from '../../types/meridian';
import {
  EditorialBanner,
  MetricTile,
  ModuleSkeleton,
  StateBanner,
  SubNavTabs,
} from '../ui/Primitives';

export const MeridianConnectDashboard: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<ConnectProfile[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'contacts' | 'add'>('contacts');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [company, setCompany] = useState('');
  const [sharedContext, setSharedContext] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [notice, setNotice] = useState('');

  const loadConnections = async () => {
    try {
      const res = await meridianApi.getConnections();
      setProfiles(res.connections);
      if (res.connections.length) {
        const target =
          res.connections.find((c) => c.id === selectedId) ?? res.connections[0];
        setSelectedId(target.id);
        setDraftNote(target.outreachNote || '');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadConnections();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <ModuleSkeleton />;

  const selected = profiles.find((p) => p.id === selectedId) ?? profiles[0] ?? null;

  const handleAddConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !role.trim() || !company.trim()) return;
    await meridianApi.createConnection({
      name: name.trim(),
      role: role.trim(),
      company: company.trim(),
      sharedContext: sharedContext.trim(),
      outreachNote: `Hi ${name.trim().split(' ')[0]}, I'm exploring ${role.trim()} and would appreciate connecting on your work at ${company.trim()}.`,
    });
    setName('');
    setRole('');
    setCompany('');
    setSharedContext('');
    setNotice('Mentor / peer contact saved.');
    setActiveTab('contacts');
    await loadConnections();
  };

  const handleSaveOutreach = async (status: ConnectProfile['status']) => {
    if (!selected) return;
    await meridianApi.updateConnection(selected.id, { status, outreachNote: draftNote });
    setNotice(`Outreach note marked as "${status}".`);
    await loadConnections();
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <EditorialBanner
        imageSrc="/images/connect-network.jpg"
        imageAlt="Two engineers conversing over architectural sketches in a sunlit courtyard"
        visualKind="connect"
        eyebrow="MERIDIAN CONNECT"
        badge="Intentional Outreach"
        title="Organize your real alumni, mentor, and engineering outreach."
        description="Track real mentors, seniors, and hiring contacts you connect with—draft thoughtful context-first notes and log conversation follow-ups."
        actions={
          <button
            type="button"
            onClick={() => setActiveTab('add')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Contact
          </button>
        }
      />

      {notice && (
        <StateBanner
          type="success"
          title="Connection Saved"
          message={notice}
          actionLabel="Dismiss"
          onAction={() => setNotice('')}
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricTile label="Saved Contacts" value={profiles.length} />
        <MetricTile
          label="Sent / Active"
          value={
            profiles.filter((p) => p.status === 'Sent' || p.status === 'In Conversation')
              .length
          }
          tone="olive"
        />
        <MetricTile
          label="Drafts Ready"
          value={profiles.filter((p) => p.status === 'Draft Ready').length}
        />
      </div>

      <SubNavTabs
        tabs={[
          { id: 'contacts', label: 'Outreach Workspace', count: profiles.length },
          { id: 'add', label: 'Add Contact' },
        ]}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
      />

      {activeTab === 'add' ? (
        <form onSubmit={handleAddConnection} className="m-surface rounded-3xl p-6 max-w-xl space-y-4">
          <h3 className="font-display text-[17px] font-semibold">Add Mentor or Professional Contact</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contact Name *"
              className="px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
            <input
              type="text"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Role / Title *"
              className="px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
            <input
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company / Lab *"
              className="px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
            <input
              type="text"
              value={sharedContext}
              onChange={(e) => setSharedContext(e.target.value)}
              placeholder="Shared context (e.g. SRM Alumni)"
              className="px-3.5 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl text-[13.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
          >
            Save Contact
          </button>
        </form>
      ) : profiles.length === 0 ? (
        <StateBanner
          type="empty"
          title="No outreach contacts added yet"
          message="Add real alumni, mentors, or engineers you want to reach out to and keep your outreach notes organized here."
          actionLabel="Add First Contact"
          onAction={() => setActiveTab('add')}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            {profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedId(p.id);
                  setDraftNote(p.outreachNote || '');
                }}
                className={`w-full text-left m-surface rounded-2xl p-4 space-y-1 cursor-pointer ${
                  selected?.id === p.id ? 'border-[var(--accent-olive)]' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-[15.5px] font-semibold">{p.name}</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--bg-surface-muted)]">
                    {p.status}
                  </span>
                </div>
                <div className="text-[12.5px] text-[var(--text-secondary)]">
                  {p.role} · {p.company}
                </div>
                {p.sharedContext && (
                  <div className="text-[11.5px] text-[var(--text-muted)]">{p.sharedContext}</div>
                )}
              </button>
            ))}
          </div>

          {selected && (
            <div className="lg:col-span-7 m-surface rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--accent-olive-strong)]">
                <Users className="w-4 h-4" />
                <span>
                  {selected.name} · {selected.company}
                </span>
              </div>
              <textarea
                rows={5}
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                className="w-full p-4 rounded-2xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveOutreach('Sent')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Mark as Sent
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveOutreach('In Conversation')}
                  className="px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                >
                  Mark In Conversation
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
