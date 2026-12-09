import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import {
  loadRememberMePreference,
  requestPasswordReset,
  saveRememberMePreference,
  signInWithGitHubAccount,
  signInWithGoogleAccount,
  signInWithIdentifierAndPassword,
  signInWithLinkedInAccount,
  signUpWithEmailAndPasswordAccount,
  validateLoginInputs,
  validateSignUpInputs,
} from '../services/authService';
import { DHubLogo } from './DHubLogo';
import { FooterCopyright } from './FooterCopyright';
import { FuturisticBackdrop } from './FuturisticBackdrop';
import { PWAInstallButton } from './PWAInstallButton';

interface LoginScreenProps {
  onBackToWelcome: () => void;
  onAuthSuccess?: (
    user: User,
    meta?: { verificationEmailSent?: boolean; newlyRegistered?: boolean }
  ) => void | Promise<void>;
  externalError?: string | null;
  withBackdrop?: boolean;
}

type AuthScreenMode = 'signin' | 'signup' | 'forgot_password';
type SigningProvider =
  | 'password'
  | 'signup'
  | 'google'
  | 'github'
  | 'linkedin'
  | null;

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onBackToWelcome,
  onAuthSuccess,
  externalError = null,
  withBackdrop = true,
}) => {
  const [mode, setMode] = useState<AuthScreenMode>('signin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState<boolean>(() =>
    loadRememberMePreference()
  );

  const [fieldErrors, setFieldErrors] = useState<{
    identifier?: string;
    password?: string;
    fullName?: string;
    signUpEmail?: string;
    signUpPassword?: string;
    confirmPassword?: string;
  }>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(
    null
  );

  const [signingInProvider, setSigningInProvider] =
    useState<SigningProvider>(null);
  const [sendingReset, setSendingReset] = useState(false);

  const isBusy = signingInProvider !== null || sendingReset;

  const displayedError = authError || externalError;

  const switchMode = (nextMode: AuthScreenMode) => {
    setMode(nextMode);
    setAuthError(null);
    setResetSuccessMessage(null);
    setFieldErrors({});
  };

  const handleRememberMeChange = (checked: boolean) => {
    setRememberMe(checked);
    saveRememberMePreference(checked);
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setResetSuccessMessage(null);

    const validation = validateLoginInputs(identifier, password);
    if (validation.identifierError || validation.passwordError) {
      setFieldErrors({
        identifier: validation.identifierError,
        password: validation.passwordError,
      });
      return;
    }

    setFieldErrors({});
    setSigningInProvider('password');
    try {
      const signedInUser = await signInWithIdentifierAndPassword(
        identifier,
        password,
        rememberMe
      );
      await onAuthSuccess?.(signedInUser);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Unable to log in. Please check your credentials and try again.'
      );
    } finally {
      setSigningInProvider(null);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setResetSuccessMessage(null);

    const validation = validateSignUpInputs(
      fullName,
      signUpEmail,
      signUpPassword,
      confirmPassword
    );
    if (
      validation.fullNameError ||
      validation.emailError ||
      validation.passwordError ||
      validation.confirmPasswordError
    ) {
      setFieldErrors({
        fullName: validation.fullNameError,
        signUpEmail: validation.emailError,
        signUpPassword: validation.passwordError,
        confirmPassword: validation.confirmPasswordError,
      });
      return;
    }

    setFieldErrors({});
    setSigningInProvider('signup');
    try {
      const result = await signUpWithEmailAndPasswordAccount({
        fullName,
        email: signUpEmail,
        password: signUpPassword,
        rememberMe,
      });
      await onAuthSuccess?.(result.user, {
        verificationEmailSent: result.verificationEmailSent,
        newlyRegistered: true,
      });
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Unable to create your account right now. Please try again.'
      );
    } finally {
      setSigningInProvider(null);
    }
  };

  const handleSocialSignIn = async (
    provider: 'google' | 'github' | 'linkedin'
  ) => {
    setAuthError(null);
    setResetSuccessMessage(null);
    setFieldErrors({});
    setSigningInProvider(provider);
    try {
      const signedInUser =
        provider === 'google'
          ? await signInWithGoogleAccount(rememberMe)
          : provider === 'github'
            ? await signInWithGitHubAccount(rememberMe)
            : await signInWithLinkedInAccount(rememberMe);
      await onAuthSuccess?.(signedInUser);
    } catch (err) {
      const label =
        provider === 'google'
          ? 'Google'
          : provider === 'github'
            ? 'GitHub'
            : 'LinkedIn';
      setAuthError(
        err instanceof Error
          ? err.message
          : `Unable to complete ${label} Sign-In. Please try again.`
      );
    } finally {
      setSigningInProvider(null);
    }
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setResetSuccessMessage(null);

    const trimmed = identifier.trim();
    if (!trimmed) {
      setFieldErrors({
        identifier: 'Enter your registered email address or User ID.',
      });
      return;
    }
    setFieldErrors({});
    setSendingReset(true);
    try {
      const { message } = await requestPasswordReset(trimmed);
      setResetSuccessMessage(message);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Unable to send password reset email.'
      );
    } finally {
      setSendingReset(false);
    }
  };

  const headerTitle =
    mode === 'signup'
      ? 'Create a D Hub Studios Account'
      : mode === 'forgot_password'
        ? 'Reset your password'
        : 'Sign in to D Hub Studios';

  const headerSubtitle =
    mode === 'signup'
      ? 'Create your account with email verification to plan, build, and track your projects.'
      : mode === 'forgot_password'
        ? 'Enter your registered email address or User ID to receive a Firebase password reset link.'
        : 'Plan. Build. Innovate. Sign in with Google, Email, or social providers to open your workspace.';

  return (
    <div className="min-h-[100dvh] w-full flex flex-col relative overflow-x-clip text-slate-900">
      {withBackdrop && <FuturisticBackdrop variant="adaptive" />}

      {/* Top Minimal App Bar */}
      <header className="relative z-10 w-full px-4 sm:px-8 h-16 flex items-center justify-between gap-2 shrink-0 max-w-6xl mx-auto">
        <button
          type="button"
          onClick={onBackToWelcome}
          className="inline-flex items-center gap-1.5 px-3 min-h-[44px] text-sm font-medium text-slate-700 hover:text-slate-950 bg-white/85 backdrop-blur-md border border-slate-200/80 rounded-xl transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Welcome</span>
        </button>
        <PWAInstallButton variant="compact" />
      </header>

      {/* Centered Glassmorphism Authentication Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 pb-8 pt-2">
        <div className="relative w-full max-w-md bg-white/88 backdrop-blur-xl border border-slate-200/80 rounded-2xl p-5 sm:p-8 shadow-[0_24px_64px_rgba(15,23,42,0.10)] overflow-hidden motion-safe:animate-[dhubLoginScaleIn_380ms_cubic-bezier(0.16,1,0.3,1)_both]">
          {/* Multi-spectrum top accent hairline */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-rose-500 via-purple-500 via-blue-500 to-amber-400"
          />

          <div className="flex flex-col items-center text-center mb-6">
            <div className="mb-3.5 p-1 rounded-2xl bg-gradient-to-br from-rose-500/15 via-purple-500/15 to-amber-400/20">
              <DHubLogo size="lg" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {headerTitle}
            </h1>
            {mode !== 'forgot_password' && (
              <p className="mt-1 text-xs italic font-medium text-slate-500">
                A Nexora Labs Creation
              </p>
            )}
            <p className="mt-1.5 text-sm text-slate-600">{headerSubtitle}</p>
          </div>

          {displayedError && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-red-50/90 border border-red-200 flex items-start gap-2.5 text-xs sm:text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{displayedError}</span>
            </div>
          )}

          {resetSuccessMessage && (
            <div
              role="status"
              className="mb-5 p-3.5 rounded-xl bg-emerald-50/90 border border-emerald-200 flex items-start gap-2.5 text-xs sm:text-sm text-emerald-800"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{resetSuccessMessage}</span>
            </div>
          )}

          {mode === 'signin' ? (
            <>
              <form
                onSubmit={handlePasswordSignIn}
                noValidate
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="dhub-login-id"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="dhub-login-id"
                      type="text"
                      inputMode="email"
                      name="identifier"
                      autoComplete="username"
                      disabled={isBusy}
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        if (fieldErrors.identifier) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            identifier: undefined,
                          }));
                        }
                      }}
                      placeholder="name@example.com or User ID"
                      className={`w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm bg-white/95 border rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all ${
                        fieldErrors.identifier
                          ? 'border-red-400'
                          : 'border-slate-300/90'
                      }`}
                    />
                  </div>
                  {fieldErrors.identifier && (
                    <p className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.identifier}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="dhub-login-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="dhub-login-password"
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete="current-password"
                      disabled={isBusy}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            password: undefined,
                          }));
                        }
                      }}
                      placeholder="Enter your password"
                      className={`w-full min-h-[44px] pl-3.5 pr-11 py-2.5 text-base sm:text-sm bg-white/95 border rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all ${
                        fieldErrors.password
                          ? 'border-red-400'
                          : 'border-slate-300/90'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="inline-flex items-center gap-2 min-h-[38px] text-xs font-medium text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      disabled={isBusy}
                      onChange={(e) => handleRememberMeChange(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500/30 cursor-pointer"
                    />
                    <span>Keep me signed in</span>
                  </label>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => switchMode('forgot_password')}
                    className="min-h-[38px] px-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer disabled:opacity-50"
                  >
                    Forgot Password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:via-indigo-500 hover:to-purple-500 shadow-[0_8px_24px_rgba(79,70,229,0.28)] active:scale-[0.99] rounded-xl transition-all cursor-pointer disabled:opacity-60"
                >
                  {signingInProvider === 'password' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Logging in...</span>
                    </>
                  ) : (
                    <span>Login</span>
                  )}
                </button>
              </form>

              <div className="mt-4 text-center">
                <p className="text-xs sm:text-sm text-slate-600">
                  New to D Hub Studios?{' '}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => switchMode('signup')}
                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer disabled:opacity-50"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Create a New Account</span>
                  </button>
                </p>
              </div>

              {/* OR Divider */}
              <div className="relative my-5 flex items-center">
                <div className="flex-1 border-t border-slate-200/90" />
                <span className="px-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  OR
                </span>
                <div className="flex-1 border-t border-slate-200/90" />
              </div>

              {/* Social OAuth Providers */}
              <div className="space-y-2.5">
                {/* Continue with Google */}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSocialSignIn('google')}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300/90 hover:bg-slate-50 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  {signingInProvider === 'google' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                      <span>Connecting with Google...</span>
                    </>
                  ) : (
                    <>
                      <svg
                        className="w-4 h-4 shrink-0"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </>
                  )}
                </button>

                {/* Continue with GitHub */}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSocialSignIn('github')}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300/90 hover:bg-slate-50 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  {signingInProvider === 'github' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                      <span>Connecting with GitHub...</span>
                    </>
                  ) : (
                    <>
                      <svg
                        className="w-4 h-4 shrink-0 text-[#181717]"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          fillRule="evenodd"
                          clipRule="evenodd"
                          d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                        />
                      </svg>
                      <span>Continue with GitHub</span>
                    </>
                  )}
                </button>

                {/* Continue with LinkedIn */}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSocialSignIn('linkedin')}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300/90 hover:bg-slate-50 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  {signingInProvider === 'linkedin' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                      <span>Connecting with LinkedIn...</span>
                    </>
                  ) : (
                    <>
                      <svg
                        className="w-4 h-4 shrink-0"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          fill="#0A66C2"
                          d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"
                        />
                      </svg>
                      <span>Continue with LinkedIn</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : mode === 'signup' ? (
            <>
              <form
                onSubmit={handleEmailSignUp}
                noValidate
                className="space-y-3.5"
              >
                <div>
                  <label
                    htmlFor="dhub-signup-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="dhub-signup-name"
                      type="text"
                      name="fullName"
                      autoComplete="name"
                      maxLength={80}
                      disabled={isBusy}
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (fieldErrors.fullName) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            fullName: undefined,
                          }));
                        }
                      }}
                      placeholder="Enter your full name"
                      className={`w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm bg-white/95 border rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all ${
                        fieldErrors.fullName
                          ? 'border-red-400'
                          : 'border-slate-300/90'
                      }`}
                    />
                  </div>
                  {fieldErrors.fullName && (
                    <p className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="dhub-signup-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="dhub-signup-email"
                      type="email"
                      name="email"
                      autoComplete="email"
                      maxLength={160}
                      disabled={isBusy}
                      value={signUpEmail}
                      onChange={(e) => {
                        setSignUpEmail(e.target.value);
                        if (fieldErrors.signUpEmail) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            signUpEmail: undefined,
                          }));
                        }
                      }}
                      placeholder="name@example.com"
                      className={`w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm bg-white/95 border rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all ${
                        fieldErrors.signUpEmail
                          ? 'border-red-400'
                          : 'border-slate-300/90'
                      }`}
                    />
                  </div>
                  {fieldErrors.signUpEmail && (
                    <p className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.signUpEmail}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="dhub-signup-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="dhub-signup-password"
                      type={showSignUpPassword ? 'text' : 'password'}
                      name="new-password"
                      autoComplete="new-password"
                      disabled={isBusy}
                      value={signUpPassword}
                      onChange={(e) => {
                        setSignUpPassword(e.target.value);
                        if (fieldErrors.signUpPassword) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            signUpPassword: undefined,
                          }));
                        }
                      }}
                      placeholder="At least 6 characters"
                      className={`w-full min-h-[44px] pl-3.5 pr-11 py-2.5 text-base sm:text-sm bg-white/95 border rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all ${
                        fieldErrors.signUpPassword
                          ? 'border-red-400'
                          : 'border-slate-300/90'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignUpPassword((prev) => !prev)}
                      aria-label={
                        showSignUpPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                    >
                      {showSignUpPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.signUpPassword && (
                    <p className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.signUpPassword}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="dhub-signup-confirm-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      id="dhub-signup-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      name="confirm-password"
                      autoComplete="new-password"
                      disabled={isBusy}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (fieldErrors.confirmPassword) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            confirmPassword: undefined,
                          }));
                        }
                      }}
                      placeholder="Re-enter your password"
                      className={`w-full min-h-[44px] pl-3.5 pr-11 py-2.5 text-base sm:text-sm bg-white/95 border rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all ${
                        fieldErrors.confirmPassword
                          ? 'border-red-400'
                          : 'border-slate-300/90'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <p className="mt-1.5 text-xs text-red-600">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>

                <label className="inline-flex items-center gap-2 min-h-[36px] text-xs font-medium text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    disabled={isBusy}
                    onChange={(e) => handleRememberMeChange(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500/30 cursor-pointer"
                  />
                  <span>Keep me signed in on this device</span>
                </label>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:via-indigo-500 hover:to-purple-500 shadow-[0_8px_24px_rgba(79,70,229,0.28)] active:scale-[0.99] rounded-xl transition-all cursor-pointer disabled:opacity-60"
                >
                  {signingInProvider === 'signup' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creating account...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Create Account</span>
                    </>
                  )}
                </button>
              </form>

              <div className="mt-4 text-center">
                <p className="text-xs sm:text-sm text-slate-600">
                  Already have an account?{' '}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => switchMode('signin')}
                    className="font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer disabled:opacity-50"
                  >
                    Login with Email
                  </button>
                </p>
              </div>

              <div className="relative my-4 flex items-center">
                <div className="flex-1 border-t border-slate-200/90" />
                <span className="px-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  OR
                </span>
                <div className="flex-1 border-t border-slate-200/90" />
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleSocialSignIn('google')}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300/90 hover:bg-slate-50 shadow-[0_1px_2px_rgba(15,23,42,0.04)] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
              >
                {signingInProvider === 'google' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                    <span>Connecting with Google...</span>
                  </>
                ) : (
                  <>
                    <svg
                      className="w-4 h-4 shrink-0"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <form
              onSubmit={handlePasswordResetSubmit}
              noValidate
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="dhub-reset-id"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Email Address or User ID
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="dhub-reset-id"
                    type="text"
                    disabled={sendingReset}
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (fieldErrors.identifier) {
                        setFieldErrors({});
                      }
                    }}
                    placeholder="name@example.com or User ID"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm bg-white/95 border border-slate-300/90 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
                {fieldErrors.identifier && (
                  <p className="mt-1.5 text-xs text-red-600">
                    {fieldErrors.identifier}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={sendingReset}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:via-indigo-500 hover:to-purple-500 rounded-xl transition-all cursor-pointer disabled:opacity-60"
              >
                {sendingReset ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending reset email...</span>
                  </>
                ) : (
                  <span>Send Reset Link</span>
                )}
              </button>

              <button
                type="button"
                disabled={sendingReset}
                onClick={() => switchMode('signin')}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100/80 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Login</span>
              </button>
            </form>
          )}

          {/* Privacy & Security Footer */}
          <div className="mt-5 pt-4 border-t border-slate-200/80 flex items-start gap-2 text-xs text-slate-500">
            <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
            <p>
              Secured with Firebase Authentication. Passwords are never stored in Firestore.
            </p>
          </div>
        </div>
      </main>

      <FooterCopyright variant="glass" />
    </div>
  );
};
