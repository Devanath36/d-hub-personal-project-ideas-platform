import {
  Auth,
  MultiFactorError,
  MultiFactorResolver,
  PhoneAuthProvider,
  PhoneMultiFactorGenerator,
  RecaptchaVerifier,
  User,
  getMultiFactorResolver,
  multiFactor,
} from 'firebase/auth';
import {
  MfaChallengeHint,
  MfaChallengeState,
  MfaEnrolledFactorSummary,
} from '../types';

/**
 * SMS Multi-Factor Authentication remains disabled until the complete
 * Firebase Phone MFA enrollment, OTP challenge UI, and end-to-end verification
 * flow are explicitly enabled and tested.
 */
export const SMS_MFA_ENABLED = false as const;

export const SMS_MFA_DISABLED_REASON =
  'SMS Multi-Factor Authentication is currently disabled in D Hub until complete enrollment and verification testing is finished.';

export function isSmsMfaEnabled(): boolean {
  return SMS_MFA_ENABLED;
}

export function assertSmsMfaEnabled(): void {
  if (!isSmsMfaEnabled()) {
    throw new Error(SMS_MFA_DISABLED_REASON);
  }
}

export function createInitialMfaChallengeState(): MfaChallengeState {
  return {
    required: false,
    verificationId: null,
    hints: [],
    selectedHintIndex: 0,
    sendingCode: false,
    verifyingCode: false,
    error: null,
  };
}

export function getFirebaseErrorCode(err: unknown): string {
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as { code?: unknown }).code === 'string'
  ) {
    return (err as { code: string }).code;
  }
  return '';
}

export function isMultiFactorRequiredError(
  err: unknown
): err is MultiFactorError {
  return getFirebaseErrorCode(err) === 'auth/multi-factor-auth-required';
}

export function isValidE164PhoneNumber(phoneNumber: string): boolean {
  return /^\+[1-9]\d{6,14}$/.test(phoneNumber.trim());
}

export function isValidSmsOtpCode(otpCode: string): boolean {
  return /^\d{6}$/.test(otpCode.trim());
}

export function mapMfaError(err: unknown): string {
  const code = getFirebaseErrorCode(err);

  switch (code) {
    case 'auth/multi-factor-auth-required':
      return isSmsMfaEnabled()
        ? 'Additional SMS verification is required to complete sign-in.'
        : 'This account requires multi-factor verification, and SMS MFA is currently disabled in D Hub. Please contact the workspace owner or sign in with Google.';
    case 'auth/invalid-verification-code':
      return 'The verification code is incorrect. Please check the 6-digit SMS code and try again.';
    case 'auth/code-expired':
      return 'This SMS verification code has expired. Please request a new code.';
    case 'auth/invalid-verification-id':
    case 'auth/missing-verification-id':
      return 'The SMS verification session could not be validated. Please request a new verification code.';
    case 'auth/missing-verification-code':
      return 'Please enter the 6-digit SMS verification code.';
    case 'auth/invalid-phone-number':
    case 'auth/missing-phone-number':
      return 'Please enter a valid phone number in international E.164 format (for example, +919876543210).';
    case 'auth/quota-exceeded':
      return 'Firebase SMS quota has been exceeded temporarily. Please try again later.';
    case 'auth/too-many-requests':
      return 'Too many verification attempts were made. Please wait a few minutes before requesting another SMS code.';
    case 'auth/missing-multi-factor-session':
    case 'auth/missing-multi-factor-info':
      return 'Multi-factor authentication session expired. Please sign in again to restart verification.';
    case 'auth/second-factor-already-in-use':
      return 'This phone number is already enrolled as a second factor on this account.';
    case 'auth/maximum-second-factor-count-exceeded':
      return 'Maximum number of enrolled second factors reached for this account.';
    case 'auth/unsupported-first-factor':
      return 'Your current sign-in method does not support enrolling this second factor. Sign in with a verified email or supported provider first.';
    case 'auth/requires-recent-login':
      return 'For your security, please sign in again recently before managing SMS multi-factor authentication.';
    case 'auth/captcha-check-failed':
      return 'Security reCAPTCHA verification failed. Please refresh and try again.';
    default:
      if (err instanceof Error && err.message.trim()) {
        return err.message;
      }
      return 'Unable to complete SMS verification. Please try again.';
  }
}

export function extractMfaResolver(
  authInstance: Auth,
  err: unknown
): MultiFactorResolver {
  assertSmsMfaEnabled();
  if (!isMultiFactorRequiredError(err)) {
    throw new Error('Authentication error does not contain an MFA challenge.');
  }
  return getMultiFactorResolver(authInstance, err);
}

export function extractMfaChallengeHints(
  resolver: MultiFactorResolver
): MfaChallengeHint[] {
  return (resolver.hints ?? []).map((hint) => {
    const phoneHint = hint as { phoneNumber?: string };
    return {
      uid: hint.uid,
      factorId: hint.factorId,
      phoneNumber: phoneHint.phoneNumber,
      displayName: hint.displayName ?? undefined,
    };
  });
}

