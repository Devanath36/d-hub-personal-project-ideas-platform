import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bell,
  CheckCircle2,
  Info,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MonitorCheck,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  User as UserIcon,
  UserCog,
} from 'lucide-react';
import {
  AccountPermissions,
  NavSection,
  WorkspaceLandingSection,
  WorkspaceSettingsInput,
} from '../types';
import {
  checkActiveSessionHealth,
  fetchAdminWorkspaceStatus,
  loadRememberMePreference,
  saveRememberMePreference,
  sendPasswordResetForSignedInUser,
  updateUserDisplayName,
} from '../services/authService';
import {
  DEFAULT_WORKSPACE_SETTINGS,
  loadPrimaryWorkspaceSettings,
  savePrimaryWorkspaceSettings,
} from '../services/workspaceSettingsService';
import {
  SMS_MFA_DISABLED_REASON,
  isSmsMfaEnabled,
} from '../services/mfaService';
import { DHubLogo } from './DHubLogo';
import {
  DHUB_BRAND_CREDIT,
  DHUB_BRAND_NAME,
  DHUB_COPYRIGHT_TEXT,
  DHUB_INNOVATION_LINE,
  DHUB_TAGLINE,
} from './FooterCopyright';
import { PWAInstallButton } from './PWAInstallButton';
import { DevicePermissionsPanel } from './DevicePermissionsPanel';

export type SettingsSubTab =
  | 'profile'
  | 'security'
  | 'sessions'
  | 'permissions'
  | 'about';

interface SettingsProfileViewProps {
  user: User;
  permissions: AccountPermissions;
  activeTab: SettingsSubTab;
  onSelectTab?: (
    tab: Extract<
      NavSection,
      | 'settings_profile'
      | 'settings_security'
      | 'settings_sessions'
      | 'settings_permissions'
      | 'settings_about'
    >
  ) => void;
  onOpenNotifications: () => void;
  onRequestNotifications: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onProfileUpdated?: () => void;
  onWorkspaceNameChanged?: (name: string) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export const SettingsProfileView: React.FC<SettingsProfileViewProps> = ({
  user,
  permissions,
  activeTab,
  onSelectTab,
  onOpenNotifications,
  onRequestNotifications,
  onSignOut,
  onProfileUpdated,
  onWorkspaceNameChanged,
  onSuccess,
  onError,
}) => {
  const [displayNameInput, setDisplayNameInput] = useState(
    user.displayName || ''
  );
  const [savingName, setSavingName] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [verifyingSession, setVerifyingSession] = useState(false);
  const [lastVerifiedAt, setLastVerifiedAt] = useState<string | null>(null);
  const [rememberMe, setRememberMe] = useState<boolean>(() =>
    loadRememberMePreference()
  );

  const [wsSettings, setWsSettings] = useState<WorkspaceSettingsInput>(
    DEFAULT_WORKSPACE_SETTINGS
  );
  const [loadingAdminData, setLoadingAdminData] = useState(false);
  const [savingWorkspaceSettings, setSavingWorkspaceSettings] = useState(false);
  const [adminStatus, setAdminStatus] = useState<{
    primaryUsername: string;
    firebaseProjectId: string;
  } | null>(null);

  useEffect(() => {
    setDisplayNameInput(user.displayName || '');
  }, [user.displayName]);

  useEffect(() => {
    if (!permissions.isAdmin) return;
    let active = true;
    setLoadingAdminData(true);

    Promise.all([
      loadPrimaryWorkspaceSettings().catch(() => null),
      fetchAdminWorkspaceStatus(user).catch(() => null),
    ])
      .then(([savedSettings, status]) => {
        if (!active) return;
        if (savedSettings) {
          setWsSettings({
            workspaceName: savedSettings.workspaceName,
            defaultLandingSection: savedSettings.defaultLandingSection,
          });
        }
        if (status) {
          setAdminStatus({
            primaryUsername: status.primaryUsername,
            firebaseProjectId: status.firebaseProjectId,
          });
        }
      })
      .finally(() => {
        if (active) setLoadingAdminData(false);
      });

    return () => {
      active = false;
    };
  }, [permissions.isAdmin, user]);

  const providers =
    user.providerData?.map((p) => {
      if (p.providerId === 'google.com') return 'Google';
      if (p.providerId === 'github.com') return 'GitHub';
      if (p.providerId === 'oidc.linkedin') return 'LinkedIn';
      if (p.providerId === 'password') return 'Email & Password';
      return p.providerId;
    }) ?? [];

  const usesPasswordProvider = user.providerData?.some(
    (p) => p.providerId === 'password'
  );

  const initials = (user.displayName || user.email || 'D')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  const smsMfaActive = isSmsMfaEnabled();

  const handleVerifyActiveSession = async () => {
    setVerifyingSession(true);
    try {
      await checkActiveSessionHealth(user);
      const stamp = new Date().toLocaleTimeString();
      setLastVerifiedAt(stamp);
      onSuccess('Current Firebase authentication session is active and valid.');
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Unable to validate current authentication session.'
      );
    } finally {
      setVerifyingSession(false);
    }
  };

