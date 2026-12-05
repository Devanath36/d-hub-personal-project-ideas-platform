import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CalendarRange,
  Download,
  ExternalLink,
  FolderKanban,
  Paperclip,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  Attachment,
  Project,
  ProjectPriority,
  ProjectStatus,
} from '../types';
import {
  PRIORITY_META,
  PROJECT_PRIORITY_OPTIONS,
  PROJECT_STATUS_OPTIONS,
  STATUS_META,
  formatDate,
  getDisplayProgress,
  getPriorityWeight,
  getProjectPriority,
  getTimestampMs,
} from '../utils/validation';
import { exportProjectsCsv } from '../utils/exportUtils';
import { StatusIndicator } from './StatusIndicator';
import { PriorityBadge } from './PriorityBadge';

type ProjectSortMode =
  | 'newest'
  | 'oldest'
  | 'priority_desc'
  | 'progress_desc';

interface ProjectsListViewProps {
  title: string;
  subtitle: string;
  projects: Project[];
  attachments: Attachment[];
  fixedStatusFilter?: ProjectStatus;
  initialTechFilter?: string;
  onClearInitialTechFilter?: () => void;
  loading: boolean;
  onSelectProject: (projectId: string) => void;
  onAddProject: (defaultStatus?: ProjectStatus) => void;
  onQuickStatusChange: (projectId: string, status: ProjectStatus) => Promise<void>;
  onViewTimeline?: () => void;
}

