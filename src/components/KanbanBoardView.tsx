import React, { useMemo, useState } from 'react';
import { Archive, Kanban, Plus } from 'lucide-react';
import { Project, ProjectStatus } from '../types';
import {
  STATUS_META,
  getDisplayProgress,
  getProjectPriority,
} from '../utils/validation';
import { StatusIndicator } from './StatusIndicator';
import { PriorityBadge } from './PriorityBadge';

type KanbanStatus = 'upcoming' | 'in_progress' | 'completed' | 'dropped';

const KANBAN_COLUMNS: { status: KanbanStatus; label: string }[] = [
  { status: 'upcoming', label: 'Upcoming' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'completed', label: 'Completed' },
  { status: 'dropped', label: 'Dropped' },
];

interface KanbanBoardViewProps {
  projects: Project[];
  loading: boolean;
  onSelectProject: (projectId: string) => void;
  onQuickStatusChange: (projectId: string, status: ProjectStatus) => Promise<void>;
  onAddProject: (defaultStatus?: ProjectStatus) => void;
  onOpenArchived?: () => void;
}

export const KanbanBoardView: React.FC<KanbanBoardViewProps> = ({
  projects,
  loading,
  onSelectProject,
  onQuickStatusChange,
  onAddProject,
  onOpenArchived,
}) => {
  const [mobileColumn, setMobileColumn] = useState<KanbanStatus>('in_progress');
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<KanbanStatus | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map: Record<KanbanStatus, Project[]> = {
      upcoming: [],
      in_progress: [],
      completed: [],
      dropped: [],
    };
    for (const p of projects) {
      if (
        p.status === 'upcoming' ||
        p.status === 'in_progress' ||
        p.status === 'completed' ||
        p.status === 'dropped'
      ) {
        map[p.status].push(p);
      }
    }
    return map;
  }, [projects]);

  const archivedCount = useMemo(
    () => projects.filter((p) => p.status === 'archived').length,
    [projects]
  );

  const handleMoveStatus = async (projectId: string, nextStatus: KanbanStatus) => {
    const proj = projects.find((p) => p.id === projectId);
    if (!proj || proj.status === nextStatus) return;
    setUpdatingId(projectId);
    try {
      await onQuickStatusChange(projectId, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  const renderCard = (project: Project) => {
    const progress = getDisplayProgress(project);
    const priority = getProjectPriority(project);
    const isBusy = updatingId === project.id;

    return (
      <div
        key={project.id}
        draggable={!isBusy}
        onDragStart={(e) => {
          setDraggedProjectId(project.id);
          e.dataTransfer.setData('text/plain', project.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          setDraggedProjectId(null);
          setDropTarget(null);
        }}
        className={`bg-white border border-slate-200 rounded-xl p-3.5 space-y-3 shadow-xs transition-all ${
          draggedProjectId === project.id
            ? 'opacity-50 ring-2 ring-indigo-500'
            : 'hover:border-slate-300'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectProject(project.id)}
            className="text-left text-sm font-semibold text-slate-900 hover:text-indigo-600 transition-colors cursor-pointer line-clamp-2 flex-1"
          >
            {project.title}
          </button>
          <PriorityBadge priority={priority} compact />
        </div>

        {/* Progress Bar */}
        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
            <span className="truncate">
              {project.currentMilestone || 'Progress'}
            </span>
            <span className="font-mono tabular-nums font-semibold text-slate-700 shrink-0">
              {progress}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              style={{ width: `${progress}%` }}
              className={`h-full transition-all duration-300 ${
                project.status === 'completed'
                  ? 'bg-emerald-600'
                  : project.status === 'dropped'
                    ? 'bg-slate-400'
                    : 'bg-indigo-600'
              }`}
            />
          </div>
        </div>

        {/* Tech tags */}
        {project.technologies.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {project.technologies.slice(0, 3).map((tech) => (
              <span
                key={tech}
                className="px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 rounded"
              >
                {tech}
              </span>
            ))}
            {project.technologies.length > 3 && (
              <span className="px-1.5 py-0.5 text-[11px] font-mono text-slate-500">
                +{project.technologies.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Accessible Status Dropdown */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
          <label className="sr-only" htmlFor={`kanban-status-${project.id}`}>
            Move {project.title} to column
          </label>
          <select
            id={`kanban-status-${project.id}`}
            disabled={isBusy}
            value={project.status}
            onChange={(e) =>
              handleMoveStatus(project.id, e.target.value as KanbanStatus)
            }
            className="flex-1 min-h-[36px] px-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer disabled:opacity-50"
          >
            {KANBAN_COLUMNS.map((col) => (
              <option key={col.status} value={col.status}>
                {col.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onSelectProject(project.id)}
            className="px-2.5 min-h-[36px] text-xs font-semibold text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            Open
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Workflow Board
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Organize projects across development stages. Drag cards or use the stage selector to update status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {archivedCount > 0 && onOpenArchived && (
            <button
              type="button"
              onClick={onOpenArchived}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Archive className="w-4 h-4 text-violet-600" />
              {archivedCount} Archived
            </button>
          )}
          <button
            type="button"
            onClick={() => onAddProject('in_progress')}
            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Project
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-72 bg-white border border-slate-200 rounded-xl p-4 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <>
          {/* Mobile Column Tabs */}
          <div className="md:hidden space-y-4">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto max-w-full">
              {KANBAN_COLUMNS.map((col) => {
                const count = grouped[col.status].length;
                const active = mobileColumn === col.status;
                return (
                  <button
                    key={col.status}
                    type="button"
                    onClick={() => setMobileColumn(col.status)}
                    className={`flex-1 min-w-fit px-3 min-h-[40px] text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span>{col.label}</span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="bg-slate-100/70 border border-slate-200 rounded-xl p-3 space-y-3">
              <div className="flex items-center justify-between px-1">
                <StatusIndicator status={mobileColumn} />
                <button
                  type="button"
                  onClick={() => onAddProject(mobileColumn)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline min-h-[36px] px-2 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
              {grouped[mobileColumn].length === 0 ? (
                <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center">
                  <Kanban className="w-5 h-5 text-slate-400 mx-auto mb-2" />
                  <p className="text-xs text-slate-500">
                    No {STATUS_META[mobileColumn].label.toLowerCase()} projects yet.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {grouped[mobileColumn].map(renderCard)}
                </div>
              )}
            </div>
          </div>

          {/* Desktop & Tablet Columns */}
          <div className="hidden md:grid md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
            {KANBAN_COLUMNS.map((col) => {
              const list = grouped[col.status];
              const isDropActive = dropTarget === col.status;

              return (
                <section
                  key={col.status}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dropTarget !== col.status) {
                      setDropTarget(col.status);
                    }
                  }}
                  onDragLeave={() => {
                    if (dropTarget === col.status) {
                      setDropTarget(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id =
                      e.dataTransfer.getData('text/plain') || draggedProjectId;
                    setDropTarget(null);
                    setDraggedProjectId(null);
                    if (id) {
                      void handleMoveStatus(id, col.status);
                    }
                  }}
                  className={`rounded-xl border p-3.5 space-y-3 min-h-[340px] transition-colors ${
                    isDropActive
                      ? 'bg-indigo-50/70 border-indigo-400'
                      : 'bg-slate-100/70 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <div className="flex items-center gap-2">
                      <StatusIndicator status={col.status} />
                      <span className="text-xs font-mono tabular-nums px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                        {list.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddProject(col.status)}
                      aria-label={`Add project to ${col.label}`}
                      className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-white rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {list.length === 0 ? (
                    <div className="bg-white/70 border border-dashed border-slate-300 rounded-xl p-6 text-center text-xs text-slate-500">
                      Drop projects here or click + to add to {col.label}.
                    </div>
                  ) : (
                    <div className="space-y-3">{list.map(renderCard)}</div>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
