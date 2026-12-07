# 21 – Testing and Debugging

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. Static Verification Commands](#2-static-verification-commands)
- [3. Authentication Testing Checklist](#3-authentication-testing-checklist)
- [4. Security Rules Adversarial Testing (`security_spec.md`)](#4-security-rules-adversarial-testing-security_specmd)
- [5. Debugging Firestore, Storage Fallback & AI Endpoints](#5-debugging-firestore-storage-fallback--ai-endpoints)
- [6. Mobile Viewport & PWA Testing](#6-mobile-viewport--pwa-testing)

---

## 1. Overview

D Hub currently uses TypeScript compiler checks, Vite bundle verification, `@firebase/eslint-plugin-security-rules` static rules auditing, and end-to-end manual/browser verification rather than an automated unit test framework (no Jest/Vitest runner is configured in `package.json`).

---

## 2. Static Verification Commands

Run these checks before every merge or deployment:

```bash
# 1. Strict TypeScript type-checking (frontend + server.ts)
npm run lint

# 2. Production Vite bundle + PWA Workbox generation
npm run build

# 3. Firebase Security Rules static analysis
npx eslint firestore.rules
```

---

## 3. Authentication Testing Checklist

1. **Primary Admin User ID (`Devanath2026`)**:
   - Confirm `/api/auth/resolve-identifier` returns `accountType: "admin"` without returning the email address.
   - Sign in with password, verify `/api/auth/session` returns `role: "admin"`, `canManageAppSettings: true`, and `workspaceSettings/primary` appears in Profile settings.
2. **Demo Account (`deva@demoacc`)**:
   - Verify `/api/auth/demo-status` reflects `DHUB_DEMO_EMAIL` configuration.
   - Verify demo user can manage demo-owned items, cannot open `settings_profile` or `settings_security`, and cannot read Primary Admin records.
3. **Unverified Email Gate**:
   - Sign in with an unverified account; verify `VerifyEmailScreen` blocks access to `DevTrackWorkspace` and API calls return HTTP `401`.
4. **Google Sign-In**:
   - Verify Google popup completes on authorized hostnames and respects the **Remember Me** persistence toggle.

---

## 4. Security Rules Adversarial Testing (`security_spec.md`)

`/security_spec.md` defines 14 test vectors ("Dirty Dozen+") that must always yield `PERMISSION_DENIED`:
- Unauthenticated read/write (`auth == null`)
- Unverified email write (`email_verified == false`)
- `ownerId` spoofing on create/update
- Cross-tenant `list` queries without `where('ownerId', '==', uid)`
- Shadow/ghost undocumented properties (rejected by `keys().hasOnly(...)`)
- Oversized strings or arrays exceeding `LIMITS`
- Invalid document IDs failing `^[a-zA-Z0-9_-]+$`
- Client-forged `createdAt`/`updatedAt` (`!= request.time`)
- Invalid status transitions or orphan attachment/blob references
- Demo user reading `/workspaceSettings/primary` or `/admins/{uid}`

---

## 5. Debugging Firestore, Storage Fallback & AI Endpoints

- **Firestore Diagnostics**: Check the browser console for `Firestore Error: {"error":..., "operationType":..., "path":..., "authInfo":...}` logged by `handleFirestoreError()` in `src/firebase.ts`.
- **Storage vs. Chunk Fallback**: Inspect `storageBackend` on newly created `attachments` documents (`'firebase_storage'` vs `'firestore_chunks'`). Storage failures/timeouts (`8000ms`) automatically trigger Firestore chunking and log diagnostic details without breaking user uploads.
- **Backend API Logs**: Express logs `[DevTrack AI]`, `[AI Chat Stream]`, `[D Bot Compare]`, and `[AI Animation Studio]` warnings/errors to stdout. Verify health quickly via `curl http://localhost:3000/api/health`.
- **SSE Chat Stream Inspection**: Check browser Network tab on `/api/assistant/chat-stream` (`text/event-stream`) to confirm `data: {"delta":...}` frames arrive incrementally.

---

## 6. Mobile Viewport & PWA Testing

- Test responsive grids at **320px**, **375px**, **768px**, **1024px**, and **1440px–1920px**:
  - `WelcomeScreen`: Confirm 2×2 feature grid, Get Started button, and footer fit comfortably without vertical overflow or overlap.
  - `header.lg:hidden`: Confirm 12px spacing after `DHubLogo` and clean title truncation (`min-w-0 flex-1`).
- In DevTools **Application**: verify Manifest fields (`D Hub`, `DHUB`, `standalone`), 192×192 / 512×512 / maskable icons, active root `/` Workbox Service Worker, and separate `/firebase-cloud-messaging-push-scope` SW registration.
