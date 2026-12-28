import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Flame, Layers, Trophy } from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  ActivityCategory,
  PassportActivityDay,
  PassportActivityReport,
} from '../../types/meridian';
import { StateBanner } from '../ui/Primitives';

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const FULL_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatReadableDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return `${FULL_MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

function formatActivityCountLabel(count: number): string {
  if (count === 0) return 'No activities completed';
  if (count === 1) return '1 activity completed';
  return `${count} activities completed`;
}

function formatTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

interface GridCell {
  dateKey: string | null;
  dayNum: number;
  monthIndex: number;
  dayData: PassportActivityDay | null;
}

interface CalendarGrid {
  weeks: GridCell[][];
  monthMarkers: { month: string; weekIndex: number }[];
}

function buildYearGrid(year: number, daysMap: Record<string, PassportActivityDay>): CalendarGrid {
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const dec31 = new Date(Date.UTC(year, 11, 31));
  const startOffset = jan1.getUTCDay(); // 0 = Sun ... 6 = Sat

  const cells: GridCell[] = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push({ dateKey: null, dayNum: 0, monthIndex: -1, dayData: null });
  }

  for (let dt = new Date(jan1); dt <= dec31; dt.setUTCDate(dt.getUTCDate() + 1)) {
    const key = dt.toISOString().slice(0, 10);
    cells.push({
      dateKey: key,
      dayNum: dt.getUTCDate(),
      monthIndex: dt.getUTCMonth(),
      dayData: daysMap[key] || null,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ dateKey: null, dayNum: 0, monthIndex: -1, dayData: null });
  }

  const weeks: GridCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  const monthMarkers: { month: string; weekIndex: number }[] = [];
  const seenMonths = new Set<number>();
  weeks.forEach((week, weekIndex) => {
    for (const cell of week) {
      if (cell.dateKey && cell.dayNum === 1 && !seenMonths.has(cell.monthIndex)) {
        seenMonths.add(cell.monthIndex);
        monthMarkers.push({ month: MONTH_NAMES[cell.monthIndex], weekIndex });
      }
    }
  });

  return { weeks, monthMarkers };
}

const HEATMAP_COLORS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'var(--heatmap-0)',
  1: 'var(--heatmap-1)',
  2: 'var(--heatmap-2)',
  3: 'var(--heatmap-3)',
  4: 'var(--heatmap-4)',
};

const CATEGORY_BADGE_STYLE: Record<ActivityCategory, string> = {
  'Coding Arena': 'bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] border-[var(--accent-olive)]/30',
  'Practice Arena': 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success)]/25',
  'Learning Hub': 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border-[var(--border-subtle)]',
  'Career Roadmap': 'bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] border-[var(--accent-olive)]/25',
  Projects: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning)]/25',
  Certifications: 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success)]/30',
};

export const ActivityHeatmapSection: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedYear, setSelectedYear] = useState<number | undefined>(undefined);
  const [report, setReport] = useState<PassportActivityReport | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{
    dateKey: string;
    count: number;
    categories: ActivityCategory[];
  } | null>(null);
  const [selectedDateKey, setSelectedDateKey] = useState<string>('');

  const loadActivity = async (yearToFetch?: number) => {
    setLoading(true);
    setError('');
    try {
      const data = await meridianApi.getPassportActivity(yearToFetch);
      setReport(data);
      setSelectedYear(data.selectedYear);

      const activeKeys = Object.keys(data.days).sort().reverse();
      if (data.todayLocal.startsWith(`${data.selectedYear}-`)) {
        setSelectedDateKey(data.todayLocal);
      } else if (activeKeys.length > 0) {
        setSelectedDateKey(activeKeys[0]);
      } else {
        setSelectedDateKey(`${data.selectedYear}-01-01`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load activity streak history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadActivity(selectedYear);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleYearChange = (nextYear: number) => {
    setSelectedYear(nextYear);
    setHoveredCell(null);
    void loadActivity(nextYear);
  };

  const grid = useMemo(() => {
    if (!report) return null;
    return buildYearGrid(report.selectedYear, report.days);
  }, [report]);

  const inspectedDateKey = hoveredCell?.dateKey || selectedDateKey;
  const inspectedDay = inspectedDateKey && report ? report.days[inspectedDateKey] || null : null;

  return (
    <section
      aria-labelledby="meridian-activity-consistency-heading"
      className="m-surface rounded-3xl p-6 sm:p-7 space-y-5"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-olive-strong)]">
            My Activity &amp; Consistency
          </div>
          <h3
            id="meridian-activity-consistency-heading"
            className="font-display text-[19px] sm:text-[21px] font-semibold text-[var(--text-primary)]"
          >
            Coding &amp; Learning Activity Heatmap
          </h3>
        </div>

        {report && (
          <div className="flex items-center gap-2">
            <label htmlFor="passport-year-select" className="text-[12px] text-[var(--text-muted)]">
              Year
            </label>
            <select
              id="passport-year-select"
              value={report.selectedYear}
              onChange={(e) => handleYearChange(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl text-[13px] font-medium bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] cursor-pointer"
            >
              {report.availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <StateBanner
          type="error"
          title="Could not load activity tracker"
          message={error}
          actionLabel="Retry"
          onAction={() => void loadActivity(selectedYear)}
        />
      )}

      {loading && !report ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-2xl skeleton-line" />
            ))}
          </div>
          <div className="h-36 rounded-2xl skeleton-line" />
        </div>
      ) : report && grid ? (
        <>
          {/* Compact LeetCode-style Activity Statistics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl p-4 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Total Active Days
                </div>
                <div className="mt-1 font-display text-[24px] font-semibold tabular-nums text-[var(--text-primary)]">
                  {report.stats.totalActiveDays}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  In {report.selectedYear} ({report.stats.allTimeActiveDays} all-time)
                </div>
              </div>
              <Calendar className="w-4 h-4 text-[var(--accent-olive-strong)] shrink-0 mt-0.5" />
            </div>

            <div className="rounded-2xl p-4 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Current Streak
                </div>
                <div className="mt-1 font-display text-[24px] font-semibold tabular-nums text-[var(--accent-olive-strong)]">
                  {report.stats.currentStreak}
                  <span className="text-[13px] font-normal text-[var(--text-secondary)] ml-1">
                    {report.stats.currentStreak === 1 ? 'day' : 'days'}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Consecutive local days
                </div>
              </div>
              <Flame className="w-4 h-4 text-[var(--accent-olive-strong)] shrink-0 mt-0.5" />
            </div>

            <div className="rounded-2xl p-4 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Longest Streak
                </div>
                <div className="mt-1 font-display text-[24px] font-semibold tabular-nums text-[var(--text-primary)]">
                  {report.stats.longestStreak}
                  <span className="text-[13px] font-normal text-[var(--text-secondary)] ml-1">
                    {report.stats.longestStreak === 1 ? 'day' : 'days'}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  All-time personal best
                </div>
              </div>
              <Trophy className="w-4 h-4 text-[var(--accent-olive-strong)] shrink-0 mt-0.5" />
            </div>

            <div className="rounded-2xl p-4 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  Total Activities
                </div>
                <div className="mt-1 font-display text-[24px] font-semibold tabular-nums text-[var(--text-primary)]">
                  {report.stats.totalActivities}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Verified completions in {report.selectedYear}
                </div>
              </div>
              <Layers className="w-4 h-4 text-[var(--accent-olive-strong)] shrink-0 mt-0.5" />
            </div>
          </div>

          {/* Annual Contribution Grid */}
          <div className="rounded-2xl p-4 sm:p-5 bg-[var(--bg-canvas)]/60 border border-[var(--border-subtle)] space-y-3">
            {/* Live Hover / Selected Tooltip Readout Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 min-h-[24px] text-[12.5px]">
              <div className="font-medium text-[var(--text-primary)]">
                {hoveredCell ? (
                  <span>
                    {formatReadableDate(hoveredCell.dateKey)} —{' '}
                    <span className="text-[var(--accent-olive-strong)] font-semibold">
                      {formatActivityCountLabel(hoveredCell.count)}
                    </span>
                  </span>
                ) : inspectedDateKey ? (
                  <span>
                    {formatReadableDate(inspectedDateKey)} —{' '}
                    <span className="text-[var(--accent-olive-strong)] font-semibold">
                      {formatActivityCountLabel(inspectedDay?.count || 0)}
                    </span>
                  </span>
                ) : (
                  <span className="text-[var(--text-muted)]">Hover or select any date cell to inspect activity</span>
                )}
              </div>
              <span className="text-[11px] text-[var(--text-muted)]">
                {report.selectedYear} Calendar ({report.stats.totalActivities} completions)
              </span>
            </div>

            {/* Responsive Scrollable Heatmap Matrix */}
            <div className="overflow-x-auto pb-1">
              <div className="inline-block min-w-[740px] w-full">
                {/* Month Labels Row */}
                <div className="flex items-center mb-1.5 pl-8">
                  <div
                    className="grid flex-1 gap-[3px]"
                    style={{ gridTemplateColumns: `repeat(${grid.weeks.length}, minmax(11px, 1fr))` }}
                  >
                    {grid.weeks.map((_, wIdx) => {
                      const marker = grid.monthMarkers.find((m) => m.weekIndex === wIdx);
                      return (
                        <div
                          key={wIdx}
                          className="text-[10.5px] font-medium text-[var(--text-muted)] leading-none whitespace-nowrap"
                        >
                          {marker ? marker.month : ''}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Day Labels + 53-Week Columns */}
                <div className="flex items-stretch gap-2">
                  <div className="w-6 grid grid-rows-7 gap-[3px] text-[10px] text-[var(--text-muted)] select-none shrink-0">
                    <span />
                    <span className="flex items-center leading-none">Mon</span>
                    <span />
                    <span className="flex items-center leading-none">Wed</span>
                    <span />
                    <span className="flex items-center leading-none">Fri</span>
                    <span />
                  </div>

                  <div
                    className="grid flex-1 gap-[3px]"
                    style={{ gridTemplateColumns: `repeat(${grid.weeks.length}, minmax(11px, 1fr))` }}
                    role="grid"
                    aria-label={`Activity heatmap for ${report.selectedYear}`}
                  >
                    {grid.weeks.map((week, wIdx) => (
                      <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                        {week.map((cell, dIdx) => {
                          if (!cell.dateKey) {
                            return <div key={dIdx} className="w-full aspect-square max-w-[14px]" aria-hidden="true" />;
                          }
                          const count = cell.dayData?.count || 0;
                          const intensity = (cell.dayData?.intensity || 0) as 0 | 1 | 2 | 3 | 4;
                          const isSelected = selectedDateKey === cell.dateKey;
                          const isToday = report.todayLocal === cell.dateKey;
                          const tooltipText = `${formatReadableDate(cell.dateKey)} — ${formatActivityCountLabel(count)}`;

                          return (
                            <button
                              key={cell.dateKey}
                              type="button"
                              title={tooltipText}
                              aria-label={tooltipText}
                              onMouseEnter={() =>
                                setHoveredCell({
                                  dateKey: cell.dateKey!,
                                  count,
                                  categories: cell.dayData?.categories || [],
                                })
                              }
                              onMouseLeave={() => setHoveredCell(null)}
                              onFocus={() =>
                                setHoveredCell({
                                  dateKey: cell.dateKey!,
                                  count,
                                  categories: cell.dayData?.categories || [],
                                })
                              }
                              onBlur={() => setHoveredCell(null)}
                              onClick={() => setSelectedDateKey(cell.dateKey!)}
                              className={`w-full aspect-square max-w-[14px] rounded-[3px] transition-transform duration-150 hover:scale-125 focus:outline-none cursor-pointer ${
                                isSelected
                                  ? 'ring-2 ring-[var(--text-primary)] ring-offset-1 ring-offset-[var(--bg-canvas)]'
                                  : isToday
                                    ? 'ring-1 ring-[var(--accent-olive-strong)]'
                                    : ''
                              }`}
                              style={{ backgroundColor: HEATMAP_COLORS[intensity] }}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Legend */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--text-muted)]">
              <span>
                Counts completed coding solves, assessments, lessons (100%), milestones, projects &amp; certifications — not passive views.
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span>Less</span>
                {([0, 1, 2, 3, 4] as const).map((lvl) => (
                  <span
                    key={lvl}
                    className="w-3 h-3 rounded-[3px] inline-block border border-[var(--border-subtle)]/50"
                    style={{ backgroundColor: HEATMAP_COLORS[lvl] }}
                    title={
                      lvl === 0
                        ? '0 activities'
                        : lvl === 1
                          ? '1 activity'
                          : lvl === 2
                            ? '2 activities'
                            : lvl === 3
                              ? '3–4 activities'
                              : '5+ activities'
                    }
                  />
                ))}
                <span>More</span>
              </div>
            </div>
          </div>

          {/* Selected Date Breakdown */}
          {inspectedDateKey && (
            <div className="rounded-2xl p-4 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-display text-[14.5px] font-semibold text-[var(--text-primary)]">
                    {formatReadableDate(inspectedDateKey)}
                  </span>
                  <span className="text-[12px] text-[var(--text-secondary)]">
                    · {formatActivityCountLabel(inspectedDay?.count || 0)}
                  </span>
                </div>
                {inspectedDay && inspectedDay.categories.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {inspectedDay.categories.map((cat) => (
                      <span
                        key={cat}
                        className={`text-[11px] px-2.5 py-0.5 rounded-full border font-medium ${CATEGORY_BADGE_STYLE[cat]}`}
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {!inspectedDay || inspectedDay.tasks.length === 0 ? (
                <p className="text-[12.5px] text-[var(--text-muted)]">
                  No qualifying activities completed on this date.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {inspectedDay.tasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[12.5px]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-olive-strong)] shrink-0" />
                        <span className="text-[var(--text-primary)] truncate">{task.title}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[11px] text-[var(--text-muted)]">
                        <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface-muted)]">
                          {task.category}
                        </span>
                        <span className="tabular-nums">{formatTime(task.occurredAt)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      ) : null}
    </section>
  );
};
