import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from '../firebase';
import { Attachment, LIMITS, ParentType } from '../types';
import { getTimestampMs } from '../utils/validation';

function generateId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return `${prefix}_${rand}`;
}

export function buildFileKey(file: File): string {
  const safeName = file.name.trim().replace(/\s+/g, '_').slice(0, 180);
  return `${safeName}__${file.size}__${file.lastModified}`.slice(0, 300);
}

function sanitizeStorageFileName(name: string): string {
  return name.trim().replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'file';
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function inferMimeType(file: File): string {
  if (file.type && file.type.trim().length > 0) {
    return file.type.trim().slice(0, LIMITS.MIME_TYPE_MAX);
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    md: 'text/markdown',
    txt: 'text/plain',
    json: 'application/json',
    csv: 'text/csv',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    zip: 'application/zip',
  };
  return map[ext] || 'application/octet-stream';
}

// Track in-flight uploads to prevent duplicate uploads on retry/double-click
const inFlightKeys = new Set<string>();

export function subscribeAttachments(
  ownerId: string,
  onData: (attachments: Attachment[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'attachments';
  const q = query(collection(db, path), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Attachment[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Attachment, 'id'>),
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

async function tryUploadToFirebaseStorage(
  ownerId: string,
  parentType: ParentType,
  parentId: string,
  file: File,
  mimeType: string,
  onProgress?: (percent: number) => void
): Promise<{ storagePath: string; downloadUrl: string }> {
  const folder = parentType === 'project' ? 'projects' : 'ideas';
  const safeName = sanitizeStorageFileName(file.name);
  const storagePath = `users/${ownerId}/${folder}/${parentId}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: mimeType,
    });

    // Guard against hanging preflight when storage bucket is unprovisioned
    let settled = false;
    const timeoutId = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          task.cancel();
        } catch {
          // ignore
        }
        reject(new Error('storage/timeout'));
      }
    }, 8000);

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0 && onProgress) {
          const pct = Math.round(
            (snapshot.bytesTransferred / snapshot.totalBytes) * 100
          );
          onProgress(pct);
        }
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        reject(err);
      },
      async () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve({ storagePath, downloadUrl });
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

async function uploadToFirestoreChunks(
  ownerId: string,
  file: File,
  mimeType: string,
  onProgress?: (percent: number) => void
): Promise<{ blobId: string; chunkCount: number }> {
  if (file.size > LIMITS.MAX_FILE_BYTES) {
    throw new Error(
      `"${file.name}" exceeds the 4 MB limit for Firestore document storage.`
    );
  }

  const buffer = await file.arrayBuffer();
  const totalBytes = buffer.byteLength;
  const chunkSize = LIMITS.CHUNK_RAW_BYTES;
  const chunkCount = Math.max(1, Math.ceil(totalBytes / chunkSize));

  if (chunkCount > LIMITS.MAX_CHUNKS) {
    throw new Error(`"${file.name}" exceeds the maximum chunk limit.`);
  }

  const blobId = generateId('blob');
  const fileName = file.name.trim().slice(0, LIMITS.FILE_NAME_MAX);

  const blobPath = `fileBlobs/${blobId}`;
  try {
    await setDoc(doc(db, 'fileBlobs', blobId), {
      ownerId,
      fileName,
      mimeType,
      fileSize: totalBytes,
      chunkCount,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, blobPath);
  }

  if (onProgress) onProgress(15);

  for (let idx = 0; idx < chunkCount; idx++) {
    const start = idx * chunkSize;
    const end = Math.min(totalBytes, start + chunkSize);
    const slice = buffer.slice(start, end);
    const base64Data = arrayBufferToBase64(slice);
    const chunkId = `chunk_${idx}`;
    const chunkPath = `fileBlobs/${blobId}/chunks/${chunkId}`;
    try {
      await setDoc(doc(db, 'fileBlobs', blobId, 'chunks', chunkId), {
        ownerId,
        index: idx,
        data: base64Data,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, chunkPath);
    }
    if (onProgress) {
      const pct = Math.min(95, 15 + Math.round(((idx + 1) / chunkCount) * 80));
      onProgress(pct);
    }
  }

  return { blobId, chunkCount };
}

function isStorageBucketUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  const code = (err as { code?: string })?.code?.toLowerCase() ?? '';
  return (
    code.includes('storage/unknown') ||
    code.includes('storage/bucket-not-found') ||
    code.includes('storage/unauthorized') ||
    code.includes('storage/retry-limit-exceeded') ||
    code.includes('storage/canceled') ||
    msg.includes('404') ||
    msg.includes('not found') ||
    msg.includes('storage/timeout') ||
    msg.includes('network') ||
    msg.includes('cors')
  );
}

export async function uploadAttachment(
  ownerId: string,
  parentType: ParentType,
  parentId: string,
  file: File,
  existingAttachments: Attachment[] = [],
  onProgress?: (percent: number) => void
): Promise<string> {
  const fileKey = buildFileKey(file);
  const dedupeToken = `${parentType}:${parentId}:${fileKey}`;

  // Prevent duplicate upload when retrying or clicking twice
  const alreadyExists = existingAttachments.some(
    (a) =>
      a.parentType === parentType &&
      a.parentId === parentId &&
      (a.fileKey === fileKey ||
        (a.fileName === file.name.trim() && a.fileSize === file.size))
  );
  if (alreadyExists) {
    throw new Error(`"${file.name}" is already attached to this item.`);
  }

  if (inFlightKeys.has(dedupeToken)) {
    throw new Error(`"${file.name}" is already uploading.`);
  }

  inFlightKeys.add(dedupeToken);

  try {
    const fileName = file.name.trim().slice(0, LIMITS.FILE_NAME_MAX);
    const mimeType = inferMimeType(file);
    const attachmentId = generateId('att');
    const attachmentPath = `attachments/${attachmentId}`;

    let storageBackend: 'firebase_storage' | 'firestore_chunks' = 'firebase_storage';
    let storagePath = '';
    let downloadUrl = '';
    let blobId = '';
    let chunkCount = 0;

    try {
      const result = await tryUploadToFirebaseStorage(
        ownerId,
        parentType,
        parentId,
        file,
        mimeType,
        onProgress
      );
      storageBackend = 'firebase_storage';
      storagePath = result.storagePath;
      downloadUrl = result.downloadUrl;
    } catch (storageErr) {
      if (!isStorageBucketUnavailableError(storageErr)) {
        throw storageErr;
      }
      // Fallback to persistent Firestore chunk storage when Firebase Storage bucket isn't provisioned
      const chunkResult = await uploadToFirestoreChunks(
        ownerId,
        file,
        mimeType,
        onProgress
      );
      storageBackend = 'firestore_chunks';
      blobId = chunkResult.blobId;
      chunkCount = chunkResult.chunkCount;
    }

    try {
      await setDoc(doc(db, 'attachments', attachmentId), {
        ownerId,
        parentType,
        parentId,
        storageBackend,
        storagePath,
        downloadUrl,
        blobId,
        fileKey,
        fileName,
        mimeType,
        fileSize: file.size,
        chunkCount,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, attachmentPath);
    }

    if (onProgress) onProgress(100);
    return attachmentId;
  } finally {
    inFlightKeys.delete(dedupeToken);
  }
}

export async function linkExistingAttachmentToParent(
  ownerId: string,
  parentType: ParentType,
  parentId: string,
  sourceAttachment: Attachment
): Promise<string> {
  const attachmentId = generateId('att');
  const path = `attachments/${attachmentId}`;
  const backend =
    sourceAttachment.storageBackend ??
    (sourceAttachment.downloadUrl ? 'firebase_storage' : 'firestore_chunks');

  try {
    await setDoc(doc(db, 'attachments', attachmentId), {
      ownerId,
      parentType,
      parentId,
      storageBackend: backend,
      storagePath: sourceAttachment.storagePath ?? '',
      downloadUrl: sourceAttachment.downloadUrl ?? '',
      blobId: sourceAttachment.blobId ?? '',
      fileKey:
        sourceAttachment.fileKey ??
        `${sourceAttachment.fileName}__${sourceAttachment.fileSize}`,
      fileName: sourceAttachment.fileName,
      mimeType: sourceAttachment.mimeType,
      fileSize: sourceAttachment.fileSize,
      chunkCount: sourceAttachment.chunkCount ?? 0,
      createdAt: serverTimestamp(),
    });
    return attachmentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAttachmentBlob(
  ownerId: string,
  attachment: Attachment
): Promise<{ blob?: Blob; directUrl?: string }> {
  if (
    attachment.storageBackend === 'firebase_storage' &&
    attachment.downloadUrl
  ) {
    return { directUrl: attachment.downloadUrl };
  }

  const chunksPath = `fileBlobs/${attachment.blobId}/chunks`;
  try {
    const q = query(
      collection(db, 'fileBlobs', attachment.blobId, 'chunks'),
      where('ownerId', '==', ownerId)
    );
    const snap = await getDocs(q);
    const chunks = snap.docs
      .map((d) => d.data() as { index: number; data: string })
      .sort((a, b) => a.index - b.index);

    if (chunks.length === 0) {
      throw new Error('File content could not be found in storage.');
    }

    const arrays = chunks.map((c) => base64ToUint8Array(c.data));
    const totalLength = arrays.reduce((acc, arr) => acc + arr.length, 0);
    const merged = new Uint8Array(totalLength);
    let offset = 0;
    for (const arr of arrays) {
      merged.set(arr, offset);
      offset += arr.length;
    }

    return {
      blob: new Blob([merged], {
        type: attachment.mimeType || 'application/octet-stream',
      }),
    };
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('File content could not be found')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.LIST, chunksPath);
  }
}

export async function deleteAttachmentRecord(
  ownerId: string,
  attachment: Attachment,
  allAttachments: Attachment[]
): Promise<void> {
  const path = `attachments/${attachment.id}`;
  try {
    await deleteDoc(doc(db, 'attachments', attachment.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  // Delete underlying storage object / blob only if no other attachment references it
  if (attachment.storageBackend === 'firebase_storage' && attachment.storagePath) {
    const otherRefs = allAttachments.filter(
      (a) => a.id !== attachment.id && a.storagePath === attachment.storagePath
    );
    if (otherRefs.length === 0) {
      try {
        await deleteObject(ref(storage, attachment.storagePath));
      } catch {
        // Ignore if already deleted in Storage
      }
    }
    return;
  }

  if (attachment.blobId) {
    const otherRefs = allAttachments.filter(
      (a) => a.id !== attachment.id && a.blobId === attachment.blobId
    );
    if (otherRefs.length === 0) {
      await deleteFileBlobAndChunks(ownerId, attachment.blobId);
    }
  }
}

async function deleteFileBlobAndChunks(
  ownerId: string,
  blobId: string
): Promise<void> {
  const chunksPath = `fileBlobs/${blobId}/chunks`;
  try {
    const q = query(
      collection(db, 'fileBlobs', blobId, 'chunks'),
      where('ownerId', '==', ownerId)
    );
    const snap = await getDocs(q);
    for (const chunkDoc of snap.docs) {
      await deleteDoc(doc(db, 'fileBlobs', blobId, 'chunks', chunkDoc.id));
    }
    await deleteDoc(doc(db, 'fileBlobs', blobId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, chunksPath);
  }
}
