import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Clock, Copy, Sparkles, XCircle } from 'lucide-react';
import { meridianApi } from '../../services/api';
import { ConnectFollowUp } from '../../types/meridian';
import { StateBanner } from '../ui/Primitives';
import { formatShortDate } from './connectHelpers';

export const FollowUpIntelligenceTab: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [followUps, setFollowUps] = useState<ConnectFollowUp[]>([]);
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string>('');
  const [notice, setNotice] = useState('');

  const loadFollowUps = async () => {
    setLoading(true);
    try {
      const res = await meridianApi.getConnectFollowUps();
      setFollowUps(res.followUps);
      const map: Record<string, string> = {};
      res.followUps.forEach((f) => {
        map[f.id] = f.suggestedDraft;
      });
      setDraftEdits(map);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFollowUps();
  }, []);

  const handleStatus = async (id: string, status: ConnectFollowUp['status']) => {
    await meridianApi.updateConnectFollowUp(id, {
      status,
      suggestedDraft: draftEdits[id],
    });
    setNotice(`Follow-up updated to "${status}".`);
    await loadFollowUps();
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(''), 1800);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return <StateBanner type="loading" title="Analyzing Follow-Up Timing" message="Checking outreach dates and pending replies..." />;
  }

  return (
    <div className="space-y-5">
      {notice && (
        <StateBanner type="success" title="Follow-Up Updated" message={notice} actionLabel="Dismiss" onAction={() => setNotice('')} />
      )}

      <div className="m-surface rounded-3xl p-5 space-y-1">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
          <Clock className="w-3.5 h-3.5" />
          Follow-Up Intelligence
        </div>
        <h3 className="font-display text-[17px] font-semibold">
          Pending Replies, Recommended Timing &amp; Context-Aware Follow-Up Drafts
        </h3>
        <p className="text-[12.5px] text-[var(--text-secondary)]">
          Follow-ups are never sent automatically. Review the suggested timing, customize the draft, copy/send manually, and mark completed once sent.
        </p>
      </div>

      {followUps.length === 0 ? (
        <StateBanner
          type="empty"
          title="No pending follow-ups"
          message="Confirm sending an outreach note in AI Outreach Studio to start tracking reply windows and follow-up timing."
        />
      ) : (
        <div className="space-y-4">
          {followUps.map((fu) => (
            <div key={fu.id} className="m-surface rounded-2xl p-5 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-display text-[15.5px] font-semibold">{fu.recipientName}</h4>
                    {fu.companyName && <span className="text-[12.5px] text-[var(--text-secondary)]">· {fu.companyName}</span>}
                    <span
                      className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium ${
                        fu.dueNow
                          ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                          : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {fu.dueNow ? 'Follow-up Recommended Now' : `Recommended: ${formatShortDate(fu.recommendedDate)}`}
                    </span>
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                    Sent {formatShortDate(fu.sentAt)} ({fu.daysSinceSent} day(s) ago) · Channel: {fu.channel} · Status: {fu.status}
                  </div>
                </div>
                <span className="text-[11px] uppercase px-2.5 py-1 rounded-full bg-[var(--bg-surface-muted)] font-semibold">
                  {fu.priority} priority
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[12.5px] space-y-1">
                <div>
                  <strong className="text-[var(--text-primary)]">Conversation Summary: </strong>
                  <span className="text-[var(--text-secondary)]">{fu.contextSummary}</span>
                </div>
                <div className="flex items-start gap-1.5 text-[var(--accent-olive-strong)]">
                  <Sparkles className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span><strong>Next Best Action: </strong>{fu.nextBestAction}</span>
                </div>
              </div>

              <textarea
                rows={4}
                value={draftEdits[fu.id] ?? fu.suggestedDraft}
                onChange={(e) => setDraftEdits((prev) => ({ ...prev, [fu.id]: e.target.value }))}
                className="w-full p-3.5 rounded-2xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy(fu.id, draftEdits[fu.id] ?? fu.suggestedDraft)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                >
                  {copiedId === fu.id ? <Check className="w-3.5 h-3.5 text-[var(--status-success)]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === fu.id ? 'Copied' : 'Copy Follow-Up Draft'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleStatus(fu.id, 'completed')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark Follow-Up Sent (User Confirmed)
                </button>
                <button
                  type="button"
                  onClick={() => void handleStatus(fu.id, 'dismissed')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[12px] text-[var(--text-muted)] cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" /> Dismiss
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
