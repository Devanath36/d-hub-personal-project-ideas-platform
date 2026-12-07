# 01 – Project Overview and Objectives

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Introduction](#1-introduction)
- [2. Product Vision & Core Objectives](#2-product-vision--core-objectives)
- [3. Scope: Implemented vs. Prepared / Legacy Features](#3-scope-implemented-vs-prepared--legacy-features)
  - [3.1 Actively Implemented Features](#31-actively-implemented-features)
  - [3.2 Legacy Schema Compatibility (No Active UI Creation Views)](#32-legacy-schema-compatibility-no-active-ui-creation-views)
  - [3.3 Prepared / Disabled Infrastructure](#33-prepared--disabled-infrastructure)
- [4. Platform Capabilities at a Glance](#4-platform-capabilities-at-a-glance)
- [5. Target Users & Account Model](#5-target-users--account-model)
- [6. Related Documentation](#6-related-documentation)

---

## 1. Introduction

**D Hub** (`DHUB` – *Personal Projects & Ideas Platform*, tagged **Plan. Build. Innovate.**) is a full-stack web application built with React 19, Vite, TypeScript, Tailwind CSS v4, Express, Firebase (Authentication, Cloud Firestore, Cloud Storage, Cloud Messaging), and Google Gemini APIs (`@google/genai`).

The platform unifies software project tracking, early-stage idea incubation, timeline and calendar scheduling, file attachment management, local/Firebase notifications, JSON/CSV/PDF export & backup, and a three-tool AI Assistant Studio inside a single light-themed, responsive Progressive Web App (PWA).

---

## 2. Product Vision & Core Objectives

D Hub solves the fragmentation between loose brainstorming notes and structured project execution:

1. **Unified Lifecycle Pipeline**: Capture raw concepts as structured **Ideas** (with problem statements, working flows, implementation methodologies, required tech tags, reference links, and attachments) and atomically convert mature ideas into tracked **Projects**.
2. **Multi-Perspective Project Planning**: Track software work across list views (`All`, `Upcoming`, `Working`, `Completed`, `Dropped`, `Archived`), a **Workflow Board (Kanban)**, **Project Timeline**, and **Project Calendar** with start dates, expected completion dates, priority weights, and manual milestone progress percentages.
3. **Intelligent AI Productivity**: Provide contextual AI chat streaming (`AI Chat`), multi-project trade-off comparisons (`D Bot – Project Comparison`), and multimodal animation generation (`AI Animation Studio`), plus one-click structured Idea extraction from chat proposals.
4. **Data Resilience & Portability**: Ensure attachments upload reliably even when Firebase Storage buckets are unprovisioned (via chunked Firestore base64 storage fallback), protect deleted work via a soft-delete **Trash / Recycle Bin**, and support full JSON **Backup & Restore**, CSV exports, and binary client-side **PDF Project Reports**.
5. **Security & Isolation**: Enforce verified-email access, strict per-owner Firestore/Storage isolation (`ownerId == request.auth.uid`), server-side Firebase RS256 ID token verification, and role-based restrictions between Primary Admin, Member, and Demo accounts.
6. **Installable Cross-Device Experience**: Operate cleanly across mobile viewports (`320px+`), tablets, and desktops (`1920px+`) as an installable PWA with Web App Manifest, Workbox caching, and dedicated FCM push scope.

---

## 3. Scope: Implemented vs. Prepared / Legacy Features

### 3.1 Actively Implemented Features

- **Startup & Auth Flows**: 4-stage `SplashScreen`, compact `WelcomeScreen`, custom User ID / Email / Google sign-in (`LoginScreen`), Email verification gate (`VerifyEmailScreen`), role-based session resolution (`/api/auth/session`).
- **Overview Dashboard**: Live KPI metrics, `LiveClockWidget`, status breakdown, upcoming deadlines, recent activity feed, and quick actions.
- **Project Management & Planning**: Full CRUD for projects, Rich Markdown notes, attachment viewer/uploader, `KanbanBoardView`, `ProjectsTimelineView`, `ProjectCalendarView`, and one-click PDF/CSV export.
- **Idea Management**: Full CRUD for ideas, conversion workflow to `projects`, and AI-to-Idea structured extraction (`SaveDevelopedIdeaModal`).
- **AI Assistant Studio**: `AiChatPanel` (SSE streaming), `ProjectComparisonPanel` (2+ project analysis), `AnimationStudioPanel` (`gemini-omni-1.2-flash` text/image-to-animation).
- **Data Governance**: `GlobalSearchModal`, `NotificationCenterModal` (deadline reminders & daily digest + FCM), `BackupRestoreView` (JSON backup & smart duplicate handling), `TrashView` (soft delete & restore), and `SettingsProfileView` (Profile, Security, Sessions, Primary Admin Workspace Settings).
- **PWA**: `vite-plugin-pwa` manifest (`D Hub` / `DHUB`), standalone icons, `PWAInstallContext`, in-app install controls, and `OfflineIndicator`.

### 3.2 Legacy Schema Compatibility (No Active UI Creation Views)

The database schema (`firebase-blueprint.json`), `firestore.rules`, `src/types.ts`, `backupService.ts`, `exportUtils.ts`, and `trashService.ts` retain full support for three collections from an earlier `DevTrack` iteration:
- `technologies` (`TechnologyRecord`)
- `personalNotes` (`PersonalNote`)
- `bookmarks` (`BookmarkRecord`)

**Important**: While Trash restore, Trash filtering, and Backup/Restore preserve records of types `note` and `bookmark` if present in Firestore or JSON backups, there are **no active navigation tabs or creation modals** for Technologies, Personal Notes, or Bookmarks in the current `App.tsx` UI. Note also that internal code prefixes (`devtrack_*`, `DevTrackWorkspace`) reflect the original workspace codebase prior to its rebranding to **D Hub**.

### 3.3 Prepared / Disabled Infrastructure

- **SMS Multi-Factor Authentication (MFA)**: Server (`server.ts`, `SMS_MFA_ENABLED = false`) and client (`src/services/mfaService.ts`, `LoginScreen.tsx`, `SettingsProfileView.tsx`) include complete TypeScript/Firebase structures for SMS MFA challenge & enrollment (`PhoneAuthProvider`, `RecaptchaVerifier`). It is intentionally disabled (`false`) across both backend and UI until end-to-end phone verification is activated.

---

## 4. Platform Capabilities at a Glance

| Domain | Primary Components / Services | Backend / External Dependency |
|---|---|---|
| Frontend UI | React 19, Tailwind CSS v4, Lucide icons, Motion | Vite bundler (`vite.config.ts`) |
| Identity & Auth | `authService.ts`, `LoginScreen.tsx`, `VerifyEmailScreen.tsx` | Firebase Auth + Express token verifier |
| Persistence | `projectService.ts`, `ideaService.ts`, `storageService.ts` | Cloud Firestore (`ai-studio-*` named DB) + Storage |
| AI Studio | `aiService.ts`, `AiChatPanel.tsx`, `ProjectComparisonPanel.tsx`, `AnimationStudioPanel.tsx` | Express `/api/assistant/*` + `@google/genai` |
| Reporting & Backup | `exportUtils.ts`, `backupService.ts`, `BackupRestoreView.tsx` | Browser Blob / pure-TS `%PDF-1.4` builder |
| Notifications | `notificationService.ts`, `NotificationCenterModal.tsx` | Browser Notifications + FCM + `firebase-messaging-sw.js` |
| PWA Installability | `PWAInstallContext.tsx`, `PWAInstallButton.tsx` | `vite-plugin-pwa` (Workbox) |

---

## 5. Target Users & Account Model

D Hub supports three logical roles resolved by `server.ts` (`getAccountPermissions`):
- **Primary Admin (`admin`)**: Identified by User ID `Devanath2026` or email matching `DHUB_PRIMARY_EMAIL` (default fallback defined in `server.ts`). Full workspace privileges including editing `/workspaceSettings/primary`.
- **Backup Demo Account (`demo`)**: Optional secondary account (`deva@demoacc` mapped via `DHUB_DEMO_EMAIL`). Isolated by its own Firebase UID (`ownerId`), can manage its own demo projects/ideas/AI, but restricted from account/app settings (`canManageAccountSettings: false`, `canManageAppSettings: false`).
- **Member (`member`)**: Any other verified Firebase Auth user (Email/Password or Google Sign-In). Full personal workspace isolation on their own `ownerId`, without global `workspaceSettings` admin privileges.

---

## 6. Related Documentation

- [02 – Complete System Architecture](./02-system-architecture.md)
- [03 – Folder and File Structure](./03-folder-and-file-structure.md)
- [06 – Authentication and Authorization](./06-authentication-and-authorization.md)
- [07 – Database Schema and Relationships](./07-database-schema-and-relationships.md)
