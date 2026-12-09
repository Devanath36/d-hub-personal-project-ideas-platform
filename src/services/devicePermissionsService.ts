export type DevicePermissionId =
  | 'camera'
  | 'photos'
  | 'files'
  | 'microphone'
  | 'notifications'
  | 'location';

export type DevicePermissionStatus =
  | 'granted'
  | 'denied'
  | 'prompt'
  | 'restricted'
  | 'unsupported'
  | 'not_required';

export type PlatformOS =
  | 'android'
  | 'ios'
  | 'windows'
  | 'macos'
  | 'linux'
  | 'other';

export type PlatformBrowser =
  | 'chrome'
  | 'edge'
  | 'firefox'
  | 'safari'
  | 'other';

export interface PlatformEnvironmentInfo {
  os: PlatformOS;
  osLabel: string;
  browser: PlatformBrowser;
  browserLabel: string;
  isPWA: boolean;
  isMobile: boolean;
  isSecureContext: boolean;
  isInIframe: boolean;
  supportsCameraGetUserMedia: boolean;
  supportsMobileCameraCapture: boolean;
  supportsMicrophoneGetUserMedia: boolean;
  supportsSpeechRecognition: boolean;
  supportsFilePicker: boolean;
  supportsNotificationApi: boolean;
}

export interface DevicePermissionDescriptor {
  id: DevicePermissionId;
  name: string;
  status: DevicePermissionStatus;
  statusDetail: string;
  whyNeeded: string;
  privacyNote: string;
  howToEnable: string[];
  howToDisable: string[];
  canRequestInApp: boolean;
  canRetry: boolean;
  requiredByFeature: boolean;
  featureArea: string;
  supportsNativePickerFallback?: boolean;
}

const SESSION_EXPLAINED_PREFIX = 'dhub_perm_explained_v1_';
const SESSION_OUTCOME_PREFIX = 'dhub_perm_last_state_v1_';

function safeStorageGet(key: string): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private mode issues
  }
}

export function hasSeenPermissionExplanation(id: DevicePermissionId): boolean {
  return safeStorageGet(`${SESSION_EXPLAINED_PREFIX}${id}`) === '1';
}

export function markPermissionExplanationSeen(id: DevicePermissionId): void {
  safeStorageSet(`${SESSION_EXPLAINED_PREFIX}${id}`, '1');
}

function rememberRuntimeOutcome(
  id: DevicePermissionId,
  status: DevicePermissionStatus
): void {
  try {
    if (typeof window === 'undefined') return;
    window.sessionStorage.setItem(`${SESSION_OUTCOME_PREFIX}${id}`, status);
  } catch {
    // Ignore sessionStorage errors
  }
}

function readRememberedRuntimeOutcome(
  id: DevicePermissionId
): DevicePermissionStatus | null {
  try {
    if (typeof window === 'undefined') return null;
    const val = window.sessionStorage.getItem(`${SESSION_OUTCOME_PREFIX}${id}`);
    if (
      val === 'granted' ||
      val === 'denied' ||
      val === 'prompt' ||
      val === 'restricted' ||
      val === 'unsupported'
    ) {
      return val;
    }
    return null;
  } catch {
    return null;
  }
}

