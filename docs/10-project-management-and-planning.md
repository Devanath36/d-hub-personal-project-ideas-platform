# 10 – Project Management and Planning

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Project Data Model & Lifecycle](#1-project-data-model--lifecycle)
- [2. Project Views](#2-project-views)
  - [2.1 Filtered Project Lists (`ProjectsListView`)](#21-filtered-project-lists-projectslistview)
  - [2.2 Workflow Board (`KanbanBoardView`)](#22-workflow-board-kanbanboardview)
  - [2.3 Project Timeline (`ProjectsTimelineView`)](#23-project-timeline-projectstimelineview)
  - [2.4 Project Calendar (`ProjectCalendarView`)](#24-project-calendar-projectcalendarview)
- [3. Creating & Editing Projects (`ProjectFormModal`)](#3-creating--editing-projects-projectformmodal)
- [4. Project Detail Workspace (`ProjectDetailView`)](#4-project-detail-workspace-projectdetailview)
- [5. Hybrid File Attachments (`AttachmentsSection` & `storageService`)](#5-hybrid-file-attachments-attachmentssection--storageservice)
- [6. Project Exports (PDF & CSV)](#6-project-exports-pdf--csv)

---

## 1. Project Data Model & Lifecycle

Projects (`projects/{projectId}`) progress through five lifecycle statuses defined in `STATUS_META`:
- `upcoming` (**Upcoming**)
- `in_progress` (**Working**)
- `completed` (**Completed** — automatically populates `actualCompletionDate` if unset, or tracks manual completion date)
- `dropped` (**Dropped**)
- `archived` (**Archived**)

Each project carries mandatory core fields (`title`, `description`, `problemStatement`), optional schedule dates (`startDate`, `expectedCompletionDate`, `actualCompletionDate`), priority (`high | medium | low`), milestone tracking (`progressPercentage`, `currentMilestone`, `progressDescription`, `progressUpdatedAt`), links (`githubUrl`, `deploymentUrl`, `driveUrl`, `referenceUrls`), `technologies`, `workingFlow`, `implementationMethodology`, rich Markdown `notes`, and optional `sourceIdeaId`.

---

## 2. Project Views

### 2.1 Filtered Project Lists (`ProjectsListView.tsx`)

Handles six navigation targets (`projects_all`, `projects_upcoming`, `projects_in_progress`, `projects_completed`, `projects_dropped`, `projects_archived`):
- Live search by title, description, or tech stack.
- Status, priority, and technology filters plus sort options (recent, title, priority, progress, deadline).
- Quick status/priority actions, CSV export button (`exportProjectsCsv`), and click-through to `ProjectDetailView`.

### 2.2 Workflow Board (`KanbanBoardView.tsx`)

Visualizes projects across status columns (`upcoming`, `in_progress`, `completed`, `dropped`, `archived`) with:
- Drag-and-drop card status transitions (plus accessible dropdown/menu fallback for mobile/touch users).
- Priority sorting (`getPriorityWeight`), progress bar display, overdue badge, and one-click `updateProjectStatus()` persistence with automatic `activities` logging.

### 2.3 Project Timeline (`ProjectsTimelineView.tsx`)

Chronological planning view ordering projects along timeline tracks based on `startDate`, `expectedCompletionDate`, and `actualCompletionDate`, highlighting schedule durations, milestones, and overdue warnings.

### 2.4 Project Calendar (`ProjectCalendarView.tsx`)

Interactive monthly calendar grid plotting project events by `startDate`, `expectedCompletionDate`, and `actualCompletionDate`:
- Month switcher + "Today" jump.
- Day cell badges distinguishing start dates, deadlines, overdue milestones, and completed dates.
- Selected-day detail sidebar with direct navigation to `ProjectDetailView` or quick edit.

---

## 3. Creating & Editing Projects (`ProjectFormModal.tsx`)

Supports three modes: **Create New**, **Edit Existing**, and **Convert from Idea**:
- Validates required fields and HTTP(S) URLs (`validateOptionalHttpUrl`).
- Integrates `StringListInput` for deduplicated `technologies` (max 25) and `referenceUrls` (max 20).
- Integrates `RichNotesEditor` for formatted Markdown notes.
- Supports queuing files directly during project creation (uploading sequentially after document creation via `uploadAttachment`).

---

## 4. Project Detail Workspace (`ProjectDetailView.tsx`)

Provides comprehensive single-project inspection and inline controls:
- **Inline Status Switcher**: Transitions status via `updateProjectStatus()`.
- **Inline Priority Switcher**: Updates `high | medium | low` via `updateProjectPriority()`.
- **Quick Progress Updater**: Adjusts `progressPercentage` (0–100), `currentMilestone`, and `progressDescription` via `updateProjectProgress()`.
- **Rich Sections**: Renders Problem Statement, Working Flow, Implementation Methodology, Tech Stack badges, External Links (GitHub, Live Demo, Google Drive, Reference URLs), `RichNotesViewer`, and `AttachmentsSection`.
- **Actions**: Export PDF Report (`exportProjectPdf`), Edit Project, Move to Trash (`moveProjectToTrash`).

---

## 5. Hybrid File Attachments (`AttachmentsSection.tsx` & `storageService.ts`)

Supports uploading files up to **4 MB** (`LIMITS.MAX_FILE_BYTES`) across common document, archive, text, and image types (`ACCEPTED_FILE_EXTENSIONS`).

```text
Upload File (< 4 MB)
  │
  ├── Attempt 1: Firebase Storage (/users/{uid}/{projects|ideas}/{parentId}/{ts}_{name})
  │              with 8,000 ms timeout guard
  │      ├── Success -> Save Attachment doc (storageBackend: 'firebase_storage')
  │      └── Unavailable / Timeout / CORS / Unauthorized
  │
  └── Fallback: Firestore Chunked Base64 Storage
                 Split into 500 KB slices (max 10 chunks)
                 Write fileBlobs/{blobId} + chunks/chunk_{i} in writeBatch
                 Save Attachment doc (storageBackend: 'firestore_chunks')
```

- **De-duplication & Concurrency**: Prevents duplicate concurrent uploads using `buildFileKey(file)` and `inFlightKeys`.
- **Preview & Download**: `fetchAttachmentBlob()` reconstructs Storage downloads or reassembles base64 Firestore chunks for inline preview (images, PDF, text) or local download.

---

## 6. Project Exports (PDF & CSV)

Implemented in `src/utils/exportUtils.ts` with zero external PDF dependencies:
- **`exportProjectPdf(project)`**: Pure TypeScript binary `%PDF-1.4` generator producing multi-page A4 reports complete with diagonal watermark branding, navy header banner, metadata card, clickable URI link annotations (`/Subtype /Link`), Markdown-stripped sections, tech pills, and two-pass `Page X of Y` footers (`DevTrack_<Title>_Project_Report.pdf`).
- **`exportProjectsCsv(projects)`**: Formula-injection-hardened CSV export (`neutralizeSpreadsheetCell` prefixes leading `=`, `+`, `-`, `@`, tab, CR with `'`).
