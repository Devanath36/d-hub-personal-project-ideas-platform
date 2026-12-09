import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import {
  refreshCurrentUserVerification,
  resendVerificationEmail,
} from '../services/authService';
import { DHubLogo } from './DHubLogo';
import { FooterCopyright } from './FooterCopyright';

interface VerifyEmailScreenProps {
  user: User;
  initialNotice?: string | null;
  onVerified: () => void;
  onSignOut: () => Promise<void>;
}

export const VerifyEmailScreen: React.FC<VerifyEmailScreenProps> = ({
  user,
  initialNotice = null,
  onVerified,
  onSignOut,
}) => {
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(initialNotice);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleResend = async () => {
    setErrorMessage(null);
    setInfoMessage(null);
    setSending(true);
    try {
      await resendVerificationEmail(user);
      setInfoMessage(
        `Verification email sent to ${user.email || 'your account email'}.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to send verification email.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleCheckStatus = async () => {
    setErrorMessage(null);
    setInfoMessage(null);
    setChecking(true);
    try {
      const verified = await refreshCurrentUserVerification(user);
      if (verified) {
        onVerified();
      } else {
        setErrorMessage(
          'Email is still marked as unverified. Please click the verification link in your inbox, then tap Continue.'
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to refresh verification status.'
      );
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col bg-slate-50 text-slate-900">
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex flex-col items-center text-center">
            <DHubLogo size="lg" />
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              Verify your email to unlock D Hub Studios
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Signed in as{' '}
              <span className="font-semibold text-slate-900">
                {user.email}
              </span>
              . Open the verification link sent to your inbox, then continue to access your D Hub Studios workspace.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs sm:text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs sm:text-sm text-emerald-800"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={checking}
              onClick={handleCheckStatus}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
            >
              {checking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>I&apos;ve Verified — Continue</span>
            </button>

            <button
              type="button"
              disabled={sending}
              onClick={handleResend}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MailCheck className="w-4 h-4" />
              )}
              <span>Send Verification Email</span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out / Use Another Account</span>
            </button>
          </div>
        </div>
      </div>

      <FooterCopyright variant="plain" />
    </div>
  );
};