export function getPlatformEnvironmentInfo(): PlatformEnvironmentInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      os: 'other',
      osLabel: 'Unknown Device',
      browser: 'other',
      browserLabel: 'Unknown Browser',
      isPWA: false,
      isMobile: false,
      isSecureContext: false,
      isInIframe: false,
      supportsCameraGetUserMedia: false,
      supportsMobileCameraCapture: false,
      supportsMicrophoneGetUserMedia: false,
      supportsSpeechRecognition: false,
      supportsFilePicker: false,
      supportsNotificationApi: false,
    };
  }

  const ua = navigator.userAgent || '';
  const platform = (navigator.platform || '').toLowerCase();
  const maxTouchPoints = navigator.maxTouchPoints || 0;

  let os: PlatformOS = 'other';
  if (/android/i.test(ua)) {
    os = 'android';
  } else if (
    /iphone|ipad|ipod/i.test(ua) ||
    (/macintosh/i.test(ua) && maxTouchPoints > 1)
  ) {
    os = 'ios';
  } else if (/win/i.test(platform) || /windows/i.test(ua)) {
    os = 'windows';
  } else if (/mac/i.test(platform) || /macintosh|mac os x/i.test(ua)) {
    os = 'macos';
  } else if (/linux/i.test(platform) || /linux/i.test(ua)) {
    os = 'linux';
  }

  const osLabelMap: Record<PlatformOS, string> = {
    android: 'Android',
    ios: 'iPhone / iPad (iOS)',
    windows: 'Windows',
    macos: 'macOS',
    linux: 'Linux',
    other: 'Web Device',
  };

  let browser: PlatformBrowser = 'other';
  if (/edg\//i.test(ua) || /edgios\//i.test(ua) || /edga\//i.test(ua)) {
    browser = 'edge';
  } else if (/firefox|fxios/i.test(ua)) {
    browser = 'firefox';
  } else if (/chrome|crios/i.test(ua) && !/edg/i.test(ua)) {
    browser = 'chrome';
  } else if (/safari/i.test(ua) && !/chrome|crios|edg/i.test(ua)) {
    browser = 'safari';
  }

  const browserLabelMap: Record<PlatformBrowser, string> = {
    chrome: 'Google Chrome',
    edge: 'Microsoft Edge',
    firefox: 'Mozilla Firefox',
    safari: 'Apple Safari',
    other: 'Web Browser',
  };

  const navStandalone = (navigator as Navigator & { standalone?: boolean })
    .standalone;
  const isPWA = Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
      navStandalone === true
  );

  const isMobile = os === 'android' || os === 'ios';
  const isSecureContext = Boolean(window.isSecureContext);
  let isInIframe = false;
  try {
    isInIframe = window.self !== window.top;
  } catch {
    isInIframe = true;
  }

  const hasGetUserMedia = Boolean(
    navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function'
  );

  const winWithSpeech = window as Window & {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  const supportsSpeechRecognition = Boolean(
    winWithSpeech.SpeechRecognition || winWithSpeech.webkitSpeechRecognition
  );

  return {
    os,
    osLabel: osLabelMap[os],
    browser,
    browserLabel: browserLabelMap[browser],
    isPWA,
    isMobile,
    isSecureContext,
    isInIframe,
    supportsCameraGetUserMedia: hasGetUserMedia,
    supportsMobileCameraCapture: isMobile && typeof document !== 'undefined',
    supportsMicrophoneGetUserMedia: hasGetUserMedia,
    supportsSpeechRecognition,
    supportsFilePicker: typeof document !== 'undefined',
    supportsNotificationApi: 'Notification' in window,
  };
}

function checkFeaturePolicyAllowed(
  feature: 'camera' | 'microphone' | 'geolocation'
): boolean | null {
  if (typeof document === 'undefined') return null;
  const docAny = document as Document & {
    permissionsPolicy?: { allowsFeature?: (name: string) => boolean };
    featurePolicy?: { allowsFeature?: (name: string) => boolean };
  };
  try {
    if (docAny.permissionsPolicy?.allowsFeature) {
      return docAny.permissionsPolicy.allowsFeature(feature);
    }
    if (docAny.featurePolicy?.allowsFeature) {
      return docAny.featurePolicy.allowsFeature(feature);
    }
  } catch {
    return null;
  }
  return null;
}

async function queryBrowserPermission(
  name: 'camera' | 'microphone' | 'geolocation' | 'notifications'
): Promise<PermissionState | null> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.permissions ||
    typeof navigator.permissions.query !== 'function'
  ) {
    return null;
  }
  try {
    const result = await navigator.permissions.query({
      name: name as PermissionName,
    });
    return result.state;
  } catch {
    return null;
  }
}

