# 26 – Source Code Reference: Root, Backend, Context, Services & Utilities

[← Back to Documentation Index](./README.md) · [Next: Component Reference →](./27-source-code-reference-components.md)

## Table of Contents

- [1. Root Configuration & Specification Files](#1-root-configuration--specification-files)
- [2. Backend Server (`/server.ts`)](#2-backend-server-serverts)
- [3. `public/` Static, Branding & Service Worker Files](#3-public-static-branding--service-worker-files)
- [4. Core Application Entry & Types (`src/`)](#4-core-application-entry--types-src)
- [5. React Context (`src/context/`)](#5-react-context-srccontext)
- [6. Service Modules (`src/services/`)](#6-service-modules-srcservices)
- [7. Utility Modules (`src/utils/`)](#7-utility-modules-srcutils)

---

## 1. Root Configuration & Specification Files

### `/package.json`
- **Purpose**: Declares workspace dependencies, dev dependencies, ES module format (`"type": "module"`), and npm lifecycle commands (`dev`, `start`, `build`, `preview`, `clean`, `lint`).
- **Key Dependencies**: `react`, `react-dom`, `firebase`, `@google/genai`, `express`, `lucide-react`, `motion`, `dotenv`, `vite-plugin-pwa`, `@tailwindcss/vite`, `@firebase/eslint-plugin-security-rules`, `tsx`, `typescript`.
- **Related Files**: `server.ts`, `vite.config.ts`, `tsconfig.json`.

### `/index.html`
- **Purpose**: HTML5 document entry point loading D Hub metadata, light-mode initialization script, Google Fonts (`Plus Jakarta Sans`, `JetBrains Mono`), favicon/Apple Touch icons, Open Graph/Twitter card tags (`/og-cover.png`), and JSON-LD `WebApplication` schema.
- **Inputs/Outputs**: Loads `/src/main.tsx` as an ES module into `<div id="root"></div>`.
- **Workflow Participation**: First resource served by Vite (dev) or Express `dist/` static fallback (prod) for all SPA routes.

### `/vite.config.ts`
- **Purpose**: Configures Vite bundler, React plugin, Tailwind CSS v4 Vite plugin, `vite-plugin-pwa` (Workbox precaching + `manifest.webmanifest`), `copy-unbundled-src-assets` closeBundle hook, `@` path alias, and `DISABLE_HMR` server toggle.
- **Imports**: `@tailwindcss/vite`, `@vitejs/plugin-react`, `vite-plugin-pwa`, `vite`, `node:fs`, `node:path`.
- **Related Files**: `index.html`, `public/*`, `src/context/PWAInstallContext.tsx`.

### `/tsconfig.json`
- **Purpose**: TypeScript compiler rules (`target: ES2022`, `jsx: react-jsx`, `moduleResolution: bundler`, `noEmit: true`, `types: ["vite/client", "vite-plugin-pwa/client"]`, `@/*` alias).
- **Workflow Participation**: Used by `npm run lint` (`tsc --noEmit`) across `src/` and `server.ts`.

### `/eslint.config.mjs`
- **Purpose**: Configures ESLint flat config with `@firebase/eslint-plugin-security-rules` (`flat/recommended`) while ignoring `dist/`, `node_modules/`, and `src/`.
- **Related Files**: `firestore.rules`.

### `/metadata.json`
- **Purpose**: AI Studio applet descriptor declaring `"name": "DevTrack – Personal Project & Ideas Hub"`, description, and `"MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"`.

### `/.env.example`
- **Purpose**: Template documenting environment variables (`GEMINI_API_KEY`, `APP_URL`, `VITE_FIREBASE_VAPID_KEY`, `DHUB_PRIMARY_EMAIL`, `DHUB_DEMO_EMAIL`, `DHUB_USER_ID_MAP`). Never holds real secrets.

### `/.gitignore`
- **Purpose**: Prevents committing `node_modules/`, `dist/`, `.env*`, and temporary logs.

### `/firebase-applet-config.json`
- **Purpose**: Holds provisioned Firebase Web project configuration (`projectId`, `appId`, `apiKey`, `authDomain`, `storageBucket`, `messagingSenderId`, and named `firestoreDatabaseId`).
- **Related Files**: `src/firebase.ts`, `server.ts`.

### `/firebase-blueprint.json`
- **Purpose**: Canonical JSON Schema specification defining properties, bounds, enums, and required fields for all 11 Firestore collections (`projects`, `ideas`, `attachments`, `fileBlobs`, `fileBlobs/{blobId}/chunks`, `activities`, `technologies`, `personalNotes`, `bookmarks`, `trash`, `admins`, `workspaceSettings`).

### `/firestore.rules`
- **Purpose**: Production Cloud Firestore security rules implementing default-deny, `isVerifiedUser()`, `isOwnerResource()`, `isPrimaryAdmin()`, field schema validators (`isValidProject`, `isValidIdea`, etc.), and atomic conversion cross-checks (`existsAfter`/`getAfter`).

### `/storage.rules`
- **Purpose**: Firebase Cloud Storage security rules scoping reads, `<= 10 MB` writes, and deletes exclusively to `/users/{userId}/{projects|ideas}/{parentId}/{fileName}` for verified owners.

### `/security_spec.md`
- **Purpose**: Security specification defining 6 data invariants and 14 adversarial test payloads that rules must reject with `PERMISSION_DENIED`.

### `/README.md`
- **Purpose**: Top-level repository overview, feature guide, installation steps, project map, screenshots, documentation links, and DNX identity.

---

## 2. Backend Server (`/server.ts`)

- **Path**: `/server.ts`
- **Purpose**: Unified HTTP backend hosting Express API endpoints (`/api/*`), RS256 Firebase JWT authentication middleware, username-to-email resolution, Gemini AI integrations, and SPA delivery (Vite middleware in dev, static `/dist` in production) on port `3000`.
- **Important Imports**: `dotenv/config`, `node:crypto`, `node:fs`, `node:path`, `express`, `@google/genai` (`GoogleGenAI`, `ThinkingLevel`, `Type`).
- **Main Functions & Middleware**:
  - `loadFirebaseClientConfig()`, `getGooglePublicCerts()`, `verifyFirebaseIdToken()`, `requireFirebaseAuth()`, `requirePrimaryAdmin()`
  - `getPrimaryAdminEmail()`, `getDemoAccountEmail()`, `getAccountPermissions()`, `resolveLoginUsernameOrEmail()`
  - `verifyFirebasePasswordWithIdentityToolkit()`, `generateWithRetry()`, `mapGeminiError()`, `startServer()`
- **Routes (Inputs / Outputs)**:
  - `GET /api/health` -> service & feature flags (`smsMfaEnabled`, `geminiConfigured`)
  - `GET /api/auth/demo-status` -> demo account availability
  - `POST /api/auth/resolve-identifier` -> resolves username/email handle without returning email
  - `POST /api/auth/verify-credentials` -> verifies password via Firebase Identity Toolkit
  - `POST /api/auth/request-password-reset` -> sends Firebase reset email (blocks `demo`)
  - `GET /api/auth/session` -> verified UID, email, role, permissions
  - `GET /api/admin/workspace-status` -> admin-only verification summary
  - `POST /api/assistant/chat` & `POST /api/assistant/chat-stream` -> `gemini-4-hydrogen` sync & SSE chat
  - `POST /api/assistant/compare-projects` -> multi-project comparative analysis
  - `POST /api/assistant/extract-idea` -> JSON-schema `IdeaDraft` extraction
  - `GET /api/assistant/animation-capabilities` & `POST /api/assistant/animate` -> `gemini-omni-1.2-flash` Interactions video generation
- **Related Files**: `src/services/authService.ts`, `src/services/aiService.ts`, `firebase-applet-config.json`.

---

## 3. `public/` Static, Branding & Service Worker Files

| File Path | Purpose & Integration |
|---|---|
| `/public/icon.svg` | Vector D Hub brand mark referenced by `index.html` and `vite.config.ts`. |
| `/public/favicon.ico` | Multi-resolution legacy tab icon referenced by `index.html`. |
| `/public/favicon-32x32.png` | 32×32 PNG favicon and push notification badge (`firebase-messaging-sw.js`). |
| `/public/apple-touch-icon.png` | 180×180 iOS home-screen touch icon referenced in `index.html`. |
| `/public/pwa-192x192.png` | 192×192 standalone manifest icon (`vite.config.ts`) and FCM notification icon. |
| `/public/pwa-512x512.png` | 512×512 standalone manifest icon (`vite.config.ts`). |
| `/public/pwa-maskable-512x512.png` | 512×512 adaptive maskable PWA icon (`vite.config.ts`). |
| `/public/og-cover.png` | 1200×630 Open Graph / Twitter share card image (`index.html`, `README.md`). |
| `/public/firebase-messaging-sw.js` | Background Service Worker registered by `notificationService.ts` at `/firebase-cloud-messaging-push-scope`; handles `install`, `activate`, `push` payload formatting, and `notificationclick` window focus + `DEVTRACK_NOTIFICATION_CLICK` client messaging. |

---

## 4. Core Application Entry & Types (`src/`)

### `/src/main.tsx`
- **Purpose**: Client bootstrap entry point.
- **Imports**: `react`, `react-dom/client`, `./firebase`, `./utils/theme` (`applyTheme`), `./context/PWAInstallContext`, `./components/ErrorBoundary`, `./App`, `./index.css`.
- **Workflow Role**: Locks light mode before first render, mounts `App` inside `ErrorBoundary` and `PWAInstallProvider`.

### `/src/App.tsx`
- **Purpose**: Root SPA orchestrator managing startup sequence (`SplashScreen`), authentication & verification gates (`WelcomeScreen`, `LoginScreen`, `VerifyEmailScreen`), and `DevTrackWorkspace` (real-time Firestore subscriptions, sidebar/mobile header navigation, URL hash sync, all 19 workspace sections, modals, notifications, and toast queue).
- **Important Imports**: `firebase/auth`, all domain services (`projectService`, `ideaService`, `storageService`, `activityService`, `trashService`, `notificationService`, `aiService`, `authService`, `workspaceSettingsService`), `startupSequence`, `validation`, and 20+ view/modal components.

### `/src/firebase.ts`
- **Purpose**: Initializes Firebase App, `auth`, named Firestore (`db`), Cloud `storage`, and `googleProvider`.
- **Main Exports**: `app`, `db`, `auth`, `storage`, `googleProvider`, `OperationType`, `FirestoreErrorInfo`, `handleFirestoreError()`, `testConnection()`.
- **Related Files**: `firebase-applet-config.json`, all `src/services/*.ts`.

### `/src/types.ts`
- **Purpose**: Single source of truth for TypeScript domain types (`Project`, `Idea`, `Attachment`, `ActivityRecord`, `TrashRecord`, `WorkspaceSettings`, `AuthSessionInfo`, `AccountPermissions`, `NavSection`, `IdeaDraft`, etc.), legacy compatibility types (`TechnologyRecord`, `PersonalNote`, `BookmarkRecord`), MFA types, and `LIMITS` validation constants.

### `/src/index.css`
- **Purpose**: Global Tailwind CSS v4 entry (`@import "tailwindcss";`), `--font-sans` / `--font-mono` variables, splash/backdrop CSS keyframe animations, and clean light-theme scrollbar styling.

---

## 5. React Context (`src/context/`)

### `/src/context/PWAInstallContext.tsx`
- **Purpose**: Provides unified PWA installability and Workbox Service Worker state across the UI.
- **Imports**: `react`, `virtual:pwa-register/react` (`useRegisterSW`).
- **Exports**: `ServiceWorkerStatus`, `PWAInstallContextValue`, `PWAInstallProvider`, `usePWAInstall()`.
- **Inputs/Outputs**: Captures `beforeinstallprompt` & `appinstalled`, inspects `display-mode: standalone`, `window.isSecureContext`, and exposes `triggerInstall()`, `checkForUpdates()`, and `resetPromptOutcome()`.
- **Related Files**: `src/components/PWAInstallButton.tsx`, `vite.config.ts`.

---

## 6. Service Modules (`src/services/`)

### `/src/services/activityService.ts`
- **Purpose**: Subscribes to and writes immutable `activities` audit records.
- **Exports**: `CreateActivityInput`, `subscribeActivities(ownerId, onData, onError)`, `recordActivity(ownerId, input)`.
- **Related Files**: `projectService.ts`, `ideaService.ts`, `trashService.ts`, `backupService.ts`, `DashboardView.tsx`.

### `/src/services/aiService.ts`
- **Purpose**: Client wrapper for all `/api/assistant/*` routes, workspace context builders, duplicate-idea checks, and per-user `localStorage` chat/comparison session persistence.
- **Exports**: `DEFAULT_ASSISTANT_CONTEXT`, `ProjectComparisonSession`, `AnimationGenerationItem`, `AnimationCapabilities`, `formatDetailedProjectForAI()`, `composeMultiProjectComparisonContext()`, `fetchMultiProjectComparisonContext()`, `composeWorkspaceContextSummary()`, `buildContextSummary()`, `streamGeneralChatMessage()`, `sendAssistantMessage()`, `sendProjectComparisonMessage()`, `fetchAnimationCapabilities()`, `generateAnimationVideo()`, `extractDevelopedIdea()`, `normalizeIdeaTitleKey()`, `findDuplicateIdeaByTitle()`, and `createNew*`/`load*`/`save*` session helpers.
- **Related Files**: `server.ts`, `AiChatPanel.tsx`, `ProjectComparisonPanel.tsx`, `AnimationStudioPanel.tsx`, `SaveDevelopedIdeaModal.tsx`.

### `/src/services/authService.ts`
- **Purpose**: Manages authentication flows, identifier pre-verification, Remember-Me persistence, Bearer API calls (`/api/auth/session`, `/api/admin/workspace-status`), password reset, email verification refresh, display name updates, and safe Firebase error mapping.
- **Exports**: `PRIMARY_ADMIN_USERNAME`, `DEMO_ACCOUNT_USERNAME`, `MfaChallengeRequiredError`, `SessionExpiredOrRevokedError`, `loadRememberMePreference()`, `saveRememberMePreference()`, `isEmailFormat()`, `isKnownUsernameHandle()`, `validateLoginInputs()`, `mapFirebaseAuthError()`, `applyAuthPersistence()`, `signInWithIdentifierAndPassword()`, `signInWithGoogleAccount()`, `completeMfaSignInWithRememberMe()`, `requestPasswordReset()`, `sendPasswordResetForSignedInUser()`, `fetchDemoAccountStatus()`, `fetchAuthSession()`, `checkActiveSessionHealth()`, `fetchAdminWorkspaceStatus()`, `getRestrictedDefaultPermissions()`, `resendVerificationEmail()`, `refreshCurrentUserVerification()`, `updateUserDisplayName()`, `signOutCurrentUser()`.
- **Related Files**: `server.ts`, `mfaService.ts`, `LoginScreen.tsx`, `VerifyEmailScreen.tsx`, `SettingsProfileView.tsx`.

### `/src/services/backupService.ts`
- **Purpose**: Parses, validates, and restores JSON workspace backups into Firestore (`projects`, `ideas`, and legacy `technologies`, `personalNotes`, `bookmarks`) with `skip` or `create_new_id` duplicate handling.
- **Exports**: `ParsedBackupPayload`, `RestoreSummaryResult`, `parseAndValidateBackupJson()`, `executeBackupRestore()`.
- **Related Files**: `BackupRestoreView.tsx`, `exportUtils.ts`, `activityService.ts`.

### `/src/services/ideaService.ts`
- **Purpose**: Real-time `ideas` Firestore listener and CRUD operations (`createIdea`, `updateIdea`, `deleteIdea`) with activity logging and URL/array sanitization.
- **Exports**: `subscribeIdeas()`, `createIdea()`, `updateIdea()`, `deleteIdea()`.
- **Related Files**: `IdeasListView.tsx`, `IdeaDetailView.tsx`, `IdeaFormModal.tsx`, `projectService.ts`.

### `/src/services/mfaService.ts`
- **Purpose**: Prepared client helper module wrapping Firebase Phone Multi-Factor Authentication (`PhoneAuthProvider`, `RecaptchaVerifier`, `multiFactor`). Currently gated behind `SMS_MFA_ENABLED = false`.
- **Exports**: `isSmsMfaEnabled()`, `mapMfaFirebaseError()`, `extractMfaResolver()`, `extractMfaChallengeHints()`, `createInvisibleRecaptcha()`, `clearRecaptchaVerifier()`, `sendMfaChallengeOtp()`, `completeMfaChallengeLogin()`, `sendMfaEnrollmentOtp()`, `completeMfaEnrollment()`, `unenrollMfaFactor()`, `getEnrolledMfaFactors()`.

### `/src/services/notificationService.ts`
- **Purpose**: Manages notification settings (`localStorage`), deadline alert computation (`0`/`3`/`7` day window), daily summary digests, isolated FCM Service Worker registration (`/firebase-cloud-messaging-push-scope`), and once-daily browser notifications.
- **Exports**: `DeadlineWindowDays`, `NotificationSettings`, `DeadlineAlertItem`, `DailySummaryDigest`, `NotificationFeedItem`, `loadNotificationSettings()`, `saveNotificationSettings()`, `getBrowserNotificationPermission()`, `computeDeadlineAlerts()`, `computeDailySummaryDigest()`, `ensureMessagingServiceWorker()`, `initializeFcmSession()`, `showLocalNotification()`, `buildDeadlineNotificationPayload()`, `evaluateAndDispatchScheduledNotifications()`.
- **Related Files**: `public/firebase-messaging-sw.js`, `NotificationCenterModal.tsx`, `App.tsx`.

### `/src/services/projectService.ts`
- **Purpose**: Real-time `projects` Firestore subscription, CRUD operations, atomic Idea-to-Project `writeBatch` conversion, quick status/priority/progress updates, and completion date synchronization.
- **Exports**: `subscribeProjects()`, `fetchLatestProject()`, `createProject()`, `updateProject()`, `updateProjectStatus()`, `updateProjectPriority()`, `updateProjectProgress()`, `deleteProject()`.
- **Related Files**: `ProjectsListView.tsx`, `ProjectDetailView.tsx`, `ProjectFormModal.tsx`, `KanbanBoardView.tsx`.

### `/src/services/storageService.ts`
- **Purpose**: Hybrid attachment engine attempting Firebase Cloud Storage uploads (`8s` timeout) with transparent fallback to Firestore 500 KB base64 `fileBlobs/{blobId}/chunks`, attachment linking during idea conversion, download blob reconstruction, and orphan cleanup.
- **Exports**: `buildFileKey()`, `subscribeAttachments()`, `uploadAttachment()`, `linkExistingAttachmentToParent()`, `fetchAttachmentBlob()`, `deleteAttachmentRecord()`.
- **Related Files**: `AttachmentsSection.tsx`, `storage.rules`, `trashService.ts`.

### `/src/services/trashService.ts`
- **Purpose**: Soft-delete pipeline moving projects, ideas (and legacy notes/bookmarks) into `trash/{trashId}`, restoring them atomically, or permanently purging items along with unlinked attachments/blobs/Storage objects.
- **Exports**: `subscribeTrash()`, `moveProjectToTrash()`, `moveIdeaToTrash()`, `moveNoteToTrash()`, `moveBookmarkToTrash()`, `restoreFromTrash()`, `permanentlyDeleteTrashItem()`, `clearAllTrash()`.
- **Related Files**: `TrashView.tsx`, `storageService.ts`, `activityService.ts`.

### `/src/services/workspaceSettingsService.ts`
- **Purpose**: Loads and saves the Primary Admin configuration document `/workspaceSettings/primary` with landing-section and string sanitization.
- **Exports**: `DEFAULT_WORKSPACE_SETTINGS`, `sanitizeWorkspaceSettingsInput()`, `loadPrimaryWorkspaceSettings()`, `savePrimaryWorkspaceSettings()`.
- **Related Files**: `SettingsProfileView.tsx`, `App.tsx`, `firestore.rules`.

---

## 7. Utility Modules (`src/utils/`)

### `/src/utils/exportUtils.ts`
- **Purpose**: Client-side generators for JSON workspace backups, formula-injection-safe CSV exports (`projects`, `ideas`), and multi-page A4 binary `%PDF-1.4` project reports with clickable URI annotations and DevTrack vector watermark.
- **Exports**: `formatProjectReportFilename()`, `exportProjectsCsv()`, `exportIdeasCsv()`, `exportWorkspaceBackupJson()`, `buildProjectReportPdfBytes()`, `exportProjectPdf()`.

### `/src/utils/startupSequence.ts`
- **Purpose**: Deterministic timing state machine computing progress percentages, status messages, and `SplashStagePhase` transitions for `SplashScreen`.
- **Exports**: `STAGE1_END_MS`, `STAGE2_END_MS`, `STAGE3_MIN_DWELL_MS`, `STAGE4_DURATION_MS`, `SPLASH_EXIT_DURATION_MS`, `StartupFrameInput`, `StartupFrameState`, `computeStartupFrame()`.

### `/src/utils/theme.ts`
- **Purpose**: Enforces D Hub's restored original light theme (`colorScheme = 'light'`, strips `.dark` class from `document.documentElement`).
- **Exports**: `ThemeMode`, `THEME_STORAGE_KEY`, `getStoredTheme()`, `getSystemPreferredTheme()`, `getInitialTheme()`, `applyTheme()`, `toggleThemeValue()`.

### `/src/utils/validation.ts`
- **Purpose**: Central UI metadata (`STATUS_META`, `PRIORITY_META`, legacy category arrays), date/byte formatting helpers, HTTP/HTTPS URL sanitization, file upload validation (`ACCEPTED_FILE_EXTENSIONS`, `LIMITS.MAX_FILE_BYTES`), preview MIME detection, and friendly error formatting.
- **Exports**: `STATUS_META`, `PROJECT_STATUS_OPTIONS`, `PRIORITY_META`, `PROJECT_PRIORITY_OPTIONS`, `TECH_CATEGORIES`, `NOTE_CATEGORIES`, `BOOKMARK_CATEGORIES`, `getProjectPriority()`, `getPriorityWeight()`, `clampProgress()`, `getDisplayProgress()`, `ACCEPTED_FILE_EXTENSIONS`, `sanitizeUrlInput()`, `validateOptionalHttpUrl()`, `validateRequiredHttpUrl()`, `sanitizeStringList()`, `validateFileForUpload()`, `formatBytes()`, `formatDate()`, `formatDateTime()`, `getTimestampMs()`, `getTodayIsoDate()`, `normalizeOptionalDateInput()`, `validateOptionalIsoDate()`, `parseIsoDateLocal()`, `formatIsoDate()`, `getDaysFromToday()`, `isProjectOverdue()`, `isPreviewableMime()`, `getFriendlyErrorMessage()`.
