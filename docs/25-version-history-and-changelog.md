# 25 – Version History and Changelog

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. Architectural & Feature Milestones](#2-architectural--feature-milestones)
- [3. Legacy `DevTrack` Naming Notes](#3-legacy-devtrack-naming-notes)

---

## 1. Overview

`package.json` currently carries version `"0.0.0"` (`"private": true`). This changelog documents the verified feature evolution reflected directly in the current codebase and configuration history.

---

## 2. Architectural & Feature Milestones

### Phase 1 – Core Workspace Foundation (`DevTrack` Architecture)
- Initialized React 19 + Vite + Tailwind CSS v4 + Express (`server.ts`) architecture on port `3000`.
- Configured named Cloud Firestore database (`firebase-applet-config.json`), `firebase-blueprint.json`, `firestore.rules`, `storage.rules`, and `/security_spec.md`.
- Implemented core **Projects**, **Ideas**, **Attachments** (with automatic `firebase_storage` -> `firestore_chunks` fallback), **Activities**, **Trash**, and **Backup & Restore** services.
- Added **Kanban Board**, **Project Timeline**, **Project Calendar**, **Rich Notes Editor**, pure-TypeScript binary `%PDF-1.4` export, and formula-hardened CSV export.

### Phase 2 – Role-Based Auth, Notifications & AI Assistant Studio
- Implemented server-side RS256 Firebase token verification, Primary Admin (`Devanath2026`) / Backup Demo (`deva@demoacc`) handle resolution, email verification gate (`VerifyEmailScreen`), and Primary Admin `/workspaceSettings/primary`.
- Built **AI Assistant Studio** (`AiChatPanel` SSE streaming + `SaveDevelopedIdeaModal`, `ProjectComparisonPanel` multi-project analysis, and `AnimationStudioPanel` with `gemini-omni-1.2-flash`).
- Integrated `NotificationCenterModal` and `notificationService.ts` with daily digest, deadline windows (`0`/`3`/`7` days), and isolated `/firebase-cloud-messaging-push-scope` service worker (`/public/firebase-messaging-sw.js`).
- Added SMS MFA scaffolding (`mfaService.ts`, `SMS_MFA_ENABLED = false` pending end-to-end activation).

### Phase 3 – D Hub Rebrand, Light Theme Restoration & Mobile Refinement
- Standardized **D Hub** (`DHUB`) visual identity (`DHubLogo.tsx`, **Plan. Build. Innovate.**), restored original light theme (`src/utils/theme.ts`, `index.html`, `src/index.css`), and unified centered `FooterCopyright` (`Team D Hub`, `DNX`, `Devanath Next Level Experience`, `Innovation • Technology • Development`, `© 2027 All Rights Reserved.`).
- Refined `WelcomeScreen` into a single-screen non-scrolling layout (`320px–1920px`) with compact 2×2 feature grid and non-overlapping footer.
- Improved `header.lg:hidden` mobile header spacing (`mr-3` on logo, `min-w-0 flex-1` truncation).

### Phase 4 – Complete PWA Support, Branding Assets & Technical Documentation
- Configured `vite-plugin-pwa` (`name: "D Hub"`, `short_name: "DHUB"`, `standalone`, 5 MB Workbox precache limit) paired with `PWAInstallContext`, `PWAInstallButton`, and `OfflineIndicator`.
- Added full `/public/` asset suite (`icon.svg`, `favicon.ico`, `favicon-32x32.png`, `apple-touch-icon.png`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, and `1200×630` `og-cover.png`) with Open Graph, Twitter, and JSON-LD tags in `index.html`.
- Added comprehensive technical documentation suite inside `/docs/` and updated root `/README.md`.

---

## 3. Legacy `DevTrack` Naming Notes

Because earlier milestones originated under the name **DevTrack**, several internal identifiers intentionally preserve backwards compatibility:
- `metadata.json` name (`"DevTrack – Personal Project & Ideas Hub"` — preserved untouched)
- `localStorage` keys (`devtrack_theme`, `devtrack_notification_settings_*`, `devtrack_notification_dispatches_*`)
- Service worker message event (`DEVTRACK_NOTIFICATION_CLICK`)
- Component symbol `DevTrackWorkspace` in `src/App.tsx` and PDF/backup export filenames (`DevTrack_<Title>_Project_Report.pdf`, `devtrack-backup-*.json`)
- Legacy schema collections (`technologies`, `personalNotes`, `bookmarks`) retained in `firestore.rules` and `backupService.ts` for old backup compatibility.
