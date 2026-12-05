import { Timestamp } from 'firebase/firestore';
import {
  BookmarkCategory,
  LIMITS,
  Project,
  ProjectPriority,
  ProjectStatus,
  TechCategory,
} from '../types';

export const STATUS_META: Record<
  ProjectStatus,
  {
    label: string;
    shortLabel: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    barClass: string;
  }
> = {
  completed: {
    label: 'Completed',
    shortLabel: 'Completed',
    textClass: 'text-emerald-700',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
    barClass: 'bg-emerald-600',
  },
  in_progress: {
    label: 'In Progress',
    shortLabel: 'In Progress',
    textClass: 'text-blue-700',
    bgClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
    barClass: 'bg-blue-600',
  },
  upcoming: {
    label: 'Upcoming',
    shortLabel: 'Upcoming',
    textClass: 'text-amber-700',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
    barClass: 'bg-amber-500',
  },
  archived: {
    label: 'Archived',
    shortLabel: 'Archived',
    textClass: 'text-violet-700',
    bgClass: 'bg-violet-50',
    borderClass: 'border-violet-200',
    barClass: 'bg-violet-500',
  },
  dropped: {
    label: 'Dropped',
    shortLabel: 'Dropped',
    textClass: 'text-slate-600',
    bgClass: 'bg-slate-100',
    borderClass: 'border-slate-300',
    barClass: 'bg-slate-400',
  },
};

export const PROJECT_STATUS_OPTIONS: ProjectStatus[] = [
  'in_progress',
  'upcoming',
  'completed',
  'archived',
  'dropped',
];

export const PRIORITY_META: Record<
  ProjectPriority,
  {
    label: string;
    textClass: string;
    dotClass: string;
    bgClass: string;
    borderClass: string;
    weight: number;
  }
> = {
  high: {
    label: 'High',
    textClass: 'text-rose-700',
    dotClass: 'bg-rose-500',
    bgClass: 'bg-rose-50',
    borderClass: 'border-rose-200',
    weight: 3,
  },
  medium: {
    label: 'Medium',
    textClass: 'text-amber-700',
    dotClass: 'bg-amber-500',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
    weight: 2,
  },
  low: {
    label: 'Low',
    textClass: 'text-slate-600',
    dotClass: 'bg-slate-400',
    bgClass: 'bg-slate-100',
    borderClass: 'border-slate-200',
    weight: 1,
  },
};

export const PROJECT_PRIORITY_OPTIONS: ProjectPriority[] = [
  'high',
  'medium',
  'low',
];

export const TECH_CATEGORIES: TechCategory[] = [
  'Frontend',
  'Backend',
  'Programming Languages',
  'Database',
  'Cloud & Deployment',
  'Tools & Platforms',
  'Other',
];

export const NOTE_CATEGORIES: string[] = [
  'General',
  'Architecture',
  'Ideas & Snippets',
  'Debugging',
  'Learning',
  'Meetings & Decisions',
  'Other',
];

export const BOOKMARK_CATEGORIES: BookmarkCategory[] = [
  'GitHub Repositories',
  'Documentation',
  'Tutorials',
  'APIs',
  'Learning Resources',
  'Tools',
  'Other',
];

export function getProjectPriority(
  project: Pick<Project, 'priority'>
): ProjectPriority {
  if (
    project.priority === 'high' ||
    project.priority === 'medium' ||
    project.priority === 'low'
  ) {
    return project.priority;
  }
  return 'medium';
}

export function getPriorityWeight(project: Pick<Project, 'priority'>): number {
  return PRIORITY_META[getProjectPriority(project)].weight;
}

export function clampProgress(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function getDisplayProgress(
  project: Pick<Project, 'status' | 'progressPercentage'>
): number {
  if (project.status === 'completed') return 100;
  return clampProgress(project.progressPercentage);
}

export const ACCEPTED_FILE_EXTENSIONS =
  '.pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.gif,.svg,.txt,.md,.json,.csv,.ppt,.pptx,.xls,.xlsx,.zip';

export function sanitizeUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    // Disallow javascript:, data:, vbscript:, etc.
    return '';
  }
  return `https://${trimmed}`;
}

