import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Globe,
  GraduationCap,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  Youtube,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import { IndustryResourceBundle, IndustryVideoResource } from '../../types/meridian';

interface IndustryResourceEngineProps {
  resources: IndustryResourceBundle;
}

const TIER_LABEL: Record<IndustryVideoResource['sourceTier'], string> = {
  industry_practitioner: 'Industry Practitioner',
  tool_expert: 'Professional Tool Expert',
  case_study_creator: 'Case-Study Creator',
  technical_educator: 'Technical Educator',
  supplementary_academic: 'Supplementary Academic',
};

export const IndustryResourceEngine: React.FC<IndustryResourceEngineProps> = ({
  resources,
}) => {
  const [liveStatus, setLiveStatus] = useState<
    Record<string, { verified: boolean; message: string }>
  >({});
  const [verifyingId, setVerifyingId] = useState<string>('');

  const handleVerifyLive = async (item: IndustryVideoResource) => {
    setVerifyingId(item.id);
    try {
      const res = await meridianApi.verifyYouTubeResource(item.videoUrl);
      setLiveStatus((prev) => ({
        ...prev,
        [item.id]: {
          verified: res.verified,
          message: res.verified
            ? `Verified live via oEmbed: "${res.title}" (${res.authorName})`
            : res.reason || 'Could not verify video URL live.',
        },
      }));
    } catch {
      setLiveStatus((prev) => ({
        ...prev,
        [item.id]: { verified: false, message: 'Verification check failed.' },
      }));
    } finally {
      setVerifyingId('');
    }
  };

  const renderCard = (item: IndustryVideoResource, isAcademic = false) => {
    const live = liveStatus[item.id];
    const isVerified = live ? live.verified : item.verificationStatus === 'verified';

    return (
      <div
        key={item.id}
        className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
          isAcademic
            ? 'bg-[var(--bg-surface-muted)]/60 border-[var(--border-subtle)]'
            : 'bg-[var(--bg-canvas)]/70 border-[var(--border-subtle)]'
        }`}
      >
        <div className="space-y-3">
          {/* Thumbnail if verified YouTube video ID exists */}
          {item.thumbnailUrl ? (
            <a
              href={item.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block relative rounded-xl overflow-hidden border border-[var(--border-subtle)] aspect-video bg-[#0F172A] group"
            >
              <img
                src={item.thumbnailUrl}
                alt={item.videoTitle}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                <PlayCircle className="w-10 h-10 text-white drop-shadow" />
              </div>
            </a>
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-muted)] p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                <Youtube className="w-4 h-4 text-[#DC2626] shrink-0" />
                <span>Practitioner Channel / Curated Topic Search</span>
              </div>
              <span className="text-[11px] font-mono-tech text-[var(--text-muted)]">
                {item.duration}
              </span>
            </div>
          )}

          {/* Badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                isVerified
                  ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                  : 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
              }`}
            >
              {isVerified ? (
                <ShieldCheck className="w-3 h-3" />
              ) : (
                <ShieldAlert className="w-3 h-3" />
              )}
              <span>{isVerified ? 'Verified' : 'Unverified Video'}</span>
            </span>

            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
              {TIER_LABEL[item.sourceTier]}
            </span>

            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
              <Globe className="w-3 h-3" />
              {item.creatorRegion} · {item.language}
            </span>
          </div>

          {/* Title & Creator */}
          <div>
            <h4 className="font-display text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
              {item.videoTitle}
            </h4>
            <div className="text-[12.5px] font-medium text-[var(--accent-olive-strong)] mt-0.5">
              {item.creatorName}
            </div>
            <div className="text-[11.5px] text-[var(--text-muted)]">{item.creatorCredential}</div>
          </div>

          <div className="text-[11.5px] text-[var(--text-muted)] flex flex-wrap gap-3">
            <span>Duration: {item.duration}</span>
            <span>Difficulty: {item.difficulty}</span>
          </div>

          {/* Skills Covered */}
          <div className="flex flex-wrap gap-1">
            {item.skillsCovered.map((sk) => (
              <span
                key={sk}
                className="px-2 py-0.5 rounded-md text-[11px] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]"
              >
                {sk}
              </span>
            ))}
          </div>

          <div className="space-y-1 text-[12.5px] text-[var(--text-secondary)] border-t border-[var(--border-subtle)] pt-2.5">
            <p>
              <strong className="text-[var(--text-primary)]">Why Recommended: </strong>
              {item.whyRecommended}
            </p>
            <p>
              <strong className="text-[var(--text-primary)]">Industry Relevance: </strong>
              {item.industryRelevance}
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Verification: {item.verificationSource}
            </p>
          </div>

          {live && (
            <div
              className={`p-2 rounded-xl text-[11.5px] flex items-start gap-1.5 ${
                live.verified
                  ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                  : 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
              }`}
            >
              {live.verified ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              )}
              <span>{live.message}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <a
            href={item.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90"
          >
            <span>{item.videoId ? 'Watch Video' : 'Open Practitioner Search'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {item.videoId && (
            <button
              type="button"
              onClick={() => void handleVerifyLive(item)}
              disabled={verifyingId === item.id}
              className="px-2.5 py-1.5 rounded-xl text-[11.5px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--accent-olive)] cursor-pointer"
            >
              {verifyingId === item.id ? 'Checking...' : 'Re-verify Live'}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <section className="m-surface rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-olive-strong)]">
              <Youtube className="w-4 h-4 text-[#DC2626]" />
              <span>IndustryResourceEngine · Practitioner-First Video Library</span>
            </div>
            <h3 className="font-display text-[20px] font-semibold mt-0.5">
              Indian &amp; International Industry Practitioners for {resources.roleTitle}
            </h3>
            <p className="text-[12.5px] text-[var(--text-secondary)]">
              Prioritizes working engineers, tool specialists, and case-study creators. Any entry without an individual verified YouTube Watch ID is transparently marked <strong>Unverified Video</strong> rather than fabricated.
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-medium ${
              resources.youtubeApiConfigured
                ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                : 'bg-[var(--bg-surface-muted)] text-[var(--text-muted)]'
            }`}
          >
            {resources.youtubeApiConfigured
              ? 'YouTube Data API v3 Active'
              : 'Curated Verified + Honest Unverified Mode (Add YOUTUBE_API_KEY in .env for live API lookup)'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {resources.primaryIndustryResources.map((item) => renderCard(item, false))}
        </div>
      </section>

      {resources.supplementaryAcademicResources.length > 0 && (
        <section className="m-surface rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-[var(--text-muted)]" />
            <div>
              <h4 className="font-display text-[15.5px] font-semibold">
                Supplementary Academic References (Foundational Theory Only)
              </h4>
              <p className="text-[12px] text-[var(--text-muted)]">
                University lecture portals appear strictly as supplementary references—never as the primary industry source.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {resources.supplementaryAcademicResources.map((item) => renderCard(item, true))}
          </div>
        </section>
      )}
    </div>
  );
};