function getCameraGuidance(env: PlatformEnvironmentInfo): {
  howToEnable: string[];
  howToDisable: string[];
} {
  if (env.os === 'ios') {
    return {
      howToEnable: [
        env.isPWA
          ? 'Open iPhone/iPad Settings → Apps → Safari (or this installed PWA) → Camera and set it to Allow.'
          : 'Tap the aA / Page Settings icon in Safari’s address bar → Website Settings → Camera → Allow.',
        'Also confirm iOS Settings → Privacy & Security → Camera allows your browser.',
      ],
      howToDisable: [
        'Tap the address bar website settings icon → Camera → Deny, or revoke access in iOS Settings → Privacy & Security → Camera.',
      ],
    };
  }

  if (env.os === 'android') {
    return {
      howToEnable: [
        'Tap the lock/tune icon beside the website URL → Permissions → Camera → Allow.',
        'If still blocked, check Android Settings → Apps → your browser (or installed D Hub PWA) → Permissions → Camera.',
      ],
      howToDisable: [
        'Tap the site settings icon in the address bar → Permissions → Camera → Block.',
      ],
    };
  }

  if (env.browser === 'safari') {
    return {
      howToEnable: [
        'In macOS Safari, choose Safari → Settings for This Website (or Websites → Camera) and set Camera to Allow.',
        'Confirm macOS System Settings → Privacy & Security → Camera permits Safari.',
      ],
      howToDisable: [
        'Open Safari → Websites → Camera and switch this site to Ask or Deny.',
      ],
    };
  }

  if (env.browser === 'firefox') {
    return {
      howToEnable: [
        'Click the camera/permissions icon in the Firefox address bar, clear any temporary block on Camera, and retry.',
        'Or open Firefox Settings → Privacy & Security → Permissions → Camera → Settings to allow this site.',
      ],
      howToDisable: [
        'Click the address bar permissions badge in Firefox and remove or block Camera access.',
      ],
    };
  }

  return {
    howToEnable: [
      `Click the tune/lock icon to the left of the URL in ${env.browserLabel} → Site settings → set Camera to Allow.`,
      env.os === 'macos'
        ? 'Also verify macOS System Settings → Privacy & Security → Camera allows your browser.'
        : env.os === 'windows'
          ? 'Also verify Windows Settings → Privacy & security → Camera allows desktop browser apps.'
          : 'Reload or click Retry after updating browser camera permissions.',
    ],
    howToDisable: [
      `Click the tune/lock icon beside the URL in ${env.browserLabel} and switch Camera back to Ask or Block.`,
    ],
  };
}

function getMicrophoneGuidance(env: PlatformEnvironmentInfo): {
  howToEnable: string[];
  howToDisable: string[];
} {
  if (env.os === 'ios') {
    return {
      howToEnable: [
        'Tap the website settings icon in Safari’s address bar → Website Settings → Microphone → Allow.',
        'Also check iPhone/iPad Settings → Privacy & Security → Microphone for your browser.',
      ],
      howToDisable: [
        'Change Microphone to Deny in Safari Website Settings or iOS Settings → Privacy & Security → Microphone.',
      ],
    };
  }

  if (env.os === 'android') {
    return {
      howToEnable: [
        'Tap the site settings icon beside the URL → Permissions → Microphone → Allow.',
        'If blocked at system level, open Android Settings → Apps → Browser / D Hub PWA → Permissions → Microphone.',
      ],
      howToDisable: [
        'Tap the site settings icon in the address bar → Permissions → Microphone → Block.',
      ],
    };
  }

  if (env.browser === 'safari') {
    return {
      howToEnable: [
        'Open Safari → Settings for This Website (or Websites → Microphone) and change Microphone to Allow.',
        'Verify macOS System Settings → Privacy & Security → Microphone includes Safari.',
      ],
      howToDisable: [
        'Open Safari → Websites → Microphone and set this site to Ask or Deny.',
      ],
    };
  }

  return {
    howToEnable: [
      `Click the tune/lock icon in ${env.browserLabel}’s address bar → Site settings → set Microphone to Allow.`,
      env.os === 'macos'
        ? 'Verify macOS System Settings → Privacy & Security → Microphone permits your browser.'
        : env.os === 'windows'
          ? 'Verify Windows Settings → Privacy & security → Microphone allows browser access.'
          : 'Click Retry after updating your browser microphone permissions.',
    ],
    howToDisable: [
      `Click the address bar site settings icon in ${env.browserLabel} and switch Microphone to Ask or Block.`,
    ],
  };
}

