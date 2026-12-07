# 09 – Overview Dashboard

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. Header, Live Clock & Quick Actions](#2-header-live-clock--quick-actions)
- [3. KPI Summary Cards](#3-kpi-summary-cards)
- [4. Deadline & Schedule Insights](#4-deadline--schedule-insights)
- [5. Status Breakdown & Priority Distribution](#5-status-breakdown--priority-distribution)
- [6. Recent Projects, Ideas & Activity Timeline](#6-recent-projects-ideas--activity-timeline)

---

## 1. Overview

`src/components/DashboardView.tsx` serves as the default landing workspace (`NavSection = 'dashboard'`, unless overridden by a Primary Admin's `workspaceSettings/primary` default section). It aggregates real-time Firestore state from `projects`, `ideas`, and `activities` into an executive snapshot of work in progress, upcoming deadlines, and recent workspace mutations.

---

## 2. Header, Live Clock & Quick Actions

- **Greeting & Quick Actions**: Displays user context alongside direct action triggers:
  - **New Project** (opens `ProjectFormModal`)
  - **New Idea** (opens `IdeaFormModal`)
  - **AI Chat** (switches to `ai_chat`)
- **`LiveClockWidget` (`src/components/LiveClockWidget.tsx`)**: Memoized real-time digital clock widget (`formatClockSnapshot()`) updating every second without triggering unnecessary re-renders in parent dashboard lists, displaying localized 12/24-hour time, day of week, and calendar date.

---

## 3. KPI Summary Cards

Computes live totals across the user's `ownerId`-filtered collections:
- **Total Projects**: Clickable card routing to `projects_all`.
- **Working / In Progress**: Filtered count of `status === 'in_progress'`, routing to `projects_in_progress`.
- **Completed Projects**: Filtered count of `status === 'completed'`, routing to `projects_completed`.
- **Saved Ideas**: Count of `ideas` (plus converted vs. unconverted breakdown), routing to `ideas`.
- **Upcoming / Dropped / Archived** counters with interactive drill-down navigation.

---

## 4. Deadline & Schedule Insights

Uses `src/utils/validation.ts` helpers (`getDaysFromToday`, `isProjectOverdue`, `formatIsoDate`):
- Highlights **Overdue Projects** (active projects whose `expectedCompletionDate` is in the past).
- Lists **Upcoming Deadlines** sorted by urgency so developers can jump straight into `ProjectDetailView` or open `ProjectCalendarView`.

---

## 5. Status Breakdown & Priority Distribution

- Visualizes active distribution across `completed`, `in_progress`, `upcoming`, `archived`, and `dropped` statuses using `STATUS_META` styling and `StatusIndicator` badges.
- Summarizes priority weighting (`high`, `medium`, `low` via `getProjectPriority` and `PriorityBadge`) and average milestone completion (`getDisplayProgress`).

---

## 6. Recent Projects, Ideas & Activity Timeline

- **Recent Projects**: Top recently updated projects with status pill, progress bar, tech stack tags, and click-to-inspect navigation.
- **Recent Ideas**: Latest captured ideas with conversion status (`Converted` vs `Draft`).
- **Workspace Activity Feed**: Chronological log powered by `activities` (`activityService.ts`), showing icon-coded entries for creations, edits, status transitions, milestone progress updates, idea conversions, deadline changes, trash moves, restores, and backup imports.
