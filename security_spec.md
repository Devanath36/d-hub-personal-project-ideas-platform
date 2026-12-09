# DevTrack Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document in `projects`, `ideas`, `attachments`, and `fileBlobs` MUST contain `ownerId == request.auth.uid`, and only verified authenticated users (`request.auth != null && request.auth.token.email_verified == true`) may read or write their own records.
2. **Master Gate on Subcollections**: Every document in `fileBlobs/{blobId}/chunks/{chunkId}` MUST verify via `get()` that the parent `fileBlobs/{blobId}` exists and `ownerId == request.auth.uid`.
3. **Referential Integrity for Attachments**: An `Attachment` document cannot exist without a valid parent (`projects/{parentId}` or `ideas/{parentId}`) and a valid `fileBlobs/{blobId}`, both owned by `request.auth.uid`.
4. **Immutable Ownership & Creation Timestamps**: `ownerId` and `createdAt` can never change after creation; `createdAt` and `updatedAt` MUST match `request.time`.
5. **Path ID Hardening**: All document IDs (`projectId`, `ideaId`, `attachmentId`, `blobId`, `chunkId`) MUST match `^[a-zA-Z0-9_-]+$` and be <= 128 characters.
6. **Strict Schema Enforcement**: No shadow/ghost keys allowed (`keys().hasAll(...) && keys().hasOnly(...)` on create; `affectedKeys().hasOnly(...)` on update).
7. **User Profile PII Isolation**: `/users/{userId}` documents contain user PII (`email`, `fullName`) and may only be read or modified by `userId == request.auth.uid` (never `list` queries, never plain-text passwords, never self-assigned roles, and `emailVerified` must match `request.auth.token.email_verified`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Result in PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Reading `/projects` or creating `/projects/p1` with `auth == null`.
2. **Unverified Email Spoof**: Writing `/projects/p1` with `auth.token.email_verified == false`.
3. **Identity Spoofing on Create**: User A creating `/projects/p1` with `ownerId: "userB"`.
4. **Cross-Tenant List Query**: User A running a `list` query on `/projects` without `where('ownerId', '==', uid)` or querying User B's projects.
5. **Shadow / Ghost Field Injection**: Creating `/projects/p1` with an extra undocumented field `isAdmin: true`.
6. **Oversized String DoS**: Creating `/projects/p1` with `title` > 140 chars or `description` > 5000 chars.
7. **ID Poisoning**: Creating `/projects/invalid$id!with/badchars` or ID > 128 chars.
8. **Timestamp Forgery**: Creating `/projects/p1` with client-forged `createdAt` != `request.time`.
9. **Owner Hijack on Update**: User A updating `/projects/p1` trying to reassign `ownerId` or mutate `createdAt`.
10. **Invalid Status Transition Value**: Updating `/projects/p1` with `status: "archived_hack"`.
11. **Orphan Attachment Creation**: Creating `/attachments/a1` pointing to a non-existent `parentId` or another user's `blobId`.
12. **Unbounded Array / Invalid Element Type**: Creating `/projects/p1` with `technologies` having 30 items (> 25) or `technologies: [123]`.
13. **Demo Privilege Escalation**: Demo user reading/writing `/workspaceSettings/primary` or creating `/admins/{demoUid}`.
14. **Cross-Account Read**: Demo user querying or fetching any project, idea, attachment, or activity owned by the Primary administrator.
15. **User Profile Password/Role Injection**: Creating `/users/{uid}` containing `password` or `role: "admin"` or setting `emailVerified: true` when `auth.token.email_verified == false`.
16. **User Profile PII Scraping**: Signed-in User A attempting `get` on `/users/{userB}` or `list` on `/users`.
