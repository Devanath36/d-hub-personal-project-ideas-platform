import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Attachment, Idea, IdeaFormInput, LIMITS, UploadProgressItem } from '../types';
import {
  getTimestampMs,
  sanitizeStringList,
  sanitizeUrlInput,
} from '../utils/validation';
import {
  buildFileKey,
  deleteAttachmentRecord,
  uploadAttachment,
} from './storageService';
import { recordActivity } from './activityService';

function generateIdeaId(): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return `idea_${rand}`;
}

function normalizeIdeaPayload(ownerId: string, input: IdeaFormInput) {
  return {
    ownerId,
    title: input.title.trim().slice(0, LIMITS.TITLE_MAX),
    description: input.description.trim().slice(0, LIMITS.DESCRIPTION_MAX),
    problemStatement: input.problemStatement.trim().slice(0, LIMITS.PROBLEM_MAX),
    workingFlow: input.workingFlow.trim().slice(0, LIMITS.FLOW_MAX),
    implementationMethodology: input.implementationMethodology
      .trim()
      .slice(0, LIMITS.METHODOLOGY_MAX),
    technologiesRequired: sanitizeStringList(
      input.technologiesRequired,
      LIMITS.TECH_MAX_ITEMS,
      LIMITS.TECH_ITEM_MAX
    ),
    referenceUrls: sanitizeStringList(
      input.referenceUrls.map(sanitizeUrlInput).filter(Boolean),
      LIMITS.REF_URL_MAX_ITEMS,
      LIMITS.URL_MAX
    ),
    notes: input.notes.trim().slice(0, LIMITS.NOTES_MAX),
  };
}

export function subscribeIdeas(
  ownerId: string,
  onData: (ideas: Idea[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'ideas';
  const q = query(collection(db, path), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Idea[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Idea, 'id'>),
        }))
        .sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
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

export async function createIdea(
  ownerId: string,
  input: IdeaFormInput,
  newFiles: File[],
  onUploadProgress?: (item: UploadProgressItem) => void
): Promise<string> {
  const ideaId = generateIdeaId();
  const payload = normalizeIdeaPayload(ownerId, input);
  const path = `ideas/${ideaId}`;
  try {
    await setDoc(doc(db, 'ideas', ideaId), {
      ...payload,
      isConverted: false,
      convertedProjectId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  for (const file of newFiles) {
    const fileKey = buildFileKey(file);
    onUploadProgress?.({
      fileKey,
      fileName: file.name,
      percent: 0,
      status: 'uploading',
    });
    try {
      await uploadAttachment(ownerId, 'idea', ideaId, file, [], (pct) => {
        onUploadProgress?.({
          fileKey,
          fileName: file.name,
          percent: pct,
          status: 'uploading',
        });
      });
      onUploadProgress?.({
        fileKey,
        fileName: file.name,
        percent: 100,
        status: 'done',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      onUploadProgress?.({
        fileKey,
        fileName: file.name,
        percent: 0,
        status: 'error',
        error: msg,
      });
      throw err;
    }
  }

  await recordActivity(ownerId, {
    activityType: 'idea_created',
    title: 'Idea Created',
    description: `Saved new project idea "${payload.title}".`,
    entityType: 'idea',
    entityId: ideaId,
    entityName: payload.title,
  });

  return ideaId;
}

export async function updateIdea(
  ownerId: string,
  ideaId: string,
  input: IdeaFormInput,
  newFiles: File[],
  existingAttachments: Attachment[] = [],
  onUploadProgress?: (item: UploadProgressItem) => void
): Promise<void> {
  const payload = normalizeIdeaPayload(ownerId, input);
  const path = `ideas/${ideaId}`;
  try {
    await updateDoc(doc(db, 'ideas', ideaId), {
      title: payload.title,
      description: payload.description,
      problemStatement: payload.problemStatement,
      workingFlow: payload.workingFlow,
      implementationMethodology: payload.implementationMethodology,
      technologiesRequired: payload.technologiesRequired,
      referenceUrls: payload.referenceUrls,
      notes: payload.notes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  const ideaAtts = existingAttachments.filter(
    (a) => a.parentType === 'idea' && a.parentId === ideaId
  );

  for (const file of newFiles) {
    const fileKey = buildFileKey(file);
    onUploadProgress?.({
      fileKey,
      fileName: file.name,
      percent: 0,
      status: 'uploading',
    });
    try {
      await uploadAttachment(ownerId, 'idea', ideaId, file, ideaAtts, (pct) => {
        onUploadProgress?.({
          fileKey,
          fileName: file.name,
          percent: pct,
          status: 'uploading',
        });
      });
      onUploadProgress?.({
        fileKey,
        fileName: file.name,
        percent: 100,
        status: 'done',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      onUploadProgress?.({
        fileKey,
        fileName: file.name,
        percent: 0,
        status: 'error',
        error: msg,
      });
      throw err;
    }
  }

  await recordActivity(ownerId, {
    activityType: 'idea_updated',
    title: 'Idea Updated',
    description: `Updated project idea "${payload.title}".`,
    entityType: 'idea',
    entityId: ideaId,
    entityName: payload.title,
  });
}

export async function deleteIdea(
  ownerId: string,
  ideaId: string,
  allAttachments: Attachment[],
  ideaTitle?: string
): Promise<void> {
  const ideaAttachments = allAttachments.filter(
    (a) => a.parentType === 'idea' && a.parentId === ideaId
  );

  let remaining = [...allAttachments];
  for (const att of ideaAttachments) {
    await deleteAttachmentRecord(ownerId, att, remaining);
    remaining = remaining.filter((a) => a.id !== att.id);
  }

  const path = `ideas/${ideaId}`;
  try {
    await deleteDoc(doc(db, 'ideas', ideaId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  const label = ideaTitle?.trim() || 'Untitled Idea';
  await recordActivity(ownerId, {
    activityType: 'idea_deleted',
    title: 'Idea Deleted',
    description: `Deleted project idea "${label}".`,
    entityType: 'idea',
    entityId: ideaId,
    entityName: label,
  });
}