function getNotificationsGuidance(env: PlatformEnvironmentInfo): {
  howToEnable: string[];
  howToDisable: string[];
} {
  if (env.os === 'ios') {
    return {
      howToEnable: [
        env.isPWA
          ? 'Open iPhone/iPad Settings → Notifications → D Hub Studios and enable Allow Notifications.'
          : 'On iPhone/iPad (iOS 16.4+), add D Hub Studios to your Home Screen (Share → Add to Home Screen) to enable web notifications.',
      ],
      howToDisable: [
        'Disable notifications in iOS Settings → Notifications → D Hub Studios.',
      ],
    };
  }

  if (env.os === 'android') {
    return {
      howToEnable: [
        'Tap the site settings icon beside the URL → Permissions → Notifications → Allow.',
        'Verify Android Settings → Apps → Browser / D Hub Studios → Notifications is enabled.',
      ],
      howToDisable: [
        'Tap the site settings icon in the address bar → Permissions → Notifications → Block.',
      ],
    };
  }

  if (env.browser === 'safari') {
    return {
      howToEnable: [
        'Open Safari → Settings → Websites → Notifications and set this website to Allow.',
        'Check macOS System Settings → Notifications → Safari.',
      ],
      howToDisable: [
        'Open Safari → Settings → Websites → Notifications and set this site to Deny.',
      ],
    };
  }

  return {
    howToEnable: [
      `Click the tune/lock icon beside the URL in ${env.browserLabel} → Notifications → Allow, then click Retry.`,
    ],
    howToDisable: [
      `Click the address bar site settings icon in ${env.browserLabel} and set Notifications to Block.`,
    ],
  };
}

function getPhotosAndFilesGuidance(
  kind: 'photos' | 'files',
  env: PlatformEnvironmentInfo
): {
  howToEnable: string[];
  howToDisable: string[];
} {
  const targetLabel = kind === 'photos' ? 'Photos & Videos' : 'Files & Documents';
  if (env.os === 'ios') {
    return {
      howToEnable: [
        'When attaching media, choose Photo Library, Take Photo, or Choose Files from the native iOS sheet.',
        `If photo selection is limited, open iPhone/iPad Settings → Privacy & Security → Photos → ${env.browserLabel} and allow Full or Selected Photos access.`,
      ],
      howToDisable: [
        'D Hub Studios only sees the exact photos or files you explicitly pick; revoke photo access anytime in iOS Settings → Privacy & Security → Photos.',
      ],
    };
  }
  if (env.os === 'android') {
    return {
      howToEnable: [
        `Tap Choose ${kind === 'photos' ? 'Photos' : 'Files'} to open Android’s system picker (only selected items are shared).`,
        `If blocked by Android, check Settings → Apps → ${env.browserLabel} → Permissions → ${targetLabel}.`,
      ],
      howToDisable: [
        'No background storage access is held. Only individual files you tap in the system picker are readable.',
      ],
    };
  }
  return {
    howToEnable: [
      `Click Choose ${kind === 'photos' ? 'Photos' : 'Documents'} inside any project or idea to select specific files using ${env.osLabel}’s built-in file dialog.`,
    ],
    howToDisable: [
      'Browsers never grant background folder access to standard file pickers—cancel the dialog anytime to share nothing.',
    ],
  };
}

