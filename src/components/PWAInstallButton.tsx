import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  Loader2,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../context/PWAInstallContext';

interface PWAInstallButtonProps {
  variant?: 'header' | 'compact' | 'settings';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  className = '',
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    platformHint,
    isHttps,
    isInIframe,
    swStatus,
    installing,
    installOutcome,
    install,
  } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  const standaloneUrl =
    typeof window !== 'undefined' ? window.location.href : '/';

  const installGuideModal = showGuideModal ? (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dhub-pwa-guide-title"
      onClick={() => setShowGuideModal(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-2xl space-y-4 text-left"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/pwa-192x192.png"
              alt="D Hub Studios app icon"
              className="w-10 h-10 rounded-xl border border-slate-200 shrink-0"
            />
            <div>
              <h3
                id="dhub-pwa-guide-title"
                className="text-base font-bold text-slate-900"
              >
                {isIOS
                  ? 'Install D Hub on iPhone / iPad'
                  : 'Install D Hub Studios App'}
              </h3>
              <p className="text-xs text-slate-500">
                {isIOS
                  ? 'Add to your Home Screen via Safari'
                  : 'Standalone desktop and mobile app instructions'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuideModal(false)}
            aria-label="Close installation guide"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="space-y-2.5 text-xs sm:text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3.5">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Open D Hub Studios in <strong>Safari</strong> and tap the{' '}
                <strong className="inline-flex items-center gap-1">
                  <Share className="w-3.5 h-3.5 inline text-indigo-600" /> Share
                </strong>{' '}
                button in your browser toolbar.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Scroll down and tap <strong>Add to Home Screen</strong>, then confirm <strong>D Hub</strong>.
              </span>
            </li>
          </ol>
        ) : (
          <div className="space-y-3 text-xs text-slate-700">
            {isInIframe && (
              <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 space-y-2">
                <p className="font-semibold text-indigo-950">
                  Embedded Preview Detected
                </p>
                <p className="text-indigo-900 leading-relaxed">
                  Browsers block native PWA install prompts inside embedded frames. Open D Hub Studios in its own HTTPS tab to install directly.
                </p>
                <a
                  href={standaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Standalone Tab
                </a>
              </div>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <Smartphone className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">
                    Android (Chrome / Edge)
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    Open the browser menu (⋮) and choose{' '}
                    <strong>Install app</strong> or{' '}
                    <strong>Add to Home screen</strong>.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 pt-2 border-t border-slate-200/80">
                <Laptop className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900">
                    {platformHint === 'macos'
                      ? 'macOS (Chrome, Edge, or Safari)'
                      : 'Windows & macOS Desktop'}
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    In Chrome or Edge, click the{' '}
                    <strong>Install icon</strong> in the address bar (or menu
                    &rarr; <strong>Save and share / Apps &rarr; Install D Hub Studios</strong>).
                    On macOS Safari 17+, choose{' '}
                    <strong>File &rarr; Add to Dock</strong>.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowGuideModal(false)}
          className="w-full min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          Got It
        </button>
      </div>
    </div>
  ) : null;

  if (variant === 'settings') {
    return (
      <>
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex items-start gap-3">
              <img
                src="/pwa-192x192.png"
                alt="D Hub Studios application icon"
                className="w-11 h-11 rounded-xl border border-slate-200 shrink-0"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    Install D Hub Studios App
                  </h2>
                  {isInstalled ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" />
                      Installed
                    </span>
                  ) : isInstallable ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                      Ready to Install
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Install D Hub Studios as a standalone mobile or desktop app with offline asset caching and direct home-screen launch.
                </p>
              </div>
            </div>

            <div className="shrink-0">
              {isInstalled ? (
                <div className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Running in Standalone Mode
                </div>
              ) : isInstallable ? (
                <button
                  type="button"
                  disabled={installing}
                  onClick={() => void install()}
                  className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  {installing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  Install App
                </button>
              ) : isIOS ? (
                <button
                  type="button"
                  onClick={() => setShowGuideModal(true)}
                  className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
                >
                  <Smartphone className="w-4 h-4 text-indigo-600" />
                  Install on iPhone / iPad
                </button>
              ) : isInIframe ? (
                <a
                  href={standaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-xl transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open Standalone URL to Install
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowGuideModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 hover:bg-slate-200/70 rounded-xl transition-colors cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5 text-indigo-600" />
                  View Install Steps
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">App Identity</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                D Hub Studios (D Hub) · Standalone
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Service Worker</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {swStatus === 'active'
                  ? 'Active & Registered'
                  : swStatus === 'checking'
                    ? 'Registering...'
                    : swStatus === 'error'
                      ? 'Registration Error'
                      : 'Not Supported'}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">Connection Security</p>
              <p className="font-semibold text-slate-900 mt-0.5">
                {isHttps ? 'HTTPS Secure Context' : 'HTTPS Required for PWA'}
              </p>
            </div>
          </div>

          {!isInstalled && installOutcome === 'dismissed' && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
              Installation prompt was dismissed. You can install anytime from your browser menu or address bar.
            </p>
          )}

          {!isInstalled && !isInstallable && !isIOS && (
            <p className="text-xs text-slate-500 leading-relaxed">
              {isInIframe
                ? 'Browsers disable the native Install App prompt inside embedded preview frames. Open D Hub Studios directly in its own HTTPS browser tab to trigger Android, Windows, or macOS installation.'
                : 'If your browser install prompt does not appear automatically (such as Safari on macOS or Firefox), open your browser menu or click "View Install Steps" above for platform-specific instructions.'}
            </p>
          )}
        </section>
        {installGuideModal}
      </>
    );
  }

  // Header & Compact variants automatically hide once running in installed standalone mode
  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        disabled={installing}
        onClick={() => void install()}
        title="Install D Hub Studios App"
        aria-label="Install D Hub Studios App"
        className={
          variant === 'compact'
            ? `inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[36px] sm:min-h-[38px] text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${className}`
            : `inline-flex items-center justify-center gap-1.5 px-3 h-9 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${className}`
        }
      >
        {installing ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>Install App</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuideModal(true)}
        title={isIOS ? 'Install D Hub on iPhone / iPad' : 'Install D Hub Studios App'}
        aria-label={isIOS ? 'Install D Hub on iPhone / iPad' : 'Install D Hub Studios App'}
        className={
          variant === 'compact'
            ? `inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[36px] sm:min-h-[38px] text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${className}`
            : `inline-flex items-center justify-center gap-1.5 px-3 h-9 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${className}`
        }
      >
        <Download className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
        <span>Install App</span>
      </button>
      {installGuideModal}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Cached workspace assets active.</span>
    </div>
  );
};
