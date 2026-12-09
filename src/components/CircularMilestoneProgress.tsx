import React, { useEffect, useRef, useState } from 'react';
import { ProjectStatus } from '../types';
import { clampProgress } from '../utils/validation';

interface CircularMilestoneProgressProps {
  progress: number;
  status: ProjectStatus;
  milestone?: string;
  size?: 'sm' | 'md' | 'lg';
  showMilestoneLabel?: boolean;
  celebrateNonce?: number;
  className?: string;
}

const RADIUS = 18;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const LOCAL_CONFETTI_PARTICLE_COUNT = 10;

function getRingStrokeClass(status: ProjectStatus, isCompleted: boolean): string {
  if (isCompleted || status === 'completed') return 'stroke-emerald-600';
  switch (status) {
    case 'in_progress':
      return 'stroke-indigo-600';
    case 'upcoming':
      return 'stroke-amber-500';
    case 'archived':
      return 'stroke-violet-500';
    case 'dropped':
    default:
      return 'stroke-slate-400';
  }
}

function getTrackStrokeClass(status: ProjectStatus, isCompleted: boolean): string {
  if (isCompleted || status === 'completed') return 'stroke-emerald-100';
  if (status === 'dropped') return 'stroke-slate-200';
  return 'stroke-slate-100';
}

export const CircularMilestoneProgress: React.FC<
  CircularMilestoneProgressProps
> = ({
  progress,
  status,
  milestone,
  size = 'md',
  showMilestoneLabel = false,
  celebrateNonce = 0,
  className = '',
}) => {
  const targetProgress = status === 'completed' ? 100 : clampProgress(progress);
  const isCompleted = status === 'completed' || targetProgress >= 100;

  // Animate stroke smoothly from 0 on first paint, respecting reduced motion
  const [renderedProgress, setRenderedProgress] = useState<number>(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return targetProgress;
    }
    return 0;
  });

  const prevCompletedRef = useRef<boolean>(isCompleted);
  const prevCelebrateNonceRef = useRef<number>(celebrateNonce);
  const [burstRunId, setBurstRunId] = useState<number>(0);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setRenderedProgress(targetProgress);
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      setRenderedProgress(targetProgress);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [targetProgress]);

  // Fire local confetti burst when transitioning live to 100% or when celebrateNonce increments
  useEffect(() => {
    const reached100Now = !prevCompletedRef.current && isCompleted;
    const manualReplay =
      celebrateNonce > 0 && celebrateNonce !== prevCelebrateNonceRef.current;

    prevCompletedRef.current = isCompleted;
    prevCelebrateNonceRef.current = celebrateNonce;

    if (!reached100Now && !manualReplay) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    setBurstRunId((id) => id + 1);
    const timer = window.setTimeout(() => {
      setBurstRunId(0);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [isCompleted, celebrateNonce]);

  const strokeDashoffset =
    CIRCUMFERENCE * (1 - clampProgress(renderedProgress) / 100);

  const boxClass =
    size === 'sm'
      ? 'w-9 h-9'
      : size === 'lg'
        ? 'w-13 h-13'
        : 'w-11 h-11';

  const percentTextClass =
    size === 'sm'
      ? 'text-[9px]'
      : size === 'lg'
        ? 'text-xs'
        : 'text-[10px]';

  const cleanMilestone = milestone?.trim() || '';
  const ringStrokeClass = getRingStrokeClass(status, isCompleted);
  const trackStrokeClass = getTrackStrokeClass(status, isCompleted);

  return (
    <div
      className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}
      aria-label={
        isCompleted
          ? `${cleanMilestone ? `${cleanMilestone} — ` : ''}Milestone completed (100%)`
          : `${cleanMilestone ? `${cleanMilestone} — ` : ''}${targetProgress}% progress`
      }
    >
      <div className={`relative shrink-0 flex items-center justify-center ${boxClass}`}>
        {/* Single-shot celebratory ripple when milestone is completed */}
        {isCompleted && (
          <span
            key={`ripple-${status}-${targetProgress}-${burstRunId}`}
            aria-hidden="true"
            className="dhub-milestone-anim pointer-events-none absolute inset-0 rounded-full border-2 border-emerald-400/70 animate-[dhubMilestoneRingRipple_750ms_cubic-bezier(0.16,1,0.3,1)_forwards]"
          />
        )}

        {/* Radial confetti flecks when hitting 100% */}
        {burstRunId > 0 && (
          <div
            key={`confetti-${burstRunId}`}
            aria-hidden="true"
            className="dhub-ring-confetti dhub-milestone-anim pointer-events-none absolute inset-0 z-10 overflow-visible"
          >
            {Array.from({ length: LOCAL_CONFETTI_PARTICLE_COUNT }).map((_, i) => (
              <span key={i} className="dhub-milestone-anim" />
            ))}
          </div>
        )}

        <svg
          viewBox="0 0 44 44"
          className="w-full h-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="22"
            cy="22"
            r={RADIUS}
            fill={isCompleted ? '#ecfdf5' : 'none'}
            strokeWidth="3.5"
            className={`transition-colors duration-300 ${trackStrokeClass}`}
          />
          <circle
            cx="22"
            cy="22"
            r={RADIUS}
            fill="none"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeDashoffset}
            className={`dhub-milestone-anim transition-[stroke-dashoffset,stroke] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${ringStrokeClass}`}
          />
        </svg>

        {/* Center Indicator: Animated Checkmark when completed, tabular % otherwise */}
        {isCompleted ? (
          <div
            key={`check-${status}-${targetProgress}`}
            className="dhub-milestone-anim absolute inset-0 flex items-center justify-center animate-[dhubMilestonePop_340ms_cubic-bezier(0.16,1,0.3,1)_both]"
          >
            <svg
              viewBox="0 0 44 44"
              className="w-full h-full"
              aria-hidden="true"
            >
              <path
                d="M15 22.5L20 27.5L29.5 17"
                fill="none"
                stroke="#059669"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="26"
                strokeDashoffset="0"
                className="dhub-milestone-anim animate-[dhubMilestoneCheckDraw_420ms_cubic-bezier(0.16,1,0.3,1)_both]"
              />
            </svg>
          </div>
        ) : (
          <span
            className={`absolute inset-0 flex items-center justify-center font-mono tabular-nums font-semibold text-slate-700 leading-none select-none ${percentTextClass}`}
          >
            {targetProgress}%
          </span>
        )}
      </div>

      {showMilestoneLabel && (
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-800 truncate">
            {cleanMilestone ||
              (isCompleted ? 'Milestone completed' : 'Progress')}
          </p>
          <p
            className={`text-[11px] font-mono tabular-nums truncate ${
              isCompleted
                ? 'text-emerald-700 font-semibold'
                : 'text-slate-500'
            }`}
          >
            {isCompleted ? 'Completed · 100%' : `${targetProgress}% complete`}
          </p>
        </div>
      )}
    </div>
  );
};
