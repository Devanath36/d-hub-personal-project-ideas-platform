import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ActivityRecord, ActivityType, LIMITS, ParentType } from '../types';
import { getTimestampMs } from '../utils/validation';

export interface CreateActivityInput {
  activityType: ActivityType;
  title: string;
  description: string;
  entityType: ParentType;
  entityId: string;
  entityName: string;
  previousValue?: string;
  newValue?: string;
}

function generateActivityId(): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return `act_${rand}`;
}

const recentDedupeMap = new Map<string, number>();

export function subscribeActivities(
  ownerId: string,
  onData: (activities: ActivityRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'activities';
  const q = query(collection(db, path), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ActivityRecord[] = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ActivityRecord, 'id'>),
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

export async function recordActivity(
  ownerId: string,
  input: CreateActivityInput
): Promise<string | null> {
  const dedupeKey = [
    ownerId,
    input.activityType,
    input.entityId,
    input.previousValue ?? '',
    input.newValue ?? '',
  ].join('|');

  const now = Date.now();
  const prevMs = recentDedupeMap.get(dedupeKey);
  if (prevMs && now - prevMs < 1500) {
    return null;
  }
  recentDedupeMap.set(dedupeKey, now);

  // Prune stale dedupe keys
  if (recentDedupeMap.size > 100) {
    for (const [key, ts] of recentDedupeMap.entries()) {
      if (now - ts > 10000) recentDedupeMap.delete(key);
    }
  }

  const activityId = generateActivityId();
  const path = `activities/${activityId}`;

  const safeTitle = input.title.trim().slice(0, LIMITS.ACTIVITY_TITLE_MAX) || 'Activity';
  const safeDesc =
    input.description.trim().slice(0, LIMITS.ACTIVITY_DESC_MAX) || safeTitle;
  const safeEntityName =
    input.entityName.trim().slice(0, LIMITS.TITLE_MAX) || 'Untitled';
  const safePrev = (input.previousValue ?? '')
    .trim()
    .slice(0, LIMITS.ACTIVITY_VAL_MAX);
  const safeNew = (input.newValue ?? '').trim().slice(0, LIMITS.ACTIVITY_VAL_MAX);

  try {
    await setDoc(doc(db, 'activities', activityId), {
      ownerId,
      activityType: input.activityType,
      title: safeTitle,
      description: safeDesc,
      entityType: input.entityType,
      entityId: input.entityId.trim().slice(0, 128),
      entityName: safeEntityName,
      previousValue: safePrev,
      newValue: safeNew,
      createdAt: serverTimestamp(),
    });
    return activityId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return null;
  }
}
