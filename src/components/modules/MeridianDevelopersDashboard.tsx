import React, { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  GitPullRequest,
  Lock,
  Plus,
  ShieldCheck,
  Terminal,
  User,
  Users,
} from 'lucide-react';
import { meridianApi } from '../../services/api';
import {
  DeveloperAssignment,
  DeveloperWorkspaceData,
  SessionContext,
} from '../../types/meridian';
import { MeridianAppIcon } from '../ui/MeridianLogo';
import {
  MetricTile,
  ModuleSkeleton,
  StateBanner,
  SubNavTabs,
} from '../ui/Primitives';
import { TeamAdminConsole } from './developers/TeamAdminConsole';

interface MeridianDevelopersDashboardProps {
  session: SessionContext;
}

export const MeridianDevelopersDashboard: React.FC<MeridianDevelopersDashboardProps> = ({
  session,
}) => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DeveloperWorkspaceData | null>(null);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<
    'identity' | 'tasks' | 'updates' | 'admin-console'
  >('identity');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskBranch, setNewTaskBranch] = useState('');
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateSummary, setUpdateSummary] = useState('');

  const isAuthorized =
    session.user?.role === 'developer' || session.user?.role === 'admin';

  const loadWorkspace = async () => {
    setLoading(true);
    setError('');
    try {
      const ws = await meridianApi.getDeveloperWorkspace();
      setData(ws);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load developer workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }
    void loadWorkspace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthorized]);

  if (!isAuthorized) {
    return (
      <StateBanner
        type="error"
        title="Restricted Developer Environment"
        message="Access to MERIDIAN DEVELOPERS requires an authorized developer account authenticated through the private QR invitation flow."
      />
    );
  }

  if (loading) return <ModuleSkeleton />;
  if (error || !data) {
    return (
      <StateBanner
        type="error"
        title="Developer Workspace Unavailable"
        message={error || 'Could not load developer data.'}
        actionLabel="Retry"
        onAction={() => void loadWorkspace()}
      />
    );
  }

  const { developer, team, teammates, tasks, updates, adminData } = data;
  const filteredTasks = tasks.filter((t) =>
    statusFilter === 'All' ? true : t.status === statusFilter
  );

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    try {
      const res = await meridianApi.createDeveloperTask(
        newTaskTitle.trim(),
        'P1',
        newTaskBranch.trim()
      );
      setData((prev) => (prev ? { ...prev, tasks: [res.task, ...prev.tasks] } : prev));
      setNewTaskTitle('');
      setNewTaskBranch('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create task.');
    }
  };

  const handleCycleTaskStatus = async (task: DeveloperAssignment) => {
    const order: DeveloperAssignment['status'][] = [
      'In Progress',
      'In Review',
      'Shipped',
      'Blocked',
    ];
    const next = order[(order.indexOf(task.status) + 1) % order.length];
    await meridianApi.updateDeveloperTaskStatus(task.id, next);
    setData((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === task.id ? { ...t, status: next } : t)),
          }
        : prev
    );
  };

  const handlePostUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateTitle.trim() || !updateSummary.trim()) return;
    await meridianApi.postDeveloperUpdate(updateTitle.trim(), updateSummary.trim(), 'Engineering');
    setUpdateTitle('');
    setUpdateSummary('');
    await loadWorkspace();
  };

  return (
    <div className="space-y-6 animate-fade-up">

      {/* Developer Workspace Header */}
      <section className="m-surface rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)] text-[11px] font-semibold uppercase tracking-[0.14em]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>MERIDIAN DEVELOPERS · {developer.developerCode}</span>
            </div>
            <h2 className="font-display text-[26px] sm:text-[30px] font-semibold leading-tight">
              {developer.fullName} — {developer.designation}
            </h2>
            <p className="text-[14px] text-[var(--text-secondary)]">
              Assigned Team: <strong>{developer.teamName}</strong> · Lead:{' '}
              {team?.leadName || (developer.teamLead === 'None' ? 'Founder' : developer.teamLead)} ·
              Account Status:{' '}
              <span className="font-semibold text-[var(--status-success)] uppercase text-[12px]">
                {developer.accountStatus}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] self-start">
            <MeridianAppIcon size={40} />
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                Unique Developer ID
              </div>
              <div className="font-mono-tech text-[16px] font-bold text-[var(--text-primary)]">
                {developer.developerCode}
              </div>
              <div className="text-[11.5px] text-[var(--text-muted)]">
                Joined {developer.joiningDate}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 p-4 sm:p-6 flex items-center justify-center">
          <div className="w-full rounded-2xl overflow-hidden bg-[var(--bg-surface-muted)]/60 border border-[var(--border-subtle)]">
            <img
              src="/images/developer-workstation.png"
              alt="MERIDIAN Developer Workstation"
              className="w-full h-auto block object-contain"
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile
          label="Team Status"
          value={developer.teamStatus || 'Active'}
          tone="olive"
          hint={`Working Grade: ${developer.workingGrade || 'B'}`}
        />
        <MetricTile
          label="Responsible Domain"
          value={developer.responsibleDomain || developer.branch}
          hint={developer.department}
        />
        <MetricTile
          label="Team Tasks"
          value={tasks.length}
          hint={`${tasks.filter((t) => t.status === 'Shipped').length} shipped`}
        />
        <MetricTile
          label="Assigned Guild"
          value={teammates.length}
          tone="olive"
          hint={team?.name || 'MERIDIAN Core'}
        />
      </div>

      <SubNavTabs
        tabs={[
          { id: 'identity', label: 'My Team Profile' },
          { id: 'tasks', label: 'Current Tasks', count: tasks.length },
          { id: 'updates', label: 'Contributions & Updates', count: updates.length },
          ...(adminData ? [{ id: 'admin-console', label: 'Admin Console' }] : []),
        ]}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as typeof activeTab)}
      />

      {activeTab === 'identity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* F. Read-Only My Team Profile */}
          <div className="lg:col-span-7 m-surface rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                <Lock className="w-3 h-3 text-[var(--accent-olive-strong)]" />
                <span>Read-Only · Official MERIDIAN Team Profile</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#1F2420] text-[#F7F4EA]">
                Grade {developer.workingGrade || 'B'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-5 border-b border-[var(--border-subtle)] pb-5">
              <div className="w-24 h-24 rounded-2xl overflow-hidden bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                {developer.avatarUrl ? (
                  <img
                    src={developer.avatarUrl}
                    alt={developer.fullName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-9 h-9 text-[var(--text-muted)]" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-[22px] font-semibold">
                    {developer.fullName}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--status-success-bg)] text-[var(--status-success)]">
                    {developer.teamStatus || developer.accountStatus}
                  </span>
                  {developer.isFounder ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#1F2420] text-[#F7F4EA]">
                      Founder · Super Admin
                    </span>
                  ) : developer.isSuperAdmin ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                      Super Admin
                    </span>
                  ) : developer.isAdmin ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]">
                      Authorized Admin
                    </span>
                  ) : developer.privilegeLabel ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                      {developer.privilegeLabel}
                    </span>
                  ) : null}
                </div>
                <div className="text-[14px] text-[var(--accent-olive-strong)] font-medium">
                  {developer.designation}
                </div>
                <div className="text-[12.5px] font-mono-tech text-[var(--text-muted)]">
                  {developer.developerCode}{developer.email ? ` · ${developer.email}` : ''}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[13px]">
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)] uppercase">Member ID</div>
                <div className="font-mono-tech font-semibold mt-0.5">{developer.developerCode}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)] uppercase">Designation</div>
                <div className="font-medium mt-0.5">{developer.designation}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)] uppercase">Responsible Domain</div>
                <div className="font-medium mt-0.5">{developer.responsibleDomain || developer.branch}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)] uppercase">Department</div>
                <div className="font-medium mt-0.5">{developer.department}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)] uppercase">Session</div>
                <div className="font-medium mt-0.5">{developer.sessionYear || developer.academicYear}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)] uppercase">Joining Date</div>
                <div className="font-medium mt-0.5">{developer.joiningDate}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)] uppercase">Reporting Senior</div>
                <div className="font-medium mt-0.5">{developer.reportingSenior || developer.teamLead || 'None'}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-muted)]">
                <div className="text-[11px] text-[var(--text-muted)] uppercase">Working Grade &amp; Status</div>
                <div className="font-medium mt-0.5">
                  Grade {developer.workingGrade || 'B'} · {developer.teamStatus || developer.accountStatus}
                </div>
              </div>
            </div>

            {developer.skills.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Verified Domains &amp; Skills
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {developer.skills.map((sk) => (
                    <span
                      key={sk}
                      className="px-3 py-1 rounded-full text-[12px] font-medium bg-[var(--accent-olive-soft)] text-[var(--accent-olive-strong)]"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Assigned Team & Responsibilities */}
          <div className="lg:col-span-5 space-y-6">
            <div className="m-surface rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[var(--accent-olive-strong)] font-semibold">
                    Assigned Team
                  </div>
                  <h3 className="font-display text-[18px] font-semibold mt-0.5">
                    {team?.name}
                  </h3>
                </div>
                <Users className="w-4 h-4 text-[var(--accent-olive-strong)]" />
              </div>
              <p className="text-[13.5px] text-[var(--text-secondary)]">
                {team?.description}
              </p>
              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Team Responsibilities
                </div>
                <ul className="space-y-1.5 text-[13px] text-[var(--text-secondary)]">
                  {(team?.responsibilities || []).map((resp, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent-olive-strong)] shrink-0 mt-0.5" />
                      <span>{resp}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="m-surface rounded-3xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[16px] font-semibold">Team Roster</h3>
                <span className="text-[12px] text-[var(--text-muted)]">
                  Lead: {team?.leadName}
                </span>
              </div>
              <div className="space-y-2">
                {teammates.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-[13.5px] font-semibold">{m.fullName}</div>
                      <div className="text-[12px] text-[var(--text-muted)]">
                        {m.designation} · {m.branch}
                      </div>
                    </div>
                    <span className="text-[11.5px] font-mono-tech text-[var(--accent-olive-strong)]">
                      {m.developerCode}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(['All', 'In Progress', 'In Review', 'Shipped', 'Blocked'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-medium border cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-[var(--text-primary)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <form onSubmit={handleAddTask} className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="New task title..."
                className="px-3.5 py-2 rounded-xl text-[13px] bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
              />
              <input
                type="text"
                value={newTaskBranch}
                onChange={(e) => setNewTaskBranch(e.target.value)}
                placeholder="feat/branch-name"
                className="px-3.5 py-2 rounded-xl text-[13px] font-mono-tech bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Task
              </button>
            </form>
          </div>

          <div className="space-y-2.5">
            {filteredTasks.map((task) => (
              <div
                key={task.id}
                className="m-surface rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                    <span className="font-mono-tech font-semibold text-[var(--accent-olive-strong)]">
                      {task.key}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface-muted)] font-mono-tech">
                      {task.priority}
                    </span>
                    <span className="font-mono-tech text-[var(--text-muted)]">{task.branch}</span>
                  </div>
                  <div className="text-[14.5px] font-medium">{task.title}</div>
                  <div className="text-[12px] text-[var(--text-muted)]">
                    Owner: {task.owner} · Updated {new Date(task.updatedAt).toLocaleDateString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCycleTaskStatus(task)}
                  title="Click to advance task status"
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium cursor-pointer ${
                    task.status === 'Shipped'
                      ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                      : task.status === 'Blocked'
                        ? 'bg-[var(--status-error-bg)] text-[var(--status-error)]'
                        : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                  }`}
                >
                  <GitPullRequest className="w-3.5 h-3.5" />
                  {task.status}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'updates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 m-surface rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[16px] font-semibold">
                Contribution History &amp; Recognition
              </h3>
              <Award className="w-4 h-4 text-[var(--accent-olive-strong)]" />
            </div>
            <div className="space-y-3">
              {developer.contributionHistory.map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1"
                >
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="font-semibold text-[var(--accent-olive-strong)]">
                      {item.module}
                    </span>
                    <span className="font-mono-tech text-[var(--text-muted)]">{item.date}</span>
                  </div>
                  <p className="text-[13.5px] text-[var(--text-primary)]">{item.summary}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <form onSubmit={handlePostUpdate} className="m-surface rounded-3xl p-6 space-y-3">
              <div className="flex items-center gap-2 font-display text-[15px] font-semibold">
                <Terminal className="w-4 h-4 text-[var(--accent-olive-strong)]" />
                <span>Post Team Update</span>
              </div>
              <input
                type="text"
                value={updateTitle}
                onChange={(e) => setUpdateTitle(e.target.value)}
                placeholder="Update headline..."
                className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
              <textarea
                rows={2}
                value={updateSummary}
                onChange={(e) => setUpdateSummary(e.target.value)}
                placeholder="Concise summary for the team..."
                className="w-full px-3.5 py-2 rounded-xl text-[13.5px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-[12.5px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] cursor-pointer"
              >
                Publish Update
              </button>
            </form>

            <div className="m-surface rounded-3xl p-6 space-y-3">
              <h3 className="font-display text-[16px] font-semibold">Recent Team Updates</h3>
              {updates.map((u) => (
                <div
                  key={u.id}
                  className="p-4 rounded-2xl border border-[var(--border-subtle)] space-y-1"
                >
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="font-semibold text-[var(--accent-olive-strong)]">
                      {u.category}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      {u.authorName} · {new Date(u.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-[14px] font-semibold">{u.title}</div>
                  <p className="text-[13px] text-[var(--text-secondary)]">{u.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'admin-console' && adminData && (
        <TeamAdminConsole
          currentMemberId={developer.id}
          isSuperAdmin={Boolean(adminData.isSuperAdmin || developer.isSuperAdmin || developer.isFounder)}
          initialAdminData={adminData}
          onWorkspaceRefresh={loadWorkspace}
        />
      )}
    </div>
  );
};
