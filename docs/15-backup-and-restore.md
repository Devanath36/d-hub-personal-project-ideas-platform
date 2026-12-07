# 15 – Backup and Restore Functionality

[← Back to Documentation Index](./README.md)

## Table of Contents

- [1. Overview](#1-overview)
- [2. Full JSON Backup Export](#2-full-json-backup-export)
- [3. Validating & Restoring Backups (`backupService`)](#3-validating--restoring-backups-backupservice)
  - [3.1 Duplicate Handling Strategies](#31-duplicate-handling-strategies)
  - [3.2 Legacy Collection Support (`technologies`, `personalNotes`, `bookmarks`)](#32-legacy-collection-support-technologies-personalnotes-bookmarks)
- [4. CSV & PDF Data Exports (`exportUtils`)](#4-csv--pdf-data-exports-exportutils)
- [5. Spreadsheet Formula-Injection Hardening](#5-spreadsheet-formula-injection-hardening)

---

## 1. Overview

D Hub supports full workspace data portability via `src/components/BackupRestoreView.tsx`, `src/services/backupService.ts`, and `src/utils/exportUtils.ts`. Users can download complete JSON snapshots of their workspace, export filtered CSV spreadsheets or A4 PDF project reports, and restore JSON backups with configurable duplicate-conflict resolution.

---

## 2. Full JSON Backup Export

`exportWorkspaceBackupJson()` produces a structured JSON file (`devtrack-backup-YYYY-MM-DD.json`) containing:
- Backup schema metadata (`version`, `exportedAt`, record counts).
- All user-owned `projects` and `ideas`.
- Optional legacy collection arrays (`technologies`, `personalNotes`, `bookmarks`) if present.
- `attachmentMetadata` summaries for reference (actual file binaries inside `fileBlobs` / Cloud Storage are not embedded inside JSON backups to avoid multi-megabyte JSON browser memory spikes).

---

## 3. Validating & Restoring Backups (`backupService.ts`)

1. User uploads a `.json` file inside `BackupRestoreView.tsx`.
2. `parseAndValidateBackupJson(rawText)` parses JSON safely, verifies structural arrays (`projects`, `ideas`, `technologies`, `personalNotes`, `bookmarks`), computes summary counts, and flags malformed entries before any database write occurs.
3. User selects a duplicate conflict strategy and clicks **Restore Backup** (`executeBackupRestore()`).
4. Records are written to Cloud Firestore with `ownerId` stamped strictly to the **currently signed-in user's `uid`**, preventing cross-tenant injection even if a backup originated from another account.
5. Restoring logs a `backup_restored` activity entry in `activities`.

### 3.1 Duplicate Handling Strategies

Defined by `BackupDuplicateStrategy` in `src/types.ts`:
- **`skip`** (Recommended default): Skips restoring any project or idea whose document ID (or normalized match) already exists in the active workspace, preserving current work untouched.
- **`create_new_id`**: Restores colliding records under newly generated Firestore document IDs so both existing and backup copies are retained side-by-side.

### 3.2 Legacy Collection Support (`technologies`, `personalNotes`, `bookmarks`)

For backwards compatibility with earlier workspace exports, `parseAndValidateBackupJson()` and `executeBackupRestore()` validate and restore legacy `technologies`, `personalNotes`, and `bookmarks` arrays if present in an older JSON backup file, adhering to `firestore.rules` schema checks.

---

## 4. CSV & PDF Data Exports (`exportUtils.ts`)

| Function | Output Format | Where Triggered |
|---|---|---|
| `exportProjectsCsv(projects)` | `.csv` spreadsheet | `ProjectsListView`, `BackupRestoreView` |
| `exportIdeasCsv(ideas)` | `.csv` spreadsheet | `IdeasListView`, `BackupRestoreView` |
| `exportWorkspaceBackupJson(...)` | `.json` archive | `BackupRestoreView` |
| `exportProjectPdf(project)` | Raw binary `%PDF-1.4` A4 report | `ProjectDetailView` |

---

## 5. Spreadsheet Formula-Injection Hardening

All CSV exports pass cell values through `neutralizeSpreadsheetCell()` in `src/utils/exportUtils.ts`:
- Detects leading `=`, `+`, `-`, `@`, `\t`, or `\r` characters (after trimming leading whitespace).
- Prepends a single apostrophe (`'`) before RFC 4180 CSV quoting, neutralizing Excel/Google Sheets formula injection attacks when opening untrusted titles or notes in spreadsheet software.
