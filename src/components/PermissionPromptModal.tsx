import React from 'react';
import {
  AlertTriangle,
  Bell,
  Camera,
  FileText,
  Image as ImageIcon,
  Lock,
  MapPin,
  Mic,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  DevicePermissionDescriptor,
  DevicePermissionId,
  getPermissionStatusLabel,
} from '../services/devicePermissionsService';

interface PermissionPromptModalProps {
  open: boolean;
  descriptor: DevicePermissionDescriptor | null;
  mode: 'explain' | 'blocked';
  busy?: boolean;
  errorMessage?: string | null;
  confirmLabel?: string;
  secondaryFallbackLabel?: string;
  onConfirm: () => void;
  onRetry?: () => void;
  onSecondaryFallback?: () => void;
  onClose: () => void;
}

export function getPermissionIcon(id: DevicePermissionId) {
  switch (id) {
    case 'camera':
      return Camera;
    case 'photos':
      return ImageIcon;
    case 'files':
      return FileText;
    case 'microphone':
      return Mic;
    case 'notifications':
      return Bell;
    case 'location':
      return MapPin;
  }
}

export const PermissionPromptModal: React.FC<PermissionPromptModalProps> = ({
  open,
  descriptor,
  mode,
  busy = false,
  errorMessage,
  confirmLabel,
  secondaryFallbackLabel,
  onConfirm,
  onRetry,
  onSecondaryFallback,
  onClose,
}) => {
  if (!open || !descriptor) return null;

  const Icon = getPermissionIcon(descriptor.id);
  const isBlockedMode =
    mode === 'blocked' ||
    descriptor.status === 'denied' ||
    descriptor.status === 'restricted' ||
    descriptor.status === 'unsupported';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[1px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dhub-permission-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                isBlockedMode
                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-600'
              }`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="dhub-permission-modal-title"
                className="text-base font-bold text-slate-900 truncate"
              >
                {descriptor.name}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Status: {getPermissionStatusLabel(descriptor.status)} ·{' '}
                {descriptor.featureArea}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close permission dialog"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Why D Hub Studios Needs This
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              {descriptor.whyNeeded}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-600 leading-relaxed">
              {descriptor.privacyNote}
            </p>
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-xs text-red-700">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {isBlockedMode && (
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                <Lock className="w-3.5 h-3.5" />
                <span>How to Enable Access</span>
              </div>
              <ol className="space-y-1.5 list-decimal list-inside text-xs text-amber-900/90 leading-relaxed">
                {descriptor.howToEnable.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50/60 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="w-full sm:w-auto min-h-[42px] px-4 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
          >
            Not Now
          </button>

          {secondaryFallbackLabel && onSecondaryFallback && (
            <button
              type="button"
              disabled={busy}
              onClick={onSecondaryFallback}
              className="w-full sm:w-auto min-h-[42px] px-4 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
            >
              {secondaryFallbackLabel}
            </button>
          )}

          {isBlockedMode ? (
            descriptor.canRetry &&
            onRetry && (
              <button
                type="button"
                disabled={busy}
                onClick={onRetry}
                className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`}
                />
                {busy ? 'Checking...' : 'Retry Check'}
              </button>
            )
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
            >
              {confirmLabel || 'Continue & Allow'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