  const renderTabsHeader = () => {
    const tabs: Array<{
      key: SettingsSubTab;
      nav: Extract<
        NavSection,
        | 'settings_profile'
        | 'settings_security'
        | 'settings_sessions'
        | 'settings_permissions'
        | 'settings_about'
      >;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      hidden?: boolean;
    }> = [
      {
        key: 'profile',
        nav: 'settings_profile',
        label: 'Profile Settings',
        icon: UserCog,
        hidden: !permissions.canManageAccountSettings,
      },
      {
        key: 'security',
        nav: 'settings_security',
        label: 'Security',
        icon: ShieldCheck,
        hidden: !permissions.canManageAccountSettings,
      },
      {
        key: 'sessions',
        nav: 'settings_sessions',
        label: 'Active Sessions',
        icon: MonitorCheck,
      },
      {
        key: 'permissions',
        nav: 'settings_permissions',
        label: 'Permissions',
        icon: Shield,
      },
      {
        key: 'about',
        nav: 'settings_about',
        label: 'About',
        icon: Info,
      },
    ];

    const visibleTabs = tabs.filter((t) => !t.hidden);
    if (visibleTabs.length <= 1 || !onSelectTab) return null;

    return (
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onSelectTab(tab.nav)}
              className={`inline-flex items-center gap-2 px-3.5 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>
    );
  };

  if (activeTab === 'permissions') {
    return (
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Device Permissions
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review and manage camera, photos, files, microphone, notifications, and location permissions for {DHUB_BRAND_NAME}.
          </p>
        </div>

        {renderTabsHeader()}

        <DevicePermissionsPanel
          onRequestNotifications={onRequestNotifications}
          onOpenNotificationsModal={onOpenNotifications}
          onSuccess={onSuccess}
          onError={onError}
        />
      </div>
    );
  }

  if (activeTab === 'about') {
    return (
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            About {DHUB_BRAND_NAME}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Platform identity, engineering focus, and workspace capabilities.
          </p>
        </div>

        {renderTabsHeader()}

        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 pb-6 border-b border-slate-200 text-center sm:text-left">
            <DHubLogo size="xl" />
            <div className="space-y-1.5 min-w-0">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                {DHUB_BRAND_NAME}
              </h2>
              <p className="text-sm italic font-medium text-slate-600">
                {DHUB_BRAND_CREDIT}
              </p>
              <p className="text-sm font-semibold tracking-wide text-emerald-700 pt-1">
                {DHUB_TAGLINE}
              </p>
              <p className="text-xs font-medium tracking-wide text-slate-500">
                {DHUB_INNOVATION_LINE}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 space-y-1">
              <h3 className="font-semibold text-slate-900">
                Project &amp; Timeline Workspace
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Structure engineering builds with problem statements, abstracts, technology stacks, documents, and milestone timelines.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 space-y-1">
              <h3 className="font-semibold text-slate-900">
                Idea Incubation &amp; Workflow Board
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Capture early concepts, organize research references, and promote validated ideas directly into active projects.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 space-y-1">
              <h3 className="font-semibold text-slate-900">
                AI Assistant Studio
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Collaborate with AI Chat and compare project architecture trade-offs with D Bot.
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/90 space-y-1">
              <h3 className="font-semibold text-slate-900">
                Backup &amp; Standalone PWA
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Export or restore workspace records cleanly and install the platform as a standalone desktop or mobile application.
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              {DHUB_BRAND_NAME} · {DHUB_BRAND_CREDIT}
            </span>
            <span className="font-medium">{DHUB_COPYRIGHT_TEXT}</span>
          </div>
        </section>
      </div>
    );
  }

  // Active Sessions works transparently for signed-in workspace accounts
  if (activeTab === 'sessions') {
    return (
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Active Sessions
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Inspect your current Firebase Authentication browser session, token status, and persistence policy.
          </p>
        </div>

        {renderTabsHeader()}

        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center shrink-0">
                <MonitorCheck className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    Current Browser Session
                  </h2>
                  <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Active
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Signed in as{' '}
                  <span className="font-medium text-slate-800">
                    {user.email || user.displayName || user.uid}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={verifyingSession}
                onClick={handleVerifyActiveSession}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
              >
                {verifyingSession ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                Verify Token Health
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[40px] text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-xl transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out Session
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-slate-500">
                Session Persistence Mode
              </p>
              <p className="font-semibold text-slate-900">
                {rememberMe
                  ? 'Persistent (Keep Signed In across browser restarts)'
                  : 'Browser Session Only (Clears when browser closes)'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-slate-500">
                Authentication Provider
              </p>
              <p className="font-semibold text-slate-900">
                {providers.length > 0 ? providers.join(', ') : 'Firebase Auth'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-slate-500">
                Last Sign-In Time
              </p>
              <p className="font-mono font-semibold text-slate-900">
                {user.metadata.lastSignInTime
                  ? new Date(user.metadata.lastSignInTime).toLocaleString()
                  : 'Current session'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-slate-500">
                Account UID &amp; Role
              </p>
              <p className="font-mono font-semibold text-slate-900 truncate">
                {user.uid} ({permissions.isAdmin ? 'Primary Admin' : 'Member'})
              </p>
            </div>
          </div>

          {lastVerifiedAt && (
            <p className="text-xs text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Token health verified at {lastVerifiedAt}.
            </p>
          )}
        </section>

        <PWAInstallButton variant="settings" />
      </div>
    );
  }

  if (!permissions.canManageAccountSettings) {
    return (
      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Settings
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Access controls for your current D Hub Studios session.
          </p>
        </div>

        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-amber-600" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900">
                Account Settings Restricted
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Administrator settings and private workspace configuration are restricted to the primary administrator account.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>Your workspace data stays isolated under your account.</span>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-xl transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out to Switch Account
            </button>
          </div>
        </section>

        <PWAInstallButton variant="settings" />
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingName(true);
    try {
      await updateUserDisplayName(user, displayNameInput);
      onProfileUpdated?.();
      onSuccess('Profile display name updated.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingName(false);
    }
  };

  const handleSaveWorkspaceSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissions.isAdmin) return;
    setSavingWorkspaceSettings(true);
    try {
      await savePrimaryWorkspaceSettings(user.uid, wsSettings);
      onWorkspaceNameChanged?.(wsSettings.workspaceName.trim() || 'D Hub Workspace');
      onSuccess('Application workspace settings saved to Firestore.');
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Unable to save workspace settings.'
      );
    } finally {
      setSavingWorkspaceSettings(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!user.email) return;
    setSendingReset(true);
    try {
      await sendPasswordResetForSignedInUser(user);
      onSuccess(`Password reset email sent to ${user.email}.`);
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Unable to send reset email.'
      );
    } finally {
      setSendingReset(false);
    }
  };

  const handleRememberMeToggle = (next: boolean) => {
    setRememberMe(next);
    saveRememberMePreference(next);
    onSuccess(
      next
        ? 'Remember Me enabled for future sign-ins.'
        : 'Future sign-ins will use browser-session persistence.'
    );
  };

  if (activeTab === 'security') {
    return (
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Security Settings
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage authentication providers, password recovery, session persistence, and multi-factor authentication.
          </p>
        </div>

        {renderTabsHeader()}

        {/* Authentication & Password Reset */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                Account Authentication &amp; Recovery
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Verified email status, sign-in methods, and Firebase password recovery.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 self-start sm:self-auto">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {user.emailVerified ? 'Email Verified' : 'Verification Pending'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">
                Primary Email
              </p>
              <p className="font-semibold text-slate-900 mt-1 truncate">
                {user.email || 'Not linked'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-slate-500">
                Active Sign-In Methods
              </p>
              <p className="font-semibold text-slate-900 mt-1">
                {providers.length > 0 ? providers.join(', ') : 'Firebase Auth'}
              </p>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-200">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Session Persistence (Remember Me)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose whether D Hub Studios keeps your session signed in after closing the browser.
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 min-h-[42px] text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => handleRememberMeToggle(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 accent-indigo-600 cursor-pointer"
              />
              <span>{rememberMe ? 'Keep Signed In' : 'Session Only'}</span>
            </label>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              {usesPasswordProvider
                ? 'Request a Firebase password reset email anytime for your Primary account.'
                : 'Google Sign-In manages password security directly through your Google account.'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {usesPasswordProvider && user.email && (
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={handleSendPasswordReset}
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  {sendingReset ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="w-3.5 h-3.5" />
                  )}
                  Send Password Reset Email
                </button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs font-semibold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-xl transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        </section>

        {/* Future SMS Multi-Factor Authentication Status */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-4 h-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">
                SMS Multi-Factor Authentication (MFA)
              </h2>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
              {smsMfaActive ? 'Enabled' : 'Disabled (Prepared)'}
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {SMS_MFA_DISABLED_REASON}
          </p>
        </section>
      </div>
    );
  }

  // Default tab: Profile Settings
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Profile Settings
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Manage your D Hub Studios account identity, workspace preferences, and notifications.
        </p>
      </div>

      {renderTabsHeader()}

      {/* User Profile Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-200">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Account avatar'}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg shrink-0">
              {initials}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-slate-900 truncate">
              {user.displayName || 'D Hub Workspace User'}
            </h2>
            <p className="text-sm text-slate-600 truncate">
              {user.email}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {user.emailVerified ? 'Verified Account' : 'Verification Pending'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-indigo-700">
                {permissions.isAdmin ? 'Primary Administrator' : 'Workspace Member'}
              </span>
              {providers.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Signed in via {providers.join(', ')}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="dhub-profile-name"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Display Name
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="dhub-profile-name"
                  type="text"
                  maxLength={80}
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  placeholder="Your display name"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Account ID
              </label>
              <div className="min-h-[44px] px-3.5 py-2.5 text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-xl flex items-center truncate">
                {user.uid}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingName}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
            >
              {savingName && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Profile
            </button>
          </div>
        </form>
      </section>

      {/* Primary Administrator Application Settings (Firestore + Backend Enforced) */}
      {permissions.isAdmin && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
                Administrator Application Settings
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Protected by Firestore Security Rules and server-side administrator verification.
              </p>
            </div>
            {loadingAdminData && (
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
            )}
          </div>

          <form onSubmit={handleSaveWorkspaceSettings} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="dhub-ws-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Workspace Display Title
                </label>
                <input
                  id="dhub-ws-name"
                  type="text"
                  maxLength={80}
                  value={wsSettings.workspaceName}
                  onChange={(e) =>
                    setWsSettings((prev) => ({
                      ...prev,
                      workspaceName: e.target.value,
                    }))
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="dhub-ws-landing"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Default Workspace View
                </label>
                <select
                  id="dhub-ws-landing"
                  value={wsSettings.defaultLandingSection}
                  onChange={(e) =>
                    setWsSettings((prev) => ({
                      ...prev,
                      defaultLandingSection: e.target
                        .value as WorkspaceLandingSection,
                    }))
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  <option value="dashboard">Overview Dashboard</option>
                  <option value="projects_all">All Projects</option>
                  <option value="ideas">Project Ideas</option>
                  <option value="kanban">Workflow Board</option>
                  <option value="assistant">AI Chat (General Assistant)</option>
                </select>
              </div>
            </div>

            {adminStatus && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">
                    Primary Admin User ID:
                  </span>{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {adminStatus.primaryUsername}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">
                    Firebase Project ID:
                  </span>{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {adminStatus.firebaseProjectId}
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pt-1">

              <button
                type="submit"
                disabled={savingWorkspaceSettings}
                className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
              >
                {savingWorkspaceSettings && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                Save Application Settings
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Notifications */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Notifications &amp; Deadline Alerts
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure browser alerts, daily summaries, and FCM reminders.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNotifications}
            className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Bell className="w-4 h-4 text-indigo-600" />
            Manage Notifications
          </button>
        </div>
      </section>

      {/* Install Application (PWA) */}
      <PWAInstallButton variant="settings" />
    </div>
  );
};
