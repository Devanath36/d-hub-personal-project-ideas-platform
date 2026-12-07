import {
  getMessaging,
  getToken,
  isSupported as isFcmSupported,
  onMessage,
  Unsubscribe as FcmUnsubscribe,
} from 'firebase/messaging';
import { app } from '../firebase';
import { ActivityRecord, Idea, Project } from '../types';
import {
  formatIsoDate,
  getDaysFromToday,
  getTimestampMs,
  getTodayIsoDate,
} from '../utils/validation';

export type DeadlineWindowDays = 0 | 3 | 7;

export interface NotificationSettings {
  enabled: boolean;
  deadlinesEnabled: boolean;
  deadlineWindowDays: DeadlineWindowDays;
  dailySummaryEnabled: boolean;
  fcmToken: string;
  fcmSupported: boolean;
  fcmReady: boolean;
  lastCheckedAt: string;
}

export interface DeadlineAlertItem {
  project: Project;
  kind: 'overdue' | 'due_today' | 'due_soon';
  daysDelta: number;
  label: string;
}

export interface DailySummaryDigest {
  dateIso: string;
  activitiesTodayCount: number;
  completedCount: number;
  inProgressCount: number;
  upcomingCount: number;
  ideasCount: number;
  deadlineAlertsCount: number;
  title: string;
  body: string;
  recentHighlights: string[];
}

export interface NotificationFeedItem {
  id: string;
  category: 'deadline' | 'daily_summary' | 'fcm';
  title: string;
  body: string;
  projectId?: string;
  createdAtMs: number;
}

const DEFAULT_SETTINGS: NotificationSettings = {
  enabled: true,
  deadlinesEnabled: true,
  deadlineWindowDays: 3,
  dailySummaryEnabled: true,
  fcmToken: '',
  fcmSupported: false,
  fcmReady: false,
  lastCheckedAt: '',
};

function settingsKey(ownerId: string): string {
  return `devtrack_notification_settings_${ownerId}`;
}

function dispatchLogKey(ownerId: string): string {
  return `devtrack_notification_dispatches_${ownerId}`;
}

