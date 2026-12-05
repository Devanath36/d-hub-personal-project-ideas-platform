import {
  MultiFactorResolver,
  User,
  browserLocalPersistence,
  browserSessionPersistence,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { AccountPermissions, AuthSessionInfo } from '../types';
import {
  SMS_MFA_ENABLED,
  completeMfaChallengeLogin,
  extractMfaResolver,
  isMultiFactorRequiredError,
  mapMfaError,
} from './mfaService';

const REMEMBER_ME_STORAGE_KEY = 'dhub_remember_me';

export const PRIMARY_ADMIN_USERNAME = 'Devanath2026';
export const DEMO_ACCOUNT_USERNAME = 'deva@demoacc';

export class MfaChallengeRequiredError extends Error {
  resolver: MultiFactorResolver;

  constructor(resolver: MultiFactorResolver, message?: string) {
    super(message || 'SMS multi-factor verification is required to complete sign-in.');
    this.name = 'MfaChallengeRequiredError';
    this.resolver = resolver;
  }
}

export class SessionExpiredOrRevokedError extends Error {
  constructor(message?: string) {
    super(
      message ||
        'Your authentication session expired or was revoked. Please sign in again.'
    );
    this.name = 'SessionExpiredOrRevokedError';
  }
}

export function loadRememberMePreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(REMEMBER_ME_STORAGE_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveRememberMePreference(rememberMe: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      REMEMBER_ME_STORAGE_KEY,
      rememberMe ? 'true' : 'false'
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function isEmailFormat(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function isKnownUsernameHandle(value: string): boolean {
  const lower = value.trim().toLowerCase();
  return lower === 'devanath2026' || lower === 'deva@demoacc';
}

export function validateLoginInputs(
  identifier: string,
  password: string
): { identifierError?: string; passwordError?: string } {
  const errors: { identifierError?: string; passwordError?: string } = {};
  const trimmedId = identifier.trim();

  if (!trimmedId) {
    errors.identifierError = 'Please enter your User ID or email address.';
  } else if (
    trimmedId.includes('@') &&
    !isKnownUsernameHandle(trimmedId) &&
    !isEmailFormat(trimmedId)
  ) {
    errors.identifierError = 'Please enter a valid email address or User ID.';
  } else if (trimmedId.length < 2) {
    errors.identifierError = 'User ID must be at least 2 characters.';
  }

  if (!password) {
    errors.passwordError = 'Please enter your password.';
  } else if (password.length < 6) {
    errors.passwordError = 'Password must be at least 6 characters.';
  }

  return errors;
}

export function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';

  if (
    code === 'auth/multi-factor-auth-required' ||
    code === 'auth/invalid-verification-code' ||
    code === 'auth/code-expired' ||
    code === 'auth/invalid-verification-id' ||
    code === 'auth/missing-verification-code' ||
    code === 'auth/missing-verification-id' ||
    code === 'auth/invalid-phone-number' ||
    code === 'auth/missing-phone-number' ||
    code === 'auth/missing-multi-factor-session' ||
    code === 'auth/missing-multi-factor-info' ||
    code === 'auth/second-factor-already-in-use' ||
    code === 'auth/maximum-second-factor-count-exceeded' ||
    code === 'auth/unsupported-first-factor' ||
    code === 'auth/captcha-check-failed'
  ) {
    return mapMfaError(err);
  }

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect User ID or password. Please check your credentials and try again.';
    case 'auth/invalid-email':
      return 'The email address format is invalid.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact your workspace administrator.';
    case 'auth/too-many-requests':
      return 'Too many unsuccessful sign-in attempts. Please wait a few minutes or reset your password.';
    case 'auth/network-request-failed':
      return 'Network connection failed. Please check your internet connection and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled before completion.';
    case 'auth/cancelled-popup-request':
      return 'Another Google sign-in window is already open.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console for this project. Use Google Sign-In or enable Email/Password under Authentication > Sign-in method.';
    case 'auth/unauthorized-domain':
      return 'This app domain is not yet added to Firebase Authorized Domains. Add this hostname under Firebase Console > Authentication > Settings > Authorized domains.';
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'This verification or password reset link has expired or already been used. Please request a new link.';
    case 'auth/weak-password':
      return 'Password is too weak. Please choose a stronger password (at least 6 characters).';
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with the same email using a different sign-in method. Try signing in with Google or resetting your password.';
    case 'auth/requires-recent-login':
      return 'Please sign out and sign in again to complete this security action.';
    default:
      if (err instanceof Error && err.message.trim()) {
        return err.message;
      }
      return 'Unable to complete authentication. Please try again.';
  }
}

export async function applyAuthPersistence(rememberMe: boolean): Promise<void> {
  saveRememberMePreference(rememberMe);
  await setPersistence(
    auth,
    rememberMe ? browserLocalPersistence : browserSessionPersistence
  );
}

export async function signInWithIdentifierAndPassword(
  identifier: string,
  password: string,
  rememberMe: boolean
): Promise<User> {
  const trimmed = identifier.trim();
  if (!trimmed) {
    throw new Error('Please enter your User ID or email address.');
  }

  const resp = await fetch('/api/auth/verify-credentials', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: trimmed, password }),
  });

  const payload = (await resp.json().catch(() => ({}))) as {
    verified?: boolean;
    email?: string;
    error?: string;
  };

  if (!resp.ok || !payload.verified || !payload.email) {
    throw new Error(
      payload.error ||
        'Incorrect User ID or password. Please check your credentials and try again.'
    );
  }

  await applyAuthPersistence(rememberMe);
  try {
    const cred = await signInWithEmailAndPassword(auth, payload.email, password);
    return cred.user;
  } catch (err) {
    if (SMS_MFA_ENABLED && isMultiFactorRequiredError(err)) {
      throw new MfaChallengeRequiredError(extractMfaResolver(auth, err));
    }
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function signInWithGoogleAccount(
  rememberMe: boolean
): Promise<User> {
  await applyAuthPersistence(rememberMe);
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  } catch (err) {
    if (SMS_MFA_ENABLED && isMultiFactorRequiredError(err)) {
      throw new MfaChallengeRequiredError(extractMfaResolver(auth, err));
    }
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function completeMfaSignInWithRememberMe(
  resolver: MultiFactorResolver,
  verificationId: string,
  otpCode: string,
  rememberMe: boolean
): Promise<User> {
  await applyAuthPersistence(rememberMe);
  return completeMfaChallengeLogin(resolver, verificationId, otpCode);
}

export async function requestPasswordReset(
  identifier: string
): Promise<{ message: string }> {
  const trimmed = identifier.trim();
  if (!trimmed) {
    throw new Error('Please enter your User ID or email address.');
  }

  const resp = await fetch('/api/auth/request-password-reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: trimmed }),
  });

  const payload = (await resp.json().catch(() => ({}))) as {
    sent?: boolean;
    message?: string;
    error?: string;
  };

  if (!resp.ok || !payload.sent) {
    throw new Error(
      payload.error || 'Unable to send password reset instructions.'
    );
  }

  return {
    message:
      payload.message ||
      'If an eligible account matches that User ID or email, Firebase has sent password reset instructions.',
  };
}

export async function sendPasswordResetForSignedInUser(
  user: User
): Promise<void> {
  if (!user.email) {
    throw new Error('No email address is linked to this account.');
  }
  try {
    await sendPasswordResetEmail(auth, user.email);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

function isSessionRevokedFirebaseError(err: unknown): boolean {
  const code =
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  return (
    code === 'auth/user-token-expired' ||
    code === 'auth/user-disabled' ||
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-user-token'
  );
}

export interface DemoAccountStatusResponse {
  authProvider: 'firebase';
  demoAccounts: Array<{
    role: string;
    label: string;
    username: string;
    configured: boolean;
  }>;
  unconfiguredRoles: string[];
  primaryProtected: boolean;
}

export async function fetchDemoAccountStatus(): Promise<DemoAccountStatusResponse> {
  const resp = await fetch('/api/auth/demo-status', { method: 'GET' });
  if (!resp.ok) {
    throw new Error('Unable to inspect demo account availability.');
  }
  return (await resp.json()) as DemoAccountStatusResponse;
}

export async function fetchAuthSession(user: User): Promise<AuthSessionInfo> {
  const callSession = async (forceRefresh: boolean) => {
    let token = '';
    try {
      token = await user.getIdToken(forceRefresh);
    } catch (err) {
      if (isSessionRevokedFirebaseError(err)) {
        throw new SessionExpiredOrRevokedError(mapFirebaseAuthError(err));
      }
      throw err;
    }

    const resp = await fetch('/api/auth/session', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const payload = (await resp.json().catch(() => ({}))) as Partial<AuthSessionInfo> & {
      error?: string;
    };
    return { resp, payload };
  };

  let result = await callSession(false);
  if (result.resp.status === 401) {
    result = await callSession(true);
    if (result.resp.status === 401) {
      throw new SessionExpiredOrRevokedError(
        result.payload.error ||
          'Your authentication session expired or was revoked. Please sign in again.'
      );
    }
  }

  const { resp, payload } = result;
  if (!resp.ok || !payload.permissions || !payload.role) {
    throw new Error(
      payload.error || 'Unable to verify account session permissions.'
    );
  }

  return {
    uid: payload.uid || user.uid,
    email: payload.email || user.email || '',
    role: payload.role,
    permissions: payload.permissions,
    demoEmailConfigured: Boolean(payload.demoEmailConfigured),
    features: payload.features ?? { smsMfaEnabled: SMS_MFA_ENABLED },
  };
}

export async function checkActiveSessionHealth(user: User): Promise<void> {
  try {
    await user.getIdToken(false);
  } catch (err) {
    if (isSessionRevokedFirebaseError(err)) {
      throw new SessionExpiredOrRevokedError(mapFirebaseAuthError(err));
    }
  }
}

export async function fetchAdminWorkspaceStatus(user: User): Promise<{
  primaryUsername: string;
  demoUsername: string;
  primaryEmail: string;
  demoConfigured: boolean;
  firebaseProjectId: string;
  verifiedAdminUid: string;
}> {
  const token = await user.getIdToken();
  const resp = await fetch('/api/admin/workspace-status', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const payload = (await resp.json().catch(() => ({}))) as {
    primaryUsername?: string;
    demoUsername?: string;
    primaryEmail?: string;
    demoConfigured?: boolean;
    firebaseProjectId?: string;
    verifiedAdminUid?: string;
    error?: string;
  };

  if (!resp.ok) {
    throw new Error(
      payload.error || 'Administrator privileges required to view workspace status.'
    );
  }

  return {
    primaryUsername: payload.primaryUsername || PRIMARY_ADMIN_USERNAME,
    demoUsername: payload.demoUsername || DEMO_ACCOUNT_USERNAME,
    primaryEmail: payload.primaryEmail || user.email || '',
    demoConfigured: Boolean(payload.demoConfigured),
    firebaseProjectId: payload.firebaseProjectId || '',
    verifiedAdminUid: payload.verifiedAdminUid || user.uid,
  };
}

export function getRestrictedDefaultPermissions(): AccountPermissions {
  return {
    role: 'member',
    isAdmin: false,
    isDemo: false,
    canManageProjects: true,
    canManageIdeas: true,
    canManageWorkflowBoard: true,
    canUseAssistant: true,
    canManageAppSettings: false,
    canManageAccountSettings: false,
  };
}

export async function resendVerificationEmail(user: User): Promise<void> {
  try {
    await sendEmailVerification(user);
  } catch (err) {
    throw new Error(mapFirebaseAuthError(err));
  }
}

export async function refreshCurrentUserVerification(
  user: User
): Promise<boolean> {
  await user.reload();
  await user.getIdToken(true);
  return Boolean(auth.currentUser?.emailVerified ?? user.emailVerified);
}

export async function updateUserDisplayName(
  user: User,
  displayName: string
): Promise<void> {
  const cleaned = displayName.trim().slice(0, 80);
  if (!cleaned) {
    throw new Error('Display name cannot be empty.');
  }
  await updateProfile(user, { displayName: cleaned });
  await user.reload();
}

export async function signOutCurrentUser(): Promise<void> {
  await signOut(auth);
}
