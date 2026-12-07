# 11 – Idea Management

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. Idea Data Model](#2-idea-data-model)
- [3. Ideas List & Search (`IdeasListView`)](#3-ideas-list--search-ideaslistview)
- [4. Creating & Editing Ideas (`IdeaFormModal`)](#4-creating--editing-ideas-ideaformmodal)
- [5. Idea Detail View (`IdeaDetailView`)](#5-idea-detail-view-ideadetailview)
- [6. Idea-to-Project Conversion Workflow](#6-idea-to-project-conversion-workflow)
- [7. Saving AI-Developed Ideas (`SaveDevelopedIdeaModal`)](#7-saving-ai-developed-ideas-savedevelopedideamodal)

---

## 1. Overview

D Hub treats **Ideas** (`ideas/{ideaId}`) as structured pre-project blueprints rather than plain scratch notes. Every idea records the problem it solves, technical stack, working flow, implementation methodology, reference URLs, Rich Markdown notes, and file attachments—and tracks whether it has been converted into an active project.

---

## 2. Idea Data Model

Managed by `src/services/ideaService.ts`:
- `title` (`1..140` chars)
- `description` (`1..5000` chars)
- `problemStatement` (`1..3000` chars)
- `workingFlow` (`<= 5000` chars)
- `implementationMethodology` (`<= 5000` chars)
- `technologiesRequired` (`string[]`, max `25` items)
- `referenceUrls` (`string[]`, max `20` HTTP/HTTPS URLs)
- `notes` (`<= 8000` chars, Markdown supported)
- `isConverted` (`boolean`) and `convertedProjectId` (`string`)

---

## 3. Ideas List & Search (`IdeasListView.tsx`)

- Displays all user-owned ideas subscribed in real time (`subscribeIdeas`).
- Filter tabs for **All**, **Draft / Unconverted**, and **Converted to Project**.
- Text search across title, description, problem statement, and technologies.
- Quick **Export CSV** (`exportIdeasCsv` with formula neutralization) and **New Idea** button.

---

## 4. Creating & Editing Ideas (`IdeaFormModal.tsx`)

- Structured multi-section modal mirroring `ProjectFormModal` (without project dates/deployment fields).
- Uses `StringListInput` for `technologiesRequired` and `referenceUrls`.
- Uses `RichNotesEditor` for Markdown write/preview notes.
- Supports attaching files on create/edit via `uploadAttachment()`.

---

## 5. Idea Detail View (`IdeaDetailView.tsx`)

- Renders complete idea documentation, converted-project badge/link (if `isConverted === true`), `RichNotesViewer`, and `AttachmentsSection` (`parentType="idea"`).
- Action buttons: **Convert to Project**, **Edit**, and **Move to Trash** (`moveIdeaToTrash`).

---

## 6. Idea-to-Project Conversion Workflow

Converting an idea preserves full traceability:

1. User triggers **Convert to Project** from `IdeaDetailView` or `IdeasListView`.
2. `ProjectFormModal` opens pre-filled with the idea's `title`, `description`, `problemStatement`, `workingFlow`, `implementationMethodology`, `technologiesRequired`, `referenceUrls`, `notes`, and `sourceIdeaId`.
3. Submitting executes `createProject()` (`src/services/projectService.ts`) inside a Firestore `writeBatch`:
   - Creates `projects/{newProjectId}`.
   - Atomically sets `isConverted: true` and `convertedProjectId: newProjectId` on `ideas/{ideaId}` (validated by `firestore.rules` `existsAfter` + `getAfter`).
   - Records an `idea_converted` entry in `activities`.
4. Carried attachments from the idea are linked to the newly created project via `linkExistingAttachmentToParent()`, sharing the underlying Storage path or `fileBlobs` reference without duplicating binary data.

---

## 7. Saving AI-Developed Ideas (`SaveDevelopedIdeaModal.tsx`)

Connected directly to `AiChatPanel.tsx`:
- Calls `extractDevelopedIdea()` (`POST /api/assistant/extract-idea`) on the active conversation or specific assistant reply.
- Displays missing-detail hints returned by Gemini if the proposal lacks depth.
- Runs `findDuplicateIdeaByTitle()` (using normalized title key) to warn if a similar idea already exists before saving.
- Persists directly via `createIdea()` and opens/navigates cleanly to the saved idea.