export function loadNotificationSettings(
  ownerId: string
): NotificationSettings {
  try {
    const raw = localStorage.getItem(settingsKey(ownerId));
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<NotificationSettings>;
    const win =
      parsed.deadlineWindowDays === 0 ||
      parsed.deadlineWindowDays === 3 ||
      parsed.deadlineWindowDays === 7
        ? parsed.deadlineWindowDays
        : 3;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      deadlineWindowDays: win,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveNotificationSettings(
  ownerId: string,
  settings: NotificationSettings
): void {
  try {
    localStorage.setItem(settingsKey(ownerId), JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

function loadDailyDispatchFlags(ownerId: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(dispatchLogKey(ownerId));
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function markDailyDispatched(ownerId: string, channelKey: string): void {
  try {
    const current = loadDailyDispatchFlags(ownerId);
    current[channelKey] = getTodayIsoDate();
    localStorage.setItem(dispatchLogKey(ownerId), JSON.stringify(current));
  } catch {
    // Ignore storage errors
  }
}

function wasDispatchedToday(ownerId: string, channelKey: string): boolean {
  const current = loadDailyDispatchFlags(ownerId);
  return current[channelKey] === getTodayIsoDate();
}

export function getBrowserNotificationPermission():
  | NotificationPermission
  | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function computeDeadlineAlerts(
  projects: Project[],
  windowDays: DeadlineWindowDays
): DeadlineAlertItem[] {
  const alerts: DeadlineAlertItem[] = [];

  for (const project of projects) {
    if (
      project.status === 'completed' ||
      project.status === 'dropped' ||
      project.status === 'archived' ||
      !project.expectedCompletionDate
    ) {
      continue;
    }

    const diff = getDaysFromToday(project.expectedCompletionDate);
    if (diff === null) continue;

    if (diff < 0) {
      const overdueDays = Math.abs(diff);
      alerts.push({
        project,
        kind: 'overdue',
        daysDelta: diff,
        label:
          overdueDays === 1
            ? 'Overdue by 1 day'
            : `Overdue by ${overdueDays} days`,
      });
    } else if (diff === 0) {
      alerts.push({
        project,
        kind: 'due_today',
        daysDelta: 0,
        label: 'Due today',
      });
    } else if (diff <= windowDays) {
      alerts.push({
        project,
        kind: 'due_soon',
        daysDelta: diff,
        label: diff === 1 ? 'Due tomorrow' : `Due in ${diff} days`,
      });
    }
  }

  return alerts.sort((a, b) => a.daysDelta - b.daysDelta);
}

export function computeDailySummaryDigest(
  projects: Project[],
  ideas: Idea[],
  activities: ActivityRecord[],
  windowDays: DeadlineWindowDays
): DailySummaryDigest {
  const now = new Date();
  const startOfTodayMs = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();

  const todaysActivities = activities.filter(
    (act) => getTimestampMs(act.createdAt) >= startOfTodayMs
  );
  const completedCount = projects.filter((p) => p.status === 'completed').length;
  const inProgressCount = projects.filter(
    (p) => p.status === 'in_progress'
  ).length;
  const upcomingCount = projects.filter((p) => p.status === 'upcoming').length;
  const deadlineAlerts = computeDeadlineAlerts(projects, windowDays);

  const recentHighlights = todaysActivities
    .slice(0, 4)
    .map((a) => `${a.title}: ${a.entityName}`);

  const activityPart =
    todaysActivities.length === 0
      ? 'No recorded activity updates yet today.'
      : `${todaysActivities.length} workspace update${todaysActivities.length === 1 ? '' : 's'} logged today.`;

  const deadlinePart =
    deadlineAlerts.length > 0
      ? ` ${deadlineAlerts.length} deadline alert${deadlineAlerts.length === 1 ? '' : 's'} require attention.`
      : '';

  const body = `${activityPart} ${inProgressCount} in progress, ${upcomingCount} upcoming, ${completedCount} completed (${ideas.length} ideas saved).${deadlinePart}`;

  return {
    dateIso: getTodayIsoDate(),
    activitiesTodayCount: todaysActivities.length,
    completedCount,
    inProgressCount,
    upcomingCount,
    ideasCount: ideas.length,
    deadlineAlertsCount: deadlineAlerts.length,
    title: 'DevTrack Daily Activity Summary',
    body,
    recentHighlights,
  };
}

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null =
  null;

export async function ensureMessagingServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return null;
  }

  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register('/firebase-messaging-sw.js', {
        scope: '/firebase-cloud-messaging-push-scope',
      })
      .then(async (reg) => {
        try {
          await navigator.serviceWorker.ready;
        } catch {
          // Ignore readiness timeout
        }
        return reg;
      })
      .catch(() => null);
  }

  return swRegistrationPromise;
}

export async function initializeFcmSession(params: {
  ownerId: string;
  requestPermission: boolean;
  onForegroundPayload?: (item: NotificationFeedItem) => void;
}): Promise<{
  permission: NotificationPermission | 'unsupported';
  fcmSupported: boolean;
  fcmReady: boolean;
  fcmToken: string;
  unsubscribe?: FcmUnsubscribe;
}> {
  let permission = getBrowserNotificationPermission();
  if (permission === 'unsupported') {
    return {
      permission,
      fcmSupported: false,
      fcmReady: false,
      fcmToken: '',
    };
  }

  if (params.requestPermission && permission === 'default') {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = getBrowserNotificationPermission();
    }
  }

  const swReg = await ensureMessagingServiceWorker();

  let fcmSupported = false;
  try {
    fcmSupported = await isFcmSupported();
  } catch {
    fcmSupported = false;
  }

  let fcmReady = false;
  let fcmToken = '';
  let unsubscribe: FcmUnsubscribe | undefined;

  if (fcmSupported && permission === 'granted') {
    try {
      const messaging = getMessaging(app);
      fcmReady = true;

      unsubscribe = onMessage(messaging, (payload) => {
        const title =
          payload.notification?.title ||
          payload.data?.title ||
          'DevTrack Notification';
        const body =
          payload.notification?.body ||
          payload.data?.body ||
          'Workspace update received.';
        const projectId = payload.data?.projectId;

        params.onForegroundPayload?.({
          id: `fcm-${Date.now()}`,
          category: 'fcm',
          title,
          body,
          projectId,
          createdAtMs: Date.now(),
        });

        void showLocalNotification({
          title,
          body,
          tag: payload.data?.tag || 'devtrack-fcm-foreground',
          data: { projectId },
        });
      });

      const vapidKey = (
        import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined
      )?.trim();
      if (vapidKey && swReg) {
        try {
          const token = await getToken(messaging, {
            vapidKey,
            serviceWorkerRegistration: swReg,
          });
          if (token) {
            fcmToken = token;
          }
        } catch {
          // VAPID key optional or push manager unavailable in embedded iframe
        }
      }
    } catch {
      fcmReady = false;
    }
  }

  const existing = loadNotificationSettings(params.ownerId);
  saveNotificationSettings(params.ownerId, {
    ...existing,
    fcmSupported,
    fcmReady,
    fcmToken: fcmToken || existing.fcmToken,
    lastCheckedAt: new Date().toISOString(),
  });

  return {
    permission,
    fcmSupported,
    fcmReady,
    fcmToken,
    unsubscribe,
  };
}

export async function showLocalNotification(params: {
  title: string;
  body: string;
  tag: string;
  data?: Record<string, unknown>;
}): Promise<boolean> {
  if (getBrowserNotificationPermission() !== 'granted') {
    return false;
  }

  try {
    const swReg = await ensureMessagingServiceWorker();
    if (swReg && typeof swReg.showNotification === 'function') {
      await swReg.showNotification(params.title, {
        body: params.body,
        tag: params.tag,
        data: params.data ?? {},
      });
      return true;
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    new Notification(params.title, {
      body: params.body,
      tag: params.tag,
    });
    return true;
  } catch {
    return false;
  }
}

export function buildDeadlineNotificationPayload(
  alerts: DeadlineAlertItem[]
): { title: string; body: string; projectId?: string } | null {
  if (alerts.length === 0) return null;

  if (alerts.length === 1) {
    const single = alerts[0];
    const dateStr = formatIsoDate(single.project.expectedCompletionDate);
    return {
      title: `Deadline Reminder: ${single.project.title}`,
      body: `${single.label} (Target: ${dateStr})`,
      projectId: single.project.id,
    };
  }

  const overdueCount = alerts.filter((a) => a.kind === 'overdue').length;
  const dueTodayCount = alerts.filter((a) => a.kind === 'due_today').length;
  const topNames = alerts
    .slice(0, 3)
    .map((a) => `${a.project.title} (${a.label})`)
    .join(' · ');

  const summaryPrefix =
    overdueCount > 0
      ? `${overdueCount} overdue`
      : dueTodayCount > 0
        ? `${dueTodayCount} due today`
        : `${alerts.length} upcoming`;

  return {
    title: `DevTrack Deadlines (${summaryPrefix})`,
    body: `${topNames}${alerts.length > 3 ? ` +${alerts.length - 3} more` : ''}`,
    projectId: alerts[0].project.id,
  };
}

export async function evaluateAndDispatchScheduledNotifications(params: {
  ownerId: string;
  projects: Project[];
  ideas: Idea[];
  activities: ActivityRecord[];
  settings: NotificationSettings;
}): Promise<NotificationFeedItem[]> {
  const dispatched: NotificationFeedItem[] = [];
  if (
    !params.settings.enabled ||
    getBrowserNotificationPermission() !== 'granted'
  ) {
    return dispatched;
  }

  if (params.settings.deadlinesEnabled && !wasDispatchedToday(params.ownerId, 'deadlines')) {
    const alerts = computeDeadlineAlerts(
      params.projects,
      params.settings.deadlineWindowDays
    );
    const payload = buildDeadlineNotificationPayload(alerts);
    if (payload) {
      const sent = await showLocalNotification({
        title: payload.title,
        body: payload.body,
        tag: `devtrack-deadlines-${getTodayIsoDate()}`,
        data: { projectId: payload.projectId, targetNav: 'calendar' },
      });
      if (sent) {
        markDailyDispatched(params.ownerId, 'deadlines');
        dispatched.push({
          id: `deadline-${Date.now()}`,
          category: 'deadline',
          title: payload.title,
          body: payload.body,
          projectId: payload.projectId,
          createdAtMs: Date.now(),
        });
      }
    }
  }

  if (
    params.settings.dailySummaryEnabled &&
    !wasDispatchedToday(params.ownerId, 'daily_summary')
  ) {
    const digest = computeDailySummaryDigest(
      params.projects,
      params.ideas,
      params.activities,
      params.settings.deadlineWindowDays
    );
    const sent = await showLocalNotification({
      title: digest.title,
      body: digest.body,
      tag: `devtrack-daily-summary-${digest.dateIso}`,
      data: { targetNav: 'dashboard' },
    });
    if (sent) {
      markDailyDispatched(params.ownerId, 'daily_summary');
      dispatched.push({
        id: `summary-${Date.now()}`,
        category: 'daily_summary',
        title: digest.title,
        body: digest.body,
        createdAtMs: Date.now(),
      });
    }
  }

  return dispatched;
}