export function validateOptionalHttpUrl(
  raw: string,
  label: string,
  maxLen: number = LIMITS.URL_MAX
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLen) {
    return `${label} must be ${maxLen} characters or fewer.`;
  }
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    return `${label} must be a valid http:// or https:// URL.`;
  }
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return `${label} must use http:// or https://.`;
    }
    if (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost') {
      return `${label} does not look like a valid web address.`;
    }
    return null;
  } catch {
    return `${label} is not a valid URL.`;
  }
}

export function validateRequiredHttpUrl(
  raw: string,
  label: string,
  maxLen: number = LIMITS.BOOKMARK_URL_MAX
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return `${label} is required.`;
  }
  return validateOptionalHttpUrl(trimmed, label, maxLen);
}

export function sanitizeStringList(
  items: string[],
  maxItems: number,
  maxLen: number
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const cleaned = item.trim().slice(0, maxLen);
    if (cleaned && !seen.has(cleaned.toLowerCase())) {
      seen.add(cleaned.toLowerCase());
      result.push(cleaned);
    }
    if (result.length >= maxItems) break;
  }
  return result;
}

export function validateFileForUpload(file: File): string | null {
  if (!file.name.trim()) {
    return 'Selected file is missing a filename.';
  }
  if (file.size <= 0) {
    return `"${file.name}" is empty (0 bytes) and cannot be uploaded.`;
  }
  if (file.size > LIMITS.MAX_FILE_BYTES) {
    return `"${file.name}" exceeds the 4 MB per-file limit (${formatBytes(file.size)}).`;
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDate(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Just now';
  try {
    const date = ts.toDate();
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return '—';
  }
}

export function formatDateTime(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Just now';
  try {
    const date = ts.toDate();
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '—';
  }
}

export function getTimestampMs(ts: Timestamp | null | undefined): number {
  if (!ts) return Date.now();
  try {
    return ts.toMillis();
  } catch {
    return 0;
  }
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeOptionalDateInput(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : '';
}

export function validateOptionalIsoDate(
  raw: string,
  label: string
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${label} must be a valid YYYY-MM-DD date.`;
  }
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return `${label} is not a valid calendar date.`;
  }
  return null;
}

export function parseIsoDateLocal(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatIsoDate(iso: string | undefined): string {
  if (!iso) return '—';
  const dt = parseIsoDateLocal(iso);
  if (!dt) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dt);
}

export function getDaysFromToday(iso: string): number | null {
  const target = parseIsoDateLocal(iso);
  if (!target) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function isProjectOverdue(project: {
  status: ProjectStatus;
  expectedCompletionDate?: string;
}): boolean {
  if (
    !project.expectedCompletionDate ||
    project.status === 'completed' ||
    project.status === 'dropped'
  ) {
    return false;
  }
  const diff = getDaysFromToday(project.expectedCompletionDate);
  return diff !== null && diff < 0;
}

export function isPreviewableMime(
  mimeType: string,
  fileName: string
): 'image' | 'pdf' | 'text' | null {
  const lowerMime = mimeType.toLowerCase();
  const lowerName = fileName.toLowerCase();
  if (lowerMime.startsWith('image/') && !lowerMime.includes('svg')) {
    return 'image';
  }
  if (lowerMime === 'image/svg+xml' || lowerName.endsWith('.svg')) {
    return 'image';
  }
  if (lowerMime === 'application/pdf' || lowerName.endsWith('.pdf')) {
    return 'pdf';
  }
  if (
    lowerMime.startsWith('text/') ||
    lowerMime === 'application/json' ||
    lowerName.endsWith('.md') ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.json') ||
    lowerName.endsWith('.csv')
  ) {
    return 'text';
  }
  return null;
}

export function getFriendlyErrorMessage(err: unknown): string {
  if (!(err instanceof Error)) return 'An unexpected error occurred.';
  try {
    const parsed = JSON.parse(err.message);
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied while accessing your workspace data. Please ensure you are signed in with a verified account.';
      }
      if (parsed.error.includes('Quota exceeded')) {
        return 'Firestore daily free-tier quota exceeded. Quota resets tomorrow.';
      }
      return parsed.error;
    }
  } catch {
    // Non-JSON error message
  }
  return err.message;
}
