import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  FolderKanban,
  History,
  Plus,
  Target,
} from 'lucide-react';
import {
  ActivityRecord,
  NavSection,
  Project,
  ProjectStatus,
} from '../types';
import {
  STATUS_META,
  formatDate,
  formatDateTime,
  formatIsoDate,
  getDaysFromToday,
  getDisplayProgress,
  getTimestampMs,
  isProjectOverdue,
} from '../utils/validation';
import { StatusIndicator } from './StatusIndicator';
import { LiveClockWidget } from './LiveClockWidget';
import { ProjectOverviewWidget } from './ProjectOverviewWidget';
import { CircularMilestoneProgress } from './CircularMilestoneProgress';

interface DashboardViewProps {
  projects: Project[];
  activities: ActivityRecord[];
  loading: boolean;
  onNavigate: (section: NavSection) => void;
  onSelectProject: (projectId: string) => void;
  onAddProject: () => void;
  onAddIdea?: () => void;
}

interface ProjectEventItem {
  key: string;
  project: Project;
  kind: 'Start Date' | 'Target Completion';
  isoDate: string;
  daysUntil: number;
}

interface RecentUpdateItem {
  id: string;
  title: string;
  description: string;
  projectId: string;
  projectName: string;
  timestampMs: number;
  formattedTime: string;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  projects,
  activities,
  loading,
  onNavigate,
  onSelectProject,
  onAddProject,
  onAddIdea,
}) => {
  const counts = useMemo(
    () => ({
      totalProjects: projects.length,
      upcoming: projects.filter((p) => p.status === 'upcoming').length,
      inProgress: projects.filter((p) => p.status === 'in_progress').length,
      completed: projects.filter((p) => p.status === 'completed').length,
      dropped: projects.filter((p) => p.status === 'dropped').length,
      archived: projects.filter((p) => p.status === 'archived').length,
    }),
    [projects]
  );

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) {
      map.set(p.id, p);
    }
    return map;
  }, [projects]);

  const recentUpdates = useMemo<RecentUpdateItem[]>(() => {
    const projectActivities = activities
      .filter((act) => act.entityType === 'project' && projectMap.has(act.entityId))
      .slice(0, 6)
      .map((act) => ({
        id: act.id,
        title: act.title,
        description: act.description,
        projectId: act.entityId,
        projectName: projectMap.get(act.entityId)?.title || act.entityName,
        timestampMs: getTimestampMs(act.createdAt),
        formattedTime: formatDateTime(act.createdAt),
      }));

    if (projectActivities.length > 0) {
      return projectActivities;
    }

    // Fallback to recently modified/created real projects if activity log is empty
    return [...projects]
      .sort(
        (a, b) =>
          getTimestampMs(b.updatedAt ?? b.createdAt) -
          getTimestampMs(a.updatedAt ?? a.createdAt)
      )
      .slice(0, 6)
      .map((proj) => ({
        id: `proj-update-${proj.id}`,
        title: STATUS_META[proj.status].label,
        description:
          proj.progressDescription?.trim() ||
          proj.currentMilestone?.trim() ||
          proj.description,
        projectId: proj.id,
        projectName: proj.title,
        timestampMs: getTimestampMs(proj.updatedAt ?? proj.createdAt),
        formattedTime: formatDate(proj.updatedAt ?? proj.createdAt),
      }));
  }, [activities, projectMap, projects]);

  const upcomingDeadlines = useMemo(
    () =>
      projects
        .filter(
          (p) =>
            Boolean(p.expectedCompletionDate) &&
            p.status !== 'completed' &&
            p.status !== 'dropped'
        )
        .map((p) => ({
          project: p,
          diff: getDaysFromToday(p.expectedCompletionDate!) ?? 0,
          overdue: isProjectOverdue(p),
        }))
        .sort((a, b) => a.diff - b.diff)
        .slice(0, 5),
    [projects]
  );

  const upcomingEvents = useMemo<ProjectEventItem[]>(() => {
    const events: ProjectEventItem[] = [];
    for (const proj of projects) {
      if (proj.status === 'dropped' || proj.status === 'archived') continue;

      if (proj.startDate) {
        const diff = getDaysFromToday(proj.startDate);
        if (diff !== null && diff >= 0) {
          events.push({
            key: `${proj.id}-start`,
            project: proj,
            kind: 'Start Date',
            isoDate: proj.startDate,
            daysUntil: diff,
          });
        }
      }

      if (proj.expectedCompletionDate && proj.status !== 'completed') {
        const diff = getDaysFromToday(proj.expectedCompletionDate);
        if (diff !== null && diff >= 0) {
          events.push({
            key: `${proj.id}-end`,
            project: proj,
            kind: 'Target Completion',
            isoDate: proj.expectedCompletionDate,
            daysUntil: diff,
          });
        }
      }
    }

    return events
      .sort((a, b) => a.daysUntil - b.daysUntil)
      .slice(0, 6);
  }, [projects]);

  const activeProgressProjects = useMemo(
    () =>
      projects
        .filter((p) => p.status === 'in_progress' || p.status === 'upcoming')
        .slice(0, 5),
    [projects]
  );

  const distribution: {
    status: ProjectStatus;
    label: string;
    count: number;
    section: NavSection;
  }[] = [
    {
      status: 'upcoming',
      label: 'Upcoming',
      count: counts.upcoming,
      section: 'projects_upcoming',
    },
    {
      status: 'in_progress',
      label: 'Active / Working',
      count: counts.inProgress,
      section: 'projects_in_progress',
    },
    {
      status: 'completed',
      label: 'Completed',
      count: counts.completed,
      section: 'projects_completed',
    },
    {
      status: 'dropped',
      label: 'Dropped',
      count: counts.dropped,
      section: 'projects_dropped',
    },
    {
      status: 'archived',
      label: 'Archived',
      count: counts.archived,
      section: 'projects_archived',
    },
  ];

  const statCards: {
    label: string;
    value: number;
    section: NavSection;
    hint: string;
    accentBorder: string;
    valueClass: string;
  }[] = [
    {
      label: 'Total Projects',
      value: counts.totalProjects,
      section: 'projects_all',
      hint: 'All tracked projects',
      accentBorder: 'border-t-2 border-t-indigo-600',
      valueClass: 'text-slate-900',
    },
    {
      label: 'Upcoming Projects',
      value: counts.upcoming,
      section: 'projects_upcoming',
      hint: 'Planned & queued',
      accentBorder: 'border-t-2 border-t-amber-600',
      valueClass: 'text-amber-700',
    },
    {
      label: 'Active / Working',
      value: counts.inProgress,
      section: 'projects_in_progress',
      hint: 'Currently building',
      accentBorder: 'border-t-2 border-t-blue-600',
      valueClass: 'text-blue-700',
    },
    {
      label: 'Completed Projects',
      value: counts.completed,
      section: 'projects_completed',
      hint: 'Delivered builds',
      accentBorder: 'border-t-2 border-t-emerald-600',
      valueClass: 'text-emerald-700',
    },
    {
      label: 'Dropped Projects',
      value: counts.dropped,
      section: 'projects_dropped',
      hint: 'Paused or stopped',
      accentBorder: 'border-t-2 border-t-rose-500',
      valueClass: 'text-rose-700',
    },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse shadow-xs" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 bg-white border border-slate-200 rounded-xl p-4 animate-pulse shadow-xs"
            >
              <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
              <div className="h-7 w-12 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
        <div className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse shadow-xs" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse shadow-xs" />
          <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse shadow-xs" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Header + Live Clock + Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Overview Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            D Hub Studios · Plan. Build. Innovate. Track real-time project status counts, deadlines, and recent updates.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
          <LiveClockWidget />
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onAddIdea && (
              <button
                type="button"
                onClick={onAddIdea}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                New Idea
              </button>
            )}
            <button
              type="button"
              onClick={onAddProject}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              New Project
            </button>
          </div>
        </div>
      </div>

      {/* Project Overview Summary Widget */}
      <ProjectOverviewWidget
        projects={projects}
        onNavigate={onNavigate}
        onSelectProject={onSelectProject}
      />

      {/* Core Project Planning Counts */}
      <section aria-label="Project overview statistics">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {statCards.map((card) => (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.section)}
              className={`text-left bg-white border border-slate-200 ${card.accentBorder} rounded-xl p-4 shadow-xs hover:border-indigo-300 hover:bg-slate-50/80 transition-colors cursor-pointer group`}
            >
              <p className="text-xs font-medium text-slate-500 truncate">
                {card.label}
              </p>
              <p
                className={`mt-2 text-2xl font-bold font-mono tabular-nums ${card.valueClass}`}
              >
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500 truncate group-hover:text-indigo-700 transition-colors">
                {card.hint}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Project Status Distribution */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Project Status Breakdown
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution across {counts.totalProjects}{' '}
              {counts.totalProjects === 1 ? 'project' : 'projects'}
            </p>
          </div>
          <div className="flex items-center gap-4 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onNavigate('projects_timeline')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-indigo-600 cursor-pointer"
            >
              Project Timeline
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('projects_all')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline cursor-pointer"
            >
              All Projects
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {counts.totalProjects === 0 ? (
          <div className="py-5 text-sm text-slate-500 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              No projects recorded yet. Create your first project to track deadlines, updates, and milestones.
            </span>
            <button
              type="button"
              onClick={onAddProject}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              Create First Project
            </button>
          </div>
        ) : (
          <>
            <div className="h-3 w-full rounded-full overflow-hidden bg-slate-100 flex">
              {distribution.map((seg) => {
                if (seg.count === 0) return null;
                const pct = (seg.count / counts.totalProjects) * 100;
                return (
                  <div
                    key={seg.status}
                    style={{ width: `${pct}%` }}
                    className={`${STATUS_META[seg.status].barClass} transition-all duration-300`}
                    title={`${seg.label}: ${seg.count} (${Math.round(pct)}%)`}
                  />
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-4 pt-3 border-t border-slate-100">
              {distribution.map((seg) => {
                const pct =
                  counts.totalProjects > 0
                    ? Math.round((seg.count / counts.totalProjects) * 100)
                    : 0;
                return (
                  <button
                    key={seg.status}
                    type="button"
                    onClick={() => onNavigate(seg.section)}
                    className="text-left p-2 -m-2 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <StatusIndicator status={seg.status} compact />
                    <div className="mt-1.5 flex items-baseline gap-2">
                      <span className="text-lg font-semibold text-slate-900 font-mono tabular-nums">
                        {seg.count}
                      </span>
                      <span className="text-xs text-slate-500 font-mono tabular-nums">
                        {pct}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Upcoming Deadlines & Upcoming Project Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Deadlines */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-amber-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Upcoming Deadlines
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline cursor-pointer"
            >
              Project Calendar
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-slate-900">
                No upcoming deadlines
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Set an Expected Completion Date on any project to monitor target deadlines here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {upcomingDeadlines.map(({ project, diff, overdue }) => (
                <li key={project.id}>
                  <button
                    type="button"
                    onClick={() => onSelectProject(project.id)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {project.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        Due {formatIsoDate(project.expectedCompletionDate)} ·{' '}
                        {STATUS_META[project.status].label}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {overdue ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 tabular-nums">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {Math.abs(diff)}d overdue
                        </span>
                      ) : diff === 0 ? (
                        <span className="text-xs font-semibold text-amber-700">
                          Due today
                        </span>
                      ) : (
                        <span className="text-xs font-mono tabular-nums text-slate-700">
                          {diff}d left
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Upcoming Project Events */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-blue-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Upcoming Project Events
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects_timeline')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline cursor-pointer"
            >
              Timeline
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingEvents.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-slate-900">
                No scheduled project events
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Projects with upcoming Start Dates or Target Completion Dates appear on your schedule here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {upcomingEvents.map((ev) => (
                <li key={ev.key}>
                  <button
                    type="button"
                    onClick={() => onSelectProject(ev.project.id)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {ev.project.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {ev.kind} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatIsoDate(ev.isoDate)}
                        </span>
                      </p>
                    </div>
                    <span className="shrink-0 px-2.5 py-1 rounded-md text-xs font-mono tabular-nums bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {ev.daysUntil === 0
                        ? 'Today'
                        : ev.daysUntil === 1
                          ? 'Tomorrow'
                          : `In ${ev.daysUntil}d`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Project Updates & Active Working Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Project Updates */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Recent Project Updates
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects_all')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline cursor-pointer"
            >
              All Projects
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentUpdates.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-slate-900">
                No project updates yet
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Real project milestones, status updates, and build edits will appear here automatically.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {recentUpdates.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelectProject(item.projectId)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.projectName}
                      </p>
                      <p className="text-xs font-medium text-slate-700 mt-0.5 truncate">
                        {item.title}
                      </p>
                      {item.description && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                          {item.description}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0 pt-0.5">
                      {item.formattedTime}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Active / Upcoming Focus */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-purple-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Active &amp; Upcoming Focus
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects_in_progress')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline cursor-pointer"
            >
              Active Projects
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeProgressProjects.length === 0 ? (
            <div className="p-8 text-center flex-1 flex flex-col items-center justify-center">
              <FolderKanban className="w-6 h-6 text-slate-400 mb-2" />
              <p className="text-sm font-medium text-slate-900">
                No active or upcoming projects
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Create a project or change a project status to In Progress or Upcoming to track progress here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-200">
              {activeProgressProjects.map((proj) => {
                const pct = getDisplayProgress(proj);
                return (
                  <li key={proj.id}>
                    <button
                      type="button"
                      onClick={() => onSelectProject(proj.id)}
                      className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CircularMilestoneProgress
                          progress={pct}
                          status={proj.status}
                          milestone={proj.currentMilestone}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {proj.title}
                          </p>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {proj.currentMilestone || 'No active milestone'}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0">
                        <StatusIndicator status={proj.status} compact />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
