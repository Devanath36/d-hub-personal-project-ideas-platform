import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  DEMO_ACCOUNT_USERNAME,
  DemoAccountStatusResponse,
  fetchDemoAccountStatus,
  loadRememberMePreference,
  requestPasswordReset,
  saveRememberMePreference,
  signInWithGoogleAccount,
  signInWithIdentifierAndPassword,
  validateLoginInputs,
} from '../services/authService';
import { DHubLogo } from './DHubLogo';
import { FooterCopyright } from './FooterCopyright';
import { FuturisticBackdrop } from './FuturisticBackdrop';

interface LoginScreenProps {
  onBackToWelcome: () => void;
  onAuthSuccess?: (user: User) => void | Promise<void>;
  externalError?: string | null;
  withBackdrop?: boolean;
}

type AuthScreenMode = 'signin' | 'forgot_password';

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onBackToWelcome,
  onAuthSuccess,
  externalError = null,
  withBackdrop = true,
}) => {
  const [mode, setMode] = useState<AuthScreenMode>('signin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [demoSelected, setDemoSelected] = useState(false);
  const [demoPanelOpen, setDemoPanelOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [demoStatus, setDemoStatus] = useState<DemoAccountStatusResponse | null>(
    null
  );
  const [rememberMe, setRememberMe] = useState<boolean>(() =>
    loadRememberMePreference()
  );

  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const identifierInputRef = useRef<HTMLInputElement | null>(null);

  const [fieldErrors, setFieldErrors] = useState<{
    identifier?: string;
    password?: string;
  }>({});
  const [authError, setAuthError] = useState<string | null>(null);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(
    null
  );

  const [signingInWithPassword, setSigningInWithPassword] = useState(false);
  const [signingInWithGoogle, setSigningInWithGoogle] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  const isBusy =
    signingInWithPassword || signingInWithGoogle || sendingReset;

  const displayedError = authError || externalError;

  useEffect(() => {
    let active = true;
    fetchDemoAccountStatus()
      .then((data) => {
        if (active) setDemoStatus(data);
      })
      .catch(() => {
        // Non-blocking status check
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRememberMeChange = (checked: boolean) => {
    setRememberMe(checked);
    saveRememberMePreference(checked);
  };

  const handleCopyDemoUserId = async () => {
    try {
      await navigator.clipboard.writeText(DEMO_ACCOUNT_USERNAME);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Clipboard blocked in restricted browser frame
    }
  };

  const handleSelectDemoAccount = () => {
    setMode('signin');
    setDemoSelected(true);
    setDemoPanelOpen(true);
    setIdentifier(DEMO_ACCOUNT_USERNAME);
    setPassword('');
    setShowPassword(false);
    setFieldErrors({});
    setAuthError(null);
    setResetSuccessMessage(null);
    window.setTimeout(() => {
      passwordInputRef.current?.focus();
    }, 30);
  };

  const handleClearDemoAccount = () => {
    setDemoSelected(false);
    setIdentifier('');
    setPassword('');
    setFieldErrors({});
    setAuthError(null);
    window.setTimeout(() => {
      identifierInputRef.current?.focus();
    }, 30);
  };

  const handleDemoActionSignIn = async () => {
    if (identifier.trim().toLowerCase() !== DEMO_ACCOUNT_USERNAME || !password) {
      handleSelectDemoAccount();
      return;
    }
    setAuthError(null);
    setResetSuccessMessage(null);
    const validation = validateLoginInputs(DEMO_ACCOUNT_USERNAME, password);
    if (validation.passwordError) {
      setFieldErrors({ password: validation.passwordError });
      passwordInputRef.current?.focus();
      return;
    }
    setFieldErrors({});
    setSigningInWithPassword(true);
    try {
      const signedInUser = await signInWithIdentifierAndPassword(
        DEMO_ACCOUNT_USERNAME,
        password,
        rememberMe
      );
      await onAuthSuccess?.(signedInUser);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in with the Demo Account.'
      );
    } finally {
      setSigningInWithPassword(false);
    }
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
    setSigningInWithPassword(true);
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
          : 'Unable to sign in. Please check your credentials and try again.'
      );
    } finally {
      setSigningInWithPassword(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setResetSuccessMessage(null);
    setFieldErrors({});
    setSigningInWithGoogle(true);
    try {
      const signedInUser = await signInWithGoogleAccount(rememberMe);
      await onAuthSuccess?.(signedInUser);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Unable to complete Google Sign-In. Please try again.'
      );
    } finally {
      setSigningInWithGoogle(false);
    }
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setResetSuccessMessage(null);

    const trimmed = identifier.trim();
    if (!trimmed) {
      setFieldErrors({
        identifier: 'Enter your User ID or account email address.',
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

  const configuredDemoEntry = demoStatus?.demoAccounts?.[0];

  return (
    <div className="min-h-[100dvh] w-full flex flex-col relative overflow-x-clip text-slate-900">
      {withBackdrop && <FuturisticBackdrop variant="adaptive" />}

      {/* Top Minimal App Bar */}
      <header className="relative z-10 w-full px-4 sm:px-8 h-16 flex items-center justify-between shrink-0 max-w-6xl mx-auto">
        <button
          type="button"
          onClick={onBackToWelcome}
          className="inline-flex items-center gap-1.5 px-3 min-h-[44px] text-sm font-medium text-slate-700 hover:text-slate-950 bg-white/85 backdrop-blur-md border border-slate-200/80 rounded-xl transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Welcome</span>
        </button>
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
              {mode === 'signin' ? 'Sign in to D Hub' : 'Reset your password'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {mode === 'signin'
                ? 'Welcome back. Sign in with Firebase Authentication to open your workspace.'
                : 'Enter your User ID or registered email address to receive a Firebase reset link.'}
            </p>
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
              {demoSelected && (
                <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-teal-50/90 border border-teal-200 flex items-center justify-between gap-2 text-xs text-teal-900">
                  <span>
                    Backup Demo Account selected. Enter your demo password below.
                  </span>
                  <button
                    type="button"
                    onClick={handleClearDemoAccount}
                    className="font-semibold text-teal-700 hover:underline shrink-0 cursor-pointer"
                  >
                    Switch
                  </button>
                </div>
              )}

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
                    User ID or Email
                  </label>
                  <input
                    ref={identifierInputRef}
                    id="dhub-login-id"
                    type="text"
                    name="identifier"
                    autoComplete="username"
                    disabled={isBusy}
                    value={identifier}
                    onChange={(e) => {
                      const next = e.target.value;
                      setIdentifier(next);
                      setDemoSelected(
                        next.trim().toLowerCase() === DEMO_ACCOUNT_USERNAME
                      );
                      if (fieldErrors.identifier) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          identifier: undefined,
                        }));
                      }
                    }}
                    placeholder="Enter User ID or email"
                    className={`w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-white/95 border rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all ${
                      fieldErrors.identifier
                        ? 'border-red-400'
                        : 'border-slate-300/90'
                    }`}
                  />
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
                      ref={passwordInputRef}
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
                    onClick={() => {
                      setMode('forgot_password');
                      setAuthError(null);
                      setResetSuccessMessage(null);
                      setFieldErrors({});
                    }}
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
                  {signingInWithPassword ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <span>Sign In</span>
                  )}
                </button>
              </form>

              {/* OR Divider */}
              <div className="relative my-5 flex items-center">
                <div className="flex-1 border-t border-slate-200/90" />
                <span className="px-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  OR
                </span>
                <div className="flex-1 border-t border-slate-200/90" />
              </div>

              {/* Google Sign-In */}
              <button
                type="button"
                disabled={isBusy}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300/90 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
              >
                {signingInWithGoogle ? (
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

              {/* Demo Account Section */}
              <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/90 overflow-hidden">
                <button
                  type="button"
                  disabled={isBusy}
                  aria-expanded={demoPanelOpen}
                  onClick={() => setDemoPanelOpen((prev) => !prev)}
                  className="w-full px-3.5 min-h-[42px] flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 hover:bg-slate-100/80 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                    <span>Demo Account</span>
                  </span>
                  {demoPanelOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>

                {demoPanelOpen && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200/70 space-y-2.5 text-xs">
                    {/* Configured Demo Account */}
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200/80 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900">
                          Backup Demo Account
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            configuredDemoEntry?.configured
                              ? 'text-emerald-600'
                              : 'text-amber-600'
                          }`}
                        >
                          {configuredDemoEntry?.configured
                            ? 'Configured'
                            : 'Email Link Pending'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 bg-slate-50 px-2.5 py-1.5 rounded-md border border-slate-200/70">
                        <div className="min-w-0">
                          <span className="text-[11px] text-slate-500">
                            User ID:{' '}
                          </span>
                          <span className="font-mono font-semibold text-slate-900">
                            {DEMO_ACCOUNT_USERNAME}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyDemoUserId}
                          aria-label="Copy demo User ID"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer shrink-0"
                        >
                          {copiedId ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>

                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        Password is not displayed in client code for security. Enter your configured demo password in the Password field, then click Demo Login.
                      </p>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={handleDemoActionSignIn}
                        className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>
                          {demoSelected && password
                            ? 'Demo Login Now'
                            : 'Select Demo User ID'}
                        </span>
                      </button>
                    </div>

                    {/* Transparent Role Availability Summary */}
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Primary Admin credentials are private and never exposed publicly. Additional roles (Seller, Customer, Operator) do not exist in this Firebase D Hub project.
                    </p>
                  </div>
                )}
              </div>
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
                  User ID or Email Address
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
                    placeholder="Devanath2026 or email"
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
                onClick={() => {
                  setMode('signin');
                  setAuthError(null);
                  setResetSuccessMessage(null);
                  setFieldErrors({});
                }}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100/80 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>
            </form>
          )}

          {/* Privacy & Security Footer */}
          <div className="mt-5 pt-4 border-t border-slate-200/80 flex items-start gap-2 text-xs text-slate-500">
            <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
            <p>
              Secured with Firebase Authentication. Primary password recovery uses Forgot Password above, and the Backup Demo Account stays strictly isolated from Primary data.
            </p>
          </div>
        </div>
      </main>

      <FooterCopyright variant="glass" />
    </div>
  );
};
