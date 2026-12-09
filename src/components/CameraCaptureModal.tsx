import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Loader2,
  RefreshCw,
  RotateCcw,
  SwitchCamera,
  Upload,
  X,
} from 'lucide-react';
import {
  DevicePermissionDescriptor,
  getPlatformEnvironmentInfo,
  inspectDevicePermission,
} from '../services/devicePermissionsService';

interface CameraCaptureModalProps {
  open: boolean;
  onCaptureFile: (file: File) => void;
  onClose: () => void;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  open,
  onCaptureFile,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fallbackInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(
    'environment'
  );
  const [starting, setStarting] = useState(false);
  const [streamReady, setStreamReady] = useState(false);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [descriptor, setDescriptor] =
    useState<DevicePermissionDescriptor | null>(null);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStreamReady(false);
  }, []);

  const clearCapturedPhoto = useCallback(() => {
    setCapturedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setCapturedFile(null);
  }, []);

  const startCamera = useCallback(
    async (requestedFacing: 'environment' | 'user') => {
      stopCameraStream();
      setErrorMsg(null);
      setStarting(true);

      const env = getPlatformEnvironmentInfo();
      if (!env.isSecureContext) {
        setErrorMsg('Camera access requires an HTTPS connection.');
        const desc = await inspectDevicePermission('camera', env);
        setDescriptor(desc);
        setStarting(false);
        return;
      }

      if (!env.supportsCameraGetUserMedia) {
        setErrorMsg(
          'Live viewfinder is unavailable in this browser. You can still use the device camera picker below.'
        );
        const desc = await inspectDevicePermission('camera', env);
        setDescriptor(desc);
        setStarting(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: 1600 },
            height: { ideal: 1200 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setStreamReady(true);
      } catch (err) {
        const domErr = err as { name?: string; message?: string } | undefined;
        const errName = domErr?.name || '';
        let message = 'Unable to access your device camera.';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          message =
            'Camera permission was denied or blocked in your browser/device settings.';
        } else if (
          errName === 'NotFoundError' ||
          errName === 'DevicesNotFoundError'
        ) {
          message = 'No camera device was detected on this device.';
        } else if (errName === 'SecurityError') {
          message =
            'Camera access is restricted in this browser frame. Try opening D Hub Studios in its own tab or using the device picker.';
        } else if (
          errName === 'NotReadableError' ||
          errName === 'TrackStartError'
        ) {
          message =
            'Your camera is currently busy in another application. Close other apps using the camera and retry.';
        }
        setErrorMsg(message);
        const desc = await inspectDevicePermission('camera', env);
        setDescriptor(desc);
      } finally {
        setStarting(false);
      }
    },
    [stopCameraStream]
  );

  useEffect(() => {
    if (!open) {
      stopCameraStream();
      clearCapturedPhoto();
      setErrorMsg(null);
      return;
    }

    void startCamera(facingMode);

    return () => {
      stopCameraStream();
      clearCapturedPhoto();
    };
  }, [open, facingMode, startCamera, stopCameraStream, clearCapturedPhoto]);

  if (!open) return null;

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !streamReady) return;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, targetW, targetH);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const stamp = new Date()
          .toISOString()
          .replace(/[:.]/g, '-')
          .slice(0, 19);
        const file = new File([blob], `dhub-camera-${stamp}.jpg`, {
          type: 'image/jpeg',
        });
        const previewUrl = URL.createObjectURL(blob);
        clearCapturedPhoto();
        setCapturedUrl(previewUrl);
        setCapturedFile(file);
        stopCameraStream();
      },
      'image/jpeg',
      0.88
    );
  };

  const handleRetake = () => {
    clearCapturedPhoto();
    void startCamera(facingMode);
  };

  const handleUsePhoto = () => {
    if (!capturedFile) return;
    const fileToSend = capturedFile;
    stopCameraStream();
    clearCapturedPhoto();
    onCaptureFile(fileToSend);
    onClose();
  };

  const handleNativeFallbackPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    stopCameraStream();
    clearCapturedPhoto();
    onCaptureFile(picked);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[1px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Take Photo with Camera"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Camera className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">
                Camera Photo Capture
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Captured photos are previewed before attaching
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera capture"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-slate-950 border border-slate-200 flex items-center justify-center">
            {capturedUrl ? (
              <img
                src={capturedUrl}
                alt="Captured camera snapshot"
                className="w-full h-full object-contain"
              />
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${
                    streamReady ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                {starting && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/90 text-xs">
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <span>Starting camera preview...</span>
                  </div>
                )}
                {errorMsg && !starting && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center text-white space-y-3 bg-slate-900/90">
                    <AlertTriangle className="w-7 h-7 text-amber-400" />
                    <p className="text-xs text-slate-200 max-w-sm leading-relaxed">
                      {errorMsg}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {errorMsg && descriptor && (
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5 text-xs text-amber-900">
              <p className="font-semibold">How to enable camera access:</p>
              <ol className="list-decimal list-inside space-y-1">
                {descriptor.howToEnable.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          )}

          <input
            ref={fallbackInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleNativeFallbackPick}
            className="sr-only"
          />

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {capturedUrl ? (
              <>
                <button
                  type="button"
                  onClick={handleRetake}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[42px] text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retake
                </button>
                <button
                  type="button"
                  onClick={handleUsePhoto}
                  className="inline-flex items-center gap-1.5 px-4 min-h-[42px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer shadow-xs"
                >
                  <Check className="w-4 h-4" />
                  Attach Captured Photo
                </button>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={starting}
                    onClick={() =>
                      setFacingMode((prev) =>
                        prev === 'environment' ? 'user' : 'environment'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 min-h-[42px] text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl cursor-pointer disabled:opacity-50"
                  >
                    <SwitchCamera className="w-3.5 h-3.5" />
                    Switch Camera
                  </button>

                  <button
                    type="button"
                    onClick={() => fallbackInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[42px] text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Device Camera Picker
                  </button>
                </div>

                {errorMsg ? (
                  <button
                    type="button"
                    disabled={starting}
                    onClick={() => void startCamera(facingMode)}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[42px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Retry Camera
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!streamReady || starting}
                    onClick={handleCapture}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[42px] text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50 shadow-xs"
                  >
                    <Camera className="w-4 h-4" />
                    Take Photo
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
