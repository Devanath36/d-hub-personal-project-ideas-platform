import { User } from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { AuthProviderId } from '../types';

const USERS_COLLECTION = 'users';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function resolvePrimaryProviderId(user: User): AuthProviderId {
  const providerIds = user.providerData?.map((p) => p.providerId) ?? [];
  if (providerIds.includes('google.com')) return 'google.com';
  if (providerIds.includes('github.com')) return 'github.com';
  if (providerIds.includes('oidc.linkedin')) return 'oidc.linkedin';
  if (providerIds.includes('password')) return 'password';
  return 'firebase';
}

function deriveFullName(user: User, preferredFullName?: string): string {
  const candidate = (preferredFullName ?? user.displayName ?? '').trim();
  if (candidate.length >= 1) {
    return candidate.slice(0, 80);
  }
  const emailPrefix = (user.email ?? '').split('@')[0]?.trim();
  if (emailPrefix && emailPrefix.length >= 1) {
    return emailPrefix.slice(0, 80);
  }
  return 'D Hub User';
}

export async function syncUserProfile(
  user: User,
  overrides?: {
    fullName?: string;
    authProvider?: AuthProviderId;
  }
): Promise<boolean> {
  const email = (user.email ?? '').trim().toLowerCase();
  if (!user.uid || !EMAIL_PATTERN.test(email)) {
    return false;
  }

  const path = `${USERS_COLLECTION}/${user.uid}`;
  const fullName = deriveFullName(user, overrides?.fullName);
  const photoUrl = (user.photoURL ?? '').trim().slice(0, 500);
  const authProvider = overrides?.authProvider ?? resolvePrimaryProviderId(user);
  const emailVerified = Boolean(user.emailVerified);

  try {
    const ref = doc(db, USERS_COLLECTION, user.uid);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        fullName,
        email,
        photoUrl,
        authProvider,
        emailVerified,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        fullName,
        email,
        photoUrl,
        authProvider,
        emailVerified,
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateStoredProfileFullName(
  user: User,
  fullName: string
): Promise<void> {
  const cleaned = fullName.trim().slice(0, 80);
  if (!cleaned || !user.uid) return;

  const path = `${USERS_COLLECTION}/${user.uid}`;
  try {
    const ref = doc(db, USERS_COLLECTION, user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await syncUserProfile(user, { fullName: cleaned });
      return;
    }
    await updateDoc(ref, {
      fullName: cleaned,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
