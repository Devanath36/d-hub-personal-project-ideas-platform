import React from 'react';
import { ProjectPriority } from '../types';
import { PRIORITY_META } from '../utils/validation';

interface PriorityBadgeProps {
  priority: ProjectPriority | undefined;
  compact?: boolean;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({
  priority = 'medium',
  compact = false,
}) => {
  const safe: ProjectPriority =
    priority === 'high' || priority === 'medium' || priority === 'low'
      ? priority
      : 'medium';
  const meta = PRIORITY_META[safe];

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 ${
        compact ? 'text-xs' : 'text-sm'
      } ${meta.textClass}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
        aria-hidden="true"
      />
      <span>{meta.label}</span>
    </span>
  );
};
