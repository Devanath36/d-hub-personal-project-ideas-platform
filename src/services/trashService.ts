import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  Attachment,
  BookmarkCategory,
  BookmarkRecord,
  Idea,
  LIMITS,
  PersonalNote,
  Project,
  ProjectPriority,
  ProjectStatus,
  TrashRecord,
  TrashRecordType,
} from '../types';
import {
  BOOKMARK_CATEGORIES,
  PROJECT_STATUS_OPTIONS,
  clampProgress,
  getTimestampMs,
  normalizeOptionalDateInput,
  sanitizeStringList,
  sanitizeUrlInput,
} from '../utils/validation';
import { deleteAttachmentRecord } from './storageService';
import { recordActivity } from './activityService';

function generateTrashId(): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return `trash_${rand}`;
}

function serializeTimestamps(
  record: Record<string, unknown>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (k === 'id') continue;
    if (v instanceof Timestamp) {
      out[k] = v.toDate().toISOString();
    } else if (v === undefined) {
      continue;
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function subscribeTrash(
  ownerId: string,
  onData: (items: TrashRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'trash';
  const q = query(collection(db, path), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: TrashRecord[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TrashRecord, 'id'>),
        }))
        .sort((a, b) => getTimestampMs(b.deletedAt) - getTimestampMs(a.deletedAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function moveProjectToTrash(
  ownerId: string,
  project: Project
): Promise<void> {
  const trashId = generateTrashId();
  const payload = serializeTimestamps(project as unknown as Record<string, unknown>);
  try {
    await setDoc(doc(db, 'trash', trashId), {
      ownerId,
      recordType: 'project' satisfies TrashRecordType,
      originalId: project.id,
      recordName: project.title.trim().slice(0, LIMITS.TITLE_MAX) || 'Untitled Project',
      payload,
      deletedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `trash/${trashId}`);
  }

  // Delete only the primary document; keep attachments intact until permanent deletion
  try {
    await deleteDoc(doc(db, 'projects', project.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projects/${project.id}`);
  }

  await recordActivity(ownerId, {
    activityType: 'record_trashed',
    title: 'Project Moved to Trash',
    description: `Moved project "${project.title}" to Trash.`,
    entityType: 'project',
    entityId: project.id,
    entityName: project.title,
  });
}

export async function moveIdeaToTrash(
  ownerId: string,
  idea: Idea
): Promise<void> {
  const trashId = generateTrashId();
  const payload = serializeTimestamps(idea as unknown as Record<string, unknown>);
  try {
    await setDoc(doc(db, 'trash', trashId), {
      ownerId,
      recordType: 'idea' satisfies TrashRecordType,
      originalId: idea.id,
      recordName: idea.title.trim().slice(0, LIMITS.TITLE_MAX) || 'Untitled Idea',
      payload,
      deletedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `trash/${trashId}`);
  }

  try {
    await deleteDoc(doc(db, 'ideas', idea.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `ideas/${idea.id}`);
  }

  await recordActivity(ownerId, {
    activityType: 'record_trashed',
    title: 'Idea Moved to Trash',
    description: `Moved idea "${idea.title}" to Trash.`,
    entityType: 'idea',
    entityId: idea.id,
    entityName: idea.title,
  });
}

export async function moveNoteToTrash(
  ownerId: string,
  note: PersonalNote
): Promise<void> {
  const trashId = generateTrashId();
  const payload = serializeTimestamps(note as unknown as Record<string, unknown>);
  try {
    await setDoc(doc(db, 'trash', trashId), {
      ownerId,
      recordType: 'note' satisfies TrashRecordType,
      originalId: note.id,
      recordName: note.title.trim().slice(0, LIMITS.TITLE_MAX) || 'Untitled Note',
      payload,
      deletedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `trash/${trashId}`);
  }

  try {
    await deleteDoc(doc(db, 'personalNotes', note.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `personalNotes/${note.id}`);
  }

  await recordActivity(ownerId, {
    activityType: 'record_trashed',
    title: 'Personal Note Moved to Trash',
    description: `Moved personal note "${note.title}" to Trash.`,
    entityType: 'project',
    entityId: note.id,
    entityName: note.title,
  });
}

export async function moveBookmarkToTrash(
  ownerId: string,
  bookmark: BookmarkRecord
): Promise<void> {
  const trashId = generateTrashId();
  const payload = serializeTimestamps(
    bookmark as unknown as Record<string, unknown>
  );
  try {
    await setDoc(doc(db, 'trash', trashId), {
      ownerId,
      recordType: 'bookmark' satisfies TrashRecordType,
      originalId: bookmark.id,
      recordName: bookmark.title.trim().slice(0, LIMITS.TITLE_MAX) || 'Untitled Bookmark',
      payload,
      deletedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `trash/${trashId}`);
  }

  try {
    await deleteDoc(doc(db, 'bookmarks', bookmark.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `bookmarks/${bookmark.id}`);
  }

  await recordActivity(ownerId, {
    activityType: 'record_trashed',
    title: 'Bookmark Moved to Trash',
    description: `Moved bookmark "${bookmark.title}" to Trash.`,
    entityType: 'project',
    entityId: bookmark.id,
    entityName: bookmark.title,
  });
}

export async function restoreFromTrash(
  ownerId: string,
  item: TrashRecord,
  existingIds: {
    projectIds: Set<string>;
    ideaIds: Set<string>;
    noteIds: Set<string>;
    bookmarkIds: Set<string>;
  }
): Promise<void> {
  const p = item.payload ?? {};

  if (item.recordType === 'project') {
    if (existingIds.projectIds.has(item.originalId)) {
      throw new Error(
        `Project "${item.recordName}" (${item.originalId}) already exists in your workspace. Duplicate ID restoration is blocked.`
      );
    }

    const rawStatus = String(p.status ?? 'in_progress') as ProjectStatus;
    const status: ProjectStatus = PROJECT_STATUS_OPTIONS.includes(rawStatus)
      ? rawStatus
      : 'in_progress';
    const rawPriority = String(p.priority ?? 'medium') as ProjectPriority;
    const priority: ProjectPriority =
      rawPriority === 'high' || rawPriority === 'medium' || rawPriority === 'low'
        ? rawPriority
        : 'medium';

    const rawSourceIdeaId = String(p.sourceIdeaId ?? '').trim().slice(0, 128);
    const sourceIdeaId =
      rawSourceIdeaId && existingIds.ideaIds.has(rawSourceIdeaId)
        ? rawSourceIdeaId
        : '';

    const docData = {
      ownerId,
      title: String(p.title ?? item.recordName).trim().slice(0, LIMITS.TITLE_MAX) || 'Restored Project',
      description:
        String(p.description ?? '').trim().slice(0, LIMITS.DESCRIPTION_MAX) ||
        'Restored from Trash',
      problemStatement:
        String(p.problemStatement ?? '').trim().slice(0, LIMITS.PROBLEM_MAX) ||
        'Restored from Trash',
      status,
      priority,
      progressPercentage: clampProgress(
        typeof p.progressPercentage === 'number' ? p.progressPercentage : 0
      ),
      currentMilestone: String(p.currentMilestone ?? '')
        .trim()
        .slice(0, LIMITS.MILESTONE_MAX),
      progressDescription: String(p.progressDescription ?? '')
        .trim()
        .slice(0, LIMITS.PROGRESS_DESC_MAX),
      progressUpdatedAt: String(p.progressUpdatedAt ?? '')
        .trim()
        .slice(0, LIMITS.PROGRESS_DATE_MAX),
      githubUrl: sanitizeUrlInput(String(p.githubUrl ?? '')).slice(0, LIMITS.URL_MAX),
      deploymentUrl: sanitizeUrlInput(String(p.deploymentUrl ?? '')).slice(0, LIMITS.URL_MAX),
      driveUrl: sanitizeUrlInput(String(p.driveUrl ?? '')).slice(0, LIMITS.URL_MAX),
      technologies: sanitizeStringList(
        Array.isArray(p.technologies) ? p.technologies.map(String) : [],
        LIMITS.TECH_MAX_ITEMS,
        LIMITS.TECH_ITEM_MAX
      ),
      notes: String(p.notes ?? '').trim().slice(0, LIMITS.NOTES_MAX),
      workingFlow: String(p.workingFlow ?? '').trim().slice(0, LIMITS.FLOW_MAX),
      implementationMethodology: String(p.implementationMethodology ?? '')
        .trim()
        .slice(0, LIMITS.METHODOLOGY_MAX),
      referenceUrls: sanitizeStringList(
        Array.isArray(p.referenceUrls)
          ? p.referenceUrls.map((u) => sanitizeUrlInput(String(u))).filter(Boolean)
          : [],
        LIMITS.REF_URL_MAX_ITEMS,
        LIMITS.URL_MAX
      ),
      sourceIdeaId,
      startDate: normalizeOptionalDateInput(String(p.startDate ?? '')),
      expectedCompletionDate: normalizeOptionalDateInput(
        String(p.expectedCompletionDate ?? '')
      ),
      actualCompletionDate: normalizeOptionalDateInput(
        String(p.actualCompletionDate ?? '')
      ),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'projects', item.originalId), docData);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `projects/${item.originalId}`);
    }
  } else if (item.recordType === 'idea') {
    if (existingIds.ideaIds.has(item.originalId)) {
      throw new Error(
        `Idea "${item.recordName}" (${item.originalId}) already exists in your workspace. Duplicate ID restoration is blocked.`
      );
    }

    const rawConvertedId = String(p.convertedProjectId ?? '').trim().slice(0, 128);
    const hasValidProject =
      Boolean(p.isConverted) &&
      Boolean(rawConvertedId) &&
      existingIds.projectIds.has(rawConvertedId);

    const docData = {
      ownerId,
      title: String(p.title ?? item.recordName).trim().slice(0, LIMITS.TITLE_MAX) || 'Restored Idea',
      description:
        String(p.description ?? '').trim().slice(0, LIMITS.DESCRIPTION_MAX) ||
        'Restored from Trash',
      problemStatement:
        String(p.problemStatement ?? '').trim().slice(0, LIMITS.PROBLEM_MAX) ||
        'Restored from Trash',
      workingFlow: String(p.workingFlow ?? '').trim().slice(0, LIMITS.FLOW_MAX),
      implementationMethodology: String(p.implementationMethodology ?? '')
        .trim()
        .slice(0, LIMITS.METHODOLOGY_MAX),
      technologiesRequired: sanitizeStringList(
        Array.isArray(p.technologiesRequired)
          ? p.technologiesRequired.map(String)
          : [],
        LIMITS.TECH_MAX_ITEMS,
        LIMITS.TECH_ITEM_MAX
      ),
      referenceUrls: sanitizeStringList(
        Array.isArray(p.referenceUrls)
          ? p.referenceUrls.map((u) => sanitizeUrlInput(String(u))).filter(Boolean)
          : [],
        LIMITS.REF_URL_MAX_ITEMS,
        LIMITS.URL_MAX
      ),
      notes: String(p.notes ?? '').trim().slice(0, LIMITS.NOTES_MAX),
      isConverted: hasValidProject,
      convertedProjectId: hasValidProject ? rawConvertedId : '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'ideas', item.originalId), docData);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `ideas/${item.originalId}`);
    }
  } else if (item.recordType === 'note') {
    if (existingIds.noteIds.has(item.originalId)) {
      throw new Error(
        `Note "${item.recordName}" (${item.originalId}) already exists in your workspace. Duplicate ID restoration is blocked.`
      );
    }

    const rawProjectId = String(p.relatedProjectId ?? '').trim().slice(0, 128);
    const relatedProjectId =
      rawProjectId && existingIds.projectIds.has(rawProjectId) ? rawProjectId : '';

    const docData = {
      ownerId,
      title: String(p.title ?? item.recordName).trim().slice(0, LIMITS.TITLE_MAX) || 'Restored Note',
      content:
        String(p.content ?? '').trim().slice(0, LIMITS.NOTE_CONTENT_MAX) ||
        'Restored from Trash',
      category:
        String(p.category ?? 'General').trim().slice(0, LIMITS.NOTE_CATEGORY_MAX) ||
        'General',
      relatedProjectId,
      tags: sanitizeStringList(
        Array.isArray(p.tags) ? p.tags.map(String) : [],
        LIMITS.TAG_MAX_ITEMS,
        LIMITS.TAG_ITEM_MAX
      ),
      pinned: Boolean(p.pinned),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'personalNotes', item.originalId), docData);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `personalNotes/${item.originalId}`
      );
    }
  } else if (item.recordType === 'bookmark') {
    if (existingIds.bookmarkIds.has(item.originalId)) {
      throw new Error(
        `Bookmark "${item.recordName}" (${item.originalId}) already exists in your workspace. Duplicate ID restoration is blocked.`
      );
    }

    const rawProjectId = String(p.relatedProjectId ?? '').trim().slice(0, 128);
    const relatedProjectId =
      rawProjectId && existingIds.projectIds.has(rawProjectId) ? rawProjectId : '';
    const rawIdeaId = String(p.relatedIdeaId ?? '').trim().slice(0, 128);
    const relatedIdeaId =
      rawIdeaId && existingIds.ideaIds.has(rawIdeaId) ? rawIdeaId : '';
    const rawCat = String(p.category ?? 'Other') as BookmarkCategory;
    const category: BookmarkCategory = BOOKMARK_CATEGORIES.includes(rawCat)
      ? rawCat
      : 'Other';
    const url = sanitizeUrlInput(String(p.url ?? 'https://example.com')).slice(
      0,
      LIMITS.BOOKMARK_URL_MAX
    );

    const docData = {
      ownerId,
      title:
        String(p.title ?? item.recordName).trim().slice(0, LIMITS.TITLE_MAX) ||
        'Restored Bookmark',
      url: /^https?:\/\/.+/.test(url) ? url : 'https://example.com',
      description: String(p.description ?? '')
        .trim()
        .slice(0, LIMITS.BOOKMARK_DESC_MAX),
      category,
      tags: sanitizeStringList(
        Array.isArray(p.tags) ? p.tags.map(String) : [],
        LIMITS.TAG_MAX_ITEMS,
        LIMITS.TAG_ITEM_MAX
      ),
      relatedProjectId,
      relatedIdeaId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'bookmarks', item.originalId), docData);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `bookmarks/${item.originalId}`);
    }
  }

  // Delete trash entry after successful restore
  try {
    await deleteDoc(doc(db, 'trash', item.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `trash/${item.id}`);
  }

  await recordActivity(ownerId, {
    activityType: 'record_restored',
    title: 'Record Restored from Trash',
    description: `Restored ${item.recordType} "${item.recordName}".`,
    entityType: item.recordType === 'idea' ? 'idea' : 'project',
    entityId: item.originalId,
    entityName: item.recordName,
  });
}

export async function permanentlyDeleteTrashItem(
  ownerId: string,
  item: TrashRecord,
  allAttachments: Attachment[]
): Promise<Attachment[]> {
  let remaining = [...allAttachments];
  if (item.recordType === 'project' || item.recordType === 'idea') {
    const linkedAttachments = remaining.filter(
      (a) => a.parentType === item.recordType && a.parentId === item.originalId
    );
    for (const att of linkedAttachments) {
      await deleteAttachmentRecord(ownerId, att, remaining);
      remaining = remaining.filter((a) => a.id !== att.id);
    }
  }

  try {
    await deleteDoc(doc(db, 'trash', item.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `trash/${item.id}`);
  }

  await recordActivity(ownerId, {
    activityType: 'record_deleted_permanently',
    title: 'Record Permanently Deleted',
    description: `Permanently deleted ${item.recordType} "${item.recordName}" from Trash.`,
    entityType: item.recordType === 'idea' ? 'idea' : 'project',
    entityId: item.originalId,
    entityName: item.recordName,
  });

  return remaining;
}

export async function clearAllTrash(
  ownerId: string,
  trashItems: TrashRecord[],
  allAttachments: Attachment[]
): Promise<void> {
  let remaining = [...allAttachments];
  for (const item of trashItems) {
    remaining = await permanentlyDeleteTrashItem(ownerId, item, remaining);
  }
}
