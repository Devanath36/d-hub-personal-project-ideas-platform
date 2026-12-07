# D Hub – Personal Projects & Ideas Platform

### Plan. Build. Innovate.

**D Hub** (`DHUB`) is a full-stack personal productivity and software engineering workspace designed to capture project ideas, plan execution across timelines and Kanban boards, manage project files securely, and collaborate with Gemini-powered AI tools inside an installable Progressive Web App (PWA).

---

## Table of Contents

- [About D Hub](#about-d-hub)
- [Main Features](#main-features)
- [Advantages](#advantages)
- [Technology Stack](#technology-stack)
- [Screenshots & Brand Preview](#screenshots--brand-preview)
- [Installation & Setup](#installation--setup)
- [Project Structure](#project-structure)
- [Technical Documentation](#technical-documentation)
- [Developer Identity](#developer-identity)

---

## About D Hub

D Hub brings structured project planning, early-stage idea incubation, milestone tracking, and AI analysis into one unified workspace. Instead of scattering concepts across separate notes apps, spreadsheets, and chat tabs, D Hub lets you document ideas with problem statements, working flows, methodologies, and attachments—and convert mature ideas into tracked projects in a single atomic transaction.

---

## Main Features

### 1. Overview Dashboard
- Live KPI summary cards (Total, Working, Completed, Upcoming, Dropped, Archived, and Saved Ideas)
- Memoized real-time clock widget (`LiveClockWidget`)
- Overdue and upcoming deadline alerts
- Chronological workspace activity timeline (`activities`)
- Quick actions for creating projects, capturing ideas, or launching AI Chat

### 2. Project Management & Multi-View Planning
- **Filtered Project Views**: All Projects, Upcoming, Working (`in_progress`), Completed, Dropped, and Archived
- **Workflow Board (Kanban)**: Drag-and-drop status board with priority sorting and progress indicators
- **Project Timeline**: Chronological execution view tracking start dates, target deadlines, and completions
- **Project Calendar**: Monthly calendar grid highlighting deadlines, start dates, and overdue items
- **Project Detail Workspace**: Rich Markdown notes editor/viewer, priority and milestone progress controls, external links (GitHub, Deployment, Google Drive, Reference URLs), hybrid file attachments, and one-click **PDF Project Report** & CSV export

### 3. Idea Management & Atomic Conversion
- Capture ideas with problem statements, working flows, implementation methodologies, required tech tags, Markdown notes, and attachments
- Atomically convert an Idea into a Project while preserving linked attachments and traceability (`sourceIdeaId` ↔ `convertedProjectId`)

### 4. AI Assistant Studio
- **AI Chat (`gemini-4-hydrogen`)**: Real-time SSE streaming assistant with optional workspace, project, or idea context injection, multi-session history, and one-click **Save as New Idea** structured extraction
- **D Bot – Project Comparison (`gemini-4-hydrogen`)**: Side-by-side architectural and tech stack comparison across 2 or more selected projects with Markdown report export
- **AI Animation Studio (`gemini-omni-1.2-flash`)**: Text-to-Animation and Image-to-Animation video generation (`16:9` / `9:16`, `4s`–`10s`, `360p` / `720p`) with inline playback and MP4 download *(requires a billing-enabled `GEMINI_API_KEY`)*

### 5. Notifications, Backup, Search & Recycle Bin
- **Notification Center**: Local deadline alerts (`0` / `3` / `7` day look-ahead), daily activity digest, and optional FCM push notifications using an isolated service worker scope
- **Global Search (`Ctrl+K` / `Cmd+K`)**: Instant workspace search across all projects and ideas
- **Backup & Restore**: Full JSON workspace backup and restoration (`skip` or `create_new_id` duplicate resolution), formula-hardened CSV export, and client-side binary `%PDF-1.4` generation
- **Trash / Recycle Bin**: Soft-delete safety net with one-click restore or permanent purge with orphan blob cleanup

### 6. Authentication, Roles & PWA Support
- Firebase Authentication supporting **Email/Password**, **Google Sign-In**, custom User ID handles (`Devanath2026` Primary Admin / optional `deva@demoacc` Demo account), mandatory email verification gate, and server-side RS256 token verification
- Installable standalone **Progressive Web App** (`D Hub` / `DHUB`) with Workbox caching, offline banner, and responsive light-theme UI across `320px–1920px` viewports

---

## Advantages

- **Zero-Data-Loss Hybrid Attachments**: Uploads seamlessly to Firebase Cloud Storage or falls back automatically to Firestore chunked base64 storage when Storage buckets are unprovisioned.
- **Strict Per-Owner Security Isolation**: Declarative `firestore.rules` and `storage.rules` enforce verified-email access, schema whitelists, immutable audit logs, and strict `ownerId` isolation.
- **Server-Side AI & Auth Protection**: Sensitive `GEMINI_API_KEY` credentials and User ID mappings stay strictly on the Express backend (`server.ts`).
- **Offline-Ready & Installable**: Built-in PWA prompt support (`beforeinstallprompt`), iOS Home Screen instructions, and responsive mobile drawers.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, Motion |
| **Backend Server** | Node.js, Express 4, `tsx`, RS256 Firebase JWT verification |
| **Auth & Database** | Firebase Authentication, Cloud Firestore (named DB), Firebase Storage, FCM |
| **AI Platform** | Google GenAI SDK (`@google/genai`) — `gemini-4-hydrogen` & `gemini-omni-1.2-flash` |
| **PWA & Tooling** | `vite-plugin-pwa` (Workbox), `@firebase/eslint-plugin-security-rules` |

---

## Screenshots & Brand Preview

![D Hub Open Graph Brand Cover](./public/og-cover.png)

> *Genuine application brand cover (`public/og-cover.png`, 1200×630). Interactive UI screenshots are omitted until captured from a live deployment session.*

---

## Installation & Setup

### Prerequisites
- Node.js (v20 LTS or v22+ recommended) and npm
- A configured Firebase project (with Firestore, Authentication Email/Password + Google enabled, and `firebase-applet-config.json` present)
- A Google Gemini API key (`GEMINI_API_KEY`) for AI Assistant Studio features

### Steps

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env and set GEMINI_API_KEY, DHUB_PRIMARY_EMAIL, etc.

# 3. Run type check
npm run lint

# 4. Start development server (Express + Vite on http://localhost:3000)
npm run dev
```

### Production Build & Start

```bash
npm run build
npm start
```

> Make sure your deployment hostname (e.g., `localhost` or Cloud Run domain) is added to **Firebase Console → Authentication → Settings → Authorized domains**. See [04 – Installation and Development Setup](./docs/04-installation-and-setup.md) and [20 – Deployment Procedures](./docs/20-deployment-procedures.md) for full details.

---

## Project Structure

```text
/
├── public/                  # Favicons, PWA icons (192/512/maskable), og-cover.png, FCM SW
├── docs/                    # Complete numbered technical documentation (01..27 + README.md)
├── src/
│   ├── components/          # 35 React UI views, planners, AI panels, modals & branding
│   ├── context/             # PWAInstallContext
│   ├── services/            # 11 Firebase, Storage, AI, Auth, Notification & Backup services
│   ├── utils/               # validation, exportUtils (CSV/JSON/PDF), startupSequence, theme
│   ├── App.tsx              # Startup gates & DevTrackWorkspace shell
│   ├── firebase.ts          # Firebase app, auth, named Firestore & storage instances
│   ├── index.css            # Tailwind CSS v4 & light-theme keyframes
│   ├── main.tsx             # React root entry with ErrorBoundary & PWAInstallProvider
│   └── types.ts             # Domain types & LIMITS constants
├── server.ts                # Unified Express backend + Vite / production static server
├── firestore.rules          # Cloud Firestore declarative security rules
├── storage.rules            # Firebase Storage security rules
├── firebase-blueprint.json  # Canonical Firestore entity schema blueprint
├── security_spec.md         # Security invariants and adversarial test specification
├── vite.config.ts           # Vite & vite-plugin-pwa configuration
├── tsconfig.json            # TypeScript compiler configuration
└── package.json             # Dependencies & npm scripts
```

---

## Technical Documentation

Full repository-grounded technical documentation is available in [`docs/`](./docs/README.md):

- [Documentation Index](./docs/README.md)
- [01 – Project Overview](./docs/01-project-overview.md)
- [02 – System Architecture](./docs/02-system-architecture.md)
- [03 – Folder & File Structure](./docs/03-folder-and-file-structure.md)
- [04 – Installation & Setup](./docs/04-installation-and-setup.md)
- [05 – Environment Variables](./docs/05-environment-variables.md)
- [06 – Authentication & Authorization](./docs/06-authentication-and-authorization.md)
- [07 – Database Schema & Relationships](./docs/07-database-schema-and-relationships.md)
- [12 – AI Assistant Studio](./docs/12-ai-assistant-studio.md)
- [18 – API Documentation](./docs/18-api-documentation.md)
- [19 – PWA & Mobile Installation](./docs/19-pwa-and-mobile-installation.md)
- [22 – Security Guidelines](./docs/22-security-guidelines.md)
- [26 – Source Code Reference: Core & Backend](./docs/26-source-code-reference-core-and-backend.md)
- [27 – Source Code Reference: UI Components](./docs/27-source-code-reference-components.md)

---

## Developer Identity

**DNX – Devanath Next Level Experience**
Innovation • Technology • Development

© 2027 All Rights Reserved.
