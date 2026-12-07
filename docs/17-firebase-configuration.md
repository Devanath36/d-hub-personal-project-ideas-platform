# 17 – Firebase Configuration

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. Client Initialization (`src/firebase.ts`)](#2-client-initialization-srcfirebase-ts)
- [3. Named Firestore Database Configuration](#3-named-firestore-database-configuration)
- [4. Authorized Domains Setup](#4-authorized-domains-setup)
- [5. Deploying Firestore & Storage Rules](#5-deploying-firestore--storage-rules)
- [6. Security Rules Linting (`eslint.config.mjs`)](#6-security-rules-linting-eslintconfigmjs)
- [7. Optional Firebase Cloud Messaging (FCM)](#7-optional-firebase-cloud-messaging-fcm)

---

## 1. Overview

D Hub integrates four Firebase services:
1. **Firebase Authentication** (Email/Password, Google Sign-In, email verification, password reset)
2. **Cloud Firestore** (primary domain database + fallback chunked file storage)
3. **Firebase Cloud Storage** (primary attachment upload target)
4. **Firebase Cloud Messaging (FCM)** (optional Web Push registration)

Project connection parameters live in `/firebase-applet-config.json`. Never commit private service account JSON credentials to the repository.

---

## 2. Client Initialization (`src/firebase.ts`)

`src/firebase.ts` initializes Firebase modular v13 SDK instances from `firebase-applet-config.json`:

```ts
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
```

Notice also:
- `testConnection()` runs `getDocFromServer(doc(db, 'test', 'connection'))` once on startup to verify network connectivity cleanly (logging offline warnings if unreachable).
- `handleFirestoreError()` serializes structured `FirestoreErrorInfo` (`error`, `operationType`, `path`, `authInfo`) for rapid debugging.

---

## 3. Named Firestore Database Configuration

Unlike default Firebase setups that bind to `(default)`, D Hub uses a **named Firestore database** configured via `firestoreDatabaseId` in `firebase-applet-config.json` (passed as the second argument to `getFirestore(app, firebaseConfig.firestoreDatabaseId)`).

When querying or deploying via Firebase CLI, always target that named database ID rather than `(default)`.

---

## 4. Authorized Domains Setup

Firebase Authentication blocks Google Sign-In popups and email action links from unrecognized domains with `auth/unauthorized-domain`.

To authorize a new domain or Cloud Run URL:
1. Open **Firebase Console → Authentication → Settings → Authorized domains**.
2. Click **Add domain**.
3. Add your hostname (without protocol or port), for example:
   - `localhost` (development)
   - Your deployed production domain or preview `.run.app` hostname.
4. Confirm Email/Password and Google providers are enabled under **Authentication → Sign-in method**.

---

## 5. Deploying Firestore & Storage Rules

Declarative rules are maintained in `/firestore.rules` and `/storage.rules`:
- **`firestore.rules`**: 673 lines implementing strict default-deny, verified-email enforcement, `ownerId` immutability, server timestamp checks (`request.time`), regex ID validation (`^[a-zA-Z0-9_-]+$`), array/string bounds matching `LIMITS`, atomic idea-conversion cross-checks, and `isPrimaryAdmin()` workspace settings access.
- **`storage.rules`**: 29 lines restricting reads, writes (`<= 10 MB`), and deletes strictly to `/users/{userId}/{projects|ideas}/{parentId}/{fileName}` where `request.auth.uid == userId` and `email_verified == true`.

If deploying via Firebase CLI:
```bash
firebase deploy --only firestore:rules,storage
```

---

## 6. Security Rules Linting (`eslint.config.mjs`)

The repository includes `@firebase/eslint-plugin-security-rules` configured in `/eslint.config.mjs`. Run rules verification locally before pushing rule changes:

```bash
npx eslint firestore.rules
```

---

## 7. Optional Firebase Cloud Messaging (FCM)

1. In Firebase Console (**Project Settings → Cloud Messaging → Web Push certificates**), generate a Web Push key pair.
2. Set `VITE_FIREBASE_VAPID_KEY` in `.env`.
3. D Hub registers `/public/firebase-messaging-sw.js` under `/firebase-cloud-messaging-push-scope` so FCM notifications coexist cleanly with the main Workbox PWA Service Worker.
