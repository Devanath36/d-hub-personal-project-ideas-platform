# 07 – Database Schema and Relationships

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. Entity-Relationship Diagram](#2-entity-relationship-diagram)
- [3. Active Core Collections](#3-active-core-collections)
  - [3.1 `projects/{projectId}`](#31-projectsprojectid)
  - [3.2 `ideas/{ideaId}`](#32-ideasideaid)
  - [3.3 `attachments/{attachmentId}`](#33-attachmentsattachmentid)
  - [3.4 `fileBlobs/{blobId}` and `chunks/{chunkId}`](#34-fileblobsblobid-and-chunkschunkid)
  - [3.5 `activities/{activityId}`](#35-activitiesactivityid)
  - [3.6 `trash/{trashId}`](#36-trashtrashid)
  - [3.7 `admins/{adminId}` & `workspaceSettings/{settingId}`](#37-adminsadminid--workspacesettingssettingid)
- [4. Legacy Schema Compatibility Collections](#4-legacy-schema-compatibility-collections)
- [5. Firebase Cloud Storage Layout](#5-firebase-cloud-storage-layout)
- [6. Field Limits & Schema Constraints (`LIMITS`)](#6-field-limits--schema-constraints-limits)

---

## 1. Overview

D Hub uses **Cloud Firestore** (bound to the named database ID configured in `/firebase-applet-config.json`) as its primary database, plus **Firebase Cloud Storage** for primary attachment binary storage. All schemas are formally defined in `/firebase-blueprint.json`, mirrored in `/src/types.ts`, and strictly validated at write-time by `/firestore.rules` (using `hasAll` and `hasOnly` to reject undocumented/shadow fields).

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    AUTH_USER ||--o{ PROJECT : "owns (ownerId)"
    AUTH_USER ||--o{ IDEA : "owns (ownerId)"
    AUTH_USER ||--o{ ATTACHMENT : "owns (ownerId)"
    AUTH_USER ||--o{ FILE_BLOB : "owns (ownerId)"
    AUTH_USER ||--o{ ACTIVITY : "logs (ownerId)"
    AUTH_USER ||--o{ TRASH_ITEM : "owns (ownerId)"
    ADMIN_USER ||--o| WORKSPACE_SETTINGS : "configures"

    IDEA ||--o| PROJECT : "converts to (sourceIdeaId / convertedProjectId)"
    PROJECT ||--o{ ATTACHMENT : "has (parentType=project)"
    IDEA ||--o{ ATTACHMENT : "has (parentType=idea)"
    ATTACHMENT }o--o| FILE_BLOB : "references (when firestore_chunks)"
    FILE_BLOB ||--|{ FILE_CHUNK : "contains subcollection"
```

---

## 3. Active Core Collections

### 3.1 `projects/{projectId}`

Tracks software projects across their full lifecycle.

| Field | Type | Required | Constraints / Notes |
|---|---|---|---|
| `ownerId` | string | Yes | Firebase Auth UID (`^[a-zA-Z0-9_-]+$`, `1..128`), immutable |
| `title` | string | Yes | `1..140` chars |
| `description` | string | Yes | `1..5000` chars |
| `problemStatement` | string | Yes | `1..3000` chars |
| `status` | enum | Yes | `completed \| in_progress \| upcoming \| archived \| dropped` |
| `githubUrl` | string | Yes | Max `500` chars (empty string if omitted) |
| `deploymentUrl` | string | Yes | Max `500` chars |
| `driveUrl` | string | Yes | Max `500` chars |
| `technologies` | string[] | Yes | Max `25` items, each `1..50` chars |
| `notes` | string | Yes | Markdown string, max `8000` chars |
| `workingFlow` | string | Yes | Max `5000` chars |
| `implementationMethodology` | string | Yes | Max `5000` chars |
| `referenceUrls` | string[] | Yes | Max `20` URLs, each `<= 500` chars |
| `sourceIdeaId` | string | Yes | Originating `ideas` ID (verified on create) or `""` |
| `startDate` | string | Optional | `""` or `YYYY-MM-DD` |
| `expectedCompletionDate` | string | Optional | `""` or `YYYY-MM-DD` |
| `actualCompletionDate` | string | Optional | `""` or `YYYY-MM-DD` |
| `priority` | enum | Optional | `high \| medium \| low` |
| `progressPercentage` | integer | Optional | `0..100` |
| `currentMilestone` | string | Optional | Max `140` chars |
| `progressDescription` | string | Optional | Max `1000` chars |
| `progressUpdatedAt` | string | Optional | ISO date/timestamp string, max `40` chars |
| `createdAt` | timestamp | Yes | Must equal `request.time` on create; immutable |
| `updatedAt` | timestamp | Yes | Must equal `request.time` on create/update |

### 3.2 `ideas/{ideaId}`

Stores pre-project software concepts before conversion.

- **Required fields**: `ownerId`, `title` (`1..140`), `description` (`1..5000`), `problemStatement` (`1..3000`), `workingFlow` (`<=5000`), `implementationMethodology` (`<=5000`), `technologiesRequired` (`<=25`), `referenceUrls` (`<=20`), `notes` (`<=8000`), `isConverted` (`boolean`), `convertedProjectId` (`string`), `createdAt`, `updatedAt`.
- **Conversion integrity**: Converting an idea enforces atomic `existsAfter` + `getAfter` checks in `firestore.rules` confirming the target `projects/{convertedProjectId}` exists and belongs to `request.auth.uid`.

### 3.3 `attachments/{attachmentId}`

Immutable metadata records (`allow update: if false`) binding a file to either a `project` or an `idea`.

- **Required fields**: `ownerId`, `parentType` (`project | idea`), `parentId`, `storageBackend` (`firebase_storage | firestore_chunks`), `storagePath`, `downloadUrl`, `blobId`, `fileKey`, `fileName` (`1..255`), `mimeType` (`1..150`), `fileSize` (`1..10485760` in rules, `4 MB` UI cap), `chunkCount` (`0..10`), `createdAt`.
- **Referential integrity**: Rules verify the parent document (`projects/{parentId}` or `ideas/{parentId}`) exists after transaction commit (`existsAfter`) and when `storageBackend == 'firestore_chunks'`, verify the parent `fileBlobs/{blobId}` belongs to the caller.

### 3.4 `fileBlobs/{blobId}` and `chunks/{chunkId}`

Fallback persistent binary store when Cloud Storage is unavailable.
- **`fileBlobs/{blobId}`**: `ownerId`, `fileName`, `mimeType`, `fileSize` (`1..4194304`), `chunkCount` (`1..10`), `createdAt`. Immutable (`allow update: if false`).
- **`fileBlobs/{blobId}/chunks/{chunkId}`**: `ownerId`, `index` (`0..9`), `data` (base64 string `1..750000` chars). Master gate verifies parent `fileBlobs/{blobId}` exists and matches `request.auth.uid`.

### 3.5 `activities/{activityId}`

Append-only chronological audit trail (`allow update: if false; allow delete: if false`).
- **Required fields**: `ownerId`, `activityType` (17 enum values covering create/update/status/progress/priority/deadline/idea/trash/backup events), `title` (`1..160`), `description` (`1..500`), `entityType` (`project | idea`), `entityId`, `entityName` (`1..140`), `previousValue` (`<=160`), `newValue` (`<=160`), `createdAt`.

### 3.6 `trash/{trashId}`

Soft-delete recycle bin (`allow update: if false`).
- **Required fields**: `ownerId`, `recordType` (`project | idea | note | bookmark`), `originalId`, `recordName` (`1..140`), `payload` (map `<= 35` keys preserving restored fields), `deletedAt`.

### 3.7 `admins/{adminId}` & `workspaceSettings/{settingId}`

- **`admins/{adminId}`**: Read-only admin marker (`email`, `role: 'admin'`, `createdAt`). Client writes disabled (`allow create, update, delete: if false`).
- **`workspaceSettings/{settingId}`**: Primary admin workspace document (ID `primary` used by `workspaceSettingsService.ts`): `ownerId`, `workspaceName` (`1..80`), `defaultLandingSection` (`dashboard | projects_all | ideas | kanban | assistant`), `allowDemoAccess` (`boolean`), `updatedAt`.

---

## 4. Legacy Schema Compatibility Collections

The following collections remain defined in `firebase-blueprint.json` and protected by `firestore.rules`, and are supported by `backupService.ts`, `trashService.ts`, and `exportUtils.ts` for restoring older backups/trash entries, **though they do not have active creation/navigation screens in the current UI**:

- **`technologies/{techId}`**: `ownerId`, `name` (`1..50`), `category` (7 enum categories), `createdAt`, `updatedAt`.
- **`personalNotes/{noteId}`**: `ownerId`, `title`, `content` (`1..15000`), `category` (`1..60`), `relatedProjectId`, `tags` (`<=20`), `pinned` (`boolean`), `createdAt`, `updatedAt`.
- **`bookmarks/{bookmarkId}`**: `ownerId`, `title`, `url` (`^https?://.+$`, `<=1000`), `description` (`<=1000`), `category` (7 enum categories), `tags` (`<=20`), `relatedProjectId`, `relatedIdeaId`, `createdAt`, `updatedAt`.

---

## 5. Firebase Cloud Storage Layout

Defined in `storage.rules`:

```text
/users/{userId}/{parentFolder}/{parentId}/{fileName}
```

- `{parentFolder}` must be `'projects'` or `'ideas'`.
- `userId` must equal `request.auth.uid` with `email_verified == true`.
- Upload size limit in Storage rules: `> 0` bytes and `<= 10 MB` (client UI enforces `LIMITS.MAX_FILE_BYTES = 4 MB` so Storage and Firestore chunk fallback stay consistent).

---

## 6. Field Limits & Schema Constraints (`LIMITS`)

Defined in `src/types.ts` and synchronized with `firestore.rules`:

| Constant | Value | Purpose |
|---|---|---|
| `TITLE_MAX` | `140` | Max project/idea title length |
| `DESCRIPTION_MAX` | `5000` | Max project/idea description |
| `PROBLEM_MAX` | `3000` | Max problem statement |
| `FLOW_MAX` | `5000` | Max working flow |
| `METHODOLOGY_MAX` | `5000` | Max implementation methodology |
| `NOTES_MAX` | `8000` | Max Markdown notes on projects/ideas |
| `URL_MAX` | `500` | Max URL length for repo/deploy/drive/refs |
| `TECH_MAX_ITEMS` / `TECH_ITEM_MAX` | `25` / `50` | Tech tag array bounds |
| `REF_URL_MAX_ITEMS` | `20` | Reference URLs array bound |
| `MAX_FILE_BYTES` | `4 MB` (`4,194,304`) | Attachment size limit |
| `CHUNK_RAW_BYTES` | `500 KB` (`512,000`) | Raw slice per Firestore chunk (~667 KB base64) |
| `MAX_CHUNKS` | `10` | Maximum chunks per `FileBlob` |