export async function inspectDevicePermission(
  id: DevicePermissionId,
  env: PlatformEnvironmentInfo = getPlatformEnvironmentInfo()
): Promise<DevicePermissionDescriptor> {
  if (id === 'camera') {
    const guidance = getCameraGuidance(env);
    const policyAllowed = checkFeaturePolicyAllowed('camera');
    let status: DevicePermissionStatus = 'prompt';
    let statusDetail = 'Ask before opening camera';

    if (!env.isSecureContext) {
      status = 'restricted';
      statusDetail = 'Requires HTTPS secure context';
    } else if (policyAllowed === false) {
      status = 'restricted';
      statusDetail = env.supportsMobileCameraCapture
        ? 'Live camera blocked by frame policy; native camera picker available'
        : 'Blocked by embedded frame Permissions-Policy';
    } else if (!env.supportsCameraGetUserMedia && !env.supportsMobileCameraCapture) {
      status = 'unsupported';
      statusDetail = 'Camera capture API unavailable on this device/browser';
    } else {
      const queried = await queryBrowserPermission('camera');
      const remembered = readRememberedRuntimeOutcome('camera');
      if (queried === 'granted') {
        status = 'granted';
        statusDetail = 'Allowed for D Hub Studios';
      } else if (queried === 'denied') {
        status = 'denied';
        statusDetail = 'Blocked in browser or OS settings';
      } else if (queried === 'prompt') {
        status = remembered === 'restricted' ? 'restricted' : 'prompt';
        statusDetail =
          status === 'restricted'
            ? 'Blocked by device/frame restriction'
            : 'Ask when you take a photo';
      } else if (remembered) {
        status = remembered;
        statusDetail =
          remembered === 'granted'
            ? 'Allowed during current session'
            : remembered === 'denied'
              ? 'Denied in browser prompt or OS settings'
              : remembered === 'restricted'
                ? 'Restricted by browser/frame context'
                : 'No accessible camera detected';
      } else if (!env.supportsCameraGetUserMedia && env.supportsMobileCameraCapture) {
        status = 'prompt';
        statusDetail = 'Uses native mobile camera picker on demand';
      }
    }

    return {
      id: 'camera',
      name: 'Camera Access',
      status,
      statusDetail,
      whyNeeded:
        'Capture whiteboard sketches, architecture diagrams, or hardware prototype photos directly into project and idea attachments.',
      privacyNote:
        'Camera activates only when you click Take Photo and stops immediately when you close the capture dialog. Captured photos are attached only after your confirmation.',
      howToEnable: guidance.howToEnable,
      howToDisable: guidance.howToDisable,
      canRequestInApp:
        env.isSecureContext &&
        policyAllowed !== false &&
        env.supportsCameraGetUserMedia &&
        status !== 'unsupported',
      canRetry: env.supportsCameraGetUserMedia || env.supportsMobileCameraCapture,
      requiredByFeature: true,
      featureArea: 'Project & Idea Attachments',
      supportsNativePickerFallback: env.supportsMobileCameraCapture,
    };
  }

  if (id === 'photos') {
    const guidance = getPhotosAndFilesGuidance('photos', env);
    const status: DevicePermissionStatus = env.supportsFilePicker
      ? 'prompt'
      : 'unsupported';
    return {
      id: 'photos',
      name: 'Photos & Gallery Access',
      status,
      statusDetail: env.supportsFilePicker
        ? 'On-demand system photo picker'
        : 'Photo picker unavailable',
      whyNeeded:
        'Attach screenshots, UI mockups, and reference photos from your device gallery to projects and ideas (single or multiple selection).',
      privacyNote:
        'D Hub Studios uses the operating system’s scoped photo picker and never requests broad photo library scanning or background access.',
      howToEnable: guidance.howToEnable,
      howToDisable: guidance.howToDisable,
      canRequestInApp: false,
      canRetry: env.supportsFilePicker,
      requiredByFeature: true,
      featureArea: 'Project & Idea Image Uploads',
    };
  }

  if (id === 'files') {
    const guidance = getPhotosAndFilesGuidance('files', env);
    const status: DevicePermissionStatus = env.supportsFilePicker
      ? 'prompt'
      : 'unsupported';
    return {
      id: 'files',
      name: 'File & Document Access',
      status,
      statusDetail: env.supportsFilePicker
        ? 'On-demand system file picker'
        : 'File picker unavailable',
      whyNeeded:
        'Attach PDFs, Word documents, Markdown specs, CSVs, JSON configs, and ZIP archives (up to 4 MB per file) or import workspace backups.',
      privacyNote:
        'Only files you explicitly choose in your device’s native file picker are read. D Hub Studios does not request unrestricted filesystem access.',
      howToEnable: guidance.howToEnable,
      howToDisable: guidance.howToDisable,
      canRequestInApp: false,
      canRetry: env.supportsFilePicker,
      requiredByFeature: true,
      featureArea: 'Attachments & Backup Restore',
    };
  }

  if (id === 'microphone') {
    const guidance = getMicrophoneGuidance(env);
    const policyAllowed = checkFeaturePolicyAllowed('microphone');
    let status: DevicePermissionStatus = 'prompt';
    let statusDetail = env.supportsSpeechRecognition
      ? 'Ask before voice dictation'
      : 'Mic hardware supported (live speech-to-text varies by browser)';

    if (!env.isSecureContext) {
      status = 'restricted';
      statusDetail = 'Requires HTTPS secure context';
    } else if (policyAllowed === false) {
      status = 'restricted';
      statusDetail = 'Blocked by embedded frame Permissions-Policy';
    } else if (!env.supportsMicrophoneGetUserMedia) {
      status = 'unsupported';
      statusDetail = 'Microphone capture API unavailable in this browser';
    } else {
      const queried = await queryBrowserPermission('microphone');
      const remembered = readRememberedRuntimeOutcome('microphone');
      if (queried === 'granted') {
        status = 'granted';
        statusDetail = env.supportsSpeechRecognition
          ? 'Allowed for voice input in AI Chat'
          : 'Mic allowed (note: SpeechRecognition unavailable in this browser)';
      } else if (queried === 'denied') {
        status = 'denied';
        statusDetail = 'Blocked in browser or OS settings';
      } else if (queried === 'prompt') {
        status = remembered === 'restricted' ? 'restricted' : 'prompt';
        statusDetail =
          status === 'restricted'
            ? 'Blocked by device/frame restriction'
            : 'Ask when you click Voice Input';
      } else if (remembered) {
        status = remembered;
        statusDetail =
          remembered === 'granted'
            ? 'Allowed during current session'
            : remembered === 'denied'
              ? 'Denied in browser prompt or OS settings'
              : 'Restricted or unavailable';
      }
    }

    return {
      id: 'microphone',
      name: 'Microphone Access',
      status,
      statusDetail,
      whyNeeded:
        'Dictate prompts and engineering notes hands-free inside AI Chat using voice-to-text.',
      privacyNote:
        'Microphone is activated strictly when you start voice input and stops immediately when you stop dictating or close AI Chat.',
      howToEnable: guidance.howToEnable,
      howToDisable: guidance.howToDisable,
      canRequestInApp:
        env.isSecureContext &&
        policyAllowed !== false &&
        env.supportsMicrophoneGetUserMedia &&
        status !== 'unsupported',
      canRetry: env.supportsMicrophoneGetUserMedia,
      requiredByFeature: true,
      featureArea: 'AI Chat Voice Input',
    };
  }

  if (id === 'notifications') {
    const guidance = getNotificationsGuidance(env);
    let status: DevicePermissionStatus = 'prompt';
    let statusDetail = 'Ask before enabling alerts';

    if (!env.supportsNotificationApi) {
      status = env.os === 'ios' && !env.isPWA ? 'restricted' : 'unsupported';
      statusDetail =
        env.os === 'ios' && !env.isPWA
          ? 'Install to iOS Home Screen (PWA) to enable web notifications'
          : 'Notifications API unavailable in this browser';
    } else if (!env.isSecureContext) {
      status = 'restricted';
      statusDetail = 'Requires HTTPS secure context';
    } else {
      const perm = Notification.permission;
      if (perm === 'granted') {
        status = 'granted';
        statusDetail = 'Allowed for deadline alerts & daily summaries';
      } else if (perm === 'denied') {
        status = 'denied';
        statusDetail = 'Blocked in browser or OS settings';
      } else {
        status = 'prompt';
        statusDetail = 'Not enabled yet (ask on confirmation)';
      }
    }

    return {
      id: 'notifications',
      name: 'Notifications',
      status,
      statusDetail,
      whyNeeded:
        'Deliver upcoming project deadline reminders, overdue alerts, and optional daily workspace activity summaries.',
      privacyNote:
        'Notifications are never requested automatically on startup and only send reminders for your enabled alert preferences.',
      howToEnable: guidance.howToEnable,
      howToDisable: guidance.howToDisable,
      canRequestInApp:
        env.supportsNotificationApi &&
        env.isSecureContext &&
        status === 'prompt',
      canRetry: env.supportsNotificationApi && env.isSecureContext,
      requiredByFeature: true,
      featureArea: 'Deadline Alerts & Daily Summaries',
    };
  }

  // Location: passive inspection only — NO feature in D Hub requests geolocation
  const queriedGeo = await queryBrowserPermission('geolocation');
  return {
    id: 'location',
    name: 'Location Access',
    status: 'not_required',
    statusDetail:
      queriedGeo === 'granted'
        ? 'Not required by D Hub (browser previously allowed)'
        : queriedGeo === 'denied'
          ? 'Not required by D Hub (browser set to blocked)'
          : 'Not required — never requested',
    whyNeeded:
      'D Hub Studios currently has no feature that uses GPS or physical location. Local timezone formatting for your dashboard clock uses browser time APIs without location access.',
    privacyNote:
      'Location permission will never be prompted unless you explicitly use a future location-enabled feature.',
    howToEnable: [
      'No action needed. Location access stays off because no active D Hub Studios workflow requires your coordinates.',
    ],
    howToDisable: [
      'Already unused. D Hub Studios does not collect, query, or store device geolocation.',
    ],
    canRequestInApp: false,
    canRetry: false,
    requiredByFeature: false,
    featureArea: 'Not Required',
  };
}

