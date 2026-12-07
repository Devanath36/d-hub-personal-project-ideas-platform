# 23 – Troubleshooting

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Authentication & Firebase Errors](#1-authentication--firebase-errors)
- [2. AI Assistant Studio Issues](#2-ai-assistant-studio-issues)
- [3. File Upload & Attachment Issues](#3-file-upload--attachment-issues)
- [4. PWA Installation & Service Worker Issues](#4-pwa-installation--service-worker-issues)
- [5. Build, Server & Deployment Errors](#5-build-server--deployment-errors)

---

## 1. Authentication & Firebase Errors

### Issue: "This app domain is not yet added to Firebase Authorized Domains" / `auth/unauthorized-domain`
- **Cause**: The preview or deployed hostname (e.g., Cloud Run `.run.app` URL) is missing from Firebase Authentication's allowed domain list.
- **Fix**: Open **Firebase Console → Authentication → Settings → Authorized domains**, add the exact hostname (no `https://` or port), wait ~30 seconds, and retry Google or email login.

### Issue: Demo login (`deva@demoacc`) returns `503` or shows unavailable
- **Cause**: `DHUB_DEMO_EMAIL` is not configured in server environment variables, or the corresponding Firebase Auth user hasn't been created/verified.
- **Fix**: Configure `DHUB_DEMO_EMAIL` with a separate verified Firebase Auth account email in `.env` or runtime secrets and restart `server.ts`.

### Issue: Stuck on Verify Email Screen after verifying
- **Cause**: Firebase Auth caches the previous JWT ID token until refreshed.
- **Fix**: Click **I Have Verified My Email** on `VerifyEmailScreen` (which triggers `user.reload()` and `getIdToken(true)`), or sign out and back in.

---

## 2. AI Assistant Studio Issues

### Issue: AI Chat or D Bot returns `503 Gemini AI service is not configured`
- **Cause**: `GEMINI_API_KEY` is missing or empty in server environment variables.
- **Fix**: Set `GEMINI_API_KEY` in `.env` (local) or runtime secrets and restart `server.ts`. Verify via `GET /api/health` (`geminiConfigured: true`).

### Issue: AI Animation Studio returns `403` billing/paid key error
- **Cause**: `gemini-omni-1.2-flash` Interactions API video generation requires a billing-enabled (paid) Gemini API key.
- **Fix**: Configure a billing-enabled `GEMINI_API_KEY` in server secrets; free-tier keys work for `gemini-4-hydrogen` text tools but are rejected by animation endpoints.

### Issue: "Please select at least two saved projects" in D Bot Compare
- **Cause**: `/api/assistant/compare-projects` requires `projectCount >= 2`.
- **Fix**: Select 2 or more projects in the `ProjectComparisonPanel` picker before sending a comparison prompt.

---

## 3. File Upload & Attachment Issues

### Issue: Upload pauses ~8 seconds then succeeds via `firestore_chunks`
- **Cause**: Firebase Storage bucket is unprovisioned, timing out, or blocking CORS, so `storageService.ts` automatically fails over to Firestore 500 KB chunked base64 storage.
- **Fix**: Intended fallback behavior—files remain safely downloadable and previewable. To use native Cloud Storage instead, provision the bucket matching `storageBucket` in Firebase Console and deploy `/storage.rules`.

### Issue: File rejected before upload
- **Cause**: File exceeds `LIMITS.MAX_FILE_BYTES` (`4 MB`) or its extension is outside `ACCEPTED_FILE_EXTENSIONS`.
- **Fix**: Compress images/PDFs under 4 MB or upload supported document/image/archive extensions.

---

## 4. PWA Installation & Service Worker Issues

### Issue: Browser does not show "Install App" button
- **Checklist**:
  1. Ensure the site runs on **HTTPS** (or `http://localhost`).
  2. Confirm `/manifest.webmanifest` loads with `display: "standalone"` and valid `192x192` + `512x512` PNGs.
  3. On iOS Safari, `beforeinstallprompt` is unsupported by Apple—use **Share → Add to Home Screen** (shown automatically in `PWAInstallButton` guidance).
  4. On desktop Chrome/Edge, check DevTools → **Application → Manifest** and verify no icon/SW errors exist and the app isn't already installed.

### Issue: Vite PWA build fails with file-size precache error
- **Cause**: Workbox default `maximumFileSizeToCacheInBytes` is 2 MB while unminified/combined bundles can exceed 2 MB.
- **Fix**: Already configured in `vite.config.ts` (`maximumFileSizeToCacheInBytes: 5 * 1024 * 1024`). Do not lower this value below the main bundle size.

---

## 5. Build, Server & Deployment Errors

### Issue: `npm start` fails on older Node.js runtimes
- **Cause**: `package.json` `"start"` runs `NODE_ENV=production node server.ts` directly.
- **Fix**: Use Node.js 22.6+ (native TypeScript type-stripping) or build/execute with `npx tsx server.ts`.

### Issue: WebSocket / HMR console errors inside preview iframes
- **Cause**: Preview sandboxes set `DISABLE_HMR="true"` cleanly, or proxy WebSockets differently.
- **Fix**: Set `DISABLE_HMR=true` if running in a non-WebSocket proxy environment (`vite.config.ts` disables Vite file watching and HMR when `DISABLE_HMR === 'true'`).
