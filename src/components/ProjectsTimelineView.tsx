import React, { useMemo, useState } from 'react';
import { CalendarRange, ExternalLink, Plus } from 'lucide-react';
import { Project, ProjectStatus } from '../types';
import {
  PROJECT_STATUS_OPTIONS,
  STATUS_META,
  formatDate,
  getDisplayProgress,
  getTimestampMs,
} from '../utils/validation';
import { StatusIndicator } from './StatusIndicator';
import { CircularMilestoneProgress } from './CircularMilestoneProgress';

interface ProjectsTimelineViewProps {
  projects: Project[];
  loading: boolean;
  onSelectProject: (projectId: string) => void;
  onAddProject: () => void;
}

export const ProjectsTimelineView: React.FC<ProjectsTimelineViewProps> = ({
  projects,
  loading,
  onSelectProject,
  onAddProject,
}) => {
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');
  const [direction, setDirection] = useState<'chronological' | 'reverse'>(
    'chronological'
  );

  const orderedProjects = useMemo(() => {
    const filtered = projects.filter(
      (p) => statusFilter === 'all' || p.status === statusFilter
    );
    return filtered.sort((a, b) => {
      const msA = getTimestampMs(a.createdAt);
      const msB = getTimestampMs(b.createdAt);
      return direction === 'chronological' ? msA - msB : msB - msA;
    });
  }, [projects, statusFilter, direction]);

  const dateSpan = useMemo(() => {
    if (orderedProjects.length === 0) return null;
    const first = orderedProjects[0];
    const last = orderedProjects[orderedProjects.length - 1];
    return {
      startLabel: formatDate(first.createdAt),
      endLabel: formatDate(last.createdAt),
    };
  }, [orderedProjects]);

  const nodeDotColor = (status: ProjectStatus) => {
    switch (status) {
      case 'completed':
        return 'bg-emerald-600 ring-emerald-100';
      case 'in_progress':
        return 'bg-blue-600 ring-blue-100';
      case 'upcoming':
        return 'bg-amber-500 ring-amber-100';
      case 'archived':
        return 'bg-violet-500 ring-violet-100';
      case 'dropped':
        return 'bg-slate-400 ring-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Project Timeline
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Horizontal chronological view of your software projects by creation date.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddProject}
          className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto shadow-xs"
        >
          <Plus className="w-4 h-4" />
          Add Project
        </button>
      </div>

      {/* Filter & Direction Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              statusFilter === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({projects.length})
          </button>
          {PROJECT_STATUS_OPTIONS.map((status) => {
            const count = projects.filter((p) => p.status === status).length;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {STATUS_META[status].label} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dateSpan && (
            <span className="text-xs text-slate-500 font-mono tabular-nums mr-2 hidden sm:inline">
              {dateSpan.startLabel} → {dateSpan.endLabel}
            </span>
          )}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => setDirection('chronological')}
              className={`px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                direction === 'chronological'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Oldest → Newest
            </button>
            <button
              type="button"
              onClick={() => setDirection('reverse')}
              className={`px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                direction === 'reverse'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Newest → Oldest
            </button>
          </div>
        </div>
      </div>

      {/* Timeline Track */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 animate-pulse">
          <div className="h-44 bg-slate-100 rounded-lg" />
        </div>
      ) : orderedProjects.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <CalendarRange className="w-5 h-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            No projects to display on the timeline
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            {statusFilter === 'all'
              ? 'Create your first project to visualize your development history chronologically.'
              : `No projects currently have the "${STATUS_META[statusFilter].label}" status.`}
          </p>
          {statusFilter === 'all' && (
            <button
              type="button"
              onClick={onAddProject}
              className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Add Project
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="overflow-x-auto pb-4">
            <div
              className="relative flex items-stretch min-w-max px-6 py-4"
              style={{
                gap: '24px',
              }}
            >
              {/* Continuous horizontal timeline axis line */}
              <div
                aria-hidden="true"
                className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-0.5 bg-slate-200"
              />

              {orderedProjects.map((proj, index) => {
                const isTop = index % 2 === 0;
                return (
                  <div
                    key={proj.id}
                    className="relative w-64 shrink-0 flex flex-col items-center"
                    style={{ height: '360px' }}
                  >
                    {/* Top Lane */}
                    <div className="h-[150px] w-full flex flex-col justify-end">
                      {isTop && (
                        <button
                          type="button"
                          onClick={() => onSelectProject(proj.id)}
                          className="w-full text-left bg-white border border-slate-200 rounded-xl p-3.5 hover:border-indigo-300 hover:bg-slate-50/80 transition-colors cursor-pointer shadow-xs"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <StatusIndicator status={proj.status} compact />
                            <span className="text-[11px] font-mono tabular-nums text-slate-500">
                              {formatDate(proj.createdAt)}
                            </span>
                          </div>
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {proj.title}
                              </p>
                              <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                                {proj.description}
                              </p>
                            </div>
                            <CircularMilestoneProgress
                              progress={getDisplayProgress(proj)}
                              status={proj.status}
                              milestone={proj.currentMilestone}
                              size="sm"
                            />
                          </div>
                          {(proj.technologies.length > 0 || proj.githubUrl) && (
                            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                              <span className="font-mono truncate">
                                {proj.technologies.slice(0, 2).join(' · ') || '—'}
                              </span>
                              {proj.githubUrl && (
                                <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                              )}
                            </div>
                          )}
                        </button>
                      )}
                    </div>

                    {/* Top Stem */}
                    <div className="h-[30px] flex items-center justify-center">
                      {isTop && (
                        <div className="w-px h-full bg-slate-300" aria-hidden="true" />
                      )}
                    </div>

                    {/* Center Axis Node & Date Tick */}
                    <div className="relative z-10 flex flex-col items-center justify-center">
                      <button
                        type="button"
                        onClick={() => onSelectProject(proj.id)}
                        aria-label={`Open ${proj.title}`}
                        className={`w-3.5 h-3.5 rounded-full ring-4 cursor-pointer transition-transform hover:scale-125 ${nodeDotColor(
                          proj.status
                        )}`}
                      />
                    </div>

                    {/* Bottom Stem */}
                    <div className="h-[30px] flex items-center justify-center">
                      {!isTop && (
                        <div className="w-px h-full bg-slate-300" aria-hidden="true" />
                      )}
                    </div>

                    {/* Bottom Lane */}
                    <div className="h-[150px] w-full flex flex-col justify-start">
                      {!isTop && (
                        <button
                          type="button"
                          onClick={() => onSelectProject(proj.id)}
                          className="w-full text-left bg-white border border-slate-200 rounded-xl p-3.5 hover:border-indigo-300 hover:bg-slate-50/80 transition-colors cursor-pointer shadow-xs"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <StatusIndicator status={proj.status} compact />
                            <span className="text-[11px] font-mono tabular-nums text-slate-500">
                              {formatDate(proj.createdAt)}
                            </span>
                          </div>
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {proj.title}
                              </p>
                              <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                                {proj.description}
                              </p>
                            </div>
                            <CircularMilestoneProgress
                              progress={getDisplayProgress(proj)}
                              status={proj.status}
                              milestone={proj.currentMilestone}
                              size="sm"
                            />
                          </div>
                          {(proj.technologies.length > 0 || proj.githubUrl) && (
                            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                              <span className="font-mono truncate">
                                {proj.technologies.slice(0, 2).join(' · ') || '—'}
                              </span>
                              {proj.githubUrl && (
                                <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                              )}
                            </div>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="mt-2 text-xs text-slate-400 text-center">
            Scroll horizontally to explore all {orderedProjects.length} projects on the timeline. Click any project card to view full details.
          </p>
        </div>
      )}
    </div>
  );
};