export async function inspectAllDevicePermissions(): Promise<{
  environment: PlatformEnvironmentInfo;
  permissions: DevicePermissionDescriptor[];
}> {
  const environment = getPlatformEnvironmentInfo();
  const ids: DevicePermissionId[] = [
    'camera',
    'photos',
    'files',
    'microphone',
    'notifications',
    'location',
  ];
  const permissions = await Promise.all(
    ids.map((id) => inspectDevicePermission(id, environment))
  );
  return { environment, permissions };
}

export interface PermissionRequestOutcome {
  status: DevicePermissionStatus;
  errorMessage?: string;
}

function mapMediaErrorToStatus(
  err: unknown,
  env: PlatformEnvironmentInfo,
  kind: 'camera' | 'microphone'
): PermissionRequestOutcome {
  const domErr = err as { name?: string; message?: string } | undefined;
  const name = domErr?.name || '';
  const msg = (domErr?.message || '').toLowerCase();

  if (name === 'SecurityError' || msg.includes('permissions policy')) {
    rememberRuntimeOutcome(kind, 'restricted');
    return {
      status: 'restricted',
      errorMessage: `${
        kind === 'camera' ? 'Camera' : 'Microphone'
      } access is restricted by the current browser security or embedded frame policy.`,
    };
  }

  if (
    name === 'NotFoundError' ||
    name === 'DevicesNotFoundError' ||
    name === 'OverconstrainedError'
  ) {
    rememberRuntimeOutcome(kind, 'unsupported');
    return {
      status: 'unsupported',
      errorMessage: `No usable ${
        kind === 'camera' ? 'camera' : 'microphone'
      } hardware was found on this device.`,
    };
  }

  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      status: 'restricted',
      errorMessage: `Your ${
        kind === 'camera' ? 'camera' : 'microphone'
      } appears to be in use by another application or temporarily locked by ${env.osLabel}.`,
    };
  }

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    const policy = checkFeaturePolicyAllowed(kind);
    if (policy === false) {
      rememberRuntimeOutcome(kind, 'restricted');
      return {
        status: 'restricted',
        errorMessage: `${
          kind === 'camera' ? 'Camera' : 'Microphone'
        } access is restricted in this embedded preview frame.`,
      };
    }
    rememberRuntimeOutcome(kind, 'denied');
    return {
      status: 'denied',
      errorMessage: `${
        kind === 'camera' ? 'Camera' : 'Microphone'
      } permission was denied. Enable it in your browser or device settings and try again.`,
    };
  }

  return {
    status: 'denied',
    errorMessage:
      domErr?.message ||
      `Unable to access ${kind === 'camera' ? 'camera' : 'microphone'}.`,
  };
}

