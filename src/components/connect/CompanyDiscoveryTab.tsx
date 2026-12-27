import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  ExternalLink,
  Filter,
  Globe,
  MapPin,
  Search,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  ConnectCompany,
  ConnectCompanyListItem,
  ConnectOpportunity,
} from '../../types/meridian';
import { ProgressBar, StateBanner } from '../ui/Primitives';
import { CompanyMonogram, TimingBadge, VerificationBadge } from './connectHelpers';

interface CompanyDiscoveryTabProps {
  onOpenCompany: (companyId: string) => void;
  onOpenOutreach: (company: ConnectCompany, opportunity?: ConnectOpportunity | null) => void;
}

export const CompanyDiscoveryTab: React.FC<CompanyDiscoveryTabProps> = ({
  onOpenCompany,
  onOpenOutreach,
}) => {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<ConnectCompanyListItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [domains, setDomains] = useState<string[]>([]);
  const [userDomains, setUserDomains] = useState<string[]>([]);

  const [q, setQ] = useState('');
  const [domain, setDomain] = useState('All');
  const [category, setCategory] = useState('All');
  const [size, setSize] = useState('All');
  const [fundingStage, setFundingStage] = useState('All');
  const [country, setCountry] = useState('All');
  const [workMode, setWorkMode] = useState('All');
  const [roleType, setRoleType] = useState('All');
  const [skill, setSkill] = useState('');
  const [hiringStatus, setHiringStatus] = useState('All');
  const [sort, setSort] = useState('relevance');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  const loadCompanies = async () => {
    setLoading(true);
    try {
      const res = await meridianApi.discoverCompanies({
        q,
        domain,
        category,
        size,
        fundingStage,
        country,
        workMode,
        roleType,
        skill,
        hiringStatus,
        sort,
      });
      setItems(res.companies);
      setCategories(res.filters.categories);
      setDomains(res.filters.domains);
      setUserDomains(res.userDomains);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCompanies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [domain, category, size, fundingStage, country, workMode, roleType, hiringStatus, sort]);

  const handleToggleSave = async (item: ConnectCompanyListItem) => {
    const next = item.match.status === 'saved' ? 'matched' : 'saved';
    await meridianApi.updateCompanyMatchStatus(item.company.id, next);
    setItems((prev) =>
      prev.map((row) =>
        row.company.id === item.company.id ? { ...row, match: { ...row.match, status: next } } : row
      )
    );
  };

  return (
    <div className="space-y-5">
      {/* Search & Filter Controls */}
      <div className="m-surface rounded-3xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void loadCompanies();
              }}
              placeholder="Search companies, products, specializations, or locations..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadCompanies()}
            className="px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
          >
            Search
          </button>
          <button
            type="button"
            onClick={() => setShowAdvancedFilters((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            {showAdvancedFilters ? 'Hide Filters' : 'All Filters'}
          </button>
        </div>

        {/* Primary Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            aria-label="Engineering domain"
            className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
          >
            <option value="All">All Engineering Domains</option>
            {domains.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Company category"
            className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
          >
            <option value="All">All Company Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={roleType}
            onChange={(e) => setRoleType(e.target.value)}
            aria-label="Opportunity type"
            className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
          >
            <option value="All">All Opportunity Types</option>
            <option value="internship">Internship</option>
            <option value="full_time">Full-Time</option>
            <option value="research">Research</option>
            <option value="collaboration">Collaboration</option>
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort companies"
            className="px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
          >
            <option value="relevance">Sort: Relevance &amp; Match Score</option>
            <option value="skills">Sort: Skill Compatibility</option>
            <option value="opportunities">Sort: Opportunity Availability</option>
            <option value="location">Sort: Location (A–Z)</option>
          </select>
        </div>

        {/* Advanced Filters */}
        {showAdvancedFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-[var(--border-subtle)]">
            <input
              type="text"
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              onBlur={() => void loadCompanies()}
              placeholder="Required skill (e.g. Python, STAAD, Verilog)"
              className="px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            />
            <select
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value)}
              className="px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            >
              <option value="All">Work Mode: Any</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Onsite">Onsite</option>
            </select>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            >
              <option value="All">Country: All</option>
              <option value="India">India</option>
              <option value="United States">United States</option>
              <option value="Germany">Germany</option>
              <option value="Switzerland">Switzerland</option>
              <option value="France">France</option>
            </select>
            <select
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            >
              <option value="All">Company Size: Any</option>
              <option value="11-50">11-50</option>
              <option value="51-200">51-200</option>
              <option value="201-500">201-500</option>
              <option value="1001-5000">1001-5000</option>
              <option value="5001-10000">5001-10000</option>
              <option value="10000+">10000+</option>
            </select>
            <select
              value={hiringStatus}
              onChange={(e) => setHiringStatus(e.target.value)}
              className="px-3 py-2 rounded-xl text-[12.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            >
              <option value="All">Hiring Status: All</option>
              <option value="verified_active">Verified Active Opening</option>
              <option value="careers_portal">Official Careers Page</option>
              <option value="speculative">Speculative Outreach</option>
            </select>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--text-muted)]">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5" />
            <span>
              Showing <strong className="text-[var(--text-primary)]">{items.length}</strong> organization(s) · Profile focus: {userDomains.join(', ')}
            </span>
          </div>
          {(domain !== 'All' || category !== 'All' || q || skill || workMode !== 'All' || country !== 'All' || size !== 'All' || roleType !== 'All' || hiringStatus !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setQ('');
                setDomain('All');
                setCategory('All');
                setSize('All');
                setFundingStage('All');
                setCountry('All');
                setWorkMode('All');
                setRoleType('All');
                setSkill('');
                setHiringStatus('All');
              }}
              className="text-[var(--accent-olive-strong)] font-medium cursor-pointer"
            >
              Reset all filters
            </button>
          )}
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <StateBanner type="loading" title="Scanning company intelligence" message="Evaluating domain alignment, verified skills, and public sources..." />
      ) : items.length === 0 ? (
        <StateBanner
          type="empty"
          title="No matching companies for these filters"
          message="Try broadening your engineering domain, location, or skill filter."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {items.map(({ company, match, verifiedOpeningsCount = 0 }) => (
            <div key={company.id} className="m-surface rounded-2xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <CompanyMonogram name={company.name} />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenCompany(company.id)}
                        className="font-display text-[16px] font-semibold hover:underline text-left cursor-pointer"
                      >
                        {company.name}
                      </button>
                      <div className="text-[12px] text-[var(--text-secondary)]">
                        {company.category} · {company.domains[0]}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3" /> {company.location} · {company.workModes.join('/')}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display text-[22px] font-semibold tabular-nums text-[var(--accent-olive-strong)]">
                      {match.compatibilityScore}%
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">Match</div>
                  </div>
                </div>

                <ProgressBar value={match.compatibilityScore} />

                <div className="flex flex-wrap items-center gap-1.5">
                  <VerificationBadge
                    status={verifiedOpeningsCount > 0 ? 'verified_opening' : company.hiringSignalStatus}
                  />
                  <TimingBadge status={match.timingStatus} />
                  {company.fundingStage && company.fundingStage !== 'Not disclosed' && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]">
                      {company.fundingStage}
                    </span>
                  )}
                </div>

                <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                  {match.explanation.summary}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {company.requiredSkills.slice(0, 5).map((sk) => {
                    const isMatched = match.matchedSkills.some((m) => m.name === sk);
                    return (
                      <span
                        key={sk}
                        className={`text-[11px] px-2 py-0.5 rounded-md border ${
                          isMatched
                            ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success)]/20'
                            : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                        }`}
                      >
                        {sk}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[12px]">
                  {company.websiteUrl && (
                    <a
                      href={company.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <Globe className="w-3.5 h-3.5" /> Site <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {company.careersUrl && (
                    <a
                      href={company.careersUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--accent-olive-strong)]"
                    >
                      <Briefcase className="w-3.5 h-3.5" /> Careers <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleSave(items.find((i) => i.company.id === company.id)!)}
                    className={`p-2 rounded-lg border text-[12px] cursor-pointer ${
                      match.status === 'saved' || match.status === 'shortlisted'
                        ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)]/40 text-[var(--accent-olive-strong)]'
                        : 'bg-[var(--bg-surface-muted)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                    title="Save company"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCompany(company.id)}
                    className="px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] cursor-pointer"
                  >
                    Why Match?
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenOutreach(company)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[12px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
                  >
                    <Send className="w-3 h-3" /> Outreach
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