export const ProjectsListView: React.FC<ProjectsListViewProps> = ({
  title,
  subtitle,
  projects,
  attachments,
  fixedStatusFilter,
  initialTechFilter = '',
  onClearInitialTechFilter,
  loading,
  onSelectProject,
  onAddProject,
  onQuickStatusChange,
  onViewTimeline,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<ProjectPriority | 'all'>(
    'all'
  );
  const [techFilter, setTechFilter] = useState<string>(initialTechFilter);
  const [sortMode, setSortMode] = useState<ProjectSortMode>('newest');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    setTechFilter(initialTechFilter);
  }, [initialTechFilter]);

  const effectiveStatus = fixedStatusFilter ?? statusFilter;

  const availableTechOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) {
      for (const item of p.technologies) {
        if (item.trim() && !map.has(item.trim().toLowerCase())) {
          map.set(item.trim().toLowerCase(), item.trim());
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [projects]);

  const attachmentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const att of attachments) {
      if (att.parentType === 'project') {
        map.set(att.parentId, (map.get(att.parentId) ?? 0) + 1);
      }
    }
    return map;
  }, [attachments]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tf = techFilter.trim().toLowerCase();

    return projects
      .filter((proj) => {
        if (effectiveStatus !== 'all' && proj.status !== effectiveStatus) {
          return false;
        }
        if (
          priorityFilter !== 'all' &&
          getProjectPriority(proj) !== priorityFilter
        ) {
          return false;
        }
        if (
          tf &&
          !proj.technologies.some((t) => t.trim().toLowerCase() === tf)
        ) {
          return false;
        }
        if (q) {
          const inTitle = proj.title.toLowerCase().includes(q);
          const inDesc = proj.description.toLowerCase().includes(q);
          const inProblem = proj.problemStatement.toLowerCase().includes(q);
          const inTech = proj.technologies.some((t) =>
            t.toLowerCase().includes(q)
          );
          return inTitle || inDesc || inProblem || inTech;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortMode === 'priority_desc') {
          const diff = getPriorityWeight(b) - getPriorityWeight(a);
          if (diff !== 0) return diff;
          return getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt);
        }
        if (sortMode === 'progress_desc') {
          const diff = getDisplayProgress(b) - getDisplayProgress(a);
          if (diff !== 0) return diff;
          return getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt);
        }
        const msA = getTimestampMs(a.createdAt);
        const msB = getTimestampMs(b.createdAt);
        return sortMode === 'newest' ? msB - msA : msA - msB;
      });
  }, [
    projects,
    effectiveStatus,
    priorityFilter,
    techFilter,
    searchQuery,
    sortMode,
  ]);

  const handleStatusSelect = async (
    e: React.ChangeEvent<HTMLSelectElement>,
    projectId: string
  ) => {
    e.stopPropagation();
    const nextStatus = e.target.value as ProjectStatus;
    setUpdatingId(projectId);
    try {
      await onQuickStatusChange(projectId, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {title}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {filteredProjects.length > 0 && (
            <button
              type="button"
              onClick={() => exportProjectsCsv(filteredProjects)}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-slate-500" />
              Export CSV
            </button>
          )}
          {onViewTimeline && (
            <button
              type="button"
              onClick={onViewTimeline}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <CalendarRange className="w-4 h-4 text-slate-500" />
              Timeline
            </button>
          )}
          <button
            type="button"
            onClick={() => onAddProject(fixedStatusFilter)}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Project
          </button>
        </div>
      </div>

      {/* Search, Filter & Sort Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects by title, problem, or tech..."
              className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as ProjectPriority | 'all')
              }
              className="min-h-[44px] sm:min-h-0 px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
            >
              <option value="all">All Priorities</option>
              {PROJECT_PRIORITY_OPTIONS.map((pr) => (
                <option key={pr} value={pr}>
                  Priority: {PRIORITY_META[pr].label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by technology"
              value={techFilter}
              onChange={(e) => {
                setTechFilter(e.target.value);
                if (!e.target.value) onClearInitialTechFilter?.();
              }}
              className="min-h-[44px] sm:min-h-0 px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
            >
              <option value="">All Technologies</option>
              {availableTechOptions.map((tech) => (
                <option key={tech} value={tech}>
                  Tech: {tech}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                aria-label="Sort projects"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as ProjectSortMode)}
                className="w-full bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="priority_desc">Priority: High → Low</option>
                <option value="progress_desc">Progress: High → Low</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {!fixedStatusFilter && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
              {PROJECT_STATUS_OPTIONS.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === status
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {STATUS_META[status].label}
                </button>
              ))}
            </div>
          )}

          {techFilter && (
            <button
              type="button"
              onClick={() => {
                setTechFilter('');
                onClearInitialTechFilter?.();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-md hover:bg-indigo-100 cursor-pointer"
            >
              Technology: {techFilter}
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-5 animate-pulse flex justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-48 bg-slate-200 rounded" />
                <div className="h-3 w-80 max-w-full bg-slate-200 rounded" />
              </div>
              <div className="h-8 w-24 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12 text-center">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <FolderKanban className="w-5 h-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            {searchQuery ||
            effectiveStatus !== 'all' ||
            priorityFilter !== 'all' ||
            techFilter
              ? 'No matching projects found'
              : 'No projects in this view yet'}
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            {searchQuery || priorityFilter !== 'all' || techFilter
              ? 'Try adjusting your search query or filters.'
              : 'Add a new project or convert a saved idea to start tracking progress here.'}
          </p>
          {!searchQuery && priorityFilter === 'all' && !techFilter && (
            <button
              type="button"
              onClick={() => onAddProject(fixedStatusFilter)}
              className="mt-5 inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Project
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Single-Column Cards (< md) */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredProjects.map((proj) => {
              const attCount = attachmentCounts.get(proj.id) ?? 0;
              const progress = getDisplayProgress(proj);
              const priority = getProjectPriority(proj);
              return (
                <div
                  key={proj.id}
                  onClick={() => onSelectProject(proj.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectProject(proj.id);
                    }
                  }}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 hover:border-slate-300 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-slate-900 break-words">
                        {proj.title}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                        {proj.description}
                      </p>
                    </div>
                    <PriorityBadge priority={priority} compact />
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                      <span className="truncate pr-2">
                        {proj.currentMilestone || 'Progress'}
                      </span>
                      <span className="font-semibold text-slate-700 shrink-0">
                        {progress}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${progress}%` }}
                        className={`h-full ${
                            proj.status === 'completed'
                              ? 'bg-emerald-600'
                              : proj.status === 'dropped'
                                ? 'bg-slate-400'
                                : 'bg-indigo-600'
                        }`}
                      />
                    </div>
                  </div>

                  {proj.technologies.length > 0 && (
                    <p className="text-xs font-mono text-slate-500 truncate">
                      {proj.technologies.slice(0, 4).join(' · ')}
                      {proj.technologies.length > 4
                        ? ` +${proj.technologies.length - 4}`
                        : ''}
                    </p>
                  )}

                  <div
                    className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <select
                      aria-label={`Change status for ${proj.title}`}
                      disabled={updatingId === proj.id}
                      value={proj.status}
                      onChange={(e) => handleStatusSelect(e, proj.id)}
                      className="min-h-[40px] text-xs font-medium bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 cursor-pointer disabled:opacity-50"
                    >
                      {PROJECT_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {STATUS_META[st].label}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-3 text-xs text-slate-500 font-mono tabular-nums">
                      {attCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Paperclip className="w-3 h-3" />
                          {attCount}
                        </span>
                      )}
                      <span>{formatDate(proj.createdAt)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table (>= md) */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-5">Project</th>
                    <th className="py-3 px-4 whitespace-nowrap">Priority</th>
                    <th className="py-3 px-4 whitespace-nowrap">Progress</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-4 hidden lg:table-cell">
                      Links &amp; Docs
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap text-right">
                      Created
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredProjects.map((proj) => {
                    const attCount = attachmentCounts.get(proj.id) ?? 0;
                    const progress = getDisplayProgress(proj);
                    const priority = getProjectPriority(proj);
                    return (
                      <tr
                        key={proj.id}
                        onClick={() => onSelectProject(proj.id)}
                        className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                      >
                        <td className="py-4 px-5 max-w-sm">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {proj.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                            {proj.description}
                          </p>
                          {proj.technologies.length > 0 && (
                            <p className="mt-1.5 text-xs font-mono text-slate-500 truncate">
                              {proj.technologies.slice(0, 4).join(' · ')}
                              {proj.technologies.length > 4
                                ? ` +${proj.technologies.length - 4}`
                                : ''}
                            </p>
                          )}
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap">
                          <PriorityBadge priority={priority} compact />
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap min-w-[120px]">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                style={{ width: `${progress}%` }}
                                className={`h-full ${
                                  proj.status === 'completed'
                                    ? 'bg-emerald-600'
                                    : proj.status === 'dropped'
                                      ? 'bg-slate-400'
                                      : 'bg-indigo-600'
                                }`}
                              />
                            </div>
                            <span className="text-xs font-mono tabular-nums text-slate-700">
                              {progress}%
                            </span>
                          </div>
                        </td>

                        <td
                          className="py-4 px-4 whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-2">
                            <StatusIndicator status={proj.status} compact />
                            <select
                              aria-label={`Change status for ${proj.title}`}
                              disabled={updatingId === proj.id}
                              value={proj.status}
                              onChange={(e) => handleStatusSelect(e, proj.id)}
                              className="text-xs bg-white border border-slate-200 rounded-md px-2 py-1 text-slate-700 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer disabled:opacity-50"
                            >
                              {PROJECT_STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  {STATUS_META[st].label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>

                        <td
                          className="py-4 px-4 hidden lg:table-cell whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-3 text-xs text-slate-600">
                            {proj.githubUrl && (
                              <a
                                href={proj.githubUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 hover:text-indigo-600 transition-colors"
                              >
                                GitHub
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {proj.deploymentUrl && (
                              <a
                                href={proj.deploymentUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 hover:text-indigo-600 transition-colors"
                              >
                                Live
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {proj.driveUrl && (
                              <a
                                href={proj.driveUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 hover:text-indigo-600 transition-colors"
                              >
                                Drive
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {attCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                                <Paperclip className="w-3 h-3" />
                                {attCount}
                              </span>
                            )}
                            {!proj.githubUrl &&
                              !proj.deploymentUrl &&
                              !proj.driveUrl &&
                              attCount === 0 && (
                                <span className="text-slate-400">—</span>
                              )}
                          </div>
                        </td>

                        <td className="py-4 px-4 text-right text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
                          {formatDate(proj.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