export async function requestCameraPermissionOnly(): Promise<PermissionRequestOutcome> {
  const env = getPlatformEnvironmentInfo();
  if (!env.isSecureContext) {
    return {
      status: 'restricted',
      errorMessage: 'Camera access requires a secure HTTPS connection.',
    };
  }
  if (!env.supportsCameraGetUserMedia) {
    return {
      status: env.supportsMobileCameraCapture ? 'prompt' : 'unsupported',
      errorMessage: env.supportsMobileCameraCapture
        ? undefined
        : 'Live camera capture is not supported in this browser.',
    };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach((track) => track.stop());
    rememberRuntimeOutcome('camera', 'granted');
    return { status: 'granted' };
  } catch (err) {
    return mapMediaErrorToStatus(err, env, 'camera');
  }
}

export async function requestMicrophonePermissionOnly(): Promise<PermissionRequestOutcome> {
  const env = getPlatformEnvironmentInfo();
  if (!env.isSecureContext) {
    return {
      status: 'restricted',
      errorMessage: 'Microphone access requires a secure HTTPS connection.',
    };
  }
  if (!env.supportsMicrophoneGetUserMedia) {
    return {
      status: 'unsupported',
      errorMessage: 'Microphone access is not supported in this browser.',
    };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    rememberRuntimeOutcome('microphone', 'granted');
    return { status: 'granted' };
  } catch (err) {
    return mapMediaErrorToStatus(err, env, 'microphone');
  }
}

