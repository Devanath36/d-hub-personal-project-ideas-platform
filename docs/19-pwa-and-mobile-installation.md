# 19 – PWA and Mobile Installation

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. Web App Manifest & Icons (`vite.config.ts`, `index.html`, `public/`)](#2-web-app-manifest--icons-viteconfigts-indexhtml-public)
- [3. Service Worker & Caching Strategy (Workbox)](#3-service-worker--caching-strategy-workbox)
- [4. Install Prompt Architecture (`PWAInstallContext` & `PWAInstallButton`)](#4-install-prompt-architecture-pwainstallcontext--pwainstallbutton)
- [5. Offline Experience (`OfflineIndicator`)](#5-offline-experience-offlineindicator)
- [6. Platform Installation Behavior](#6-platform-installation-behavior)

---

## 1. Overview

D Hub is configured as a standalone **Progressive Web App (PWA)** built with `vite-plugin-pwa` (`^2.0.0`). Users can install D Hub directly onto Android home screens, desktop Chrome/Edge windows, or iOS Safari home screens.

---

## 2. Web App Manifest & Icons (`vite.config.ts`, `index.html`, `public/`)

`vite.config.ts` generates the Web App Manifest (`manifest.webmanifest`) with:
- **`id`**: `/`
- **`name`**: `D Hub`
- **`short_name`**: `DHUB`
- **`display`**: `standalone`
- **`theme_color`**: `#ffffff`
- **`background_color`**: `#f8fafc`
- **`start_url` / `scope`**: `/`

Generated static branding and PWA assets in `/public/`:

| Asset | Dimensions / Purpose | Referenced In |
|---|---|---|
| `icon.svg` | Scalable vector D Hub mark | `index.html`, `vite.config.ts` |
| `favicon.ico` | Legacy browser tab icon | `index.html`, `vite.config.ts` |
| `favicon-32x32.png` | 32×32 PNG favicon & notification badge | `index.html`, `firebase-messaging-sw.js` |
| `apple-touch-icon.png` | 180×180 iOS home-screen icon | `index.html`, `vite.config.ts` |
| `pwa-192x192.png` | 192×192 Android/Chrome manifest icon (`any`) | `vite.config.ts`, `firebase-messaging-sw.js` |
| `pwa-512x512.png` | 512×512 Splash/install manifest icon (`any`) | `vite.config.ts` |
| `pwa-maskable-512x512.png` | 512×512 Adaptive maskable icon (`maskable`) | `vite.config.ts` |
| `og-cover.png` | 1200×630 Open Graph & Twitter preview card | `index.html` |

---

## 3. Service Worker & Caching Strategy (Workbox)

- **`registerType`**: `'autoUpdate'` (via `virtual:pwa-register/react` inside `PWAInstallContext.tsx`).
- **`maximumFileSizeToCacheInBytes`**: `5 * 1024 * 1024` (5 MB, accommodating full React/Firebase bundles cleanly).
- **`globPatterns`**: `['**/*.{js,css,html,ico,png,svg,woff,woff2}']`.
- **`navigateFallback`**: `'index.html'` with **`navigateFallbackDenylist`**: `[/^\/api\//]` so backend Express routes are never hijacked by offline SPA fallback.
- **Runtime Caching**: `CacheFirst` (365 days) for `https://fonts.googleapis.com/*` and `https://fonts.gstatic.com/*`.
- **`devOptions.enabled: true`**: Allows testing Service Worker registration and installability during `npm run dev` on `localhost` or HTTPS previews.

---

## 4. Install Prompt Architecture (`PWAInstallContext` & `PWAInstallButton`)

- **`PWAInstallContext.tsx`** (`src/context/PWAInstallContext.tsx`):
  - Listens for `beforeinstallprompt` (calls `preventDefault()` and stores the deferred event cleanly).
  - Listens for `appinstalled` and monitors `window.matchMedia('(display-mode: standalone)')` + `navigator.standalone` (iOS).
  - Tracks `serviceWorkerStatus` (`checking`, `registered`, `active`, `updating`, `offline_ready`, `unsupported`, `error`) and surfaces a manual update check (`checkForUpdates()`).
- **`PWAInstallButton.tsx`**:
  - Appears in `WelcomeScreen` (`variant="compact"`), top workspace navigation/mobile menu, and `SettingsProfileView` (`variant="card"`).
  - When `beforeinstallprompt` is captured, clicking triggers native `prompt()` directly.
  - On iOS Safari (no `beforeinstallprompt` support), opens guided **Share → Add to Home Screen** instructions.
  - On desktop browsers without an active prompt (e.g., already installed or criteria pending), opens clear browser install guidance.

---

## 5. Offline Experience (`OfflineIndicator`)

`OfflineIndicator` (`src/components/PWAInstallButton.tsx`) monitors `online` and `offline` window events, displaying a floating banner whenever network connectivity drops so users understand why real-time Firestore sync or AI requests may wait until reconnection.

---

## 6. Platform Installation Behavior

Install prompts require **HTTPS** (or `http://localhost` for local testing), a valid manifest, a controlling Service Worker, and valid `192×192` + `512×512` icons—all verified active in D Hub's build output.
