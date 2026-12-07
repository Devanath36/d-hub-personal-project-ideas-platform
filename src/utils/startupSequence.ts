import type { SplashStagePhase } from '../components/SplashScreen';

export const STAGE1_END_MS = 1500;
export const STAGE2_END_MS = 5700;
export const STAGE3_MIN_DWELL_MS = 2100;
export const STAGE4_DURATION_MS = 1750;
export const SPLASH_EXIT_DURATION_MS = 420;

export interface StartupFrameInput {
  elapsedMs: number;
  authReady: boolean;
  sessionSettled: boolean;
  authError: string | null;
  authResolvedAtMs: number | null;
}

export interface StartupFrameState {
  progress: number;
  stagePhase: SplashStagePhase;
  statusText: string;
  canBeginReadyStage: boolean;
  readyCompleted: boolean;
}

export function computeStartupFrame(
  input: StartupFrameInput
): StartupFrameState {
  const { elapsedMs, authReady, sessionSettled, authError, authResolvedAtMs } =
    input;

  if (authError) {
    return {
      progress: 85,
      stagePhase: 'error',
      statusText: 'Authentication initialization failed',
      canBeginReadyStage: false,
      readyCompleted: false,
    };
  }

  // Stage 1: Initializing (0% -> 10%, ~1.5s)
  if (elapsedMs < STAGE1_END_MS) {
    const t = Math.max(0, Math.min(1, elapsedMs / STAGE1_END_MS));
    const eased = 1 - Math.pow(1 - t, 2);
    return {
      progress: Math.round(eased * 10),
      stagePhase: 'initializing',
      statusText: 'Initializing D Hub Studios...',
      canBeginReadyStage: false,
      readyCompleted: false,
    };
  }

  // Stage 2: Loading Application (10% -> 85%, ~4.2s)
  if (elapsedMs < STAGE2_END_MS) {
    const t = (elapsedMs - STAGE1_END_MS) / (STAGE2_END_MS - STAGE1_END_MS);
    const eased =
      t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const progress = Math.min(85, Math.max(10, Math.round(10 + eased * 75)));

    let statusText = 'Loading application resources...';
    if (t >= 0.8) {
      statusText = 'Preparing secure authentication...';
    } else if (t >= 0.6) {
      statusText = 'Connecting to Firebase...';
    } else if (t >= 0.4) {
      statusText = 'Initializing application modules...';
    } else if (t >= 0.2) {
      statusText = 'Preparing workspace...';
    }

    return {
      progress,
      stagePhase: 'loading',
      statusText,
      canBeginReadyStage: false,
      readyCompleted: false,
    };
  }

  // Stage 3: Authentication Initialization (Paused at 85% until Firebase & session settle)
  const readyAtMs =
    authReady && sessionSettled && authResolvedAtMs !== null
      ? Math.max(STAGE2_END_MS + STAGE3_MIN_DWELL_MS, authResolvedAtMs)
      : null;

  if (readyAtMs === null || elapsedMs < readyAtMs) {
    return {
      progress: 85,
      stagePhase: 'verifying_auth',
      statusText: 'Verifying secure connection...',
      canBeginReadyStage: readyAtMs !== null,
      readyCompleted: false,
    };
  }

  // Stage 4: Completion (85% -> 100%, ~1.75s)
  const stage4Elapsed = elapsedMs - readyAtMs;
  const t4 = Math.max(0, Math.min(1, stage4Elapsed / STAGE4_DURATION_MS));
  const eased4 = 1 - Math.pow(1 - t4, 3);
  const progress = Math.min(100, Math.round(85 + eased4 * 15));
  const statusText = progress >= 96 ? 'Workspace Ready' : 'Ready to launch...';

  return {
    progress,
    stagePhase: 'ready',
    statusText,
    canBeginReadyStage: true,
    readyCompleted: t4 >= 1,
  };
}
