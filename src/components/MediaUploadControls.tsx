import React, { useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Loader2, Upload } from 'lucide-react';
import { ACCEPTED_FILE_EXTENSIONS } from '../utils/validation';
import {
  DevicePermissionDescriptor,
  DevicePermissionId,
  getPlatformEnvironmentInfo,
  hasSeenPermissionExplanation,
  inspectDevicePermission,
  markPermissionExplanationSeen,
} from '../services/devicePermissionsService';
import { PermissionPromptModal } from './PermissionPromptModal';
import { CameraCaptureModal } from './CameraCaptureModal';

interface MediaUploadControlsProps {
  disabled?: boolean;
  busy?: boolean;
  onFilesSelected: (files: File[]) => void | Promise<void>;
}

export const MediaUploadControls: React.FC<MediaUploadControlsProps> = ({
  disabled = false,
  busy = false,
  onFilesSelected,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [promptOpen, setPromptOpen] = useState(false);
  const [promptDescriptor, setPromptDescriptor] =
    useState<DevicePermissionDescriptor | null>(null);
  const [promptMode, setPromptMode] = useState<'explain' | 'blocked'>('explain');
  const [pendingKind, setPendingKind] = useState<DevicePermissionId | null>(
    null
  );
  const [cameraModalOpen, setCameraModalOpen] = useState(false);

  const handleInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (picked.length === 0) return;
    await onFilesSelected(picked);
  };

  const openPickerForKind = (kind: 'files' | 'photos') => {
    markPermissionExplanationSeen(kind);
    if (kind === 'photos') {
      photoInputRef.current?.click();
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleDocumentsClick = async () => {
    if (disabled || busy) return;
    if (hasSeenPermissionExplanation('files')) {
      fileInputRef.current?.click();
      return;
    }
    const desc = await inspectDevicePermission('files');
    setPromptDescriptor(desc);
    setPendingKind('files');
    setPromptMode(desc.status === 'unsupported' ? 'blocked' : 'explain');
    setPromptOpen(true);
  };

  const handlePhotosClick = async () => {
    if (disabled || busy) return;
    if (hasSeenPermissionExplanation('photos')) {
      photoInputRef.current?.click();
      return;
    }
    const desc = await inspectDevicePermission('photos');
    setPromptDescriptor(desc);
    setPendingKind('photos');
    setPromptMode(desc.status === 'unsupported' ? 'blocked' : 'explain');
    setPromptOpen(true);
  };

  const handleCameraClick = async () => {
    if (disabled || busy) return;
    const env = getPlatformEnvironmentInfo();
    const desc = await inspectDevicePermission('camera', env);

    if (desc.status === 'granted') {
      setCameraModalOpen(true);
      return;
    }

    if (
      desc.status === 'denied' ||
      desc.status === 'restricted' ||
      desc.status === 'unsupported'
    ) {
      setPromptDescriptor(desc);
      setPendingKind('camera');
      setPromptMode('blocked');
      setPromptOpen(true);
      return;
    }

    // Status is 'prompt': show explanation first if not seen yet, otherwise proceed
    if (!hasSeenPermissionExplanation('camera')) {
      setPromptDescriptor(desc);
      setPendingKind('camera');
      setPromptMode('explain');
      setPromptOpen(true);
      return;
    }

    if (env.supportsCameraGetUserMedia) {
      setCameraModalOpen(true);
    } else if (env.supportsMobileCameraCapture) {
      mobileCameraInputRef.current?.click();
    }
  };

  const handleConfirmPrompt = () => {
    const kind = pendingKind;
    if (!kind) return;

    if (kind === 'files' || kind === 'photos') {
      // Trigger native picker synchronously inside user click handler for iOS Safari compatibility
      openPickerForKind(kind);
      setPromptOpen(false);
      return;
    }

    if (kind === 'camera') {
      markPermissionExplanationSeen('camera');
      setPromptOpen(false);
      const env = getPlatformEnvironmentInfo();
      if (env.supportsCameraGetUserMedia && env.isSecureContext) {
        setCameraModalOpen(true);
      } else if (env.supportsMobileCameraCapture) {
        mobileCameraInputRef.current?.click();
      }
    }
  };

  const handleRetryCameraCheck = async () => {
    const desc = await inspectDevicePermission('camera');
    setPromptDescriptor(desc);
    if (desc.status === 'granted' || desc.status === 'prompt') {
      setPromptOpen(false);
      setCameraModalOpen(true);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => void handleDocumentsClick()}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 border border-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {busy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          <span>{busy ? 'Uploading...' : 'Files & Docs'}</span>
        </button>

        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => void handlePhotosClick()}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
          <span>Photos</span>
        </button>

        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => void handleCameraClick()}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <Camera className="w-3.5 h-3.5 text-indigo-600" />
          <span>Camera</span>
        </button>
      </div>

      {/* Hidden native inputs triggered strictly via direct user action */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ACCEPTED_FILE_EXTENSIONS}
        disabled={disabled || busy}
        onChange={handleInputChange}
        className="sr-only"
      />
      <input
        ref={photoInputRef}
        type="file"
        multiple
        accept="image/*"
        disabled={disabled || busy}
        onChange={handleInputChange}
        className="sr-only"
      />
      <input
        ref={mobileCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        disabled={disabled || busy}
        onChange={handleInputChange}
        className="sr-only"
      />

      <PermissionPromptModal
        open={promptOpen}
        descriptor={promptDescriptor}
        mode={promptMode}
        confirmLabel={
          pendingKind === 'photos'
            ? 'Open Photo Picker'
            : pendingKind === 'files'
              ? 'Open File Picker'
              : 'Continue to Camera'
        }
        secondaryFallbackLabel={
          pendingKind === 'camera' && promptDescriptor?.supportsNativePickerFallback
            ? 'Use Device Camera Picker'
            : undefined
        }
        onSecondaryFallback={() => {
          setPromptOpen(false);
          mobileCameraInputRef.current?.click();
        }}
        onConfirm={handleConfirmPrompt}
        onRetry={
          pendingKind === 'camera'
            ? () => void handleRetryCameraCheck()
            : undefined
        }
        onClose={() => setPromptOpen(false)}
      />

      <CameraCaptureModal
        open={cameraModalOpen}
        onCaptureFile={(file) => {
          void onFilesSelected([file]);
        }}
        onClose={() => setCameraModalOpen(false)}
      />
    </>
  );
};