export async function requestNotificationPermissionOnly(): Promise<PermissionRequestOutcome> {
  const env = getPlatformEnvironmentInfo();
  if (!env.supportsNotificationApi) {
    const status = env.os === 'ios' && !env.isPWA ? 'restricted' : 'unsupported';
    return {
      status,
      errorMessage:
        status === 'restricted'
          ? 'Install D Hub Studios to your iOS Home Screen first to enable web notifications.'
          : 'Browser notifications are not supported in this environment.',
    };
  }
  if (!env.isSecureContext) {
    return {
      status: 'restricted',
      errorMessage: 'Notifications require an HTTPS connection.',
    };
  }

  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') return { status: 'granted' };
    if (result === 'denied') {
      return {
        status: 'denied',
        errorMessage:
          'Notifications were blocked. Update site notification settings in your browser to allow them.',
      };
    }
    return { status: 'prompt' };
  } catch (err) {
    return {
      status: 'restricted',
      errorMessage:
        err instanceof Error ? err.message : 'Unable to request notifications.',
    };
  }
}

export function getPermissionStatusLabel(status: DevicePermissionStatus): string {
  switch (status) {
    case 'granted':
      return 'Granted';
    case 'denied':
      return 'Denied';
    case 'prompt':
      return 'Prompt';
    case 'restricted':
      return 'Restricted';
    case 'unsupported':
      return 'Unsupported';
    case 'not_required':
      return 'Not Required';
  }
}
