# 20 – Deployment Procedures

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Pre-Deployment Checklist](#1-pre-deployment-checklist)
- [2. Building Production Files](#2-building-production-files)
- [3. Production Runtime Configuration](#3-production-runtime-configuration)
- [4. Firebase Console Configuration](#4-firebase-console-configuration)
- [5. Verifying the Deployed Application](#5-verifying-the-deployed-application)

---

## 1. Pre-Deployment Checklist

Before shipping to production (Cloud Run, container host, or Node.js PaaS):
1. Verify `npm run lint` (`tsc --noEmit`) passes with zero errors.
2. Verify `npx eslint firestore.rules` reports zero security rule warnings.
3. Confirm `/firebase-applet-config.json` contains the target Firebase project and `firestoreDatabaseId`.
4. Ensure all production secrets (`GEMINI_API_KEY`, `DHUB_PRIMARY_EMAIL`, `DHUB_DEMO_EMAIL` if used) are configured in your hosting provider's secret manager—never hardcoded in source control.

---

## 2. Building Production Files

Run the Vite production build:

```bash
npm run build
```

What `vite build` produces in `/dist`:
- Minified React/Tailwind/Firebase JS and CSS bundles under `dist/assets/`.
- `dist/index.html` with Open Graph, Twitter Card (`og-cover.png`), and icon tags.
- `dist/manifest.webmanifest` (`D Hub` / `DHUB`).
- `dist/sw.js` and Workbox runtime scripts.
- Static copies of `/public/*` assets and any `/src/assets/*` directory (`copy-unbundled-src-assets` Vite plugin).

---

## 3. Production Runtime Configuration

`package.json` defines the production entry command:

```bash
npm start
# Executes: NODE_ENV=production node server.ts
```

> **Node.js Version Note**: Running `node server.ts` natively without compilation requires Node.js v22.6+ type-stripping support (or a runtime like `tsx` if targeting older Node 20 environments). Always verify your container base image's Node version matches `package.json`'s `"start"` script.

When `NODE_ENV=production`:
- `server.ts` does **not** load Vite dev middleware.
- Express serves `/dist` via `express.static` and falls back unknown non-API GET routes to `dist/index.html`.
- Express listens on `process.env.PORT || 3000` bound to `0.0.0.0`.
- HTTPS termination should be handled at the ingress/load balancer (e.g., Cloud Run automatically provides TLS/HTTPS, which is required for PWA Service Workers, Google Sign-In, and FCM).

---

## 4. Firebase Console Configuration

1. **Authorized Domains**: Add your deployed domain (e.g. `your-app.run.app`) under **Firebase Console → Authentication → Settings → Authorized domains**.
2. **Rules Deployment**: Ensure `/firestore.rules` and `/storage.rules` are published to your Firebase project and named Firestore database.
3. **Storage Bucket Provisioning**: If you prefer primary uploads in Cloud Storage rather than Firestore chunk fallback, ensure the Cloud Storage bucket configured in `storageBucket` is initialized in Firebase Console.

---

## 5. Verifying the Deployed Application

After deployment completes:
1. Hit `GET https://<your-domain>/api/health` and verify `ok: true` and `geminiConfigured: true`.
2. Open `https://<your-domain>/manifest.webmanifest` and confirm valid JSON with `192x192` and `512x512` icons.
3. Open Chrome DevTools → **Application → Manifest & Service Workers** on the live HTTPS URL to confirm zero manifest/SW errors and active **Install App** eligibility.
4. Test sign-in with Google and email/password to confirm the domain is authorized in Firebase.
5. Verify link sharing metadata (`og:image`, `twitter:image`) resolves `/og-cover.png` cleanly.
