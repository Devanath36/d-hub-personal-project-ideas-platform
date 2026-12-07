# 05 – Environment Variables

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. Variable Reference Table](#2-variable-reference-table)
- [3. Detailed Variable Documentation](#3-detailed-variable-documentation)
  - [3.1 Server-Side AI & Runtime Variables](#31-server-side-ai--runtime-variables)
  - [3.2 Server-Side Identity Mapping Variables](#32-server-side-identity-mapping-variables)
  - [3.3 Client-Exposed Vite Variables](#33-client-exposed-vite-variables)
- [4. Security Rules for Environment Variables](#4-security-rules-for-environment-variables)
- [5. Example `.env` Template](#5-example-env-template)

---

## 1. Overview

D Hub loads environment variables at server startup in `server.ts` via `import 'dotenv/config'` and reads client-safe `VITE_*` variables through Vite's `import.meta.env` replacement during bundling.

Firebase project identifiers (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`, `firestoreDatabaseId`) are stored in `/firebase-applet-config.json` rather than `.env`.

---

## 2. Variable Reference Table

| Variable | Scope | Required | Default | Used In |
|---|---|---|---|---|
| `GEMINI_API_KEY` | Server only | Required for AI Studio | None | `server.ts` |
| `APP_URL` | Server / Runtime | Optional (hosting URL) | None | Runtime environment (`.env.example`) |
| `PORT` | Server only | Optional | `3000` | `server.ts` |
| `NODE_ENV` | Server / Build | Optional | development | `server.ts` |
| `DISABLE_HMR` | Vite Dev Server | Optional (`'true'` disables HMR) | unset | `vite.config.ts` |
| `DHUB_PRIMARY_EMAIL` | Server only | Recommended | Fallback admin email in `server.ts` | `server.ts` |
| `DHUB_DEMO_EMAIL` | Server only | Optional (enables `deva@demoacc`) | Empty | `server.ts` |
| `DHUB_USER_ID_MAP` | Server only | Optional JSON map | `{}` | `server.ts` |
| `VITE_FIREBASE_VAPID_KEY` | Client (`VITE_*`) | Optional (enables FCM token registration) | Empty | `src/services/notificationService.ts` |

---

## 3. Detailed Variable Documentation

### 3.1 Server-Side AI & Runtime Variables

- **`GEMINI_API_KEY`**: Google Gemini API key consumed solely by `server.ts` when instantiating `new GoogleGenAI({ apiKey })`.
  - Free-tier / standard Gemini keys support `gemini-4-hydrogen` (AI Chat, D Bot Comparison, Idea Extraction).
  - Billing-enabled (paid) keys are required for `gemini-omni-1.2-flash` inside AI Animation Studio (`/api/assistant/animate`).
  - Never prefix this variable with `VITE_`.
- **`APP_URL`**: Public service URL injected automatically in hosted Cloud Run / AI Studio environments.
- **`PORT`**: TCP port Express binds to on `0.0.0.0`. Defaults to `3000`.
- **`NODE_ENV`**: When set to `'production'`, `server.ts` serves built assets from `/dist` instead of starting Vite dev middleware.
- **`DISABLE_HMR`**: Set to `'true'` in hosted preview sandboxes to disable Vite file-watching and WebSocket HMR traffic.

### 3.2 Server-Side Identity Mapping Variables

D Hub supports sign-in with custom User ID handles instead of typing full email addresses:

- **`DHUB_PRIMARY_EMAIL`**: Email address mapped to the Primary Admin User ID `Devanath2026`. Also determines which authenticated user receives `role: 'admin'` and `canManageAppSettings: true` in `/api/auth/session`.
- **`DHUB_DEMO_EMAIL`**: Separate verified Firebase Auth email mapped to the secondary Demo User ID `deva@demoacc`. When omitted, `/api/auth/demo-status` reports `configured: false` and demo handle resolution returns HTTP `503`.
- **`DHUB_USER_ID_MAP`**: Optional JSON string mapping additional lowercase handles to Firebase emails, e.g.:
  ```env
  DHUB_USER_ID_MAP='{"teammate1":"user@example.com"}'
  ```
  `server.ts` parses entries and validates email format (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`).

### 3.3 Client-Exposed Vite Variables

- **`VITE_FIREBASE_VAPID_KEY`**: Public Web Push VAPID certificate key from Firebase Console (**Project Settings → Cloud Messaging → Web Push certificates**). When present, `notificationService.ts` calls `getToken(messaging, { vapidKey, serviceWorkerRegistration })` to obtain an FCM push token. If omitted, D Hub cleanly falls back to local browser notifications without crashing.

---

## 4. Security Rules for Environment Variables

1. **Never commit `.env` or secret files**: `.gitignore` ignores `.env*` files. Only `.env.example` (containing placeholders) is committed.
2. **Never store passwords in env vars or code**: Passwords are verified directly against Firebase Authentication (`Identity Toolkit` and Firebase Client SDK).
3. **Never expose server-only keys with `VITE_`**: Vite inlines all `VITE_*` variables into client JavaScript bundles. Only public metadata such as `VITE_FIREBASE_VAPID_KEY` may use `VITE_`.
4. **Never leak internal admin emails to unauthenticated callers**: `/api/auth/resolve-identifier` intentionally returns `{ resolved: true, accountType, username }` without returning the mapped email address.

---

## 5. Example `.env` Template

Matches `/.env.example`:

```env
# GEMINI_API_KEY: Required for Gemini AI API calls.
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# APP_URL: Public URL where the app is hosted.
APP_URL="http://localhost:3000"

# VITE_FIREBASE_VAPID_KEY: Optional Firebase Web Push public certificate key.
# VITE_FIREBASE_VAPID_KEY=""

# DHUB_PRIMARY_EMAIL: Firebase Auth email mapped from Primary Admin username "Devanath2026".
DHUB_PRIMARY_EMAIL="admin@example.com"

# DHUB_DEMO_EMAIL: Separate verified Firebase Auth email mapped from Demo username "deva@demoacc".
DHUB_DEMO_EMAIL=""

# DHUB_USER_ID_MAP: Optional JSON object mapping additional custom User IDs to Firebase Auth emails.
DHUB_USER_ID_MAP="{}"
```
