# 18 – API Documentation (`server.ts`)

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview & Authentication Header](#1-overview--authentication-header)
- [2. System & Auth Endpoints](#2-system--auth-endpoints)
  - [2.1 `GET /api/health`](#21-get-apihealth)
  - [2.2 `GET /api/auth/demo-status`](#22-get-apiauthdemo-status)
  - [2.3 `POST /api/auth/resolve-identifier`](#23-post-apiauthresolve-identifier)
  - [2.4 `POST /api/auth/verify-credentials`](#24-post-apiauthverify-credentials)
  - [2.5 `POST /api/auth/request-password-reset`](#25-post-apiauthrequest-password-reset)
  - [2.6 `GET /api/auth/session`](#26-get-apiauthsession)
  - [2.7 `GET /api/admin/workspace-status`](#27-get-apiadminworkspace-status)
- [3. AI Assistant Studio Endpoints](#3-ai-assistant-studio-endpoints)
  - [3.1 `POST /api/assistant/chat`](#31-post-apiassistantchat)
  - [3.2 `POST /api/assistant/chat-stream` (SSE)](#32-post-apiassistantchat-stream-sse)
  - [3.3 `POST /api/assistant/compare-projects`](#33-post-apiassistantcompare-projects)
  - [3.4 `POST /api/assistant/extract-idea`](#34-post-apiassistantextract-idea)
  - [3.5 `GET /api/assistant/animation-capabilities`](#35-get-apiassistantanimation-capabilities)
  - [3.6 `POST /api/assistant/animate`](#36-post-apiassistantanimate)
- [4. Error Response Format](#4-error-response-format)

---

## 1. Overview & Authentication Header

All backend routes are defined in `/server.ts` and mounted on the same origin under `/api/*` (`limit: '1mb'` default JSON parser, increased to `'10mb'` specifically on `/api/assistant/animate`).

Protected endpoints require `requireFirebaseAuth`:
```http
Authorization: Bearer <FIREBASE_ID_TOKEN>
```
`verifyFirebaseIdToken()` validates the token's `RS256` signature against Google's X.509 certificates, verifies `aud`, `iss`, `exp`, `iat`, `sub`, and requires `email_verified === true`.

---

## 2. System & Auth Endpoints

### 2.1 `GET /api/health`
- **Auth**: Public
- **Response (`200`)**:
  ```json
  {
    "ok": true,
    "geminiConfigured": true,
    "model": "gemini-4-hydrogen",
    "features": { "smsMfaEnabled": false }
  }
  ```

### 2.2 `GET /api/auth/demo-status`
- **Auth**: Public
- **Purpose**: Informs `LoginScreen` whether the optional Backup Demo account (`deva@demoacc`) is configured via `DHUB_DEMO_EMAIL`.
- **Response (`200`)**:
  ```json
  {
    "authProvider": "firebase",
    "demoAccounts": [
      { "role": "demo", "label": "Backup Demo Account", "username": "deva@demoacc", "configured": true }
    ],
    "unconfiguredRoles": ["seller", "customer", "operator"],
    "primaryProtected": true
  }
  ```

### 2.3 `POST /api/auth/resolve-identifier`
- **Auth**: Public
- **Request**: `{ "identifier": "Devanath2026" }` (or email / custom handle)
- **Behavior**: Confirms whether a handle resolves without exposing the mapped email address.
- **Response (`200`)**: `{ "resolved": true, "accountType": "admin", "username": "Devanath2026", "configured": true }` (returns `400`, `404`, or `503` on invalid/unconfigured handles).

### 2.4 `POST /api/auth/verify-credentials`
- **Auth**: Public
- **Request**: `{ "identifier": string, "password": string }` (`password` length `6..256`)
- **Behavior**: Resolves handle and validates password server-side via Firebase Identity Toolkit `accounts:signInWithPassword`.
- **Response (`200`)**: `{ "verified": true, "email": "<resolved-email>", "role": "admin" | "demo" | "member" }`
- **Errors**: `400` validation error, `401` invalid credentials, `429` rate limited, `503` missing server Firebase config.

### 2.5 `POST /api/auth/request-password-reset`
- **Auth**: Public
- **Request**: `{ "identifier": string }`
- **Behavior**: Triggers Firebase `PASSWORD_RESET` OOB email for eligible Primary Admin or Member accounts. Returns `403` when targeting `demo` (`deva@demoacc`).

### 2.6 `GET /api/auth/session`
- **Auth**: `requireFirebaseAuth`
- **Response (`200`)**:
  ```json
  {
    "uid": "...",
    "email": "...",
    "role": "admin",
    "permissions": {
      "role": "admin",
      "isAdmin": true,
      "isDemo": false,
      "canManageProjects": true,
      "canManageIdeas": true,
      "canManageWorkflowBoard": true,
      "canUseAssistant": true,
      "canManageAppSettings": true,
      "canManageAccountSettings": true
    },
    "demoEmailConfigured": true,
    "features": { "smsMfaEnabled": false }
  }
  ```

### 2.7 `GET /api/admin/workspace-status`
- **Auth**: `requireFirebaseAuth` + `requirePrimaryAdmin` (`403` for non-admin users)
- **Response (`200`)**: Returns `{ primaryUsername, demoUsername, primaryEmail, demoConfigured, firebaseProjectId, verifiedAdminUid }`.

---

## 3. AI Assistant Studio Endpoints

### 3.1 `POST /api/assistant/chat`
- **Auth**: `requireFirebaseAuth`
- **Request**: `{ "message": string (<=4000), "history": ChatHistoryTurn[] (last 14 turns, <=6000 each), "contextSummary": string (<=18000) }`
- **Model**: `gemini-4-hydrogen` (`ThinkingLevel.LOW`)
- **Response (`200`)**: `{ "reply": string }`

### 3.2 `POST /api/assistant/chat-stream` (SSE)
- **Auth**: `requireFirebaseAuth`
- **Request**: Same body as `/api/assistant/chat`.
- **Headers**: `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`.
- **Stream Events**:
  - Incremental chunks: `data: {"delta":"..."}\n\n`
  - Completion: `data: {"done":true}\n\n`
  - Error: `data: {"error":"..."}\n\n`

### 3.3 `POST /api/assistant/compare-projects`
- **Auth**: `requireFirebaseAuth`
- **Request**: `{ "projectCount": number (>=2), "projectsContext": string (<=24000), "message": string (<=4000), "history": ChatHistoryTurn[] (last 12) }`
- **Model**: `gemini-4-hydrogen` (`ThinkingLevel.MEDIUM`)
- **Response (`200`)**: `{ "reply": string }`

### 3.4 `POST /api/assistant/extract-idea`
- **Auth**: `requireFirebaseAuth`
- **Request**: `{ "history": ChatHistoryTurn[] (last 16), "targetMessageText": string (<=8000) }`
- **Behavior**: Calls `gemini-4-hydrogen` with structured `responseSchema` (`application/json`) and sanitizes lengths matching `LIMITS`.
- **Response (`200`)**: `{ "draft": IdeaDraft }` (`title`, `description`, `problemStatement`, `workingFlow`, `implementationMethodology`, `technologiesRequired`, `isComplete`, `missingDetails`).

### 3.5 `GET /api/assistant/animation-capabilities`
- **Auth**: `requireFirebaseAuth`
- **Response (`200`)**:
  ```json
  {
    "configured": true,
    "model": "gemini-omni-1.2-flash",
    "supportsTextToAnimation": true,
    "supportsImageToAnimation": true,
    "requiresPaidApiKey": true,
    "supportedAspectRatios": ["16:9", "9:16"],
    "supportedDurations": ["4s", "6s", "8s", "10s"],
    "supportedResolutions": ["360p", "720p"]
  }
  ```

### 3.6 `POST /api/assistant/animate`
- **Auth**: `requireFirebaseAuth` (10 MB JSON body limit)
- **Request**: `{ "mode": "text" | "image", "prompt": string (<=2000), "imageBase64"?: string, "imageMimeType"?: "image/png"|"image/jpeg"|"image/jpg"|"image/webp", "aspectRatio": "16:9"|"9:16", "duration": "4s"|"6s"|"8s"|"10s", "resolution": "360p"|"720p" }`
- **Model**: `gemini-omni-1.2-flash` (`ai.interactions.create`, `timeout: 300000`)
- **Response (`200`)**: `{ "videoDataUrl"?: string, "videoUri"?: string, "mimeType": string, "model": "gemini-omni-1.2-flash", "interactionId": string }`

---

## 4. Error Response Format

All non-streaming error responses follow a uniform JSON structure:
```json
{
  "error": "Human-readable guidance message"
}
```
Common status codes: `400` (validation), `401` (missing/expired/unverified token), `403` (admin-only or paid API key required), `429` (rate limit), `502`/`504` (upstream gateway/timeout), `503` (missing `GEMINI_API_KEY` or server config).