export function createInvisibleRecaptcha(
  authInstance: Auth,
  containerOrElement: string | HTMLElement
): RecaptchaVerifier {
  assertSmsMfaEnabled();
  return new RecaptchaVerifier(authInstance, containerOrElement, {
    size: 'invisible',
  });
}

export function clearRecaptchaVerifier(
  verifier: RecaptchaVerifier | null | undefined
): void {
  if (!verifier) return;
  try {
    verifier.clear();
  } catch {
    // Ignore already-cleared reCAPTCHA widget errors
  }
}

export async function sendMfaChallengeOtp(
  authInstance: Auth,
  resolver: MultiFactorResolver,
  recaptchaVerifier: RecaptchaVerifier,
  hintIndex = 0
): Promise<string> {
  assertSmsMfaEnabled();
  const hints = resolver.hints ?? [];
  const selectedHint = hints[hintIndex];
  if (!selectedHint) {
    throw new Error('No enrolled SMS second factor was found for this account.');
  }

  try {
    const provider = new PhoneAuthProvider(authInstance);
    return await provider.verifyPhoneNumber(
      {
        multiFactorHint: selectedHint,
        session: resolver.session,
      },
      recaptchaVerifier
    );
  } catch (err) {
    throw new Error(mapMfaError(err));
  }
}

export async function completeMfaChallengeLogin(
  resolver: MultiFactorResolver,
  verificationId: string,
  otpCode: string
): Promise<User> {
  assertSmsMfaEnabled();
  const cleanVerificationId = verificationId.trim();
  const cleanOtp = otpCode.trim();

  if (!cleanVerificationId) {
    throw new Error('Missing SMS verification session. Request a new code.');
  }
  if (!isValidSmsOtpCode(cleanOtp)) {
    throw new Error('Please enter a valid 6-digit SMS verification code.');
  }

  try {
    const cred = PhoneAuthProvider.credential(cleanVerificationId, cleanOtp);
    const assertion = PhoneMultiFactorGenerator.assertion(cred);
    const userCredential = await resolver.resolveSignIn(assertion);
    return userCredential.user;
  } catch (err) {
    throw new Error(mapMfaError(err));
  }
}

export async function sendMfaEnrollmentOtp(
  authInstance: Auth,
  user: User,
  phoneNumber: string,
  recaptchaVerifier: RecaptchaVerifier
): Promise<string> {
  assertSmsMfaEnabled();
  const cleanPhone = phoneNumber.trim();
  if (!isValidE164PhoneNumber(cleanPhone)) {
    throw new Error(
      'Enter a valid phone number in international format (e.g., +919876543210).'
    );
  }

  try {
    const session = await multiFactor(user).getSession();
    const provider = new PhoneAuthProvider(authInstance);
    return await provider.verifyPhoneNumber(
      {
        phoneNumber: cleanPhone,
        session,
      },
      recaptchaVerifier
    );
  } catch (err) {
    throw new Error(mapMfaError(err));
  }
}

export async function completeMfaEnrollment(
  user: User,
  verificationId: string,
  otpCode: string,
  displayName = 'Primary Phone'
): Promise<void> {
  assertSmsMfaEnabled();
  const cleanVerificationId = verificationId.trim();
  const cleanOtp = otpCode.trim();

  if (!cleanVerificationId) {
    throw new Error('Missing SMS verification session. Request a new code.');
  }
  if (!isValidSmsOtpCode(cleanOtp)) {
    throw new Error('Please enter a valid 6-digit SMS verification code.');
  }

  try {
    const cred = PhoneAuthProvider.credential(cleanVerificationId, cleanOtp);
    const assertion = PhoneMultiFactorGenerator.assertion(cred);
    await multiFactor(user).enroll(assertion, displayName.trim() || 'Primary Phone');
  } catch (err) {
    throw new Error(mapMfaError(err));
  }
}

export async function unenrollMfaFactor(
  user: User,
  factorUid: string
): Promise<void> {
  assertSmsMfaEnabled();
  try {
    await multiFactor(user).unenroll(factorUid);
  } catch (err) {
    throw new Error(mapMfaError(err));
  }
}

export function getEnrolledMfaFactors(
  user: User | null | undefined
): MfaEnrolledFactorSummary[] {
  if (!user) return [];
  try {
    return (multiFactor(user).enrolledFactors ?? []).map((factor) => {
      const phoneFactor = factor as { phoneNumber?: string };
      return {
        uid: factor.uid,
        factorId: factor.factorId,
        displayName: factor.displayName || 'SMS Phone Factor',
        phoneNumber: phoneFactor.phoneNumber,
        enrollmentTime: factor.enrollmentTime ?? undefined,
      };
    });
  } catch {
    return [];
  }
}
