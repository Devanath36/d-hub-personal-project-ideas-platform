import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flag,
  PlayCircle,
  Plus,
} from 'lucide-react';
import { Project } from '../types';
import {
  STATUS_META,
  formatIsoDate,
  getDaysFromToday,
  getTodayIsoDate,
  isProjectOverdue,
  parseIsoDateLocal,
} from '../utils/validation';
import { StatusIndicator } from './StatusIndicator';

type CalendarViewMode = 'month' | 'week' | 'day' | 'agenda';
type CalendarEventKind = 'start' | 'deadline' | 'completed';

interface CalendarEventItem {
  id: string;
  date: string;
  kind: CalendarEventKind;
  project: Project;
  overdue: boolean;
  approaching: boolean;
}

interface ProjectCalendarViewProps {
  projects: Project[];
  loading: boolean;
  onSelectProject: (projectId: string) => void;
  onAddProject: () => void;
}

function toIsoDate(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(dt: Date, days: number): Date {
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + days);
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export const ProjectCalendarView: React.FC<ProjectCalendarViewProps> = ({
  projects,
  loading,
  onSelectProject,
  onAddProject,
}) => {
  const todayIso = getTodayIsoDate();
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [cursorDate, setCursorDate] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    const pushEvent = (ev: CalendarEventItem) => {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    };

    for (const project of projects) {
      const overdue = isProjectOverdue(project);
      if (project.startDate) {
        pushEvent({
          id: `${project.id}-start`,
          date: project.startDate,
          kind: 'start',
          project,
          overdue: false,
          approaching: false,
        });
      }
      if (project.expectedCompletionDate) {
        const diff = getDaysFromToday(project.expectedCompletionDate);
        const active =
          project.status !== 'completed' && project.status !== 'dropped';
        const approaching =
          active && diff !== null && diff >= 0 && diff <= 7;
        pushEvent({
          id: `${project.id}-deadline`,
          date: project.expectedCompletionDate,
          kind: 'deadline',
          project,
          overdue,
          approaching,
        });
      }
      if (project.actualCompletionDate) {
        pushEvent({
          id: `${project.id}-completed`,
          date: project.actualCompletionDate,
          kind: 'completed',
          project,
          overdue: false,
          approaching: false,
        });
      }
    }

    return map;
  }, [projects]);

  const agendaDates = useMemo(() => {
    return Array.from(eventsByDate.entries())
      .map(([date, events]) => ({ date, events }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [eventsByDate]);

  const upcomingAndOverdueProjects = useMemo(() => {
    return projects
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
      .sort((a, b) => a.diff - b.diff);
  }, [projects]);

  const monthCells = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = firstOfMonth.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);

    const cells: { iso: string; dayNum: number; inMonth: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const dt = addDays(gridStart, i);
      cells.push({
        iso: toIsoDate(dt),
        dayNum: dt.getDate(),
        inMonth: dt.getMonth() === month,
      });
    }
    return cells;
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const dayOfWeek = cursorDate.getDay();
    const weekStart = addDays(cursorDate, -dayOfWeek);
    return Array.from({ length: 7 }).map((_, i) => {
      const dt = addDays(weekStart, i);
      return {
        iso: toIsoDate(dt),
        label: WEEKDAY_LABELS[i],
        dayNum: dt.getDate(),
        monthShort: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(
          dt
        ),
      };
    });
  }, [cursorDate]);

  const navigatePeriod = (direction: -1 | 1) => {
    if (viewMode === 'month' || viewMode === 'agenda') {
      setCursorDate(
        (prev) => new Date(prev.getFullYear(), prev.getMonth() + direction, 1)
      );
    } else if (viewMode === 'week') {
      setCursorDate((prev) => addDays(prev, direction * 7));
    } else {
      const next = addDays(cursorDate, direction);
      setCursorDate(next);
      setSelectedDate(toIsoDate(next));
    }
  };

  const jumpToday = () => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    setCursorDate(today);
    setSelectedDate(toIsoDate(today));
  };

  const handleSelectDate = (iso: string) => {
    setSelectedDate(iso);
    const dt = parseIsoDateLocal(iso);
    if (dt) setCursorDate(dt);
  };

  const periodHeading = useMemo(() => {
    if (viewMode === 'month') {
      return new Intl.DateTimeFormat('en-US', {
        month: 'long',
        year: 'numeric',
      }).format(cursorDate);
    }
    if (viewMode === 'agenda') {
      return 'All Scheduled Dates';
    }
    if (viewMode === 'week') {
      const start = weekDays[0];
      const end = weekDays[6];
      return `${start.monthShort} ${start.dayNum} – ${end.monthShort} ${end.dayNum}, ${cursorDate.getFullYear()}`;
    }
    return formatIsoDate(selectedDate);
  }, [viewMode, cursorDate, weekDays, selectedDate]);

  const selectedDayEvents = eventsByDate.get(selectedDate) ?? [];
  const totalScheduledCount = Array.from(eventsByDate.values()).reduce(
    (acc, list) => acc + list.length,
    0
  );

  const eventChipClasses = (ev: CalendarEventItem) => {
    if (ev.overdue) {
      return 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100';
    }
    if (ev.kind === 'completed' || ev.project.status === 'completed') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100';
    }
    if (ev.kind === 'deadline') {
      return ev.approaching
        ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
        : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100';
    }
    return 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/70';
  };

  const eventDotColor = (ev: CalendarEventItem) => {
    if (ev.overdue) return 'bg-red-500';
    if (ev.kind === 'completed' || ev.project.status === 'completed')
      return 'bg-emerald-500';
    if (ev.kind === 'deadline')
      return ev.approaching ? 'bg-amber-500' : 'bg-indigo-600';
    return 'bg-slate-400';
  };

  const eventKindLabel = (ev: CalendarEventItem) => {
    if (ev.kind === 'start') return 'Start';
    if (ev.kind === 'completed') return 'Completed';
    if (ev.overdue) return 'Overdue';
    return 'Deadline';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Project Calendar
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Track project start dates, upcoming deadlines, overdue alerts, and completion dates.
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

      {/* Controls Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigatePeriod(-1)}
            aria-label="Previous period"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={jumpToday}
            className="px-3 min-h-[40px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => navigatePeriod(1)}
            aria-label="Next period"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <h2 className="ml-1 sm:ml-2 text-sm sm:text-base font-semibold text-slate-900">
            {periodHeading}
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
          {(['month', 'week', 'day', 'agenda'] as CalendarViewMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors cursor-pointer capitalize whitespace-nowrap ${
                viewMode === mode
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode === 'month'
                ? 'Monthly'
                : mode === 'week'
                  ? 'Weekly'
                  : mode === 'day'
                    ? 'Daily'
                    : 'Agenda'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse">
          <div className="h-72 bg-slate-100 rounded-lg" />
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Primary Calendar Grid */}
          <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
            {viewMode === 'month' && (
              <div>
                <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
                  {WEEKDAY_LABELS.map((day, idx) => (
                    <div
                      key={day}
                      className="py-2.5 text-center text-xs font-semibold text-slate-600"
                    >
                      <span className="hidden sm:inline">{day}</span>
                      <span className="sm:hidden">{WEEKDAY_SHORT[idx]}</span>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
                  {monthCells.map((cell) => {
                    const dayEvents = eventsByDate.get(cell.iso) ?? [];
                    const isToday = cell.iso === todayIso;
                    const isSelected = cell.iso === selectedDate;
                    return (
                      <div
                        key={cell.iso}
                        onClick={() => handleSelectDate(cell.iso)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectDate(cell.iso);
                          }
                        }}
                        className={`min-h-[54px] sm:min-h-[96px] p-1 sm:p-1.5 text-left transition-colors cursor-pointer ${
                          cell.inMonth ? 'bg-white' : 'bg-slate-50/70'
                        } ${isSelected ? 'ring-2 ring-inset ring-indigo-600' : 'hover:bg-slate-50'}`}
                      >
                        <div className="flex items-center justify-center sm:justify-between mb-1">
                          <span
                            className={`inline-flex items-center justify-center w-6 h-6 text-xs font-mono tabular-nums rounded-full ${
                              isToday
                                ? 'bg-indigo-600 text-white font-semibold'
                                : cell.inMonth
                                  ? 'text-slate-800'
                                  : 'text-slate-400'
                            }`}
                          >
                            {cell.dayNum}
                          </span>
                        </div>

                        {/* Mobile compact event dots */}
                        {dayEvents.length > 0 && (
                          <div className="sm:hidden flex items-center justify-center gap-0.5 flex-wrap px-0.5">
                            {dayEvents.slice(0, 3).map((ev) => (
                              <span
                                key={ev.id}
                                className={`w-1.5 h-1.5 rounded-full ${eventDotColor(ev)}`}
                              />
                            ))}
                            {dayEvents.length > 3 && (
                              <span className="text-[9px] font-mono text-slate-500 leading-none">
                                +
                              </span>
                            )}
                          </div>
                        )}

                        {/* Desktop & Tablet event chips */}
                        <div className="hidden sm:block space-y-1">
                          {dayEvents.slice(0, 3).map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectProject(ev.project.id);
                              }}
                              className={`w-full text-left px-1.5 py-0.5 text-[11px] font-medium rounded border truncate cursor-pointer ${eventChipClasses(
                                ev
                              )}`}
                              title={`${eventKindLabel(ev)}: ${ev.project.title}`}
                            >
                              {eventKindLabel(ev)}: {ev.project.title}
                            </button>
                          ))}
                          {dayEvents.length > 3 && (
                            <p className="text-[10px] text-slate-500 px-1 font-mono tabular-nums">
                              +{dayEvents.length - 3} more
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {viewMode === 'week' && (
              <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                {weekDays.map((day) => {
                  const dayEvents = eventsByDate.get(day.iso) ?? [];
                  const isToday = day.iso === todayIso;
                  const isSelected = day.iso === selectedDate;
                  return (
                    <div
                      key={day.iso}
                      onClick={() => handleSelectDate(day.iso)}
                      className={`min-h-[120px] sm:min-h-[260px] p-3 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-indigo-50/70'
                          : 'bg-white hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                        <span className="text-xs font-semibold text-slate-600">
                          {day.label}
                        </span>
                        <span
                          className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded ${
                            isToday
                              ? 'bg-indigo-600 text-white font-semibold'
                              : 'text-slate-700'
                          }`}
                        >
                          {day.monthShort} {day.dayNum}
                        </span>
                      </div>
                      {dayEvents.length === 0 ? (
                        <p className="text-xs text-slate-400">No events</p>
                      ) : (
                        <div className="space-y-1.5">
                          {dayEvents.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectProject(ev.project.id);
                              }}
                              className={`w-full text-left p-2 text-xs rounded-lg border transition-colors cursor-pointer ${eventChipClasses(
                                ev
                              )}`}
                            >
                              <p className="font-semibold truncate">
                                {ev.project.title}
                              </p>
                              <p className="text-[11px] opacity-85 mt-0.5">
                                {eventKindLabel(ev)}
                              </p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {viewMode === 'day' && (
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-indigo-600" />
                    <h3 className="text-base font-semibold text-slate-900">
                      Events on {formatIsoDate(selectedDate)}
                    </h3>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {selectedDayEvents.length}{' '}
                    {selectedDayEvents.length === 1 ? 'event' : 'events'}
                  </span>
                </div>

                {selectedDayEvents.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-500">
                    No project start dates, deadlines, or completions scheduled on this day.
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-200">
                    {selectedDayEvents.map((ev) => (
                      <li key={ev.id} className="py-3 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          onClick={() => onSelectProject(ev.project.id)}
                          className="w-full text-left flex items-center justify-between gap-4 p-3 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {ev.project.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {eventKindLabel(ev)} · {STATUS_META[ev.project.status].label}
                            </p>
                          </div>
                          <StatusIndicator status={ev.project.status} compact />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {viewMode === 'agenda' && (
              <div className="p-4 sm:p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-indigo-600" />
                    <h3 className="text-base font-semibold text-slate-900">
                      Chronological Schedule
                    </h3>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {totalScheduledCount} events
                  </span>
                </div>

                {agendaDates.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-500">
                    No project start dates, expected completion dates, or completions recorded yet.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {agendaDates.map((group) => {
                      const isTodayGroup = group.date === todayIso;
                      return (
                        <div
                          key={group.date}
                          className="border border-slate-200 rounded-xl overflow-hidden"
                        >
                          <div
                            className={`px-3.5 py-2 border-b border-slate-200 flex items-center justify-between ${
                              isTodayGroup ? 'bg-indigo-50' : 'bg-slate-50'
                            }`}
                          >
                            <span className="text-xs font-semibold text-slate-900 font-mono tabular-nums">
                              {formatIsoDate(group.date)}
                              {isTodayGroup ? ' (Today)' : ''}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-slate-500">
                              {group.events.length}{' '}
                              {group.events.length === 1 ? 'event' : 'events'}
                            </span>
                          </div>
                          <ul className="divide-y divide-slate-100">
                            {group.events.map((ev) => (
                              <li key={ev.id}>
                                <button
                                  type="button"
                                  onClick={() => onSelectProject(ev.project.id)}
                                  className="w-full text-left px-3.5 py-3 min-h-[44px] hover:bg-slate-50 transition-colors cursor-pointer flex items-center justify-between gap-3"
                                >
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                      {ev.project.title}
                                    </p>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                      {eventKindLabel(ev)} ·{' '}
                                      {STATUS_META[ev.project.status].label}
                                    </p>
                                  </div>
                                  <StatusIndicator
                                    status={ev.project.status}
                                    compact
                                  />
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Side Summary: Selected Date + Deadlines & Overdue */}
          <div className="space-y-6">
            {/* Selected Date Details */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  {formatIsoDate(selectedDate)}
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {selectedDayEvents.length} scheduled
                </span>
              </div>

              {selectedDayEvents.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {totalScheduledCount === 0
                    ? 'Add start dates or expected completion dates to your projects to see them on the calendar.'
                    : 'No project events on this date. Select a highlighted date to inspect its projects.'}
                </p>
              ) : (
                <ul className="space-y-2">
                  {selectedDayEvents.map((ev) => (
                    <li key={ev.id}>
                      <button
                        type="button"
                        onClick={() => onSelectProject(ev.project.id)}
                        className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${eventChipClasses(
                          ev
                        )}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate">
                            {ev.project.title}
                          </span>
                          <span className="text-[11px] font-medium shrink-0">
                            {eventKindLabel(ev)}
                          </span>
                        </div>
                        <p className="text-[11px] opacity-80 mt-0.5 truncate">
                          Status: {STATUS_META[ev.project.status].label}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Approaching & Overdue Deadlines */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-slate-500" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Upcoming &amp; Overdue Deadlines
                </h3>
              </div>

              {upcomingAndOverdueProjects.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No active project deadlines set. Edit any project to add an Expected Completion Date.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {upcomingAndOverdueProjects.slice(0, 6).map(({ project, diff, overdue }) => (
                    <li key={project.id} className="py-2.5 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() => onSelectProject(project.id)}
                        className="w-full text-left hover:bg-slate-50 p-1.5 -m-1.5 rounded-lg transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {project.title}
                          </span>
                          {overdue ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 shrink-0 tabular-nums">
                              <AlertTriangle className="w-3 h-3" />
                              {Math.abs(diff)}d overdue
                            </span>
                          ) : diff === 0 ? (
                            <span className="text-[11px] font-semibold text-amber-700 shrink-0">
                              Due today
                            </span>
                          ) : (
                            <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                              {diff}d left
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                          {formatIsoDate(project.expectedCompletionDate)} ·{' '}
                          {STATUS_META[project.status].label}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Compact Legend */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-2 text-xs text-slate-600">
              <p className="font-semibold text-slate-900">Event Key</p>
              <div className="grid grid-cols-2 gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <PlayCircle className="w-3.5 h-3.5 text-slate-500" />
                  Start Date
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Flag className="w-3.5 h-3.5 text-indigo-600" />
                  Deadline
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                  Overdue
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Completed
                </span>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
