# 06 – Authentication and Authorization

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Authentication Architecture](#1-authentication-architecture)
- [2. Supported Sign-In Methods](#2-supported-sign-in-methods)
- [3. Server-Verified Two-Step Identifier & Password Flow](#3-server-verified-two-step-identifier--password-flow)
- [4. Email Verification & Workspace Gates](#4-email-verification--workspace-gates)
- [5. Role-Based Access Control (RBAC)](#5-role-based-access-control-rbac)
- [6. Persistence & Session Health Monitoring](#6-persistence--session-health-monitoring)
- [7. Password Reset Rules](#7-password-reset-rules)
- [8. Multi-Factor Authentication (Prepared / Disabled)](#8-multi-factor-authentication-prepared--disabled)

---

## 1. Authentication Architecture

D Hub combines **Firebase Authentication** on the client with **server-side RS256 ID token verification** and **User ID handle mapping** in `server.ts`.

```mermaid
sequenceDiagram
    actor User
    participant UI as LoginScreen / App.tsx
    participant API as Express server.ts
    participant FB as Firebase Auth & Identity Toolkit
    participant Rules as Firestore / Storage Rules

    User->>UI: Enter User ID ("Devanath2026" / "deva@demoacc") or Email + Password
    UI->>API: POST /api/auth/verify-credentials
    API->>API: resolveLoginUsernameOrEmail()
    API->>FB: Identity Toolkit accounts:signInWithPassword
    FB-->>API: Validated credential
    API-->>UI: { verified: true, email, role }
    UI->>FB: applyAuthPersistence(rememberMe) + signInWithEmailAndPassword()
    FB-->>UI: Firebase User + JWT ID Token
    UI->>API: GET /api/auth/session (Authorization: Bearer <ID_TOKEN>)
    API->>API: Verify RS256 JWT (kid, exp, aud, iss, email_verified)
    API-->>UI: { uid, email, role, permissions, features }
    alt !user.emailVerified
        UI->>User: Render VerifyEmailScreen
    else Verified
        UI->>Rules: Subscribe Firestore collections where ownerId == uid
    end
```

---

## 2. Supported Sign-In Methods

Implemented in `src/services/authService.ts` and `src/components/LoginScreen.tsx`:

1. **Primary Admin User ID (`Devanath2026`) + Password**: Resolved server-side to `DHUB_PRIMARY_EMAIL`.
2. **Backup Demo User ID (`deva@demoacc`) + Password**: Optional isolated demo account resolved server-side to `DHUB_DEMO_EMAIL` (UI checks `GET /api/auth/demo-status` to determine whether demo access is configured).
3. **Standard Email Address + Password**: Direct email login verified through the same server pre-check and Firebase client SDK flow.
4. **Google Sign-In (`GoogleAuthProvider`)**: Uses `signInWithPopup(auth, googleProvider)` (`prompt: 'select_account'`). Remember-Me persistence is applied before launching the popup.

> **Authorized Domains Requirement**: Both Google Sign-In popups and Firebase Auth actions require the hosting domain (such as `localhost` or Cloud Run `*.run.app` origins) to be whitelisted under **Firebase Console → Authentication → Settings → Authorized domains**.

---

## 3. Server-Verified Two-Step Identifier & Password Flow

To allow clean login with short User IDs without exposing primary admin emails publicly in client bundles:

1. Client validation (`validateLoginInputs`) enforces non-empty identifier (`<= 160` chars) and password length (`6..256` chars).
2. Client posts credentials to `POST /api/auth/verify-credentials`.
3. `server.ts` resolves custom User IDs (`Devanath2026`, `deva@demoacc`, or `DHUB_USER_ID_MAP`) and verifies the password server-side against Firebase Identity Toolkit (`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword`).
4. Only after verification succeeds does Express return `{ verified: true, email, role }`, allowing the browser SDK to establish the persistent `auth.currentUser` session via `signInWithEmailAndPassword`.
5. Client errors are sanitized through `mapFirebaseAuthError()` so raw Firebase SDK error strings never leak to users.

---

## 4. Email Verification & Workspace Gates

- **Client Gate (`VerifyEmailScreen.tsx`)**: If `user.emailVerified` is `false`, `App.tsx` blocks `DevTrackWorkspace` and displays `VerifyEmailScreen`, letting the user trigger `sendEmailVerification(user)` or refresh status via `user.reload()`.
- **Backend API Gate (`server.ts`)**: `verifyFirebaseIdToken()` explicitly requires `payload.email_verified === true`; unverified tokens receive HTTP `401`.
- **Database Gate (`firestore.rules` & `storage.rules`)**: `isVerifiedUser()` enforces `request.auth != null && request.auth.token.email_verified == true` on every read and write rule.

---

## 5. Role-Based Access Control (RBAC)

`server.ts` computes `AccountPermissions` on every `/api/auth/session` call:

| Permission Flag | `admin` (Primary) | `member` (Standard Verified) | `demo` (`deva@demoacc`) |
|---|---|---|---|
| `canManageProjects` | `true` | `true` | `true` (own demo UID only) |
| `canManageIdeas` | `true` | `true` | `true` (own demo UID only) |
| `canManageWorkflowBoard` | `true` | `true` | `true` |
| `canUseAssistant` | `true` | `true` | `true` |
| `canManageAppSettings` | **`true`** | `false` | `false` |
| `canManageAccountSettings` | `true` | `true` | **`false`** |

Key enforcement details:
- **Strict Ownership Isolation**: Regardless of role, every account only reads/writes Firestore documents where `ownerId == request.auth.uid`. The Demo account cannot view or mutate Primary Admin projects, ideas, or attachments (`security_spec.md` rules #13–14).
- **Primary Admin Only Routes & Collections**: `/api/admin/workspace-status` uses `requirePrimaryAdmin`. Firestore `/workspaceSettings/{settingId}` allows `get`, `create`, `update` only when `isPrimaryAdmin()` evaluates true.
- **Fallback Safety**: If `/api/auth/session` encounters a non-auth outage, `App.tsx` applies `getRestrictedDefaultPermissions()` (`role: 'member'`, `isAdmin: false`, `canManageAppSettings: false`), failing closed rather than elevating privileges.

---

## 6. Persistence & Session Health Monitoring

- **Remember Me Toggle**: `loadRememberMePreference()` defaults to `true` (`dhub_remember_me` in `localStorage`).
  - `true` -> `browserLocalPersistence` (persists across browser restarts).
  - `false` -> `browserSessionPersistence` (clears when tab/session closes).
- **Focus Health Check**: Inside `DevTrackWorkspace`, `window` focus triggers `checkActiveSessionHealth(user)` -> `user.getIdToken(true)` + `GET /api/auth/session`. If Express returns `401`, `SessionExpiredOrRevokedError` triggers an automatic `signOutCurrentUser()`.

---

## 7. Password Reset Rules

- Triggered from `LoginScreen` ("Forgot Password?") or `SettingsProfileView` (Security tab).
- `POST /api/auth/request-password-reset` sends a `PASSWORD_RESET` OOB email via Firebase Identity Toolkit for Primary Admin or standard email accounts.
- **Demo Account Protection**: Requests targeting `deva@demoacc` or the configured `DHUB_DEMO_EMAIL` are intentionally blocked with HTTP `403` because the secondary Demo account is administrator-managed.

---

## 8. Multi-Factor Authentication (Prepared / Disabled)

D Hub contains full client/server scaffolding for Firebase Phone SMS MFA:
- `server.ts`: `const SMS_MFA_ENABLED = false;` returned in `/api/health` and `/api/auth/session` (`features.smsMfaEnabled`).
- `src/services/mfaService.ts`: Implements `extractMfaResolver`, `extractMfaChallengeHints`, `createInvisibleRecaptcha`, `sendMfaChallengeOtp`, `completeMfaChallengeLogin`, `sendMfaEnrollmentOtp`, `completeMfaEnrollment`, and `unenrollMfaFactor`.
- `LoginScreen.tsx` & `SettingsProfileView.tsx`: Conditionally hide MFA UI unless `smsMfaEnabled` is enabled.

**Status**: Currently disabled by design (`SMS_MFA_ENABLED = false`) and not active in production flows.
