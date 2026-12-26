import React, { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, ChevronRight, Compass, Layers, Search, Sparkles, X } from 'lucide-react';
import {
  IndustryCatalogDomain,
  IndustryCatalogRoleSummary,
  IndustryCoverageReport,
} from '../../types/meridian';

interface IndustryCareerExplorerProps {
  domains: IndustryCatalogDomain[];
  benchmarkRoles: IndustryCatalogRoleSummary[];
  coverageReport: IndustryCoverageReport | null;
  selectedRoleId: string;
  onSelectRole: (roleId: string) => void;
}

export const IndustryCareerExplorer: React.FC<IndustryCareerExplorerProps> = ({
  domains,
  benchmarkRoles,
  coverageReport,
  selectedRoleId,
  onSelectRole,
}) => {
  const [selectedDomainId, setSelectedDomainId] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [showCoverage, setShowCoverage] = useState(false);

  const filteredRoles = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool =
      selectedDomainId === 'ALL'
        ? domains.flatMap((d) => d.roles)
        : domains.find((d) => d.categoryId === selectedDomainId)?.roles || [];
    if (!q) return pool;
    return pool.filter(
      (r) =>
        r.roleTitle.toLowerCase().includes(q) ||
        r.specializationName.toLowerCase().includes(q) ||
        r.domainName.toLowerCase().includes(q) ||
        r.coreSkills.some((s) => s.toLowerCase().includes(q))
    );
  }, [domains, selectedDomainId, query]);

  return (
    <section className="m-surface rounded-3xl p-6 sm:p-7 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
            <Compass className="w-3.5 h-3.5" />
            <span>Industry-First Career Architecture</span>
          </div>
          <h3 className="font-display text-[20px] sm:text-[23px] font-semibold text-[var(--text-primary)]">
            Explore Real Engineering Job Roles Across Every Discipline
          </h3>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Domain &rarr; Specialization &rarr; Industry Job Role &rarr; Skill Map &rarr; Handwritten Notes &rarr; Industry Tools &rarr; Projects &rarr; Placement Prep
          </p>
        </div>

        {coverageReport && (
          <button
            type="button"
            onClick={() => setShowCoverage((v) => !v)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] hover:border-[var(--accent-olive)] cursor-pointer"
          >
            <BarChart3 className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            <span>
              {showCoverage ? 'Hide Content Coverage' : `Coverage Report (${coverageReport.totalDisciplines} Disciplines)`}
            </span>
          </button>
        )}
      </div>

      {/* Benchmark Role Quick Launchers */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          <Sparkles className="w-3.5 h-3.5 text-[var(--accent-olive-strong)]" />
          <span>8 Validated Multidisciplinary Benchmark Roles</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {benchmarkRoles.map((role) => {
            const active = role.roleId === selectedRoleId;
            return (
              <button
                key={role.roleId}
                type="button"
                onClick={() => onSelectRole(role.roleId)}
                className={`px-3.5 py-2 rounded-xl text-[12.5px] font-medium border transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)] shadow-xs'
                    : 'bg-[var(--bg-canvas)]/70 text-[var(--text-primary)] border-[var(--border-subtle)] hover:border-[var(--accent-olive)]'
                }`}
              >
                <span>{role.roleTitle}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Transparent Content Coverage Matrix */}
      {showCoverage && coverageReport && (
        <div className="rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="font-display text-[15px] font-semibold">
                Transparent Multidisciplinary Content Coverage Report
              </h4>
              <p className="text-[12px] text-[var(--text-muted)]">
                {coverageReport.totalDisciplines} Engineering Domains · {coverageReport.totalSpecializations} Specializations · {coverageReport.benchmarkRolesVerified} Deeply Audited Benchmark Roles
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCoverage(false)}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px] border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-2 pr-3">Benchmark Role</th>
                  <th className="py-2 pr-3">Domain</th>
                  <th className="py-2 pr-3">Skills (Essential/Total)</th>
                  <th className="py-2 pr-3">Topics / Exercises</th>
                  <th className="py-2 pr-3">Tools</th>
                  <th className="py-2 pr-3">Projects</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {coverageReport.benchmarkChecks.map((b) => (
                  <tr key={b.roleId} className="border-b border-[var(--border-subtle)]/60">
                    <td className="py-2 pr-3 font-semibold text-[var(--text-primary)]">{b.roleTitle}</td>
                    <td className="py-2 pr-3 text-[var(--text-secondary)]">{b.domainName}</td>
                    <td className="py-2 pr-3 tabular-nums">{b.essentialSkillsCount} / {b.totalSkillsCount}</td>
                    <td className="py-2 pr-3 tabular-nums">{b.topicsCount} / {b.exercisesCount}</td>
                    <td className="py-2 pr-3 tabular-nums">{b.toolsCount}</td>
                    <td className="py-2 pr-3 tabular-nums">{b.projectsCount}</td>
                    <td className="py-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--status-success-bg)] text-[var(--status-success)] text-[11px] font-medium">
                        <CheckCircle2 className="w-3 h-3" />
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Search + Discipline Filter */}
      <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter job roles across Civil, Mechanical, Electrical, ECE, Aerospace, Chemical, CS/AI..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-olive)]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedDomainId('ALL')}
            className={`px-3 py-1 rounded-full text-[12px] font-medium border cursor-pointer ${
              selectedDomainId === 'ALL'
                ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
            }`}
          >
            All Domains ({domains.reduce((s, d) => s + d.roles.length, 0)})
          </button>
          {domains.map((dom) => (
            <button
              key={dom.categoryId}
              type="button"
              onClick={() => setSelectedDomainId(dom.categoryId)}
              className={`px-3 py-1 rounded-full text-[12px] font-medium border cursor-pointer ${
                selectedDomainId === dom.categoryId
                  ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
              }`}
            >
              {dom.name} ({dom.roles.length})
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
          {filteredRoles.slice(0, 36).map((role) => {
            const active = role.roleId === selectedRoleId;
            return (
              <button
                key={role.roleId}
                type="button"
                onClick={() => onSelectRole(role.roleId)}
                className={`p-3.5 rounded-2xl border text-left transition-all flex items-start justify-between gap-2 cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-olive-soft)] border-[var(--accent-olive)]'
                    : 'bg-[var(--bg-canvas)]/65 border-[var(--border-subtle)] hover:border-[var(--accent-olive)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--accent-olive-strong)] truncate">
                    <Layers className="w-3 h-3 shrink-0" />
                    <span className="truncate">{role.domainName}</span>
                  </div>
                  <div className="font-display text-[14px] font-semibold text-[var(--text-primary)] mt-0.5">
                    {role.roleTitle}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-muted)] truncate mt-0.5">
                    {role.coreSkills.slice(0, 3).join(' · ')}
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-1" />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
