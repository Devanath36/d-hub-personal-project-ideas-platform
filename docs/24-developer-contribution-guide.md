# 24 – Developer Contribution Guide

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Development Workflow](#1-development-workflow)
- [2. Coding Standards & Conventions](#2-coding-standards--conventions)
- [3. Adding or Modifying Features Safely](#3-adding-or-modifying-features-safely)
  - [3.1 Schema & Security Rules Sync](#31-schema--security-rules-sync)
  - [3.2 Theme & Branding Rules](#32-theme--branding-rules)
  - [3.3 Backend API Additions](#33-backend-api-additions)
- [4. Documentation Maintenance Rule](#4-documentation-maintenance-rule)
- [5. Pre-Commit Verification Checklist](#5-pre-commit-verification-checklist)

---

## 1. Development Workflow

1. Run `npm install` and configure `.env` from `.env.example`.
2. Launch local development with `npm run dev` (`http://localhost:3000`).
3. Make focused, modular TypeScript changes without altering unrelated views or authentication gates.
4. Keep `src/types.ts`, `firebase-blueprint.json`, and `firestore.rules` synchronized whenever modifying persisted record structures.

---

## 2. Coding Standards & Conventions

- **TypeScript Strictness**: Write typed functional React components (`React.FC<Props>`), avoid `any`, and keep `npm run lint` (`tsc --noEmit`) at zero errors.
- **Tailwind CSS v4 Only**: Use Tailwind utility classes imported via `@import "tailwindcss";` in `src/index.css`. Avoid ad-hoc external CSS files or hardcoded inline styles unless strictly dynamic (e.g., calculated progress bar widths).
- **Modular Service Layer**: Keep Firestore queries, Storage uploads, and Express `fetch` calls inside `src/services/*` rather than embedding raw Firebase SDK calls inside UI views.
- **Friendly Error Messages**: Wrap user-facing failures with `getFriendlyErrorMessage()` (`src/utils/validation.ts`) or `mapFirebaseAuthError()` (`src/services/authService.ts`) instead of raw exception objects.
- **No Browser Native Popups**: Never use `window.alert()`, `window.confirm()`, or `window.prompt()` (blocked cleanly in iFrames/PWAs); use `ConfirmDialog.tsx` and toast notifications instead.

---

## 3. Adding or Modifying Features Safely

### 3.1 Schema & Security Rules Sync

Because `firestore.rules` uses `keys().hasAll(...)` and `keys().hasOnly(...)` on every collection, adding a new property to a Project, Idea, Attachment, or WorkspaceSettings record requires updating **all four layers**:
1. `src/types.ts` (TypeScript interface + `LIMITS`)
2. `firebase-blueprint.json` (JSON schema specification)
3. `firestore.rules` (validator helper + allowed `affectedKeys()`)
4. Relevant `src/services/*` mapper and `backupService.ts`

### 3.2 Theme & Branding Rules

- Preserve D Hub's **original light theme** (`bg-slate-50`, light cards, indigo/blue/emerald/rose accents) across `WelcomeScreen`, `LoginScreen`, `VerifyEmailScreen`, and `DevTrackWorkspace`.
- Preserve `FooterCopyright` layout (`Team D Hub`, `DNX` in green, `Devanath Next Level Experience`, `Innovation • Technology • Development`, divider, `© 2027 All Rights Reserved.`) on auth screens and dashboards.
- Use `DHubLogo` and existing `/public/` icons rather than generating conflicting emblems.

### 3.3 Backend API Additions

- Keep Express middleware clean in `server.ts`—never mount Express routes inside `vite.config.ts`.
- Protect all user/AI endpoints with `requireFirebaseAuth` (and `requirePrimaryAdmin` for admin operations).
- Never expose server-side secrets in JSON responses or client environment variables.

---

## 4. Documentation Maintenance Rule

Whenever you add a file, route, collection, or environment variable, update the corresponding document in `/docs/` and cross-check `/docs/README.md` and `/README.md` so repository documentation never drifts from the codebase.

---

## 5. Pre-Commit Verification Checklist

```bash
npm run lint
npx eslint firestore.rules
npm run build
```

Verify zero TypeScript errors, zero Firebase rule lint warnings, clean production Vite + PWA generation, and no committed `.env` or credential files (`git status`).
