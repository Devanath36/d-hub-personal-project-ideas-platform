# 03 – Actual Folder and File Structure

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Complete Repository Tree](#1-complete-repository-tree)
- [2. Directory Responsibilities](#2-directory-responsibilities)
  - [2.1 Root Configuration & Backend](#21-root-configuration--backend)
  - [2.2 `public/` Static & PWA Assets](#22-public-static--pwa-assets)
  - [2.3 `src/` Application Entry & Core](#23-src-application-entry--core)
  - [2.4 `src/context/`](#24-srccontext)
  - [2.5 `src/services/`](#25-srcservices)
  - [2.6 `src/utils/`](#26-srcutils)
  - [2.7 `src/components/`](#27-srccomponents)
- [3. Cross-Reference to Per-File Docs](#3-cross-reference-to-per-file-docs)

---

## 1. Complete Repository Tree

The tree below reflects the exact tracked source, configuration, and asset files in the repository (excluding `node_modules/`, `dist/`, and generated `.local/` artifacts):

```text
/
├── .env.example
├── .gitignore
├── README.md
├── eslint.config.mjs
├── firebase-applet-config.json
├── firebase-blueprint.json
├── firestore.rules
├── index.html
├── metadata.json
├── package.json
├── security_spec.md
├── server.ts
├── storage.rules
├── tsconfig.json
├── vite.config.ts
├── docs/                                # Technical documentation suite (01..27 + README.md)
├── public/
│   ├── apple-touch-icon.png
│   ├── favicon-32x32.png
│   ├── favicon.ico
│   ├── firebase-messaging-sw.js
│   ├── icon.svg
│   ├── og-cover.png
│   ├── pwa-192x192.png
│   ├── pwa-512x512.png
│   └── pwa-maskable-512x512.png
└── src/
    ├── App.tsx
    ├── firebase.ts
    ├── index.css
    ├── main.tsx
    ├── types.ts
    ├── components/
    │   ├── AiChatPanel.tsx
    │   ├── AnimationStudioPanel.tsx
    │   ├── AttachmentsSection.tsx
    │   ├── BackupRestoreView.tsx
    │   ├── ConfirmDialog.tsx
    │   ├── DHubLogo.tsx
    │   ├── DashboardView.tsx
    │   ├── ErrorBoundary.tsx
    │   ├── FooterCopyright.tsx
    │   ├── FuturisticBackdrop.tsx
    │   ├── GlobalSearchModal.tsx
    │   ├── IdeaDetailView.tsx
    │   ├── IdeaFormModal.tsx
    │   ├── IdeasListView.tsx
    │   ├── KanbanBoardView.tsx
    │   ├── LiveClockWidget.tsx
    │   ├── LoginScreen.tsx
    │   ├── NotificationCenterModal.tsx
    │   ├── PWAInstallButton.tsx
    │   ├── PriorityBadge.tsx
    │   ├── ProjectCalendarView.tsx
    │   ├── ProjectComparisonPanel.tsx
    │   ├── ProjectDetailView.tsx
    │   ├── ProjectFormModal.tsx
    │   ├── ProjectsListView.tsx
    │   ├── ProjectsTimelineView.tsx
    │   ├── RichNotesEditor.tsx
    │   ├── SaveDevelopedIdeaModal.tsx
    │   ├── SettingsProfileView.tsx
    │   ├── SplashScreen.tsx
    │   ├── StatusIndicator.tsx
    │   ├── StringListInput.tsx
    │   ├── TrashView.tsx
    │   ├── VerifyEmailScreen.tsx
    │   └── WelcomeScreen.tsx
    ├── context/
    │   └── PWAInstallContext.tsx
    ├── services/
    │   ├── activityService.ts
    │   ├── aiService.ts
    │   ├── authService.ts
    │   ├── backupService.ts
    │   ├── ideaService.ts
    │   ├── mfaService.ts
    │   ├── notificationService.ts
    │   ├── projectService.ts
    │   ├── storageService.ts
    │   ├── trashService.ts
    │   └── workspaceSettingsService.ts
    └── utils/
        ├── exportUtils.ts
        ├── startupSequence.ts
        ├── theme.ts
        └── validation.ts
```

---

## 2. Directory Responsibilities

### 2.1 Root Configuration & Backend

| File | Role |
|---|---|
| `package.json` | Defines dependencies, TypeScript/Vite/Express tooling, and scripts (`dev`, `start`, `build`, `preview`, `clean`, `lint`). |
| `server.ts` | Unified Express server: Firebase ID token RS256 verification, User ID resolution, password pre-verification, AI endpoints (`/api/assistant/*`), and Vite/static SPA hosting. |
| `vite.config.ts` | Vite React + Tailwind v4 configuration and `vite-plugin-pwa` manifest/Workbox build pipeline. |
| `tsconfig.json` | TypeScript compiler configuration (`ES2022`, `vite/client` and `vite-plugin-pwa/client` types, `@/*` path alias). |
| `index.html` | HTML5 entry point containing SEO metadata, Open Graph/Twitter tags (`og-cover.png`), JSON-LD schema, fonts, icons, and light-mode bootstrap script. |
| `metadata.json` | AI Studio applet metadata declaring `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`. |
| `.env.example` | Reference template listing optional/required runtime environment variables. |
| `.gitignore` | Standard ignore patterns (`node_modules/`, `dist/`, `.env*`, logs). |
| `eslint.config.mjs` | Configures `@firebase/eslint-plugin-security-rules` flat config for linting Firebase rules. |
| `firebase-applet-config.json` | Provisioned client Firebase Web configuration (including named `firestoreDatabaseId`). |
| `firebase-blueprint.json` | JSON Schema definitions for all 11 Firestore collections and `chunks` subcollection. |
| `firestore.rules` | Cloud Firestore declarative security rules enforcing schema validation and `ownerId` isolation. |
| `storage.rules` | Firebase Cloud Storage security rules restricting `/users/{userId}/{projects|ideas}/*` up to 10 MB. |
| `security_spec.md` | Security specification defining data invariants and the adversarial test payload list. |

### 2.2 `public/` Static & PWA Assets

Contains browser tab favicons (`favicon.ico`, `favicon-32x32.png`, `icon.svg`), Apple home-screen icon (`apple-touch-icon.png`), Android/desktop PWA icons (`pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`), 1200×630 Open Graph cover (`og-cover.png`), and the dedicated FCM background notification service worker (`firebase-messaging-sw.js`).

### 2.3 `src/` Application Entry & Core

- `main.tsx`: React root mount with `ErrorBoundary` and `PWAInstallProvider`.
- `App.tsx`: Startup gate orchestrator + `DevTrackWorkspace` main shell (2,709 lines).
- `firebase.ts`: Firebase App, Auth, named Firestore, Storage, Google provider, and `handleFirestoreError`.
- `types.ts`: Central TypeScript domain types, request/form shapes, and `LIMITS` constants matching `firestore.rules`.
- `index.css`: Tailwind CSS v4 import (`@import "tailwindcss";`), Google Font theme bindings, custom splash/animation keyframes, and light-surface scrollbar styling.

### 2.4 `src/context/`

- `PWAInstallContext.tsx`: React context provider tracking `beforeinstallprompt`, Workbox service worker lifecycle (`useRegisterSW`), installation status, and cross-browser install helper hints.

### 2.5 `src/services/`

11 domain service modules encapsulating Firebase SDK operations, Express `/api/*` calls, chunked storage fallback, notifications, backup restore, trash management, and local AI session storage.

### 2.6 `src/utils/`

4 pure utility modules covering input validation & formatting (`validation.ts`), CSV/JSON/binary PDF generation (`exportUtils.ts`), startup splash frame math (`startupSequence.ts`), and light-theme enforcement (`theme.ts`).

### 2.7 `src/components/`

35 modular React components implementing startup screens, authentication gates, workspace views, Kanban/Timeline/Calendar planners, AI Studio panels, modals, rich Markdown editing, branding (`DHubLogo`, `FooterCopyright`), and PWA install prompts.

---

## 3. Cross-Reference to Per-File Docs

For full per-file documentation (purpose, main exports, dependencies, inputs/outputs, and workflow role for every file in this tree):
- [26 – Source Code Reference: Core, Backend & Services](./26-source-code-reference-core-and-backend.md)
- [27 – Source Code Reference: UI Components](./27-source-code-reference-components.md)
