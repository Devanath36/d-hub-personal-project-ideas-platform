# 02 – Complete System Architecture

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. High-Level Architecture](#1-high-level-architecture)
- [2. Application Entry Point & Startup Gates](#2-application-entry-point--startup-gates)
- [3. Component Hierarchy](#3-component-hierarchy)
- [4. State Management Architecture](#4-state-management-architecture)
- [5. Database Communication Layer](#5-database-communication-layer)
- [6. API & Service Layer Architecture](#6-api--service-layer-architecture)
- [7. AI Provider Integrations](#7-ai-provider-integrations)
- [8. Error Handling Strategy](#8-error-handling-strategy)
- [9. Deployment Architecture](#9-deployment-architecture)

---

## 1. High-Level Architecture

D Hub uses a single-repository full-stack architecture where a Node.js + Express HTTP server (`server.ts`) serves both authenticated REST/SSE backend endpoints (`/api/*`) and the React 19 Vite SPA frontend on port `3000`. Client persistence goes directly to Cloud Firestore and Firebase Storage using verified Firebase Auth sessions and strict security rules, while sensitive Gemini API calls and server-verified auth session checks route through Express.

```mermaid
flowchart TB
    User["User Browser / Installed PWA"]

    subgraph Frontend["Frontend SPA (React 19 + Vite + Tailwind v4)"]
        AppShell["App.tsx (Startup Gates & DevTrackWorkspace)"]
        PWACtx["PWAInstallContext & Workbox SW (/)"]
        Services["src/services/* (Firestore, Storage, Auth, AI, Backup, Notifications)"]
        Views["35 UI Components (Dashboard, Kanban, Timeline, Calendar, AI Studio)"]
    end

    subgraph Backend["Express Backend (server.ts :3000)"]
        AuthMid["requireFirebaseAuth (RS256 JWT + Cert Cache)"]
        AuthAPI["/api/auth/* & /api/admin/*"]
        AIAPI["/api/assistant/* (Chat Stream SSE, Compare, Extract, Animate)"]
        StaticMid["Vite Dev Middleware (dev) / Express Static dist/ (prod)"]
    end

    subgraph Firebase["Firebase Cloud Services"]
        FBAuth["Firebase Authentication"]
        Firestore["Cloud Firestore (Named DB: ai-studio-...)"]
        FBStorage["Firebase Storage (Primary Attachments)"]
        FCM["Firebase Cloud Messaging (/firebase-messaging-sw.js)"]
    end

    subgraph GoogleAI["Google Gemini Platform (@google/genai)"]
        GeminiText["gemini-4-hydrogen (Chat, Compare, Idea Extract)"]
        GeminiAnim["gemini-omni-1.2-flash (Text/Image to MP4 Video)"]
    end

    User --> AppShell
    User --> PWACtx
    AppShell --> Views
    Views --> Services
    Services -->|"WebSocket / SDK"| Firestore
    Services -->|"HTTPS SDK (8s timeout + chunk fallback)"| FBStorage
    Services -->|"Auth SDK / Google Sign-In"| FBAuth
    Services -->|"FCM / Local Push"| FCM
    Services -->|"HTTPS + Bearer ID Token"| AuthMid
    AuthMid --> AuthAPI
    AuthMid --> AIAPI
    AuthAPI -->|"Identity Toolkit REST"| FBAuth
    AIAPI --> GeminiText
    AIAPI --> GeminiAnim
    User -->|"GET /*"| StaticMid
```

---

## 2. Application Entry Point & Startup Gates

Browser execution starts in `/index.html`, which applies light-mode class hygiene before mounting `/src/main.tsx`:

1. **`src/main.tsx`**: Wraps `<App />` inside `<ErrorBoundary>` and `<PWAInstallProvider>`, imports `./firebase` (initializing Firebase and calling `testConnection()`), calls `applyTheme('light', false)`, and renders into `#root`.
2. **`src/App.tsx` (`AppContent`)**: Evaluates top-level rendering gates in strict sequential order:
   - **Offline Indicator**: `<OfflineIndicator />` mounts above all gates.
   - **Gate 1 – Animated Splash (`SplashScreen`)**: Driven by `requestAnimationFrame` via `computeStartupFrame()` in `src/utils/startupSequence.ts`. Enforces a 4-stage timeline (`initializing` -> `loading` -> `verifying_auth` at 85% with minimum 2,100 ms dwell -> `ready` -> 420 ms fade exit) until both Firebase `onAuthStateChanged` (`authReady`) and `/api/auth/session` (`sessionSettled`) settle.
   - **Gate 2 – `WelcomeScreen`**: Shown for unauthenticated sessions when `showWelcome` is true. Displays the 2×2 feature grid, `PWAInstallButton`, primary `Get Started` action, and compact `FooterCopyright`.
   - **Gate 3 – `LoginScreen`**: Handles primary/demo User ID resolution, email/password sign-in, Google sign-in, password reset, and optional MFA challenge overlay (currently disabled via `SMS_MFA_ENABLED = false`).
   - **Gate 4 – `VerifyEmailScreen`**: Blocks workspace entry when `user.emailVerified === false`, providing resend verification and refresh checks.
   - **Gate 5 – Login Success Transition Overlay**: Brief 750 ms confirmation screen before revealing `DevTrackWorkspace`.
   - **Gate 6 – `DevTrackWorkspace`**: Authenticated shell mounting real-time Firestore listeners, sidebar navigation, mobile/desktop headers, active view router, and modals.

---

## 3. Component Hierarchy

```text
ErrorBoundary (src/components/ErrorBoundary.tsx)
└── PWAInstallProvider (src/context/PWAInstallContext.tsx)
    └── App (src/App.tsx)
        ├── OfflineIndicator
        ├── SplashScreen (with FuturisticBackdrop)
        ├── WelcomeScreen (with DHubLogo, PWAInstallButton, FooterCopyright)
        ├── LoginScreen (with FuturisticBackdrop, DHubLogo, FooterCopyright)
        ├── VerifyEmailScreen (with FuturisticBackdrop, DHubLogo, FooterCopyright)
        └── DevTrackWorkspace
            ├── Desktop Sidebar & Mobile Slide-Out Drawer + Mobile Header
            ├── Top Header Bar (Search trigger, Notification bell, Sync badge, User menu)
            ├── Workspace Content Router (19 NavSection targets)
            │   ├── DashboardView (with LiveClockWidget, StatusIndicator, PriorityBadge)
            │   ├── ProjectsListView / ProjectsTimelineView / ProjectCalendarView / KanbanBoardView
            │   ├── ProjectDetailView (with RichNotesViewer, AttachmentsSection, StatusIndicator, PriorityBadge)
            │   ├── IdeasListView / IdeaDetailView (with RichNotesViewer, AttachmentsSection)
            │   ├── AiChatPanel / ProjectComparisonPanel / AnimationStudioPanel
            │   ├── SettingsProfileView (with PWAInstallButton)
            │   ├── BackupRestoreView / TrashView
            ├── FooterCopyright (inside Workspace scroll main)
            ├── Global Modals
            │   ├── ProjectFormModal (with StringListInput, RichNotesEditor)
            │   ├── IdeaFormModal (with StringListInput, RichNotesEditor)
            │   ├── SaveDevelopedIdeaModal (with StringListInput)
            │   ├── GlobalSearchModal
            │   ├── NotificationCenterModal
            │   └── ConfirmDialog
            └── Toast Stack
```

---

## 4. State Management Architecture

D Hub intentionally avoids external state stores (Redux/Zustand) in favor of React hooks, one focused Context (`PWAInstallContext`), Firestore real-time `onSnapshot` listeners, and scoped `localStorage`:

| State Category | Storage / Mechanism | Scope & Lifecycle |
|---|---|---|
| React Component & Shell State | `useState`, `useMemo`, `useRef`, `useEffect` in `App.tsx` and views | Tracks current `NavSection`, filters, modals, toast messages, loading states |
| PWA Installation State | `PWAInstallContext` (`usePWAInstall()`) | Captures `beforeinstallprompt`, `appinstalled`, display-mode media queries, SW registration |
| Live Domain Collections | Firestore `onSnapshot` subscriptions in `DevTrackWorkspace` | Subscribes to `projects`, `ideas`, `activities`, and `trash` filtered by `where('ownerId', '==', user.uid)` |
| Ephemeral Animation Studio | Component state in `AnimationStudioPanel.tsx` | Keeps generated MP4 data URLs/URIs in memory per session (no Firestore persistence) |
| Persistent Client Preferences | `localStorage` | Remember-me toggle (`dhub_remember_me`), AI chat/compare sessions (`dhub_dbot_sessions_*`, `dhub_compare_sessions_*`), notification settings & daily dispatch keys |
| Light Theme Lock | `src/utils/theme.ts` & `index.html` script | Removes `.dark` class and enforces `colorScheme = 'light'` |

---

## 5. Database Communication Layer

All Firestore reads and writes are executed directly by the Firebase Web SDK (`src/firebase.ts`) inside dedicated modules under `src/services/`:

- **Named Database Binding**: `getFirestore(app, firebaseConfig.firestoreDatabaseId)` connects explicitly to the provisioned Firestore database rather than `(default)`.
- **Security Wrapper**: Every service uses `handleFirestoreError(error, OperationType, path)` to emit structured diagnostic JSON logs (`authInfo`, `operationType`, `path`) on rule or transport failures.
- **Hybrid Attachment Pipeline (`storageService.ts`)**: Attempts Firebase Storage upload first with an 8-second race timeout; when Storage is unavailable or unprovisioned, transparently falls back to splitting files into 500 KB raw chunks (`LIMITS.CHUNK_RAW_BYTES`) stored as base64 documents under `fileBlobs/{blobId}/chunks/{chunkId}` in Firestore batches.
- **Atomic Idea-to-Project Conversion (`projectService.ts`)**: Uses `writeBatch(db)` to create the new `projects/{projectId}` document, flip `ideas/{ideaId}` (`isConverted = true`, `convertedProjectId`), write an `activities` audit record, and link existing attachments without duplicating stored file payloads.

---

## 6. API & Service Layer Architecture

Client calls to Express (`/api/*`) attach a fresh Firebase ID token via `user.getIdToken()` in the `Authorization: Bearer <token>` header:

- **`requireFirebaseAuth` (`server.ts`)**: Validates JWT header (`alg === 'RS256'`, `kid`), fetches and caches Google's X.509 signing certs from `GOOGLE_CERTS_URL` according to `Cache-Control: max-age`, verifies RSA-SHA256 signature using Node `crypto.createVerify`, checks `exp`, `iat`, `aud`, `iss`, `sub`, and enforces `email_verified === true`.
- **`requirePrimaryAdmin`**: Secondary middleware checking `req.firebaseUser.permissions.isAdmin` (used on `/api/admin/workspace-status`).
- **Pre-Auth Identifier Resolution & Credential Verification**: Because D Hub allows login via username handles (`Devanath2026`, `deva@demoacc`), Express resolves handles server-side without leaking primary email addresses on `/api/auth/resolve-identifier`, and performs password pre-checks via Firebase Identity Toolkit `accounts:signInWithPassword` before browser SDK sign-in.

---

## 7. AI Provider Integrations

All Gemini traffic runs **exclusively server-side** inside `server.ts` using `@google/genai` (`process.env.GEMINI_API_KEY`):

| Tool | Endpoint | Model Alias | Mode / Configuration |
|---|---|---|---|
| **AI Chat** | `POST /api/assistant/chat-stream` (and `/api/assistant/chat`) | `gemini-4-hydrogen` | SSE streaming (`generateContentStream`), `ThinkingLevel.LOW`, `GENERAL_CHAT_SYSTEM_INSTRUCTION`, bounded 14-turn history + 18 KB workspace context |
| **Save Developed Idea** | `POST /api/assistant/extract-idea` | `gemini-4-hydrogen` | Structured JSON output (`responseMimeType: 'application/json'`, `responseSchema`), extracts `IdeaDraft` with completeness check |
| **D Bot – Project Comparison** | `POST /api/assistant/compare-projects` | `gemini-4-hydrogen` | `generateWithRetry` (up to 2 transient retries), `ThinkingLevel.MEDIUM`, compares >= 2 projects (up to 24 KB context) |
| **AI Animation Studio** | `POST /api/assistant/animate` (+ `GET /api/assistant/animation-capabilities`) | `gemini-omni-1.2-flash` | Interactions API (`ai.interactions.create`), Text or Image (PNG/JPEG/WebP) to MP4 (`16:9`/`9:16`, `4s`/`6s`/`8s`/`10s`, `360p`/`720p`), 300 s timeout, requires billing-enabled paid API key |

---

## 8. Error Handling Strategy

- **React Rendering Crashes**: `ErrorBoundary.tsx` catches uncaught component tree errors and renders a clean light-mode recovery card with a reload action.
- **Firestore Errors**: `handleFirestoreError()` logs structured metadata (`OperationType`, `path`, `authInfo`), while UI components map errors via `getFriendlyErrorMessage()` in `src/utils/validation.ts` into non-blocking toast notifications.
- **AI / Server Errors**: `mapGeminiError()` in `server.ts` translates HTTP 401/403/404/429/500/timeout errors into actionable JSON errors (`{ error: string }`), masking internal stack traces.
- **Session Revocation / Offline Resilience**: `App.tsx` checks session health (`checkActiveSessionHealth`) on window focus and triggers sign-out only when `SessionExpiredOrRevokedError` (explicit 401) is returned—ignoring transient offline network failures.

---

## 9. Deployment Architecture

```mermaid
flowchart LR
    Repo["Git Repository / Source"] -->|"npm run build"| ViteBuild["dist/ Static Bundle + PWA SW & Manifest"]
    ViteBuild --> Runtime["Node.js Server (NODE_ENV=production node server.ts)"]
    Env["Runtime Env & Secrets (GEMINI_API_KEY, DHUB_*)"] --> Runtime
    Runtime -->|"Port 3000 (HTTPS via Cloud Run / Proxy)"| Client["Browser / Android / iOS PWA"]
    Client <-->|"Direct SDK (WebSocket/HTTPS)"| Firebase["Firebase Project (nice-scope-lt8c4)"]
```

- **Development (`npm run dev`)**: `tsx server.ts` embeds `vite.middlewares` in `middlewareMode: true` (`appType: 'spa'`) with Workbox devOptions enabled.
- **Production (`npm run build` + `npm start`)**: Express serves static assets from `dist/` with SPA fallback (`app.get('*', ...)` returning `dist/index.html`) alongside all `/api/*` endpoints.

---

## Related Documentation

- [03 – Folder and File Structure](./03-folder-and-file-structure.md)
- [06 – Authentication and Authorization](./06-authentication-and-authorization.md)
- [18 – API Documentation](./18-api-documentation.md)
- [20 – Deployment Procedures](./20-deployment-procedures.md)
