# 14 – Settings and User Preferences

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. Settings Tabs (`SettingsProfileView`)](#2-settings-tabs-settingsprofileview)
  - [2.1 Profile & Workspace Administration](#21-profile--workspace-administration)
  - [2.2 Security Tab](#22-security-tab)
  - [2.3 Active Sessions & PWA Installation Tab](#23-active-sessions--pwa-installation-tab)
- [3. Theme Policy (Original Light Theme Enforcement)](#3-theme-policy-original-light-theme-enforcement)
- [4. Primary Admin Workspace Settings (`workspaceSettings/primary`)](#4-primary-admin-workspace-settings-workspacesettingsprimary)

---

## 1. Overview

`src/components/SettingsProfileView.tsx` consolidates personal profile preferences, security actions, active session inspection, Primary Admin workspace defaults, and the **Install Application** PWA card into three sub-tabs:
- `profile` (`settings_profile`)
- `security` (`settings_security`)
- `sessions` (`settings_sessions`)

For **Demo accounts** (`!permissions.canManageAccountSettings`), `profile` and `security` are disabled/hidden and only `sessions` (including PWA install/status) remains accessible.

---

## 2. Settings Tabs (`SettingsProfileView.tsx`)

### 2.1 Profile & Workspace Administration

- **Account Summary**: Shows Firebase UID, verified email badge, provider (`Password` / `Google`), display name, and resolved RBAC role (`admin`, `member`, or `demo`).
- **Update Display Name**: Calls `updateUserDisplayName(user, displayName)` (`updateProfile`) to update the user's visible name across headers.
- **Primary Admin Workspace Settings** (visible when `permissions.isAdmin && permissions.canManageAppSettings`): Loads and saves `/workspaceSettings/primary` via `workspaceSettingsService.ts`, plus fetches live verification metadata from `GET /api/admin/workspace-status`.

### 2.2 Security Tab

- **Password Reset**: For password-based accounts, allows sending a Firebase password reset email via `sendPasswordResetForSignedInUser(user)` (blocked for Demo accounts).
- **Multi-Factor Authentication Card**: Controlled by `features.smsMfaEnabled` (`false` in `server.ts` and `mfaService.ts`). While `SMS_MFA_ENABLED = false`, displays the disabled/prepared state rather than allowing phone SMS enrollment.

### 2.3 Active Sessions & PWA Installation Tab

- **Current Session Card**: Shows authentication method, `emailVerified` state, token verification health (`checkActiveSessionHealth`), and **Sign Out** button (`signOutCurrentUser`).
- **PWA Installation & Offline App Card**: Embeds `<PWAInstallButton variant="settings" />`, displaying current installation state (`Installed` vs `Install App`), Service Worker status (`active`, `updating`, `registered`), and platform guidance (Android/Desktop Chrome prompt or iOS Safari "Share → Add to Home Screen").

---

## 3. Theme Policy (Original Light Theme Enforcement)

D Hub enforces its original light theme consistently across all screens (`WelcomeScreen`, `LoginScreen`, `VerifyEmailScreen`, and `DevTrackWorkspace`):
- `index.html` removes any `.dark` class from `<html>` before initial paint and sets `colorScheme = 'light'`.
- `src/utils/theme.ts` ensures `getStoredTheme()`, `getInitialTheme()`, and `applyTheme()` always enforce `'light'` mode and strip `.dark`.

---

## 4. Primary Admin Workspace Settings (`workspaceSettings/primary`)

Managed by `src/services/workspaceSettingsService.ts` and protected by `firestore.rules` (`isPrimaryAdmin()`):

| Field | Allowed Values | Default |
|---|---|---|
| `workspaceName` | `1..80` characters | `'DevTrack'` |
| `defaultLandingSection` | `'dashboard' \| 'projects_all' \| 'ideas' \| 'kanban' \| 'assistant'` | `'dashboard'` |
| `allowDemoAccess` | `boolean` | `true` |

Sanitization trims strings and rejects unknown landing sections via `sanitizeWorkspaceSettingsInput()`.
