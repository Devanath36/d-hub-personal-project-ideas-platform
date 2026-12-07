# 08 – Application Navigation and Workflows

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Navigation Architecture](#1-navigation-architecture)
- [2. Startup & Workspace Navigation Diagram](#2-startup--workspace-navigation-diagram)
- [3. Active `NavSection` Routes & Hash Mapping](#3-active-navsection-routes--hash-mapping)
- [4. Core User Workflows](#4-core-user-workflows)
  - [4.1 Idea Capture to Project Execution](#41-idea-capture-to-project-execution)
  - [4.2 AI Brainstorm to Saved Idea](#42-ai-brainstorm-to-saved-idea)
  - [4.3 Soft Delete, Recovery & Permanent Purge](#43-soft-delete-recovery--permanent-purge)
- [5. Global Search & Keyboard Navigation](#5-global-search--keyboard-navigation)
- [6. Mobile Navigation Shell](#6-mobile-navigation-shell)

---

## 1. Navigation Architecture

D Hub uses state-driven view switching inside `src/App.tsx` (`activeSection: NavSection`, paired with `selectedProjectId` and `selectedIdeaId` detail drill-downs) synchronized with URL hashes (`window.location.hash`) rather than multi-page browser reloads. This keeps real-time Firestore listeners (`projects`, `ideas`, `activities`, `trash`) alive across instant view switches.

---

## 2. Startup & Workspace Navigation Diagram

```mermaid
flowchart TD
    Start["Browser Opens /"] --> Splash["SplashScreen (4-stage timeline)"]
    Splash --> AuthCheck{"auth.currentUser?"}
    AuthCheck -->|"No"| Welcome["WelcomeScreen (2x2 Feature Grid + Get Started)"]
    Welcome -->|"Get Started"| Login["LoginScreen (User ID / Email / Google)"]
    Login --> VerifiedCheck{"emailVerified?"}
    AuthCheck -->|"Yes"| VerifiedCheck
    VerifiedCheck -->|"No"| Verify["VerifyEmailScreen"]
    VerifiedCheck -->|"Yes"| Transition["750ms Success Transition"]
    Transition --> Workspace["DevTrackWorkspace (Landing Section)"]

    Workspace --> Overview["Overview Dashboard"]
    Workspace --> Planning["Project Planning (All, Timeline, Calendar, Kanban, Status Lists)"]
    Workspace --> Ideas["Idea Management (Ideas List -> Idea Detail -> Convert to Project)"]
    Workspace --> AIStudio["AI Assistant Studio (AI Chat, D Bot Compare, AI Animation)"]
    Workspace --> SettingsGroup["Settings & Data (Profile, Security, Sessions, Backup, Trash)"]
```

---

## 3. Active `NavSection` Routes & Hash Mapping

All 19 `NavSection` identifiers defined in `src/types.ts` and handled in `src/App.tsx`:

| Group | `NavSection` | Rendered Component | URL Hash |
|---|---|---|---|
| Workspace | `dashboard` | `DashboardView` | `#dashboard` |
| Project Planning | `projects_all` | `ProjectsListView` (All) | `#projects_all` |
| Project Planning | `projects_timeline` | `ProjectsTimelineView` | `#projects_timeline` |
| Project Planning | `calendar` | `ProjectCalendarView` | `#calendar` |
| Project Planning | `projects_upcoming` | `ProjectsListView` (`upcoming`) | `#projects_upcoming` |
| Project Planning | `projects_in_progress` | `ProjectsListView` (`in_progress`) | `#projects_in_progress` |
| Project Planning | `projects_completed` | `ProjectsListView` (`completed`) | `#projects_completed` |
| Project Planning | `projects_dropped` | `ProjectsListView` (`dropped`) | `#projects_dropped` |
| Project Planning | `projects_archived` | `ProjectsListView` (`archived`) | `#projects_archived` |
| Project Planning | `kanban` | `KanbanBoardView` | `#kanban` |
| Ideas | `ideas` | `IdeasListView` / `IdeaDetailView` | `#ideas` |
| AI Assistant Studio | `ai_chat` | `AiChatPanel` | `#ai_chat` (alias `#assistant`) |
| AI Assistant Studio | `dbot_compare` | `ProjectComparisonPanel` | `#dbot_compare` |
| AI Assistant Studio | `ai_animation` | `AnimationStudioPanel` | `#ai_animation` |
| Settings & Data | `settings_profile` | `SettingsProfileView` (`profile`) | `#settings_profile` (alias `#settings`) |
| Settings & Data | `settings_security` | `SettingsProfileView` (`security`) | `#settings_security` |
| Settings & Data | `settings_sessions` | `SettingsProfileView` (`sessions`) | `#settings_sessions` |
| Settings & Data | `backup` | `BackupRestoreView` | `#backup` |
| Settings & Data | `trash` | `TrashView` | `#trash` |

**Legacy Hash Redirects in `App.tsx`**: Navigating to `#analytics`, `#achievements`, or `#activities` resolves gracefully to `dashboard`; `#assistant` resolves to `ai_chat`; `#settings` resolves to `settings_profile`.

**Demo Restriction on Navigation**: When `isDemo` (`!permissions.canManageAccountSettings`), `settings_profile` and `settings_security` are hidden from navigation and redirected to `dashboard` if requested via hash.

---

## 4. Core User Workflows

### 4.1 Idea Capture to Project Execution

1. User clicks **New Idea** (`IdeaFormModal`), enters title, description, problem statement, working flow, methodology, technologies, notes, and optional attachments (`attachmentsService` -> Storage or Firestore chunks).
2. From `IdeaDetailView` or `IdeasListView`, user clicks **Convert to Project**.
3. `ProjectFormModal` pre-populates fields from the Idea (`sourceIdeaId` set).
4. On submit, `projectService.createProject()` runs an atomic Firestore `writeBatch`:
   - Writes `projects/{newId}`.
   - Marks `ideas/{ideaId}` (`isConverted = true`, `convertedProjectId = newId`).
   - Records an `idea_converted` entry in `activities`.
   - Links carried attachments via `linkExistingAttachmentToParent()`.

### 4.2 AI Brainstorm to Saved Idea

1. Inside `AiChatPanel`, user brainstorms a software idea (optionally attaching workspace/project/idea context).
2. Clicking **Save as New Idea** on any assistant message opens `SaveDevelopedIdeaModal`.
3. `POST /api/assistant/extract-idea` extracts a structured `IdeaDraft` JSON object using Gemini.
4. User reviews/edits fields, checks duplicate title warnings (`findDuplicateIdeaByTitle`), and saves directly into `ideas/`.

### 4.3 Soft Delete, Recovery & Permanent Purge

1. Deleting a project or idea moves a snapshot into `trash/{trashId}` via `moveProjectToTrash()` or `moveIdeaToTrash()` (removing the active document while keeping `attachments` & `fileBlobs` intact during soft deletion).
2. Inside `TrashView`, users can:
   - **Restore**: Recreates the original document in `projects/` or `ideas/` and deletes the `trash/` record (`restoreFromTrash`).
   - **Delete Permanently**: Unlinks attachments, cleans orphan `fileBlobs`/`chunks` and Firebase Storage objects, removes the `trash/` entry, and logs `record_deleted_permanently`.

---

## 5. Global Search & Keyboard Navigation

- Clicking the header search bar or pressing **`Ctrl+K` / `Cmd+K`** opens `GlobalSearchModal.tsx`.
- Searches live across in-memory `projects` and `ideas` titles, descriptions, problem statements, technologies, and notes, allowing instant jump to `ProjectDetailView` or `IdeaDetailView`.

---

## 6. Mobile Navigation Shell

On screens narrower than `lg` (`1024px`):
- A sticky `header.lg:hidden` displays a hamburger menu button, `DHubLogo` (with `12px` right margin `mr-3`), a truncating `min-w-0 flex-1` workspace title + section label, search trigger, and notification bell.
- Tapping the hamburger opens a fixed slide-out drawer with backdrop blur, containing the complete categorized sidebar navigation and footer copyright.
