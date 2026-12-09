import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  BellOff,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  DailySummaryDigest,
  DeadlineAlertItem,
  DeadlineWindowDays,
  NotificationFeedItem,
  NotificationSettings,
} from '../services/notificationService';
import { formatIsoDate } from '../utils/validation';
import {
  DevicePermissionDescriptor,
  hasSeenPermissionExplanation,
  inspectDevicePermission,
  markPermissionExplanationSeen,
} from '../services/devicePermissionsService';
import { PermissionPromptModal } from './PermissionPromptModal';

interface NotificationCenterModalProps {
  open: boolean;
  permission: NotificationPermission | 'unsupported';
  settings: NotificationSettings;
  deadlineAlerts: DeadlineAlertItem[];
  dailySummary: DailySummaryDigest;
  recentFeed: NotificationFeedItem[];
  enabling: boolean;
  onClose: () => void;
  onEnableNotifications: () => Promise<void>;
  onUpdateSettings: (patch: Partial<NotificationSettings>) => void;
  onSendDeadlineAlertNow: () => Promise<void>;
  onSendDailySummaryNow: () => Promise<void>;
  onOpenProject: (projectId: string) => void;
  onOpenCalendar: () => void;
  onOpenDashboard: () => void;
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  open,
  permission,
  settings,
  deadlineAlerts,
  dailySummary,
  recentFeed,
  enabling,
  onClose,
  onEnableNotifications,
  onUpdateSettings,
  onSendDeadlineAlertNow,
  onSendDailySummaryNow,
  onOpenProject,
  onOpenCalendar,
  onOpenDashboard,
}) => {
  const [permPromptOpen, setPermPromptOpen] = useState(false);
  const [permPromptMode, setPermPromptMode] = useState<'explain' | 'blocked'>(
    'explain'
  );
  const [permDescriptor, setPermDescriptor] =
    useState<DevicePermissionDescriptor | null>(null);

  if (!open) return null;

  const isGranted = permission === 'granted';
  const isDenied = permission === 'denied';
  const isUnsupported = permission === 'unsupported';

  const handleRequestWithExplanation = async () => {
    const desc = await inspectDevicePermission('notifications');
    setPermDescriptor(desc);

    if (
      desc.status === 'denied' ||
      desc.status === 'restricted' ||
      desc.status === 'unsupported'
    ) {
      setPermPromptMode('blocked');
      setPermPromptOpen(true);
      return;
    }

    if (hasSeenPermissionExplanation('notifications')) {
      await onEnableNotifications();
      return;
    }

    setPermPromptMode('explain');
    setPermPromptOpen(true);
  };

  const handleConfirmNotifPrompt = async () => {
    markPermissionExplanationSeen('notifications');
    setPermPromptOpen(false);
    await onEnableNotifications();
  };

  const handleOpenBlockedHelp = async () => {
    const desc = await inspectDevicePermission('notifications');
    setPermDescriptor(desc);
    setPermPromptMode('blocked');
    setPermPromptOpen(true);
  };

  const handleRetryNotifCheck = async () => {
    const desc = await inspectDevicePermission('notifications');
    setPermDescriptor(desc);
    if (desc.status === 'granted') {
      setPermPromptOpen(false);
      await onEnableNotifications();
    } else if (desc.status === 'prompt') {
      setPermPromptMode('explain');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-[1px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications and Reminders"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl max-h-[88dvh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Bell className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                Workspace Notifications &amp; FCM
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Deadline alerts and daily activity summaries
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* FCM / Permission Status Banner */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isGranted ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <BellOff className="w-4 h-4 text-amber-600 shrink-0" />
                )}
                <span className="text-xs font-semibold text-slate-900">
                  {isUnsupported
                    ? 'Browser notifications unavailable in this context'
                    : isGranted
                      ? settings.fcmToken
                        ? 'FCM Push & Local Notifications Active'
                        : settings.fcmReady
                          ? 'FCM Messaging & Local Alerts Active'
                          : 'Local Browser Notifications Active'
                      : isDenied
                        ? 'Notifications Blocked in Browser Settings'
                        : 'Enable Browser & FCM Notifications'}
                </span>
              </div>

              {!isUnsupported && !isGranted && !isDenied && (
                <button
                  type="button"
                  disabled={enabling}
                  onClick={() => void handleRequestWithExplanation()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer disabled:opacity-60 shadow-xs"
                >
                  <Bell className="w-3.5 h-3.5" />
                  {enabling ? 'Enabling...' : 'Allow Notifications'}
                </button>
              )}

              {isDenied && (
                <button
                  type="button"
                  onClick={() => void handleOpenBlockedHelp()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  How to Enable &amp; Retry
                </button>
              )}
            </div>

            {isDenied && (
              <p className="text-xs text-slate-600 leading-relaxed">
                Permission was previously blocked in your browser or OS settings. Use &ldquo;How to Enable &amp; Retry&rdquo; above for platform-specific steps.
              </p>
            )}

            {isGranted && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onSendDeadlineAlertNow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-emerald-600" />
                  Send Deadline Alert
                </button>
                <button
                  type="button"
                  onClick={onSendDailySummaryNow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-indigo-600" />
                  Send Daily Summary
                </button>
              </div>
            )}
          </div>

          {/* Notification Preferences */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Alert Preferences
            </h3>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50/70 cursor-pointer">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">
                  Upcoming Project Deadlines
                </p>
                <p className="text-xs text-slate-500">
                  Notify once daily for overdue, due-today, and approaching target dates.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.enabled && settings.deadlinesEnabled}
                onChange={(e) =>
                  onUpdateSettings({
                    enabled: true,
                    deadlinesEnabled: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-indigo-600 rounded cursor-pointer shrink-0"
              />
            </label>

            {settings.deadlinesEnabled && (
              <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-xs font-medium text-slate-600">
                  Deadline Lead Window
                </span>
                <select
                  aria-label="Deadline lead window"
                  value={settings.deadlineWindowDays}
                  onChange={(e) =>
                    onUpdateSettings({
                      deadlineWindowDays: Number(
                        e.target.value
                      ) as DeadlineWindowDays,
                    })
                  }
                  className="text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-md px-2.5 py-1 focus:outline-none cursor-pointer"
                >
                  <option value={0}>Due today &amp; overdue</option>
                  <option value={3}>Within 3 days</option>
                  <option value={7}>Within 7 days</option>
                </select>
              </div>
            )}

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50/70 cursor-pointer">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">
                  Daily Activity Summary
                </p>
                <p className="text-xs text-slate-500">
                  Daily workspace digest of updates, active builds, and completed projects.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.enabled && settings.dailySummaryEnabled}
                onChange={(e) =>
                  onUpdateSettings({
                    enabled: true,
                    dailySummaryEnabled: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-indigo-600 rounded cursor-pointer shrink-0"
              />
            </label>
          </div>

          {/* Live Upcoming Deadlines */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-indigo-600" />
                Upcoming &amp; Overdue Deadlines ({deadlineAlerts.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCalendar();
                }}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 underline cursor-pointer"
              >
                Open Calendar
              </button>
            </div>

            {deadlineAlerts.length === 0 ? (
              <div className="p-3.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-500 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                No active project deadlines due within this window.
              </div>
            ) : (
              <div className="space-y-2">
                {deadlineAlerts.map((item) => (
                  <button
                    key={item.project.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProject(item.project.id);
                    }}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.project.title}
                      </p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        Target: {formatIsoDate(item.project.expectedCompletionDate)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold shrink-0 ${
                        item.kind === 'overdue'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : item.kind === 'due_today'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      }`}
                    >
                      {item.kind === 'overdue' && (
                        <AlertTriangle className="w-3 h-3" />
                      )}
                      {item.label}
                      <ExternalLink className="w-3 h-3 opacity-60" />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Today's Summary */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-blue-600" />
                Daily Project Summary
              </h3>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDashboard();
                }}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 underline cursor-pointer"
              >
                Open Overview
              </button>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <p className="text-xs text-slate-700 leading-relaxed">
                {dailySummary.body}
              </p>
              {dailySummary.recentHighlights.length > 0 && (
                <ul className="space-y-1 pt-1 border-t border-slate-200">
                  {dailySummary.recentHighlights.map((h, idx) => (
                    <li
                      key={idx}
                      className="text-xs text-slate-600 truncate"
                    >
                      • {h}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Recent Dispatched Alerts */}
          {recentFeed.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Recent Notifications ({recentFeed.length})
              </h3>
              <div className="space-y-1.5">
                {recentFeed.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-slate-200 bg-white text-xs space-y-0.5"
                  >
                    <p className="font-semibold text-slate-900">{item.title}</p>
                    <p className="text-slate-600">{item.body}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <PermissionPromptModal
        open={permPromptOpen}
        descriptor={permDescriptor}
        mode={permPromptMode}
        busy={enabling}
        confirmLabel="Allow Notifications"
        onConfirm={() => void handleConfirmNotifPrompt()}
        onRetry={() => void handleRetryNotifCheck()}
        onClose={() => setPermPromptOpen(false)}
      />
    </div>
  );
};
