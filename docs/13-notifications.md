# 13 – Notifications

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. Notification Preferences & Persistence](#2-notification-preferences--persistence)
- [3. Deadline Alerts & Daily Summary Digest](#3-deadline-alerts--daily-summary-digest)
- [4. Firebase Cloud Messaging & Service Worker Isolation](#4-firebase-cloud-messaging--service-worker-isolation)
- [5. Notification Center Modal (`NotificationCenterModal`)](#5-notification-center-modal-notificationcentermodal)

---

## 1. Overview

D Hub provides both **in-app deadline/activity alerts** (`NotificationCenterModal.tsx`) and **browser push / local notifications** (`src/services/notificationService.ts` + `/public/firebase-messaging-sw.js`) without requiring external cron servers for personal reminders.

---

## 2. Notification Preferences & Persistence

Stored per user UID in `localStorage` under `devtrack_notification_settings_{uid}` (`NotificationSettings`):

| Setting | Type | Default | Description |
|---|---|---|---|
| `browserNotificationsEnabled` | `boolean` | `false` | Opt-in browser/FCM push alerts |
| `deadlineRemindersEnabled` | `boolean` | `true` | Enable upcoming/overdue project deadline alerts |
| `deadlineWindowDays` | `0 \| 3 \| 7` | `3` | Look-ahead window (`0` = today/overdue only, `3` days, `7` days) |
| `dailySummaryEnabled` | `boolean` | `true` | Daily workspace activity & active project digest |
| `fcmToken` | `string \| null` | `null` | Cached FCM registration token (when VAPID configured) |
| `lastFcmSyncedAt` | `string \| null` | `null` | ISO timestamp of last FCM sync |

---

## 3. Deadline Alerts & Daily Summary Digest

Computed deterministically from live `projects` and `activities`:

- **`computeDeadlineAlerts(projects, windowDays)`**: Scans active projects (excluding `completed` and `dropped`) with `expectedCompletionDate` and classifies alerts as `overdue` (`daysUntil < 0`), `due_today` (`0`), or `due_soon` (`1..windowDays`).
- **`computeDailySummaryDigest(projects, activities)`**: Summarizes activities logged today (`todayActionsCount`), projects due within 3 days, overdue projects, and currently `in_progress` projects.
- **`evaluateAndDispatchScheduledNotifications()`**: Prevents duplicate browser popups by tracking dispatch flags per date in `localStorage` (`devtrack_notification_dispatches_{uid}`), sending at most one deadline reminder notification and one daily digest per calendar day when browser permission is `'granted'`.

---

## 4. Firebase Cloud Messaging & Service Worker Isolation

To avoid colliding with the main Workbox PWA Service Worker registered at scope `/`:

- `ensureMessagingServiceWorker()` registers `/public/firebase-messaging-sw.js` at the isolated scope:
  ```text
  /firebase-cloud-messaging-push-scope
  ```
- When `VITE_FIREBASE_VAPID_KEY` is provided and `isSupported()` (`firebase/messaging`) returns true, `initializeFcmSession()` obtains an FCM token via `getToken()` and attaches a foreground `onMessage()` listener.
- Clicking a background notification handled by `firebase-messaging-sw.js` focuses an existing D Hub window (or opens `/`) and posts `{ type: 'DEVTRACK_NOTIFICATION_CLICK', data }` so `App.tsx` can highlight or navigate directly to the referenced project.

---

## 5. Notification Center Modal (`NotificationCenterModal.tsx`)

Accessible from both the mobile and desktop top headers:
- Displays live unread badge counts in the header bell icon.
- Shows grouped **Deadline Alerts** (clicking navigates directly to the project) and **Daily Workspace Digest**.
- Lets users toggle reminder preferences, select `0 / 3 / 7` day deadline windows, request browser Notification permission, and trigger a live **Send Test Notification** check (`showLocalNotification`).
