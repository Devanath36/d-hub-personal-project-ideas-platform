import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  AlertCircle,
  Archive,
  Bell,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  DatabaseBackup,
  FolderKanban,
  GitCompareArrows,
  Info,
  Kanban,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  MessageSquare,
  MonitorCheck,
  MoreHorizontal,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserCog,
  X,
  XCircle,
} from 'lucide-react';
import { auth } from './firebase';
import {
  AccountPermissions,
  ActivityRecord,
  AssistantContextSelection,
  Attachment,
  ChatMessage,
  DbotChatSession,
  Idea,
  IdeaFormInput,
  NavSection,
  Project,
  ProjectFormInput,
  ProjectStatus,
  ToastMessage,
  TrashRecord,
  UploadProgressItem,
  WorkspaceLandingSection,
} from './types';
import {
  createProject,
  subscribeProjects,
  updateProject,
  updateProjectProgress,
  updateProjectStatus,
} from './services/projectService';
import {
  createIdea,
  subscribeIdeas,
  updateIdea,
} from './services/ideaService';
import {
  buildFileKey,
  deleteAttachmentRecord,
  subscribeAttachments,
  uploadAttachment,
} from './services/storageService';
import { subscribeActivities } from './services/activityService';
import {
  clearAllTrash,
  moveIdeaToTrash,
  moveProjectToTrash,
  permanentlyDeleteTrashItem,
  restoreFromTrash,
  subscribeTrash,
} from './services/trashService';
import {
  DEFAULT_ASSISTANT_CONTEXT,
  createNewDbotSession,
  deriveDbotSessionTitle,
  findDuplicateIdeaByTitle,
  loadDbotSessions,
  saveDbotSessions,
  streamGeneralChatMessage,
} from './services/aiService';
import {
  clampProgress,
  getDisplayProgress,
  getFriendlyErrorMessage,
  validateFileForUpload,
} from './utils/validation';
import { applyTheme } from './utils/theme';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DHubLogo } from './components/DHubLogo';
import { FooterCopyright } from './components/FooterCopyright';
import { FuturisticBackdrop } from './components/FuturisticBackdrop';
import { SplashScreen, SplashStagePhase } from './components/SplashScreen';
import { WelcomeScreen } from './components/WelcomeScreen';
import { LoginScreen } from './components/LoginScreen';
import { VerifyEmailScreen } from './components/VerifyEmailScreen';
import { SettingsProfileView } from './components/SettingsProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { MilestoneConfettiOverlay } from './components/MilestoneConfettiOverlay';
import {
  SPLASH_EXIT_DURATION_MS,
  computeStartupFrame,
} from './utils/startupSequence';
import {
  SessionExpiredOrRevokedError,
  checkActiveSessionHealth,
  fetchAuthSession,
  getRestrictedDefaultPermissions,
  signOutCurrentUser,
} from './services/authService';
import { syncUserProfile } from './services/userProfileService';
import { loadPrimaryWorkspaceSettings } from './services/workspaceSettingsService';

function isStandalonePwaLaunch(): boolean {
  if (typeof window === 'undefined') return false;
  const matchStandalone = window.matchMedia?.('(display-mode: standalone)')?.matches;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(matchStandalone || iosStandalone);
}
import { DashboardView } from './components/DashboardView';
import { ProjectsListView } from './components/ProjectsListView';
import { ProjectsTimelineView } from './components/ProjectsTimelineView';
import { ProjectDetailView } from './components/ProjectDetailView';
import { ProjectFormModal } from './components/ProjectFormModal';
import { IdeasListView } from './components/IdeasListView';
import { IdeaDetailView } from './components/IdeaDetailView';
import { IdeaFormModal } from './components/IdeaFormModal';
import { AiChatPanel } from './components/AiChatPanel';
import { ProjectComparisonPanel } from './components/ProjectComparisonPanel';
import { ProjectCalendarView } from './components/ProjectCalendarView';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { KanbanBoardView } from './components/KanbanBoardView';
import { BackupRestoreView } from './components/BackupRestoreView';
import { TrashView } from './components/TrashView';
import { NotificationCenterModal } from './components/NotificationCenterModal';
import {
  DailySummaryDigest,
  DeadlineAlertItem,
  NotificationFeedItem,
  NotificationSettings,
  buildDeadlineNotificationPayload,
  computeDailySummaryDigest,
  computeDeadlineAlerts,
  evaluateAndDispatchScheduledNotifications,
  getBrowserNotificationPermission,
  initializeFcmSession,
  loadNotificationSettings,
  saveNotificationSettings,
  showLocalNotification,
} from './services/notificationService';

interface NavGroupItem {
  id: NavSection;
  label: string;
  count?: number;
  icon: React.ComponentType<{ className?: string }>;
}

const VALID_NAV_SECTIONS = new Set<NavSection>([
  'dashboard',
  'ideas',
  'projects_all',
  'kanban',
  'projects_timeline',
  'calendar',
  'projects_completed',
  'projects_in_progress',
  'projects_upcoming',
  'projects_archived',
  'projects_dropped',
  'ai_chat',
  'dbot_compare',
  'settings_profile',
  'settings_security',
  'settings_sessions',
  'settings_permissions',
  'settings_about',
  'backup',
  'trash',
]);

function parseHashNav(): NavSection | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (raw === 'assistant') return 'ai_chat';
  if (raw === 'settings') return 'settings_profile';
  if (raw === 'permissions') return 'settings_permissions';
  if (raw === 'about') return 'settings_about';
  if (raw === 'analytics' || raw === 'achievements' || raw === 'activities') {
    return 'dashboard';
  }
  return VALID_NAV_SECTIONS.has(raw as NavSection) ? (raw as NavSection) : null;
}

function mapLandingSectionToNav(
  section: WorkspaceLandingSection | undefined
): NavSection {
  switch (section) {
    case 'projects_all':
      return 'projects_all';
    case 'ideas':
      return 'ideas';
    case 'kanban':
      return 'kanban';
    case 'assistant':
      return 'ai_chat';
    case 'dashboard':
    default:
      return 'dashboard';
  }
}

type StartupGate = 'welcome' | 'login' | 'authenticated';

function DevTrackWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authInitError, setAuthInitError] = useState<string | null>(null);
  const [authRetryNonce, setAuthRetryNonce] = useState(0);
  const [sessionSettled, setSessionSettled] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [splashExiting, setSplashExiting] = useState(false);
  const [startupProgress, setStartupProgress] = useState(0);
  const [startupPhase, setStartupPhase] =
    useState<SplashStagePhase>('initializing');
  const [startupStatusText, setStartupStatusText] = useState(
    'Initializing D Hub Studios...'
  );
  // Every full page refresh must strictly begin at Step 1 ('welcome') -> Step 2 ('login') -> 'authenticated'
  const [startupGate, setStartupGate] = useState<StartupGate>('welcome');
  const [loginNoticeError, setLoginNoticeError] = useState<string | null>(null);
  const [verifyEmailNotice, setVerifyEmailNotice] = useState<string | null>(null);
  const [showLoginSuccessTransition, setShowLoginSuccessTransition] =
    useState(false);
  const [verificationTick, setVerificationTick] = useState(0);
  const [accountPermissions, setAccountPermissions] =
    useState<AccountPermissions>(() => getRestrictedDefaultPermissions());
  const [workspaceSubtitle, setWorkspaceSubtitle] =
    useState<string>('Personal Workspace');

  const startupStartMsRef = useRef<number>(
    typeof performance !== 'undefined' ? performance.now() : Date.now()
  );
  const authResolvedAtMsRef = useRef<number | null>(null);
  const startupGateRef = useRef<StartupGate>('welcome');
  startupGateRef.current = startupGate;
  const loginTransitionTimerRef = useRef<number | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [trashItems, setTrashItems] = useState<TrashRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifPermission, setNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(
    () => loadNotificationSettings('guest')
  );
  const [notifEnabling, setNotifEnabling] = useState(false);
  const [notifFeed, setNotifFeed] = useState<NotificationFeedItem[]>([]);

  // Modals
  const [projectModal, setProjectModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit' | 'convert';
    project?: Project;
    sourceIdea?: Idea;
    defaultStatus?: ProjectStatus;
  }>({ open: false, mode: 'create' });

  const [ideaModal, setIdeaModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    idea?: Idea;
  }>({ open: false, mode: 'create' });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressItem[]>([]);
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);

  const triggerMilestoneConfetti = useCallback(() => {
    setConfettiBurstKey((k) => k + 1);
  }, []);

  useEffect(() => {
    applyTheme('light');
  }, []);

  // Dbot AI Assistant state (all hooks declared before early returns)
  const [dbotSessions, setDbotSessions] = useState<DbotChatSession[]>([]);
  const [activeDbotSessionId, setActiveDbotSessionId] = useState<string>(
    () => createNewDbotSession().id
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatSending, setChatSending] = useState(false);
  const [floatingChatOpen, setFloatingChatOpen] = useState(false);
  const [assistantContext, setAssistantContext] =
    useState<AssistantContextSelection>(() => ({ ...DEFAULT_ASSISTANT_CONTEXT }));

  const handleUploadProgressUpdate = useCallback((item: UploadProgressItem) => {
    setUploadProgress((prev) => {
      const idx = prev.findIndex((p) => p.fileKey === item.fileKey);
      if (idx === -1) return [...prev, item];
      const next = [...prev];
      next[idx] = item;
      return next;
    });
  }, []);

  const pushToast = useCallback(
    (type: ToastMessage['type'], message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const isEmailVerified = Boolean(user?.emailVerified);
  const isVerifiedAuthenticated = Boolean(
    authReady && user && isEmailVerified && verificationTick >= 0
  );
  const isWorkspaceActive = Boolean(
    splashDone &&
      startupGate === 'authenticated' &&
      isVerifiedAuthenticated
  );

  const handleRetryStartupAuth = useCallback(() => {
    setAuthInitError(null);
    setAuthReady(false);
    setSessionSettled(false);
    authResolvedAtMsRef.current = null;
    startupStartMsRef.current =
      typeof performance !== 'undefined'
        ? performance.now() - 5700
        : Date.now() - 5700;
    setStartupProgress(85);
    setStartupPhase('verifying_auth');
    setStartupStatusText('Verifying secure connection...');
    setAuthRetryNonce((n) => n + 1);
  }, []);

  // Cleanup login transition timer on unmount
  useEffect(() => {
    return () => {
      if (loginTransitionTimerRef.current !== null) {
        window.clearTimeout(loginTransitionTimerRef.current);
      }
    };
  }, []);

  // Sync URL hash routes only after passing Welcome -> Login -> Verified Workspace
  useEffect(() => {
    if (!isWorkspaceActive) return;
    const targetHash = activeNav === 'dashboard' ? '' : `#${activeNav}`;
    if (window.location.hash !== targetHash) {
      const nextUrl = targetHash
        ? `${window.location.pathname}${window.location.search}${targetHash}`
        : `${window.location.pathname}${window.location.search}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }, [activeNav, isWorkspaceActive]);

  useEffect(() => {
    if (!isWorkspaceActive) return;
    const onHashChange = () => {
      const nextNav = parseHashNav();
      if (nextNav) {
        setActiveNav(nextNav);
        setSelectedProjectId(null);
        setSelectedIdeaId(null);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [isWorkspaceActive]);

  // Global Cmd/Ctrl + K shortcut for Global Search
  useEffect(() => {
    if (!isWorkspaceActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isWorkspaceActive]);

  // Single Firebase Auth listener + real authStateReady check & timeout guard
  useEffect(() => {
    let active = true;
    let settled = false;

    const timeoutId = window.setTimeout(() => {
      if (!active || settled) return;
      setAuthInitError(
        'Firebase Authentication initialization timed out. Please check your internet connection and try again.'
      );
    }, 15000);

    const markAuthSettled = (firebaseUser: User | null) => {
      if (!active) return;
      settled = true;
      window.clearTimeout(timeoutId);
      setAuthInitError(null);
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser || !firebaseUser.emailVerified) {
        setSessionSettled(true);
      } else {
        setSessionSettled(false);
      }
    };

    const unsub = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        if (!active) return;
        markAuthSettled(firebaseUser);
        if (!firebaseUser) {
          setProjects([]);
          setIdeas([]);
          setAttachments([]);
          setActivities([]);
          setTrashItems([]);
          setDbotSessions([]);
          setChatMessages([]);
          setActiveDbotSessionId(createNewDbotSession().id);
          setAssistantContext({ ...DEFAULT_ASSISTANT_CONTEXT });
          setAccountPermissions(getRestrictedDefaultPermissions());
          setWorkspaceSubtitle('Personal Workspace');
          setVerifyEmailNotice(null);
          setDataLoading(false);
          if (startupGateRef.current === 'authenticated') {
            setStartupGate('login');
          }
        } else {
          setLoginNoticeError(null);
          setDbotSessions(loadDbotSessions(firebaseUser.uid));
          setChatMessages([]);
          setActiveDbotSessionId(createNewDbotSession().id);
          setAssistantContext({ ...DEFAULT_ASSISTANT_CONTEXT });
          if (
            firebaseUser.emailVerified &&
            startupGateRef.current === 'welcome' &&
            isStandalonePwaLaunch()
          ) {
            setStartupGate('authenticated');
          }
        }
      },
      (err) => {
        if (!active) return;
        settled = true;
        window.clearTimeout(timeoutId);
        setAuthInitError(
          err instanceof Error && err.message
            ? err.message
            : 'Unable to verify Firebase Authentication session.'
        );
      }
    );

    void auth
      .authStateReady()
      .then(() => {
        if (!active || settled) return;
        markAuthSettled(auth.currentUser);
      })
      .catch((err) => {
        if (!active || settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        setAuthInitError(
          err instanceof Error && err.message
            ? err.message
            : 'Unable to initialize Firebase Authentication.'
        );
      });

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      unsub();
    };
  }, [authRetryNonce]);

  // Fetch server-verified session role & permissions when authenticated
  useEffect(() => {
    if (!isVerifiedAuthenticated || !user) return;
    let active = true;

    void syncUserProfile(user).catch(() => undefined);

    fetchAuthSession(user)
      .then((session) => {
        if (!active) return;
        setAccountPermissions(session.permissions);
        if (session.permissions.isAdmin) {
          loadPrimaryWorkspaceSettings()
            .then((ws) => {
              if (active && ws?.workspaceName) {
                setWorkspaceSubtitle(ws.workspaceName);
              } else if (active) {
                setWorkspaceSubtitle('Admin Workspace');
              }
            })
            .catch(() => {
              if (active) setWorkspaceSubtitle('Admin Workspace');
            });
        } else {
          setWorkspaceSubtitle('Personal Workspace');
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof SessionExpiredOrRevokedError) {
          setLoginNoticeError(err.message);
          if (startupGateRef.current === 'authenticated') {
            setStartupGate('login');
          }
          void signOutCurrentUser();
          return;
        }
        setAccountPermissions(getRestrictedDefaultPermissions());
      })
      .finally(() => {
        if (active) {
          setSessionSettled(true);
        }
      });

    return () => {
      active = false;
    };
  }, [isVerifiedAuthenticated, user]);

  // Explicit post-login handler from LoginScreen / VerifyEmailScreen enforcing role-based dashboard redirect
  const handleAuthSuccess = useCallback(
    async (
      authenticatedUser: User,
      meta?: { verificationEmailSent?: boolean; newlyRegistered?: boolean }
    ) => {
      setLoginNoticeError(null);
      setUser(authenticatedUser);
      setAuthReady(true);
      setSelectedProjectId(null);
      setSelectedIdeaId(null);
      setMoreMenuOpen(false);
      setFloatingChatOpen(false);

      if (!authenticatedUser.emailVerified) {
        if (meta?.newlyRegistered) {
          setVerifyEmailNotice(
            meta.verificationEmailSent
              ? `Account created! We sent a verification link to ${authenticatedUser.email || 'your email address'}. Please verify before opening your workspace.`
              : 'Account created! Tap "Send Verification Email" below to verify your email address before continuing.'
          );
        } else {
          setVerifyEmailNotice(null);
        }
        setSessionSettled(true);
        setStartupGate('authenticated');
        return;
      }

      setVerifyEmailNotice(null);
      void syncUserProfile(authenticatedUser).catch(() => undefined);

      if (loginTransitionTimerRef.current !== null) {
        window.clearTimeout(loginTransitionTimerRef.current);
      }
      setShowLoginSuccessTransition(true);
      loginTransitionTimerRef.current = window.setTimeout(() => {
        setShowLoginSuccessTransition(false);
        loginTransitionTimerRef.current = null;
      }, 750);

      try {
        const session = await fetchAuthSession(authenticatedUser);
        setAccountPermissions(session.permissions);

        if (session.permissions.isAdmin) {
          const ws = await loadPrimaryWorkspaceSettings().catch(() => null);
          setWorkspaceSubtitle(ws?.workspaceName || 'Admin Workspace');
          setActiveNav(mapLandingSectionToNav(ws?.defaultLandingSection));
        } else {
          setWorkspaceSubtitle('Personal Workspace');
          setActiveNav('dashboard');
        }

        setSessionSettled(true);
        setStartupGate('authenticated');
      } catch (err) {
        if (loginTransitionTimerRef.current !== null) {
          window.clearTimeout(loginTransitionTimerRef.current);
          loginTransitionTimerRef.current = null;
        }
        setShowLoginSuccessTransition(false);

        if (err instanceof SessionExpiredOrRevokedError) {
          setLoginNoticeError(err.message);
          setStartupGate('login');
          void signOutCurrentUser();
          return;
        }

        setAccountPermissions(getRestrictedDefaultPermissions());
        setWorkspaceSubtitle('Personal Workspace');
        setActiveNav('dashboard');
        setSessionSettled(true);
        setStartupGate('authenticated');
      }
    },
    []
  );

  // Throttled resume session health verification (keeps valid sessions across app switches; forces login if revoked/expired)
  useEffect(() => {
    if (!isWorkspaceActive || !user) return;
    let lastCheckedAt = Date.now();

    const handleVisibilityCheck = () => {
      if (document.hidden) return;
      const now = Date.now();
      if (now - lastCheckedAt < 5 * 60 * 1000) return;
      lastCheckedAt = now;

      void checkActiveSessionHealth(user).catch((err) => {
        if (err instanceof SessionExpiredOrRevokedError) {
          setLoginNoticeError(err.message);
          setStartupGate('login');
          void signOutCurrentUser();
        }
      });
    };

    document.addEventListener('visibilitychange', handleVisibilityCheck);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityCheck);
    };
  }, [isWorkspaceActive, user]);

  // Cinematic 4-stage startup timeline (never replays once splashDone === true)
  useEffect(() => {
    if (splashDone) return;

    if (authReady && sessionSettled && !authInitError) {
      if (authResolvedAtMsRef.current === null) {
        const now =
          typeof performance !== 'undefined' ? performance.now() : Date.now();
        authResolvedAtMsRef.current = now - startupStartMsRef.current;
      }
    } else if (authInitError) {
      authResolvedAtMsRef.current = null;
    }

    let rafId = 0;
    let exitTimerId = 0;
    let lastProgress = -1;
    let lastPhase: SplashStagePhase | '' = '';
    let lastStatus = '';
    let exitTriggered = false;

    const tick = () => {
      const now =
        typeof performance !== 'undefined' ? performance.now() : Date.now();
      const elapsedMs = now - startupStartMsRef.current;

      const frame = computeStartupFrame({
        elapsedMs,
        authReady,
        sessionSettled,
        authError: authInitError,
        authResolvedAtMs: authResolvedAtMsRef.current,
      });

      if (frame.progress !== lastProgress) {
        lastProgress = frame.progress;
        setStartupProgress(frame.progress);
      }
      if (frame.stagePhase !== lastPhase) {
        lastPhase = frame.stagePhase;
        setStartupPhase(frame.stagePhase);
      }
      if (frame.statusText !== lastStatus) {
        lastStatus = frame.statusText;
        setStartupStatusText(frame.statusText);
      }

      if (frame.readyCompleted && !exitTriggered) {
        exitTriggered = true;
        setSplashExiting(true);
        exitTimerId = window.setTimeout(() => {
          setSplashDone(true);
        }, SPLASH_EXIT_DURATION_MS);
        return;
      }

      if (!exitTriggered && frame.stagePhase !== 'error') {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(exitTimerId);
    };
  }, [splashDone, authReady, sessionSettled, authInitError]);

  // Persist Dbot sessions cleanly per authenticated user
  useEffect(() => {
    if (!isWorkspaceActive || !user?.uid) return;
    saveDbotSessions(user.uid, dbotSessions);
  }, [isWorkspaceActive, user?.uid, dbotSessions]);

  // Firestore real-time subscriptions only after Welcome -> Login -> Verified Session
  useEffect(() => {
    if (!isWorkspaceActive || !user) return;
    setDataLoading(true);
    setDataError(null);

    let projLoaded = false;
    let ideaLoaded = false;
    let attLoaded = false;
    let actLoaded = false;
    let trashLoaded = false;

    const markLoaded = () => {
      if (
        projLoaded &&
        ideaLoaded &&
        attLoaded &&
        actLoaded &&
        trashLoaded
      ) {
        setDataLoading(false);
      }
    };

    const onSubError = (err: Error) => {
      setDataError(getFriendlyErrorMessage(err));
      setDataLoading(false);
    };

    const unsubProjects = subscribeProjects(
      user.uid,
      (list) => {
        setProjects(list);
        projLoaded = true;
        markLoaded();
      },
      onSubError
    );

    const unsubIdeas = subscribeIdeas(
      user.uid,
      (list) => {
        setIdeas(list);
        ideaLoaded = true;
        markLoaded();
      },
      onSubError
    );

    const unsubAttachments = subscribeAttachments(
      user.uid,
      (list) => {
        setAttachments(list);
        attLoaded = true;
        markLoaded();
      },
      onSubError
    );

    const unsubActivities = subscribeActivities(
      user.uid,
      (list) => {
        setActivities(list);
        actLoaded = true;
        markLoaded();
      },
      onSubError
    );

    const unsubTrash = subscribeTrash(
      user.uid,
      (list) => {
        setTrashItems(list);
        trashLoaded = true;
        markLoaded();
      },
      onSubError
    );

    return () => {
      unsubProjects();
      unsubIdeas();
      unsubAttachments();
      unsubActivities();
      unsubTrash();
    };
  }, [isWorkspaceActive, user]);

  // Initialize FCM + Service Worker + notification click listener when authenticated & verified
  useEffect(() => {
    if (!isWorkspaceActive || !user) return;
    setNotifSettings(loadNotificationSettings(user.uid));
    setNotifPermission(getBrowserNotificationPermission());

    let unsubFcm: (() => void) | undefined;
    let active = true;

    void initializeFcmSession({
      ownerId: user.uid,
      requestPermission: false,
      onForegroundPayload: (item) => {
        if (!active) return;
        setNotifFeed((prev) => [item, ...prev].slice(0, 20));
        pushToast('info', `${item.title}: ${item.body}`);
      },
    }).then((res) => {
      if (!active) {
        res.unsubscribe?.();
        return;
      }
      unsubFcm = res.unsubscribe;
      setNotifPermission(res.permission);
      setNotifSettings((prev) => ({
        ...prev,
        fcmSupported: res.fcmSupported,
        fcmReady: res.fcmReady,
        fcmToken: res.fcmToken || prev.fcmToken,
      }));
    });

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'DEVTRACK_NOTIFICATION_CLICK') {
        const projectId = event.data?.data?.projectId;
        const targetNav = event.data?.data?.targetNav;
        if (typeof projectId === 'string' && projectId) {
          setSelectedProjectId(projectId);
          setSelectedIdeaId(null);
        } else if (targetNav === 'calendar' || targetNav === 'dashboard') {
          setActiveNav(targetNav);
          setSelectedProjectId(null);
          setSelectedIdeaId(null);
        }
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    return () => {
      active = false;
      unsubFcm?.();
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, [authReady, isWorkspaceActive, user, pushToast]);

  const deadlineAlerts: DeadlineAlertItem[] = useMemo(
    () => computeDeadlineAlerts(projects, notifSettings.deadlineWindowDays),
    [projects, notifSettings.deadlineWindowDays]
  );

  const dailySummary: DailySummaryDigest = useMemo(
    () =>
      computeDailySummaryDigest(
        projects,
        ideas,
        activities,
        notifSettings.deadlineWindowDays
      ),
    [projects, ideas, activities, notifSettings.deadlineWindowDays]
  );

  // Dispatch daily local deadline & activity summary notifications once workspace data loads
  useEffect(() => {
    if (!isWorkspaceActive || !user || dataLoading) return;
    if (notifPermission !== 'granted' || !notifSettings.enabled) return;

    void evaluateAndDispatchScheduledNotifications({
      ownerId: user.uid,
      projects,
      ideas,
      activities,
      settings: notifSettings,
    }).then((items) => {
      if (items.length > 0) {
        setNotifFeed((prev) => [...items, ...prev].slice(0, 20));
      }
    });
  }, [
    isWorkspaceActive,
    user,
    dataLoading,
    notifPermission,
    notifSettings,
    projects,
    ideas,
    activities,
  ]);

  const projectTechSuggestions = useMemo(() => {
    const excludedId =
      projectModal.mode === 'edit' && projectModal.project
        ? projectModal.project.id
        : null;
    const stats = new Map<
      string,
      { count: number; variants: Map<string, number> }
    >();
    for (const p of projects) {
      if (excludedId && p.id === excludedId) continue;
      const seenInProject = new Set<string>();
      for (const item of p.technologies) {
        const clean = item.trim();
        if (!clean) continue;
        const lower = clean.toLowerCase();
        if (seenInProject.has(lower)) continue;
        seenInProject.add(lower);
        let entry = stats.get(lower);
        if (!entry) {
          entry = { count: 0, variants: new Map() };
          stats.set(lower, entry);
        }
        entry.count += 1;
        entry.variants.set(clean, (entry.variants.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(stats.values())
      .map((entry) => {
        let bestLabel = '';
        let bestVariantCount = -1;
        for (const [label, vCount] of entry.variants.entries()) {
          if (vCount > bestVariantCount) {
            bestVariantCount = vCount;
            bestLabel = label;
          }
        }
        return { value: bestLabel, count: entry.count };
      })
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.value.localeCompare(b.value);
      });
  }, [projects, projectModal.mode, projectModal.project]);

  const techSuggestions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) {
      for (const item of p.technologies) {
        const clean = item.trim();
        if (clean && !map.has(clean.toLowerCase())) {
          map.set(clean.toLowerCase(), clean);
        }
      }
    }
    for (const idea of ideas) {
      for (const item of idea.technologiesRequired) {
        const clean = item.trim();
        if (clean && !map.has(clean.toLowerCase())) {
          map.set(clean.toLowerCase(), clean);
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [projects, ideas]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const selectedIdea = useMemo(
    () => ideas.find((i) => i.id === selectedIdeaId) ?? null,
    [ideas, selectedIdeaId]
  );

  const navGroups: { title: string; items: NavGroupItem[] }[] = useMemo(
    () => [
      {
        title: 'Overview',
        items: [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
        ],
      },
      {
        title: 'Project Planning',
        items: [
          {
            id: 'projects_all',
            label: 'All Projects',
            count: projects.length,
            icon: FolderKanban,
          },
          { id: 'projects_timeline', label: 'Project Timeline', icon: CalendarRange },
          { id: 'calendar', label: 'Project Calendar', icon: CalendarDays },
          {
            id: 'projects_upcoming',
            label: 'Upcoming Projects',
            count: projects.filter((p) => p.status === 'upcoming').length,
            icon: CalendarClock,
          },
          {
            id: 'projects_in_progress',
            label: 'Active / Working',
            count: projects.filter((p) => p.status === 'in_progress').length,
            icon: Clock,
          },
          {
            id: 'projects_completed',
            label: 'Completed Projects',
            count: projects.filter((p) => p.status === 'completed').length,
            icon: CheckCircle2,
          },
          {
            id: 'projects_dropped',
            label: 'Dropped Projects',
            count: projects.filter((p) => p.status === 'dropped').length,
            icon: XCircle,
          },
          { id: 'kanban', label: 'Workflow Board', icon: Kanban },
          { id: 'ideas', label: 'Project Ideas', count: ideas.length, icon: Lightbulb },
          {
            id: 'projects_archived',
            label: 'Archived',
            count: projects.filter((p) => p.status === 'archived').length,
            icon: Archive,
          },
        ],
      },
      {
        title: 'AI Assistant Studio',
        items: [
          { id: 'ai_chat', label: 'AI Chat', icon: MessageSquare },
          { id: 'dbot_compare', label: 'D Bot Comparison', icon: GitCompareArrows },
        ],
      },
      {
        title: 'Settings',
        items: [
          ...(accountPermissions.canManageAccountSettings
            ? [
                {
                  id: 'settings_profile' as NavSection,
                  label: 'Profile Settings',
                  icon: UserCog,
                },
                {
                  id: 'settings_security' as NavSection,
                  label: 'Security',
                  icon: ShieldCheck,
                },
              ]
            : []),
          { id: 'settings_sessions', label: 'Active Sessions', icon: MonitorCheck },
          { id: 'settings_permissions', label: 'Permissions', icon: Shield },
          { id: 'settings_about', label: 'About', icon: Info },
          { id: 'backup', label: 'Backup & Restore', icon: DatabaseBackup },
          {
            id: 'trash',
            label: 'Trash',
            count: trashItems.length,
            icon: Trash2,
          },
        ],
      },
    ],
    [
      projects,
      ideas,
      trashItems,
      accountPermissions.canManageAccountSettings,
    ]
  );

  const carriedIdeaAttachments = useMemo(() => {
    if (projectModal.mode !== 'convert' || !projectModal.sourceIdea) return [];
    return attachments.filter(
      (a) =>
        a.parentType === 'idea' && a.parentId === projectModal.sourceIdea!.id
    );
  }, [projectModal, attachments]);

  const handleSignOut = async () => {
    try {
      if (loginTransitionTimerRef.current !== null) {
        window.clearTimeout(loginTransitionTimerRef.current);
        loginTransitionTimerRef.current = null;
      }
      setShowLoginSuccessTransition(false);
      await signOutCurrentUser();
      setSelectedProjectId(null);
      setSelectedIdeaId(null);
      setActiveNav('dashboard');
      setMoreMenuOpen(false);
      setFloatingChatOpen(false);
      setLoginNoticeError(null);
      setStartupGate('login');
      if (typeof window !== 'undefined' && window.location.hash) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`
        );
      }
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  const handleNavigate = (section: NavSection) => {
    setActiveNav(section);
    setSelectedProjectId(null);
    setSelectedIdeaId(null);
    setMoreMenuOpen(false);
  };

  const openProjectDetail = (projectId: string) => {
    setSelectedProjectId(projectId);
    setSelectedIdeaId(null);
    setMoreMenuOpen(false);
  };

  const handleEnableNotifications = async () => {
    if (!user) return;
    setNotifEnabling(true);
    try {
      const res = await initializeFcmSession({
        ownerId: user.uid,
        requestPermission: true,
        onForegroundPayload: (item) => {
          setNotifFeed((prev) => [item, ...prev].slice(0, 20));
          pushToast('info', `${item.title}: ${item.body}`);
        },
      });
      setNotifPermission(res.permission);
      const nextSettings: NotificationSettings = {
        ...notifSettings,
        enabled: true,
        fcmSupported: res.fcmSupported,
        fcmReady: res.fcmReady,
        fcmToken: res.fcmToken || notifSettings.fcmToken,
      };
      setNotifSettings(nextSettings);
      saveNotificationSettings(user.uid, nextSettings);

      if (res.permission === 'granted') {
        pushToast('success', 'Notifications enabled for deadlines & daily summaries.');
      } else if (res.permission === 'denied') {
        pushToast('error', 'Notifications are blocked in your browser settings.');
      }
    } finally {
      setNotifEnabling(false);
    }
  };

  const handleUpdateNotificationSettings = (
    patch: Partial<NotificationSettings>
  ) => {
    if (!user) return;
    const next = { ...notifSettings, ...patch };
    setNotifSettings(next);
    saveNotificationSettings(user.uid, next);
  };

  const handleSendDeadlineAlertNow = async () => {
    const payload = buildDeadlineNotificationPayload(deadlineAlerts);
    const title = payload?.title ?? 'DevTrack Deadlines';
    const body =
      payload?.body ??
      'All tracked active projects are on schedule with no urgent deadlines.';
    const sent = await showLocalNotification({
      title,
      body,
      tag: `devtrack-deadline-manual-${Date.now()}`,
      data: { projectId: payload?.projectId, targetNav: 'calendar' },
    });
    if (sent) {
      setNotifFeed((prev) =>
        [
          {
            id: `deadline-manual-${Date.now()}`,
            category: 'deadline' as const,
            title,
            body,
            projectId: payload?.projectId,
            createdAtMs: Date.now(),
          },
          ...prev,
        ].slice(0, 20)
      );
      pushToast('success', 'Deadline notification sent.');
    } else {
      pushToast('error', 'Enable browser notifications first to deliver alerts.');
    }
  };

  const handleSendDailySummaryNow = async () => {
    const sent = await showLocalNotification({
      title: dailySummary.title,
      body: dailySummary.body,
      tag: `devtrack-summary-manual-${Date.now()}`,
      data: { targetNav: 'dashboard' },
    });
    if (sent) {
      setNotifFeed((prev) =>
        [
          {
            id: `summary-manual-${Date.now()}`,
            category: 'daily_summary' as const,
            title: dailySummary.title,
            body: dailySummary.body,
            createdAtMs: Date.now(),
          },
          ...prev,
        ].slice(0, 20)
      );
      pushToast('success', 'Daily activity summary notification sent.');
    } else {
      pushToast('error', 'Enable browser notifications first to deliver summaries.');
    }
  };

  const openIdeaDetail = (ideaId: string) => {
    setSelectedIdeaId(ideaId);
    setSelectedProjectId(null);
    setMoreMenuOpen(false);
  };

  // Handlers for Project CRUD
  const handleProjectSubmit = async (
    input: ProjectFormInput,
    newFiles: File[],
    selectedCarriedAttachments: Attachment[]
  ) => {
    if (!user) return;
    setUploadProgress([]);
    const nextProgress =
      input.status === 'completed' ? 100 : clampProgress(input.progressPercentage);
    const prevProgress =
      projectModal.mode === 'edit' && projectModal.project
        ? getDisplayProgress(projectModal.project)
        : 0;
    const reached100Now = nextProgress >= 100 && prevProgress < 100;

    try {
      if (projectModal.mode === 'edit' && projectModal.project) {
        await updateProject(
          user.uid,
          projectModal.project.id,
          input,
          newFiles,
          attachments,
          handleUploadProgressUpdate,
          projectModal.project
        );
        if (reached100Now) {
          triggerMilestoneConfetti();
          pushToast('success', `Milestone reached 100% on "${input.title}"!`);
        } else {
          pushToast('success', 'Project updated successfully.');
        }
        setProjectModal({ open: false, mode: 'create' });
      } else if (projectModal.mode === 'convert' && projectModal.sourceIdea) {
        const newId = await createProject(
          user.uid,
          input,
          newFiles,
          selectedCarriedAttachments,
          projectModal.sourceIdea.id,
          handleUploadProgressUpdate,
          projectModal.sourceIdea.title
        );
        if (reached100Now) {
          triggerMilestoneConfetti();
          pushToast('success', `Idea converted & reached 100% on "${input.title}"!`);
        } else {
          pushToast('success', 'Idea converted to project successfully.');
        }
        setProjectModal({ open: false, mode: 'create' });
        setActiveNav('projects_all');
        setSelectedIdeaId(null);
        setSelectedProjectId(newId);
      } else {
        const newId = await createProject(
          user.uid,
          input,
          newFiles,
          [],
          undefined,
          handleUploadProgressUpdate
        );
        if (reached100Now) {
          triggerMilestoneConfetti();
          pushToast('success', `Project "${input.title}" created at 100% completion!`);
        } else {
          pushToast('success', 'Project created successfully.');
        }
        setProjectModal({ open: false, mode: 'create' });
        setActiveNav('projects_all');
        setSelectedProjectId(newId);
      }
      setUploadProgress([]);
    } catch (err) {
      const msg = getFriendlyErrorMessage(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const handleQuickProjectStatusChange = async (
    projectId: string,
    status: ProjectStatus
  ) => {
    if (!user) return;
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;
    const prevProgress = getDisplayProgress(target);
    const nextProgress =
      status === 'completed' ? 100 : clampProgress(target.progressPercentage);
    const reached100Now = nextProgress >= 100 && prevProgress < 100;

    try {
      await updateProjectStatus(user.uid, target, status);
      if (reached100Now) {
        triggerMilestoneConfetti();
        pushToast('success', `"${target.title}" reached 100% completion!`);
      } else {
        pushToast('success', 'Project status updated.');
      }
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  const handleProjectProgressUpdate = async (
    projectId: string,
    progress: {
      progressPercentage: number;
      currentMilestone: string;
      progressDescription: string;
    }
  ) => {
    if (!user) return;
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;
    const prevProgress = getDisplayProgress(target);
    const nextProgress =
      target.status === 'completed'
        ? 100
        : clampProgress(progress.progressPercentage);
    const reached100Now = nextProgress >= 100 && prevProgress < 100;

    try {
      await updateProjectProgress(user.uid, target, progress);
      if (reached100Now) {
        triggerMilestoneConfetti();
        const label = progress.currentMilestone.trim()
          ? ` (${progress.currentMilestone.trim()})`
          : '';
        pushToast('success', `Milestone reached 100% on "${target.title}"${label}!`);
      } else {
        pushToast('success', 'Project progress updated.');
      }
    } catch (err) {
      const msg = getFriendlyErrorMessage(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  // Soft-delete Project -> moves to Trash without deleting attachments
  const handleDeleteProject = async (projectId: string) => {
    if (!user) return;
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;
    try {
      await moveProjectToTrash(user.uid, target);
      setSelectedProjectId(null);
      pushToast('success', `"${target.title}" moved to Trash.`);
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  // Handlers for Idea CRUD
  const handleIdeaSubmit = async (input: IdeaFormInput, newFiles: File[]) => {
    if (!user) return;
    setUploadProgress([]);
    try {
      if (ideaModal.mode === 'edit' && ideaModal.idea) {
        await updateIdea(
          user.uid,
          ideaModal.idea.id,
          input,
          newFiles,
          attachments,
          handleUploadProgressUpdate
        );
        pushToast('success', 'Idea updated successfully.');
        setIdeaModal({ open: false, mode: 'create' });
      } else {
        const newId = await createIdea(
          user.uid,
          input,
          newFiles,
          handleUploadProgressUpdate
        );
        pushToast('success', 'Project idea saved.');
        setIdeaModal({ open: false, mode: 'create' });
        setActiveNav('ideas');
        setSelectedIdeaId(newId);
      }
      setUploadProgress([]);
    } catch (err) {
      const msg = getFriendlyErrorMessage(err);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  // Soft-delete Idea -> moves to Trash
  const handleDeleteIdea = async (ideaId: string) => {
    if (!user) return;
    const target = ideas.find((i) => i.id === ideaId);
    if (!target) return;
    try {
      await moveIdeaToTrash(user.uid, target);
      setSelectedIdeaId(null);
      pushToast('success', `"${target.title}" moved to Trash.`);
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  // Handlers for Trash
  const handleRestoreTrashItem = async (item: TrashRecord) => {
    if (!user) return;
    try {
      await restoreFromTrash(user.uid, item, {
        projectIds: new Set(projects.map((p) => p.id)),
        ideaIds: new Set(ideas.map((i) => i.id)),
        noteIds: new Set<string>(),
        bookmarkIds: new Set<string>(),
      });
      pushToast('success', `Restored "${item.recordName}".`);
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  const handlePermanentDeleteTrashItem = async (item: TrashRecord) => {
    if (!user) return;
    try {
      await permanentlyDeleteTrashItem(user.uid, item, attachments);
      pushToast('success', `Permanently deleted "${item.recordName}".`);
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  const handleClearAllTrash = async () => {
    if (!user) return;
    try {
      await clearAllTrash(user.uid, trashItems, attachments);
      pushToast('success', 'Trash cleared permanently.');
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  // Direct Attachment Upload & Delete inside Detail Views
  const handleUploadAttachmentsToParent = async (
    parentType: 'project' | 'idea',
    parentId: string,
    files: File[]
  ) => {
    if (!user) return;
    for (const file of files) {
      const err = validateFileForUpload(file);
      if (err) {
        pushToast('error', err);
        return;
      }
    }
    const parentAttachments = attachments.filter(
      (a) => a.parentType === parentType && a.parentId === parentId
    );
    setUploadProgress([]);
    try {
      for (const file of files) {
        const fileKey = buildFileKey(file);
        handleUploadProgressUpdate({
          fileKey,
          fileName: file.name,
          percent: 0,
          status: 'uploading',
        });
        try {
          await uploadAttachment(
            user.uid,
            parentType,
            parentId,
            file,
            parentAttachments,
            (pct) =>
              handleUploadProgressUpdate({
                fileKey,
                fileName: file.name,
                percent: pct,
                status: 'uploading',
              })
          );
          handleUploadProgressUpdate({
            fileKey,
            fileName: file.name,
            percent: 100,
            status: 'done',
          });
        } catch (fileErr) {
          const msg = getFriendlyErrorMessage(fileErr);
          handleUploadProgressUpdate({
            fileKey,
            fileName: file.name,
            percent: 0,
            status: 'error',
            error: msg,
          });
          throw fileErr;
        }
      }
      pushToast(
        'success',
        files.length === 1
          ? `"${files[0].name}" uploaded.`
          : `${files.length} files uploaded.`
      );
      setTimeout(() => setUploadProgress([]), 1500);
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  const handleDeleteSingleAttachment = async (attachment: Attachment) => {
    if (!user) return;
    try {
      await deleteAttachmentRecord(user.uid, attachment, attachments);
      pushToast('success', `"${attachment.fileName}" removed.`);
    } catch (err) {
      pushToast('error', getFriendlyErrorMessage(err));
    }
  };

  // Dbot AI Assistant Handlers
  const syncActiveSession = useCallback(
    (
      sessionId: string,
      nextMessages: ChatMessage[],
      nextContext: AssistantContextSelection
    ) => {
      setDbotSessions((prev) => {
        if (nextMessages.length === 0) {
          return prev.filter((s) => s.id !== sessionId);
        }
        const existing = prev.find((s) => s.id === sessionId);
        const now = Date.now();
        const updatedSession: DbotChatSession = {
          id: sessionId,
          title: deriveDbotSessionTitle(nextMessages),
          messages: nextMessages,
          contextSelection: nextContext,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        };
        return [
          updatedSession,
          ...prev.filter((s) => s.id !== sessionId),
        ];
      });
    },
    []
  );

  const handleSendChatMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || chatSending) return;

    const sessionId = activeDbotSessionId;
    const contextSnapshot = assistantContext;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text,
      timestamp: Date.now(),
    };
    const streamingMsgId = `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const streamingMsg: ChatMessage = {
      id: streamingMsgId,
      role: 'assistant',
      text: '',
      timestamp: Date.now(),
    };

    const historySnapshot = [...chatMessages];
    const withUser = [...historySnapshot, userMsg];
    setChatMessages([...withUser, streamingMsg]);
    syncActiveSession(sessionId, withUser, contextSnapshot);
    setChatSending(true);

    try {
      const fullReply = await streamGeneralChatMessage({
        message: text,
        history: historySnapshot,
        onDelta: (chunk) => {
          setChatMessages((prev) =>
            prev.map((m) =>
              m.id === streamingMsgId ? { ...m, text: m.text + chunk } : m
            )
          );
        },
      });

      const finalAssistantMsg: ChatMessage = {
        ...streamingMsg,
        text: fullReply,
        timestamp: Date.now(),
      };
      const withReply = [...withUser, finalAssistantMsg];
      setChatMessages(withReply);
      syncActiveSession(sessionId, withReply, contextSnapshot);
    } catch (err) {
      const msg = getFriendlyErrorMessage(err);
      const errMsg: ChatMessage = {
        id: streamingMsgId,
        role: 'assistant',
        text: msg,
        timestamp: Date.now(),
        error: true,
      };
      const withError = [...withUser, errMsg];
      setChatMessages(withError);
      syncActiveSession(sessionId, withError, contextSnapshot);
      pushToast('error', msg);
    } finally {
      setChatSending(false);
    }
  };

  const handleNewDbotChat = useCallback(() => {
    if (chatSending) return;
    const fresh = createNewDbotSession();
    setActiveDbotSessionId(fresh.id);
    setChatMessages([]);
    setAssistantContext({ ...DEFAULT_ASSISTANT_CONTEXT });
  }, [chatSending]);

  const handleSelectDbotSession = useCallback(
    (sessionId: string) => {
      if (chatSending) return;
      const target = dbotSessions.find((s) => s.id === sessionId);
      if (!target) return;
      setActiveDbotSessionId(target.id);
      setChatMessages(target.messages);
      setAssistantContext({
        ...DEFAULT_ASSISTANT_CONTEXT,
        ...target.contextSelection,
      });
    },
    [chatSending, dbotSessions]
  );

  const handleDeleteDbotSession = useCallback(
    (sessionId: string) => {
      if (chatSending) return;
      setDbotSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (sessionId === activeDbotSessionId) {
        const fresh = createNewDbotSession();
        setActiveDbotSessionId(fresh.id);
        setChatMessages([]);
        setAssistantContext({ ...DEFAULT_ASSISTANT_CONTEXT });
      }
    },
    [chatSending, activeDbotSessionId]
  );

  const handleClearConversation = () => {
    setChatMessages([]);
    setDbotSessions((prev) =>
      prev.filter((s) => s.id !== activeDbotSessionId)
    );
  };

  const handleCreateIdeaFromDbot = async (input: IdeaFormInput) => {
    if (!user) {
      throw new Error('Please sign in to save an idea.');
    }
    const existingDuplicate = findDuplicateIdeaByTitle(input.title, ideas);
    if (existingDuplicate) {
      throw new Error(
        `An idea titled "${existingDuplicate.title}" already exists in D Hub.`
      );
    }
    await createIdea(user.uid, input, []);
    pushToast('success', `Saved "${input.title.trim()}" to Project Ideas.`);
  };

  if (!splashDone || !authReady) {
    return (
      <SplashScreen
        progress={startupProgress}
        statusText={startupStatusText}
        stagePhase={startupPhase}
        errorMessage={authInitError}
        onRetry={handleRetryStartupAuth}
        exiting={splashExiting}
      />
    );
  }

  // Step 1: Always show Get Started (WelcomeScreen) after splash on every full refresh
  if (startupGate === 'welcome') {
    return (
      <>
        <FuturisticBackdrop variant="adaptive" />
        <WelcomeScreen
          onGetStarted={() => {
            setLoginNoticeError(null);
            setStartupGate('login');
          }}
          withBackdrop={false}
        />
      </>
    );
  }

  // Step 2: Always show LoginScreen after Get Started (never skip directly to dashboard)
  if (startupGate === 'login' || !user) {
    return (
      <>
        <FuturisticBackdrop variant="adaptive" />
        <LoginScreen
          onBackToWelcome={() => {
            setLoginNoticeError(null);
            setStartupGate('welcome');
          }}
          onAuthSuccess={handleAuthSuccess}
          externalError={loginNoticeError}
          withBackdrop={false}
        />
      </>
    );
  }

  if (!user.emailVerified) {
    return (
      <VerifyEmailScreen
        user={user}
        initialNotice={verifyEmailNotice}
        onVerified={() => {
          setVerificationTick((v) => v + 1);
          void handleAuthSuccess(auth.currentUser ?? user);
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  if (showLoginSuccessTransition) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-[100dvh] w-full flex flex-col relative overflow-hidden text-slate-900"
      >
        <FuturisticBackdrop variant="adaptive" />
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center p-6">
          <div className="w-full max-w-sm bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl p-7 text-center space-y-4 shadow-[0_20px_50px_rgba(15,23,42,0.12)] motion-safe:animate-[dhubLoginScaleIn_320ms_cubic-bezier(0.16,1,0.3,1)_both]">
            <div className="mx-auto w-fit">
              <DHubLogo size="lg" />
            </div>
            <div className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              <span>Authentication confirmed</span>
            </div>
            <p className="text-xs text-slate-600">
              Entering your D Hub Studios workspace...
            </p>
          </div>
        </div>
        <FooterCopyright variant="glass" />
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand */}
      <div className="px-4 h-14 border-b border-slate-200 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className="text-left cursor-pointer"
        >
          <DHubLogo size="sm" showWordmark subtitle={workspaceSubtitle} />
        </button>
      </div>

      {/* Navigation Links */}
      <nav
        aria-label="Primary sidebar navigation"
        className="flex-1 overflow-y-auto p-3 space-y-5"
      >
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  !selectedProject && !selectedIdea && activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm rounded-lg transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-indigo-600' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && (
                      <span
                        className={`text-xs font-mono tabular-nums shrink-0 ${
                          isActive ? 'text-indigo-600' : 'text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Account Footer */}
      <div className="p-3 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNavigate('settings_profile')}
            title="Open Profile Settings"
            className="flex-1 min-w-0 text-left px-2 py-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <p className="text-xs font-semibold text-slate-900 truncate">
              {user.displayName || 'D Hub Workspace'}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {accountPermissions.isAdmin ? 'Administrator' : user.email}
            </p>
          </button>
        <button
          type="button"
          onClick={handleSignOut}
          title="Sign out"
          aria-label="Sign out"
          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  const renderMainContent = () => {
    if (selectedProject) {
      const sourceIdea = selectedProject.sourceIdeaId
        ? ideas.find((i) => i.id === selectedProject.sourceIdeaId)
        : undefined;
      const projectAttachments = attachments.filter(
        (a) => a.parentType === 'project' && a.parentId === selectedProject.id
      );
      return (
        <ProjectDetailView
          ownerId={user.uid}
          project={selectedProject}
          sourceIdea={sourceIdea}
          attachments={projectAttachments}
          uploadProgress={uploadProgress}
          onBack={() => setSelectedProjectId(null)}
          onEdit={() =>
            setProjectModal({
              open: true,
              mode: 'edit',
              project: selectedProject,
            })
          }
          onDelete={() => handleDeleteProject(selectedProject.id)}
          onStatusChange={(status) =>
            handleQuickProjectStatusChange(selectedProject.id, status)
          }
          onProgressUpdate={(progress) =>
            handleProjectProgressUpdate(selectedProject.id, progress)
          }
          onUploadFiles={(files) =>
            handleUploadAttachmentsToParent('project', selectedProject.id, files)
          }
          onDeleteAttachment={handleDeleteSingleAttachment}
          onOpenIdea={openIdeaDetail}
          onCelebrateMilestone={triggerMilestoneConfetti}
          onError={(msg) => pushToast('error', msg)}
        />
      );
    }

    if (selectedIdea) {
      const linkedProject = selectedIdea.convertedProjectId
        ? projects.find((p) => p.id === selectedIdea.convertedProjectId)
        : undefined;
      const ideaAttachments = attachments.filter(
        (a) => a.parentType === 'idea' && a.parentId === selectedIdea.id
      );
      return (
        <IdeaDetailView
          ownerId={user.uid}
          idea={selectedIdea}
          linkedProject={linkedProject}
          attachments={ideaAttachments}
          uploadProgress={uploadProgress}
          onBack={() => setSelectedIdeaId(null)}
          onEdit={() =>
            setIdeaModal({ open: true, mode: 'edit', idea: selectedIdea })
          }
          onDelete={() => handleDeleteIdea(selectedIdea.id)}
          onConvertToProject={() =>
            setProjectModal({
              open: true,
              mode: 'convert',
              sourceIdea: selectedIdea,
            })
          }
          onOpenProject={openProjectDetail}
          onUploadFiles={(files) =>
            handleUploadAttachmentsToParent('idea', selectedIdea.id, files)
          }
          onDeleteAttachment={handleDeleteSingleAttachment}
          onError={(msg) => pushToast('error', msg)}
        />
      );
    }

    switch (activeNav) {
      case 'dashboard':
        return (
          <DashboardView
            projects={projects}
            activities={activities}
            loading={dataLoading}
            onNavigate={handleNavigate}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'in_progress',
              })
            }
            onAddIdea={() => setIdeaModal({ open: true, mode: 'create' })}
          />
        );
      case 'ideas':
        return (
          <IdeasListView
            ideas={ideas}
            attachments={attachments}
            loading={dataLoading}
            onSelectIdea={openIdeaDetail}
            onAddIdea={() => setIdeaModal({ open: true, mode: 'create' })}
          />
        );
      case 'projects_all':
        return (
          <ProjectsListView
            title="All Projects"
            subtitle="Complete directory of your tracked software projects."
            projects={projects}
            attachments={attachments}
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={(defaultStatus) =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: defaultStatus ?? 'in_progress',
              })
            }
            onQuickStatusChange={handleQuickProjectStatusChange}
            onViewTimeline={() => handleNavigate('projects_timeline')}
          />
        );
      case 'kanban':
        return (
          <KanbanBoardView
            projects={projects}
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onQuickStatusChange={handleQuickProjectStatusChange}
            onAddProject={(defaultStatus) =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: defaultStatus ?? 'in_progress',
              })
            }
            onOpenArchived={() => handleNavigate('projects_archived')}
          />
        );
      case 'projects_timeline':
        return (
          <ProjectsTimelineView
            projects={projects}
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'in_progress',
              })
            }
          />
        );
      case 'projects_completed':
        return (
          <ProjectsListView
            title="Completed Projects"
            subtitle="Finished and shipped software builds."
            projects={projects}
            attachments={attachments}
            fixedStatusFilter="completed"
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'completed',
              })
            }
            onQuickStatusChange={handleQuickProjectStatusChange}
          />
        );
      case 'projects_in_progress':
        return (
          <ProjectsListView
            title="In Progress Projects"
            subtitle="Projects currently in active development."
            projects={projects}
            attachments={attachments}
            fixedStatusFilter="in_progress"
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'in_progress',
              })
            }
            onQuickStatusChange={handleQuickProjectStatusChange}
          />
        );
      case 'projects_upcoming':
        return (
          <ProjectsListView
            title="Upcoming Projects"
            subtitle="Planned projects queued for development."
            projects={projects}
            attachments={attachments}
            fixedStatusFilter="upcoming"
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'upcoming',
              })
            }
            onQuickStatusChange={handleQuickProjectStatusChange}
          />
        );
      case 'projects_archived':
        return (
          <ProjectsListView
            title="Archived Projects"
            subtitle="Long-term inactive projects preserved for future reference."
            projects={projects}
            attachments={attachments}
            fixedStatusFilter="archived"
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'archived',
              })
            }
            onQuickStatusChange={handleQuickProjectStatusChange}
          />
        );
      case 'projects_dropped':
        return (
          <ProjectsListView
            title="Dropped Projects"
            subtitle="Archived, paused, or discontinued software experiments."
            projects={projects}
            attachments={attachments}
            fixedStatusFilter="dropped"
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'dropped',
              })
            }
            onQuickStatusChange={handleQuickProjectStatusChange}
          />
        );
      case 'calendar':
        return (
          <ProjectCalendarView
            projects={projects}
            loading={dataLoading}
            onSelectProject={openProjectDetail}
            onAddProject={() =>
              setProjectModal({
                open: true,
                mode: 'create',
                defaultStatus: 'in_progress',
              })
            }
          />
        );
      case 'backup':
        return (
          <BackupRestoreView
            ownerId={user.uid}
            projects={projects}
            ideas={ideas}
            activities={activities}
            attachments={attachments}
            onSuccess={(msg) => pushToast('success', msg)}
            onError={(msg) => pushToast('error', msg)}
          />
        );
      case 'trash':
        return (
          <TrashView
            trashItems={trashItems}
            attachments={attachments}
            loading={dataLoading}
            onRestoreItem={handleRestoreTrashItem}
            onPermanentDeleteItem={handlePermanentDeleteTrashItem}
            onClearAllTrash={handleClearAllTrash}
          />
        );
      case 'ai_chat':
        return (
          <div className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                AI Chat – General Assistant
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Conversational AI assistant for general questions, coding, writing, learning, and brainstorming.
              </p>
            </div>
            <AiChatPanel
              variant="page"
              ideas={ideas}
              messages={chatMessages}
              sessions={dbotSessions}
              activeSessionId={activeDbotSessionId}
              sending={chatSending}
              onSendMessage={handleSendChatMessage}
              onNewChat={handleNewDbotChat}
              onSelectSession={handleSelectDbotSession}
              onDeleteSession={handleDeleteDbotSession}
              onClearConversation={handleClearConversation}
              onCreateIdeaFromDbot={handleCreateIdeaFromDbot}
            />
          </div>
        );
      case 'dbot_compare':
        return (
          <div className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                D Bot – Project Comparison
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Select two or more saved projects to compare objectives, features, tech stacks, strengths, weaknesses, and trade-offs.
              </p>
            </div>
            <ProjectComparisonPanel
              ownerId={user.uid}
              projects={projects}
              onError={(msg) => pushToast('error', msg)}
              onSuccess={(msg) => pushToast('success', msg)}
            />
          </div>
        );
      case 'settings_profile':
      case 'settings_security':
      case 'settings_sessions':
      case 'settings_permissions':
      case 'settings_about':
        return (
          <SettingsProfileView
            user={user}
            permissions={accountPermissions}
            activeTab={
              activeNav === 'settings_security'
                ? 'security'
                : activeNav === 'settings_sessions'
                  ? 'sessions'
                  : activeNav === 'settings_permissions'
                    ? 'permissions'
                    : activeNav === 'settings_about'
                      ? 'about'
                      : 'profile'
            }
            onSelectTab={(nextTab) => handleNavigate(nextTab)}
            onOpenNotifications={() => setNotificationsOpen(true)}
            onRequestNotifications={handleEnableNotifications}
            onSignOut={handleSignOut}
            onProfileUpdated={() => setVerificationTick((v) => v + 1)}
            onWorkspaceNameChanged={(name) => setWorkspaceSubtitle(name)}
            onSuccess={(msg) => pushToast('success', msg)}
            onError={(msg) => pushToast('error', msg)}
          />
        );
    }
  };

  const isOnFullAssistantPage =
    !selectedProject &&
    !selectedIdea &&
    (activeNav === 'ai_chat' || activeNav === 'dbot_compare');

  const mobilePrimaryTabs: {
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'projects_all', label: 'Projects', icon: FolderKanban },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
    { id: 'ai_chat', label: 'AI Chat', icon: MessageSquare },
    { id: 'dbot_compare', label: 'D Bot', icon: GitCompareArrows },
  ];

  const isSecondaryNavActive =
    !selectedProject &&
    !selectedIdea &&
    !mobilePrimaryTabs.some((tab) => tab.id === activeNav);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Sticky Header */}
        <header className="hidden lg:flex sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-6 items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setGlobalSearchOpen(true)}
            className="flex-1 max-w-md flex items-center justify-between gap-3 px-3.5 h-9 text-sm text-slate-500 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="truncate">
                Search projects and ideas...
              </span>
            </span>
            <kbd className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-500 shrink-0">
              Ctrl K
            </kbd>
          </button>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label="Open notifications and reminders"
              title="Notifications & Reminders"
              className="relative inline-flex items-center justify-center w-9 h-9 text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {deadlineAlerts.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {deadlineAlerts.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setIdeaModal({ open: true, mode: 'create' })}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Idea
            </button>
            <button
              type="button"
              onClick={() =>
                setProjectModal({
                  open: true,
                  mode: 'create',
                  defaultStatus: 'in_progress',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Project
            </button>
          </div>
        </header>

        {/* Mobile Sticky Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 min-h-14 bg-white border-b border-slate-200 px-3.5 sm:px-5 py-2 flex items-center justify-between gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            className="flex-1 min-w-0 flex items-center mr-3 min-h-[44px] py-0.5 text-left cursor-pointer"
          >
            <DHubLogo
              size="sm"
              showWordmark
              subtitle={workspaceSubtitle}
            />
          </button>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label="Open notifications and reminders"
              className="relative min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] inline-flex items-center justify-center text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <Bell className="w-5 h-5" />
              {deadlineAlerts.length > 0 && (
                <span className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {deadlineAlerts.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setGlobalSearchOpen(true)}
              aria-label="Open global search"
              className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] inline-flex items-center justify-center text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setProjectModal({
                  open: true,
                  mode: 'create',
                  defaultStatus: 'in_progress',
                })
              }
              className="inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 min-h-[38px] sm:min-h-[40px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Project
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-6 lg:pb-10 max-w-6xl w-full mx-auto">
          {dataError && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{dataError}</span>
            </div>
          )}

          {renderMainContent()}
        </main>

        <FooterCopyright variant="workspace" />
      </div>

      {/* Mobile Sticky Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white border-t border-slate-200 grid grid-cols-6"
      >
        {mobilePrimaryTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            !selectedProject &&
            !selectedIdea &&
            !moreMenuOpen &&
            activeNav === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavigate(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer transition-colors ${
                isActive
                  ? 'text-indigo-600 font-semibold'
                  : 'text-slate-500 hover:text-slate-900 font-medium'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreMenuOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] cursor-pointer transition-colors ${
            moreMenuOpen || isSecondaryNavActive
              ? 'text-indigo-600 font-semibold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {moreMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-slate-950/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="More navigation views"
          onClick={() => setMoreMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-white rounded-t-2xl border-t border-slate-200 max-h-[85dvh] flex flex-col"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-900">
                Workspace Menu
              </span>
              <button
                type="button"
                onClick={() => setMoreMenuOpen(false)}
                aria-label="Close workspace menu"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* Mobile Quick Actions */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setProjectModal({
                      open: true,
                      mode: 'create',
                      defaultStatus: 'in_progress',
                    });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Project
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setIdeaModal({ open: true, mode: 'create' });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Idea
                </button>
              </div>

              {navGroups.map((group) => (
                <div key={group.title} className="space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    {group.title}
                  </p>
                  <div className="grid grid-cols-1 gap-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive =
                        !selectedProject &&
                        !selectedIdea &&
                        activeNav === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavigate(item.id)}
                          className={`w-full flex items-center justify-between gap-2 px-3 min-h-[44px] text-sm rounded-xl transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-indigo-50 text-indigo-700 font-semibold'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? 'text-indigo-600' : 'text-slate-400'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {typeof item.count === 'number' && (
                            <span
                              className={`text-xs font-mono tabular-nums ${
                                isActive ? 'text-indigo-600' : 'text-slate-400'
                              }`}
                            >
                              {item.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Account */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleNavigate('settings_profile')}
                    className="min-w-0 text-left px-2 py-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {user.displayName || 'D Hub Workspace'}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {accountPermissions.isAdmin ? 'Administrator' : user.email}
                    </p>
                  </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[44px] text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg cursor-pointer shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Global Search Modal */}
      <GlobalSearchModal
        open={globalSearchOpen}
        projects={projects}
        ideas={ideas}
        onClose={() => setGlobalSearchOpen(false)}
        onOpenProject={openProjectDetail}
        onOpenIdea={openIdeaDetail}
      />

      {/* Notifications & FCM Modal */}
      <NotificationCenterModal
        open={notificationsOpen}
        permission={notifPermission}
        settings={notifSettings}
        deadlineAlerts={deadlineAlerts}
        dailySummary={dailySummary}
        recentFeed={notifFeed}
        enabling={notifEnabling}
        onClose={() => setNotificationsOpen(false)}
        onEnableNotifications={handleEnableNotifications}
        onUpdateSettings={handleUpdateNotificationSettings}
        onSendDeadlineAlertNow={handleSendDeadlineAlertNow}
        onSendDailySummaryNow={handleSendDailySummaryNow}
        onOpenProject={openProjectDetail}
        onOpenCalendar={() => handleNavigate('calendar')}
        onOpenDashboard={() => handleNavigate('dashboard')}
      />

      {/* Project Create / Edit / Convert Modal */}
      <ProjectFormModal
        open={projectModal.open}
        mode={projectModal.mode}
        initialProject={projectModal.project}
        sourceIdea={projectModal.sourceIdea}
        defaultStatus={projectModal.defaultStatus}
        carriedAttachments={carriedIdeaAttachments}
        techSuggestions={projectTechSuggestions}
        uploadProgress={uploadProgress}
        onClose={() => {
          setUploadProgress([]);
          setProjectModal({ open: false, mode: 'create' });
        }}
        onSubmit={handleProjectSubmit}
      />

      {/* Idea Create / Edit Modal */}
      <IdeaFormModal
        open={ideaModal.open}
        mode={ideaModal.mode}
        initialIdea={ideaModal.idea}
        techSuggestions={techSuggestions}
        uploadProgress={uploadProgress}
        onClose={() => {
          setUploadProgress([]);
          setIdeaModal({ open: false, mode: 'create' });
        }}
        onSubmit={handleIdeaSubmit}
      />

      {/* Desktop Floating AI Chat Drawer & Trigger Button */}
      {!isOnFullAssistantPage && (
        <div className="hidden lg:block">
          {floatingChatOpen && (
            <div className="fixed bottom-20 right-5 z-40">
              <AiChatPanel
                variant="drawer"
                ideas={ideas}
                messages={chatMessages}
                sessions={dbotSessions}
                activeSessionId={activeDbotSessionId}
                sending={chatSending}
                onSendMessage={handleSendChatMessage}
                onNewChat={handleNewDbotChat}
                onSelectSession={handleSelectDbotSession}
                onDeleteSession={handleDeleteDbotSession}
                onClearConversation={handleClearConversation}
                onCreateIdeaFromDbot={handleCreateIdeaFromDbot}
                onCloseDrawer={() => setFloatingChatOpen(false)}
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => setFloatingChatOpen((prev) => !prev)}
            aria-label={floatingChatOpen ? 'Close AI Chat' : 'Open AI Chat'}
            aria-expanded={floatingChatOpen}
            className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-600/25 rounded-full transition-all cursor-pointer"
          >
            {floatingChatOpen ? (
              <>
                <X className="w-4 h-4" />
                <span>Close AI Chat</span>
              </>
            ) : (
              <>
                <MessageSquare className="w-4 h-4" />
                <span>AI Chat</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-16 lg:top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
                t.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-slate-900 border-slate-800 text-white'
              }`}
            >
              <span>{t.message}</span>
              <button
                type="button"
                onClick={() =>
                  setToasts((prev) => prev.filter((item) => item.id !== t.id))
                }
                aria-label="Dismiss notification"
                className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Celebratory Confetti Overlay on 100% Milestone Completion */}
      <MilestoneConfettiOverlay burstKey={confettiBurstKey} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DevTrackWorkspace />
    </ErrorBoundary>
  );
}
