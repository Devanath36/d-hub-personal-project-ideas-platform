import React from 'react';
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  Clock,
  XCircle,
} from 'lucide-react';
import { ProjectStatus } from '../types';
import { STATUS_META } from '../utils/validation';

interface StatusIndicatorProps {
  status: ProjectStatus;
  compact?: boolean;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  compact = false,
}) => {
  const meta = STATUS_META[status];

  const Icon =
    status === 'completed'
      ? CheckCircle2
      : status === 'in_progress'
        ? Clock
        : status === 'upcoming'
          ? CalendarClock
          : status === 'archived'
            ? Archive
            : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 ${
        compact ? 'text-xs' : 'text-sm'
      } ${meta.textClass}`}
    >
      <Icon className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
      <span>{meta.label}</span>
    </span>
  );
};
