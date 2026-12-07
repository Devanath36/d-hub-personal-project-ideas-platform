# 27 – Source Code Reference: UI Components (`src/components/`)

[← Back to Documentation Index](./README.md) · [← Previous: Core & Backend Reference](./26-source-code-reference-core-and-backend.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. Startup, Authentication & Branding Components](#2-startup-authentication--branding-components)
- [3. Workspace Overview & Planning Views](#3-workspace-overview--planning-views)
- [4. Detail Views, Forms & Rich Content Editors](#4-detail-views-forms--rich-content-editors)
- [5. AI Assistant Studio Components](#5-ai-assistant-studio-components)
- [6. Settings, Notifications, Backup, Search, Trash & PWA](#6-settings-notifications-backup-search-trash--pwa)

---

## 1. Overview

This document catalogs all **35 components** under `/src/components/`. Every entry lists the exact file path, responsibility, main exports/props, key dependencies, and workflow role.

---

## 2. Startup, Authentication & Branding Components

### `/src/components/SplashScreen.tsx`
- **Purpose**: Animated 4-stage startup loader displayed while `computeStartupFrame()` resolves Firebase auth & session status.
- **Exports**: `SplashStagePhase`, `SplashScreen`.
- **Props (Inputs)**: `progress`, `statusText`, `stagePhase`, `errorMessage?`, `onRetry?`, `exiting?`.
- **Dependencies**: `lucide-react`, `DHubLogo`, `FuturisticBackdrop`.
- **Workflow Role**: First rendered view during application boot.

### `/src/components/WelcomeScreen.tsx`
- **Purpose**: Responsive landing page displaying the compact 2×2 feature grid (`Projects`, `Ideas`, `Workflow`, `AI Assistant`), `PWAInstallButton`, primary `Get Started` action, and `FooterCopyright`.
- **Exports**: `WelcomeScreen`.
- **Props**: `onGetStarted`, `withBackdrop?`.
- **Dependencies**: `lucide-react`, `DHubLogo`, `FooterCopyright`, `FuturisticBackdrop`, `PWAInstallButton`.

### `/src/components/LoginScreen.tsx`
- **Purpose**: Sign-in and forgot-password interface supporting Primary Admin User ID (`Devanath2026`), Demo User ID (`deva@demoacc`), email/password, Google Sign-In, Remember-Me toggle, and gated MFA challenge UI.
- **Exports**: `LoginScreen`.
- **Props**: `onBackToWelcome`, `onAuthSuccess?`, `externalError?`, `withBackdrop?`.
- **Dependencies**: `firebase/auth`, `authService`, `mfaService`, `DHubLogo`, `FooterCopyright`, `FuturisticBackdrop`.

### `/src/components/VerifyEmailScreen.tsx`
- **Purpose**: Blocking verification screen when `user.emailVerified === false`, enabling email resend, status reload, and sign-out.
- **Exports**: `VerifyEmailScreen`.
- **Props**: `user`, `onVerified`, `onSignOut`.
- **Dependencies**: `authService`, `DHubLogo`, `FooterCopyright`, `FuturisticBackdrop`.

### `/src/components/DHubLogo.tsx`
- **Purpose**: Reusable geometric D Hub SVG brand mark and optional wordmark/subtitle (`Plan. Build. Innovate.`).
- **Exports**: `DHubLogo`.
- **Props**: `size? ('sm'|'md'|'lg'|'xl')`, `showWordmark?`, `subtitle?`, `wrapSubtitle?`, `iconClassName?`.

### `/src/components/FooterCopyright.tsx`
- **Purpose**: Standardized centered footer displaying `Team D Hub`, `DNX` (green), `Devanath Next Level Experience`, `Innovation • Technology • Development`, divider, and `© 2027 All Rights Reserved.`.
- **Exports**: `DHUB_COPYRIGHT_TEXT`, `FooterCopyright`.
- **Props**: `variant? ('glass'|'workspace'|'dark'|'plain')`, `compact?`, `className?`.

### `/src/components/FuturisticBackdrop.tsx`
- **Purpose**: Interactive `<canvas>` particle constellation & network-link animation rendered behind auth/startup screens using light-theme accent tones (`red`, `blue`, `brown`, `purple`, `gold`).
- **Exports**: `FuturisticBackdrop`.
- **Props**: `variant? ('cinematic'|'adaptive')`, `convergeCenter?`, `className?`.

### `/src/components/ErrorBoundary.tsx`
- **Purpose**: Top-level React error boundary preventing uncaught runtime exceptions from crashing into a blank screen, providing a reload recovery button.
- **Exports**: `ErrorBoundary`.
- **Workflow Role**: Wraps `<App />` in `src/main.tsx`.

---

## 3. Workspace Overview & Planning Views

### `/src/components/DashboardView.tsx`
- **Purpose**: Main workspace overview featuring KPI status cards, quick project/idea actions, `LiveClockWidget`, deadline alerts, priority distribution, recent projects, and `activities` timeline.
- **Exports**: `DashboardView`.
- **Props**: `projects`, `activities`, `loading`, `onNavigate`, `onSelectProject`, `onAddProject`, `onAddIdea?`.
- **Dependencies**: `LiveClockWidget`, `StatusIndicator`, `PriorityBadge`, `validation.ts`.

### `/src/components/LiveClockWidget.tsx`
- **Purpose**: Isolated 1-second ticking digital clock and date widget (`React.memo`) formatted via `formatClockSnapshot()`.
- **Exports**: `ClockSnapshot`, `formatClockSnapshot`, `LiveClockWidget`.

### `/src/components/ProjectsListView.tsx`
- **Purpose**: Searchable, filterable, sortable project index serving `All`, `Upcoming`, `Working`, `Completed`, `Dropped`, and `Archived` views, plus CSV export.
- **Exports**: `ProjectsListView`.
- **Props**: `projects`, `attachments`, `fixedStatusFilter?`, `initialTechFilter?`, `onClearInitialTechFilter?`, `loading`, `onSelectProject`, `onAddProject`, `onQuickStatusChange`, `onViewTimeline?`.
- **Dependencies**: `StatusIndicator`, `PriorityBadge`, `exportProjectsCsv`, `validation.ts`.

### `/src/components/KanbanBoardView.tsx`
- **Purpose**: Drag-and-drop workflow board grouping projects across status columns (`upcoming`, `in_progress`, `completed`, `dropped`, `archived`) with priority sorting and progress indicators.
- **Exports**: `KanbanBoardView`.
- **Props**: `projects`, `loading`, `onSelectProject`, `onQuickStatusChange`, `onAddProject`, `onOpenArchived?`.

### `/src/components/ProjectsTimelineView.tsx`
- **Purpose**: Chronological schedule view organizing projects by `startDate`, `expectedCompletionDate`, and `actualCompletionDate`.
- **Exports**: `ProjectsTimelineView`.
- **Props**: `projects`, `loading`, `onSelectProject`, `onAddProject`.

### `/src/components/ProjectCalendarView.tsx`
- **Purpose**: Monthly interactive calendar plotting project start dates, deadlines, overdue markers, and completion dates with selected-day drill-down.
- **Exports**: `ProjectCalendarView`.
- **Props**: `projects`, `loading`, `onSelectProject`, `onAddProject`.

### `/src/components/IdeasListView.tsx`
- **Purpose**: Searchable index of software ideas (`All`, `Unconverted`, `Converted` filters) with CSV export (`exportIdeasCsv`).
- **Exports**: `IdeasListView`.
- **Props**: `ideas`, `attachments`, `loading`, `onSelectIdea`, `onAddIdea`.

### `/src/components/StatusIndicator.tsx`
- **Purpose**: Visual pill/icon indicator mapping `ProjectStatus` via `STATUS_META`.
- **Exports**: `StatusIndicator`.
- **Props**: `status`, `compact?`.

### `/src/components/PriorityBadge.tsx`
- **Purpose**: Visual badge rendering `ProjectPriority` (`high`, `medium`, `low`) via `PRIORITY_META`.
- **Exports**: `PriorityBadge`.
- **Props**: `priority`, `compact?`.

---

## 4. Detail Views, Forms & Rich Content Editors

### `/src/components/ProjectDetailView.tsx`
- **Purpose**: Full single-project workspace showing status/priority inline switchers, milestone progress editor, links, tech tags, `RichNotesViewer`, `AttachmentsSection`, PDF export (`exportProjectPdf`), edit, and soft-delete controls.
- **Exports**: `ProjectDetailView`.
- **Props**: `ownerId`, `project`, `sourceIdea?`, `attachments`, `uploadProgress?`, `onBack`, `onEdit`, `onDelete`, `onStatusChange`, `onPriorityChange`, `onProgressUpdate`, `onUploadFiles`, `onDeleteAttachment`, `onOpenSourceIdea`, `onError`.

### `/src/components/IdeaDetailView.tsx`
- **Purpose**: Full single-idea reader displaying problem statement, working flow, methodology, required stack, reference links, `RichNotesViewer`, `AttachmentsSection`, converted project link, and **Convert to Project** trigger.
- **Exports**: `IdeaDetailView`.
- **Props**: `ownerId`, `idea`, `linkedProject?`, `attachments`, `uploadProgress?`, `onBack`, `onEdit`, `onDelete`, `onConvertToProject`, `onOpenProject`, `onUploadFiles`, `onDeleteAttachment`, `onError`.

### `/src/components/ProjectFormModal.tsx`
- **Purpose**: Multi-mode modal (`create | edit | convert`) validating project details, dates, links, stack, notes, carried attachments (during idea conversion), and new file uploads.
- **Exports**: `ProjectFormModal`.
- **Props**: `open`, `mode`, `initialProject?`, `sourceIdea?`, `defaultStatus?`, `carriedAttachments?`, `techSuggestions?`, `uploadProgress?`, `onClose`, `onSubmit`.
- **Dependencies**: `StringListInput`, `RichNotesEditor`, `validation.ts`.

### `/src/components/IdeaFormModal.tsx`
- **Purpose**: Modal (`create | edit`) for capturing or updating structured Ideas with queued attachment upload support.
- **Exports**: `IdeaFormModal`.
- **Props**: `open`, `mode`, `initialIdea?`, `techSuggestions?`, `uploadProgress?`, `onClose`, `onSubmit`.

### `/src/components/AttachmentsSection.tsx`
- **Purpose**: File upload dropzone/picker, live `UploadProgressItem` indicators, inline preview modal (images, PDFs, plain text via `fetchAttachmentBlob`), download button, and attachment deletion.
- **Exports**: `AttachmentsSection`.
- **Props**: `ownerId`, `attachments`, `uploadProgress?`, `readOnly?`, `onUploadFiles?`, `onDeleteAttachment?`, `onError?`.

### `/src/components/RichNotesEditor.tsx`
- **Purpose**: Custom Markdown editor with formatting toolbar, Write/Preview tabs, auto-continuing lists, fenced code/table rendering, and XSS-safe HTTP(S)-only link rendering.
- **Exports**: `RichNotesViewer` (props: `content`), `RichNotesEditor` (props: `id?`, `label?`, `value`, `onChange`, `placeholder?`, `maxLength?`).

### `/src/components/StringListInput.tsx`
- **Purpose**: Interactive chip/list input supporting technology tags and HTTP(S) reference URLs with deduplication, autocomplete suggestions, and item-count limits.
- **Exports**: `StringListInput`.
- **Props**: `label`, `items`, `onChange`, `placeholder`, `maxItems`, `maxItemLen`, `isUrl?`, `helperText?`, `suggestions?`.

---

## 5. AI Assistant Studio Components

### `/src/components/AiChatPanel.tsx`
- **Purpose**: Streaming conversational AI workspace supporting multi-session history, workspace/project/idea context selection, Markdown rendering, and **Save as New Idea** action per response.
- **Exports**: `AiChatPanel`.
- **Props**: `variant ('page'|'drawer')`, `ideas`, `messages`, `sessions`, `activeSessionId`, `sending`, `onSendMessage`, `onNewChat`, `onSelectSession`, `onDeleteSession`, `onClearConversation`, `onCreateIdeaFromDbot`, `onSwitchToExistingIdea`, `contextSelection`, `onContextSelectionChange`, `projects`, `contextPreview`.

### `/src/components/SaveDevelopedIdeaModal.tsx`
- **Purpose**: Modal calling `extractDevelopedIdea()` (`/api/assistant/extract-idea`) to structure an AI chat proposal into a validated `IdeaFormInput`, flagging missing fields and duplicate titles before creating the Idea.
- **Exports**: `SaveDevelopedIdeaModal`.
- **Props**: `open`, `messages`, `targetMessageText`, `existingIdeas`, `onClose`, `onConfirmCreateIdea`, `onSwitchToUpdateExisting?`.

### `/src/components/ProjectComparisonPanel.tsx`
- **Purpose**: Dedicated D Bot comparison studio allowing selection of 2+ projects (`fetchMultiProjectComparisonContext` + `sendProjectComparisonMessage`), quick analytical prompts, session history, clipboard copy, and `.md` export.
- **Exports**: `ProjectComparisonPanel`.
- **Props**: `ownerId`, `projects`, `onError`, `onSuccess`.

### `/src/components/AnimationStudioPanel.tsx`
- **Purpose**: AI Animation Studio supporting Text-to-Animation and Image-to-Animation via `fetchAnimationCapabilities()` and `generateAnimationVideo()` (`gemini-omni-1.2-flash`), parameter selectors (`16:9`/`9:16`, `4s`–`10s`, `360p`/`720p`), HTML5 video playback, and MP4 download.
- **Exports**: `AnimationStudioPanel`.
- **Props**: `onError`, `onSuccess`.

---

## 6. Settings, Notifications, Backup, Search, Trash & PWA

### `/src/components/SettingsProfileView.tsx`
- **Purpose**: Account settings console organized into `profile`, `security`, and `sessions` tabs, hosting display-name updates, Primary Admin `workspaceSettings/primary` management, password reset, MFA gating (`smsMfaEnabled`), and PWA install settings.
- **Exports**: `SettingsSubTab`, `SettingsProfileView`.
- **Props**: `user`, `permissions`, `activeTab`, `onSelectTab?`, `onOpenNotifications`, `onSignOut`, `onProfileUpdated?`, `onWorkspaceSettingsSaved?`, `onSuccess`, `onError`.

### `/src/components/NotificationCenterModal.tsx`
- **Purpose**: Notification inbox & settings drawer displaying upcoming/overdue deadlines, daily summary digest, live feed items, browser permission prompt, window selector (`0`/`3`/`7` days), and test notification triggers.
- **Exports**: `NotificationCenterModal`.
- **Props**: `open`, `permission`, `settings`, `deadlineAlerts`, `dailySummary`, `recentFeed`, `enabling`, `onClose`, `onEnableNotifications`, `onUpdateSettings`, `onSendDeadlineAlertNow`, `onSendDailySummaryNow`, `onOpenProject`, `onOpenCalendar`.

### `/src/components/BackupRestoreView.tsx`
- **Purpose**: Data export & restore dashboard offering JSON full backups, filtered CSV exports, backup file inspection (`parseAndValidateBackupJson`), and duplicate-aware Firestore restoration (`executeBackupRestore`).
- **Exports**: `BackupRestoreView`.
- **Props**: `ownerId`, `projects`, `ideas`, `technologies?`, `personalNotes?`, `bookmarks?`, `activities`, `attachments`, `onSuccess`, `onError`.

### `/src/components/TrashView.tsx`
- **Purpose**: Recycle bin managing soft-deleted `project`, `idea`, and legacy `note`/`bookmark` records with search, type filters, single-item restore, permanent purge, and **Clear All Trash** confirmation.
- **Exports**: `TrashView`.
- **Props**: `trashItems`, `attachments`, `loading`, `onRestoreItem`, `onPermanentDeleteItem`, `onClearAllTrash`.

### `/src/components/GlobalSearchModal.tsx`
- **Purpose**: Command-palette search modal (`Ctrl+K` / `Cmd+K`) querying live `projects` and `ideas` across titles, descriptions, problem statements, and technologies.
- **Exports**: `GlobalSearchModal`.
- **Props**: `open`, `projects`, `ideas`, `onClose`, `onOpenProject`, `onOpenIdea`.

### `/src/components/ConfirmDialog.tsx`
- **Purpose**: Accessible modal confirmation dialog replacing native `window.confirm()`, supporting destructive action styling and async loading states.
- **Exports**: `ConfirmDialog`.
- **Props**: `open`, `title`, `description`, `confirmLabel?`, `cancelLabel?`, `destructive?`, `loading?`, `onConfirm`, `onCancel`.

### `/src/components/PWAInstallButton.tsx`
- **Purpose**: Adaptive PWA install button/card (`header`, `compact`, `settings` variants) integrated with `usePWAInstall()`, plus `OfflineIndicator` network status banner.
- **Exports**: `PWAInstallButton`, `OfflineIndicator`.
- **Props (`PWAInstallButton`)**: `variant? ('header'|'compact'|'settings')`, `className?`.
