# 22 – Security Guidelines

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Security Architecture Summary](#1-security-architecture-summary)
- [2. Secret Management & Zero Client Credential Exposure](#2-secret-management--zero-client-credential-exposure)
- [3. Server-Side JWT & Role Verification](#3-server-side-jwt--role-verification)
- [4. Cloud Firestore & Storage Rules Enforcement](#4-cloud-firestore--storage-rules-enforcement)
- [5. Input Validation, XSS Prevention & CSV Hardening](#5-input-validation-xss-prevention--csv-hardening)
- [6. Privacy & Documentation Rules](#6-privacy--documentation-rules)

---

## 1. Security Architecture Summary

D Hub implements defense-in-depth across three boundaries defined in `/security_spec.md`:
1. **Transport & API Boundary (`server.ts`)**: Cryptographic RS256 Firebase ID token verification and server-side Gemini key isolation.
2. **Database & File Boundary (`firestore.rules`, `storage.rules`)**: Declarative default-deny rules enforcing verified email, strict `ownerId` isolation, schema whitelisting, and parent referential integrity.
3. **Client UI Boundary (`src/utils/validation.ts`, `RichNotesEditor.tsx`, `exportUtils.ts`)**: Protocol sanitization, size/length caps, and spreadsheet formula neutralization.

---

## 2. Secret Management & Zero Client Credential Exposure

- **Server-Only Secrets**: `GEMINI_API_KEY`, `DHUB_PRIMARY_EMAIL`, `DHUB_DEMO_EMAIL`, and `DHUB_USER_ID_MAP` remain strictly inside `process.env` in `server.ts`. Never prefix secrets with `VITE_` or read them in `src/`.
- **Identifier Privacy**: `POST /api/auth/resolve-identifier` intentionally omits email addresses from unauthenticated responses so public attackers cannot enumerate admin emails from `Devanath2026`.
- **No Passwords in Repo**: Passwords are never stored in environment files, source code, or JSON configs; Firebase Identity Toolkit and Firebase Auth handle all password verification.

---

## 3. Server-Side JWT & Role Verification

`verifyFirebaseIdToken()` in `server.ts`:
- Fetches Google's official X.509 certificates (`GOOGLE_CERTS_URL`) with dynamic `Cache-Control: max-age` caching.
- Rejects any non-`RS256` token or missing `kid`.
- Verifies cryptographic signature with `crypto.createVerify('RSA-SHA256')`.
- Validates `exp > now`, `iat <= now + 300`, `aud === FIREBASE_PROJECT_ID`, `iss === https://securetoken.google.com/${FIREBASE_PROJECT_ID}`, non-empty `sub`, and `email_verified === true`.
- Attaches computed `AccountPermissions` (`admin`, `demo`, `member`) to `req.firebaseUser`. Admin-only routes also enforce `requirePrimaryAdmin`.

---

## 4. Cloud Firestore & Storage Rules Enforcement

- **Default Deny**: Top-level `match /{document=**} { allow read, write: if false; }` in both `firestore.rules` and `storage.rules`.
- **Schema Whitelists**: Every collection uses `keys().hasAll(...) && keys().hasOnly(...)` on write and `affectedKeys().hasOnly(...)` on update, blocking extra/injected properties.
- **Immutable Audit & Blobs**: `activities`, `attachments`, `fileBlobs`, `chunks`, and `trash` disable updates (`allow update: if false`); `activities` also disables deletes (`allow delete: if false`).
- **Storage Rule Scoping**: Storage allows reads/writes/deletes strictly inside `/users/{request.auth.uid}/{projects|ideas}/{parentId}/{fileName}` (`<= 10 MB`, `email_verified == true`).

---

## 5. Input Validation, XSS Prevention & CSV Hardening

- **Safe URL Validation**: `sanitizeUrlInput()` and `validateOptionalHttpUrl()` in `src/utils/validation.ts` plus link parsing in `RichNotesEditor.tsx` permit **only `http:` and `https:` protocols**, blocking `javascript:`, `data:`, and `vbscript:` URI injection.
- **React Safe Bindings**: UI components render user content via React JSX bindings without `dangerouslySetInnerHTML`.
- **CSV Formula Neutralization**: `exportUtils.ts` (`neutralizeSpreadsheetCell`) escapes leading `=`, `+`, `-`, `@`, `\t`, and `\r` characters so malicious project/idea text cannot execute formulas when opened in Excel or Sheets.
- **Attachment Safety**: Enforces `LIMITS.MAX_FILE_BYTES` (`4 MB`) and allowlisted extensions (`ACCEPTED_FILE_EXTENSIONS`).

---

## 6. Privacy & Documentation Rules

- Never paste API keys, Bearer tokens, OOB codes, `.env` contents, or private email credentials into issues, commit messages, or documentation.
- Run `npx eslint firestore.rules` whenever editing `/firestore.rules`.
