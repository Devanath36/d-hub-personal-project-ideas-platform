import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type ServiceWorkerStatus =
  | 'checking'
  | 'active'
  | 'unsupported'
  | 'error';

export type PWAPlatformHint = 'android' | 'ios' | 'windows' | 'macos' | 'other';

export interface PWAInstallContextValue {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  platformHint: PWAPlatformHint;
  isHttps: boolean;
  isInIframe: boolean;
  swStatus: ServiceWorkerStatus;
  swScope: string | null;
  installing: boolean;
  installOutcome: 'accepted' | 'dismissed' | null;
  install: () => Promise<boolean>;
}

const PWAInstallContext = createContext<PWAInstallContextValue | null>(null);

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const matchStandalone = window.matchMedia?.(
    '(display-mode: standalone)'
  )?.matches;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
    true;
  return Boolean(matchStandalone || iosStandalone);
}

function detectIOSDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isClassicIOS = /iphone|ipad|ipod/.test(ua);
  const isIPadOS =
    window.navigator.platform === 'MacIntel' &&
    window.navigator.maxTouchPoints > 1;
  return isClassicIOS || isIPadOS;
}

function detectPlatformHint(): PWAPlatformHint {
  if (typeof window === 'undefined') return 'other';
  if (detectIOSDevice()) return 'ios';
  const ua = window.navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return 'android';
  if (/win/.test(ua)) return 'windows';
  if (/mac os x|macintosh/.test(ua)) return 'macos';
  return 'other';
}

export const PWAInstallProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() =>
    detectStandalone()
  );
  const [isIOS] = useState<boolean>(() => detectIOSDevice());
  const [platformHint] = useState<PWAPlatformHint>(() => detectPlatformHint());
  const [installing, setInstalling] = useState(false);
  const [installOutcome, setInstallOutcome] = useState<
    'accepted' | 'dismissed' | null
  >(null);

  const isHttps =
    typeof window !== 'undefined'
      ? window.location.protocol === 'https:' ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1'
      : true;

  const isInIframe =
    typeof window !== 'undefined'
      ? (() => {
          try {
            return window.self !== window.top;
          } catch {
            return true;
          }
        })()
      : false;

  const [swStatus, setSwStatus] = useState<ServiceWorkerStatus>(() =>
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator
      ? 'checking'
      : 'unsupported'
  );
  const [swScope, setSwScope] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateStandalone = () => {
      const standalone = detectStandalone();
      if (standalone) {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    };

    updateStandalone();

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
    mediaQuery?.addEventListener?.('change', updateStandalone);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setInstallOutcome(null);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setInstallOutcome('accepted');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      mediaQuery?.removeEventListener?.('change', updateStandalone);
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      setSwStatus('unsupported');
      return;
    }

    let mounted = true;

    const syncRegistration = async () => {
      try {
        const existing = await navigator.serviceWorker.getRegistration('/');
        if (!mounted) return;
        if (existing?.active || existing?.installing || existing?.waiting) {
          setSwStatus('active');
          setSwScope(existing.scope || '/');
          return;
        }
        const readyReg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<null>((resolve) =>
            window.setTimeout(() => resolve(null), 4000)
          ),
        ]);
        if (!mounted) return;
        if (readyReg) {
          setSwStatus('active');
          setSwScope(readyReg.scope || '/');
        }
      } catch {
        if (mounted) setSwStatus('error');
      }
    };

    void syncRegistration();

    const onSwRegistered = (ev: Event) => {
      const custom = ev as CustomEvent<ServiceWorkerRegistration | undefined>;
      if (!mounted) return;
      setSwStatus('active');
      setSwScope(custom.detail?.scope || '/');
    };

    const onSwError = () => {
      if (!mounted) return;
      setSwStatus('error');
    };

    window.addEventListener('dhub-sw-registered', onSwRegistered);
    window.addEventListener('dhub-sw-error', onSwError);

    return () => {
      mounted = false;
      window.removeEventListener('dhub-sw-registered', onSwRegistered);
      window.removeEventListener('dhub-sw-error', onSwError);
    };
  }, []);

  const install = useCallback(async (): Promise<boolean> => {
    if (!deferredPrompt || installing) return false;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      setInstallOutcome(outcome);
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
        return true;
      }
      setDeferredPrompt(null);
      return false;
    } catch {
      return false;
    } finally {
      setInstalling(false);
    }
  }, [deferredPrompt, installing]);

  const value = useMemo<PWAInstallContextValue>(
    () => ({
      isInstallable: Boolean(deferredPrompt) && !isInstalled,
      isInstalled,
      isIOS,
      platformHint,
      isHttps,
      isInIframe,
      swStatus,
      swScope,
      installing,
      installOutcome,
      install,
    }),
    [
      deferredPrompt,
      isInstalled,
      isIOS,
      platformHint,
      isHttps,
      isInIframe,
      swStatus,
      swScope,
      installing,
      installOutcome,
      install,
    ]
  );

  return (
    <PWAInstallContext.Provider value={value}>
      {children}
    </PWAInstallContext.Provider>
  );
};

export function usePWAInstall(): PWAInstallContextValue {
  const ctx = useContext(PWAInstallContext);
  if (!ctx) {
    return {
      isInstallable: false,
      isInstalled: false,
      isIOS: false,
      platformHint: 'other',
      isHttps: true,
      isInIframe: false,
      swStatus: 'unsupported',
      swScope: null,
      installing: false,
      installOutcome: null,
      install: async () => false,
    };
  }
  return ctx;
}
