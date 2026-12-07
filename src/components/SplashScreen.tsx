import React from 'react';
import { AlertCircle, RotateCw } from 'lucide-react';
import { FooterCopyright } from './FooterCopyright';
import { FuturisticBackdrop } from './FuturisticBackdrop';

export type SplashStagePhase =
  | 'initializing'
  | 'loading'
  | 'verifying_auth'
  | 'ready'
  | 'error';

interface SplashScreenProps {
  progress: number;
  statusText: string;
  stagePhase: SplashStagePhase;
  errorMessage?: string | null;
  onRetry?: () => void;
  exiting?: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  progress,
  statusText,
  stagePhase,
  errorMessage = null,
  onRetry,
  exiting = false,
}) => {
  const clamped = Math.min(100, Math.max(0, Math.round(progress)));
  const isError = stagePhase === 'error';
  const isReady = stagePhase === 'ready';

  return (
    <div
      className={`min-h-[100dvh] w-full flex flex-col items-center justify-between px-5 py-6 relative overflow-hidden bg-[#050814] text-slate-100 select-none ${
        exiting
          ? 'motion-safe:animate-[dhubScreenExitBlur_420ms_cubic-bezier(0.16,1,0.3,1)_forwards]'
          : ''
      }`}
      role={isError ? 'alertdialog' : 'status'}
      aria-live="polite"
      aria-label="Launching D Hub Studios"
    >
      <FuturisticBackdrop
        variant="cinematic"
        convergeCenter={
          stagePhase === 'initializing' || stagePhase === 'loading'
        }
      />

      <div aria-hidden="true" className="h-4 shrink-0" />

      <div className="relative z-10 flex flex-col items-center text-center max-w-lg w-full my-auto py-4">
        {/* Main Cinematic D Hub Monogram Sequence */}
        <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center mb-6 sm:mb-8">
          {/* Ambient radial halo behind logo */}
          <div
            aria-hidden="true"
            className="absolute inset-2 rounded-full blur-2xl opacity-75 transition-opacity duration-700"
            style={{
              background:
                'radial-gradient(circle, rgba(59, 130, 246, 0.36) 0%, rgba(212, 175, 55, 0.14) 55%, transparent 78%)',
            }}
          />

          {/* Outer rotating geometric orbital ring */}
          <svg
            viewBox="0 0 180 180"
            fill="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full dhub-motion-loop motion-safe:animate-[dhubOrbitSpin_18s_linear_infinite]"
          >
            <circle
              cx="90"
              cy="90"
              r="84"
              stroke="rgba(59, 130, 246, 0.25)"
              strokeWidth="1"
              strokeDasharray="10 14"
            />
            <circle cx="90" cy="6" r="2.5" fill="#60A5FA" />
            <circle cx="90" cy="174" r="2" fill="#D4AF37" />
          </svg>

          {/* Counter-rotating precision gold accent arc */}
          <svg
            viewBox="0 0 180 180"
            fill="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full dhub-motion-loop motion-safe:animate-[dhubOrbitSpinReverse_14s_linear_infinite]"
          >
            <path
              d="M90 16 A74 74 0 0 1 164 90"
              stroke="url(#dhubGoldArc)"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
            <path
              d="M90 164 A74 74 0 0 1 16 90"
              stroke="rgba(96, 165, 250, 0.45)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient
                id="dhubGoldArc"
                x1="90"
                y1="16"
                x2="164"
                y2="90"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#F5C451" stopOpacity="0.95" />
                <stop offset="1" stopColor="#3B82F6" stopOpacity="0.15" />
              </linearGradient>
            </defs>
          </svg>

          {/* Circular Energy Ring Drawing In */}
          <svg
            viewBox="0 0 160 160"
            fill="none"
            aria-hidden="true"
            className="absolute inset-2.5 w-[calc(100%-1.25rem)] h-[calc(100%-1.25rem)]"
          >
            <circle
              cx="80"
              cy="80"
              r="60"
              stroke="url(#dhubRingGrad)"
              strokeWidth="2"
              strokeDasharray="380"
              className="motion-safe:animate-[dhubRingDraw_1.8s_cubic-bezier(0.16,1,0.3,1)_300ms_both]"
            />
            <defs>
              <linearGradient
                id="dhubRingGrad"
                x1="20"
                y1="20"
                x2="140"
                y2="140"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#60A5FA" />
                <stop offset="0.55" stopColor="#2563EB" />
                <stop offset="1" stopColor="#F5C451" />
              </linearGradient>
            </defs>
          </svg>

          {/* Center Custom D Hub Monogram Container with Diagonal Light Sweep */}
          <div className="relative w-22 h-22 sm:w-24 sm:h-24 rounded-[22px] bg-gradient-to-br from-slate-900 via-[#0B1530] to-[#081024] border border-blue-400/35 shadow-[0_0_40px_rgba(37,99,235,0.35)] flex items-center justify-center overflow-hidden motion-safe:animate-[dhubLogoPop_1.1s_cubic-bezier(0.16,1,0.3,1)_750ms_both]">
            {/* Diagonal light sweep across emblem */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 -left-6 w-12 bg-gradient-to-r from-transparent via-white/35 to-transparent dhub-motion-loop motion-safe:animate-[dhubLightSweep_2.6s_cubic-bezier(0.16,1,0.3,1)_1.6s_infinite]"
            />

            <svg
              viewBox="0 0 64 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="w-14 h-14 sm:w-16 sm:h-16 relative z-10"
            >
              {/* Architectural D monogram based on DHubLogo */}
              <path
                d="M19 17.5H31.5C40.0604 17.5 46.5 23.6284 46.5 32C46.5 40.3716 40.0604 46.5 31.5 46.5H19V17.5Z"
                stroke="#FFFFFF"
                strokeWidth="4.5"
                strokeLinejoin="round"
                strokeDasharray="180"
                className="motion-safe:animate-[dhubMonogramStroke_1.4s_cubic-bezier(0.16,1,0.3,1)_1s_both]"
              />
              <path
                d="M27.5 25.5V38.5"
                stroke="#60A5FA"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="40"
                className="motion-safe:animate-[dhubMonogramStroke_900ms_cubic-bezier(0.16,1,0.3,1)_1.4s_both]"
              />
              <circle cx="36" cy="32" r="3.6" fill="#F5C451" />
            </svg>
          </div>
        </div>

        {/* Wordmark & Tagline Reveal */}
        <h1 className="text-2xl sm:text-4xl font-bold tracking-[0.18em] text-white motion-safe:animate-[dhubWordmarkReveal_950ms_cubic-bezier(0.16,1,0.3,1)_1.65s_both]">
          D HUB STUDIOS
        </h1>

        <p className="mt-2 text-xs sm:text-sm italic font-medium text-slate-300 motion-safe:animate-[dhubSplashFade_850ms_cubic-bezier(0.16,1,0.3,1)_2.0s_both]">
          A Nexora Labs Creation
        </p>

        <p className="mt-2 text-xs sm:text-sm font-semibold tracking-[0.16em] text-blue-200/90 motion-safe:animate-[dhubSplashFade_850ms_cubic-bezier(0.16,1,0.3,1)_2.15s_both]">
          Plan. Build. Innovate.
        </p>

        {/* Technical Progress Bar & Status Indicator */}
        {!isError ? (
          <div className="mt-10 sm:mt-12 w-full max-w-xs sm:max-w-sm space-y-3 motion-safe:animate-[dhubSplashFade_700ms_cubic-bezier(0.16,1,0.3,1)_400ms_both]">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-300 font-medium truncate min-h-[18px] transition-opacity duration-200">
                {statusText}
              </span>
              <span
                className={`font-mono tabular-nums font-semibold shrink-0 ${
                  isReady ? 'text-amber-300' : 'text-blue-300'
                }`}
              >
                {clamped}%
              </span>
            </div>

            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={clamped}
              aria-label="Application initialization progress"
              className="relative h-2 w-full rounded-full bg-slate-900/90 border border-blue-500/20 overflow-hidden shadow-[inset_0_1px_2px_rgba(0,0,0,0.6)]"
            >
              {/* GPU-composited scaleX fill bar */}
              <div
                className="h-full w-full origin-left rounded-full transition-transform duration-150 ease-out"
                style={{
                  transform: `scaleX(${clamped / 100})`,
                  background: isReady
                    ? 'linear-gradient(90deg, #2563EB 0%, #60A5FA 65%, #F5C451 100%)'
                    : 'linear-gradient(90deg, #1D4ED8 0%, #3B82F6 75%, #93C5FD 100%)',
                  boxShadow: isReady
                    ? '0 0 18px rgba(245, 196, 81, 0.55)'
                    : '0 0 14px rgba(59, 130, 246, 0.55)',
                }}
              />
            </div>

            <p className="text-[11px] text-slate-400/90 tracking-wide">
              {stagePhase === 'verifying_auth'
                ? 'Checking Firebase session and workspace security'
                : stagePhase === 'ready'
                  ? 'Environment verified'
                  : 'Preparing personal workspace'}
            </p>
          </div>
        ) : (
          <div className="mt-9 w-full max-w-sm rounded-2xl bg-slate-900/90 border border-red-500/40 p-5 text-left space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-white">
                  Initialization could not complete
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {errorMessage ||
                    'Unable to initialize secure authentication. Please check your connection and try again.'}
                </p>
              </div>
            </div>

            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-xl transition-colors cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
                <span>Retry Initialization</span>
              </button>
            )}
          </div>
        )}
      </div>

      <FooterCopyright variant="dark" className="pt-4" />
    </div>
  );
};
