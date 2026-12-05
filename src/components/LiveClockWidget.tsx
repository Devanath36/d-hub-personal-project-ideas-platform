import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export interface ClockSnapshot {
  timeText: string;
  dayPeriod: string;
  weekdayText: string;
  dateText: string;
  timeZone: string;
}

export function formatClockSnapshot(
  date: Date,
  explicitTimeZone?: string
): ClockSnapshot {
  let detectedTimeZone: string | undefined = explicitTimeZone;
  if (!detectedTimeZone) {
    try {
      detectedTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
    } catch {
      detectedTimeZone = undefined;
    }
  }

  const displayTimeZone =
    detectedTimeZone === 'Asia/Calcutta'
      ? 'Asia/Kolkata'
      : detectedTimeZone ?? 'Local Time';

  const tzOption = detectedTimeZone ? { timeZone: detectedTimeZone } : {};

  const timeParts = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    ...tzOption,
  }).formatToParts(date);

  const hour = timeParts.find((p) => p.type === 'hour')?.value ?? '12';
  const minute = timeParts.find((p) => p.type === 'minute')?.value ?? '00';
  const second = timeParts.find((p) => p.type === 'second')?.value ?? '00';
  const dayPeriod = (
    timeParts.find((p) => p.type === 'dayPeriod')?.value ?? 'AM'
  ).toUpperCase();

  const weekdayText = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    ...tzOption,
  }).format(date);

  const dateText = new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...tzOption,
  }).format(date);

  return {
    timeText: `${hour}:${minute}:${second}`,
    dayPeriod,
    weekdayText,
    dateText,
    timeZone: displayTimeZone,
  };
}

export const LiveClockWidget: React.FC = React.memo(() => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const intervalId = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => {
      clearInterval(intervalId);
    };
  }, []);

  const snapshot = formatClockSnapshot(now);

  return (
    <div
      aria-label="Live local digital clock"
      className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3 w-full sm:w-auto sm:min-w-[238px] shadow-xs"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2 min-w-0">
          <time
            dateTime={now.toISOString()}
            className="text-xl sm:text-2xl font-bold font-mono tabular-nums tracking-tight text-slate-900 leading-none"
          >
            {snapshot.timeText}
          </time>
          <span className="text-[11px] font-mono font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 leading-none">
            {snapshot.dayPeriod}
          </span>
        </div>
        <Clock
          className="w-4 h-4 text-indigo-600 shrink-0"
          aria-hidden="true"
        />
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-slate-700 truncate">
          {snapshot.weekdayText}, {snapshot.dateText}
        </span>
        <span
          title={`Local timezone: ${snapshot.timeZone}`}
          className="text-[10px] font-mono text-slate-400 truncate max-w-[110px]"
        >
          {snapshot.timeZone}
        </span>
      </div>
    </div>
  );
});

LiveClockWidget.displayName = 'LiveClockWidget';
