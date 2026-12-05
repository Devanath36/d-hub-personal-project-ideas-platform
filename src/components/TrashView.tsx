import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  FolderKanban,
  Lightbulb,
  Paperclip,
  RotateCcw,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { Attachment, TrashRecord, TrashRecordType } from '../types';
import { formatDateTime } from '../utils/validation';
import { ConfirmDialog } from './ConfirmDialog';

interface TrashViewProps {
  trashItems: TrashRecord[];
  attachments: Attachment[];
  loading: boolean;
  onRestoreItem: (item: TrashRecord) => Promise<void>;
  onPermanentDeleteItem: (item: TrashRecord) => Promise<void>;
  onClearAllTrash: () => Promise<void>;
}

const TYPE_LABEL: Record<TrashRecordType, string> = {
  project: 'Project',
  idea: 'Idea',
  note: 'Personal Note',
  bookmark: 'Bookmark',
};

export const TrashView: React.FC<TrashViewProps> = ({
  trashItems,
  attachments,
  loading,
  onRestoreItem,
  onPermanentDeleteItem,
  onClearAllTrash,
}) => {
  const [typeFilter, setTypeFilter] = useState<TrashRecordType | 'all'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TrashRecord | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const filteredItems = useMemo(
    () =>
      trashItems.filter(
        (item) => typeFilter === 'all' || item.recordType === typeFilter
      ),
    [trashItems, typeFilter]
  );

  const attachmentCountsByRecord = useMemo(() => {
    const map = new Map<string, number>();
    for (const att of attachments) {
      const key = `${att.parentType}:${att.parentId}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [attachments]);

  const renderIcon = (type: TrashRecordType) => {
    switch (type) {
      case 'project':
        return <FolderKanban className="w-4 h-4 text-indigo-600" />;
      case 'idea':
        return <Lightbulb className="w-4 h-4 text-amber-500" />;
      case 'note':
        return <StickyNote className="w-4 h-4 text-emerald-600" />;
      case 'bookmark':
        return <Bookmark className="w-4 h-4 text-violet-600" />;
    }
  };

  const handleRestore = async (item: TrashRecord) => {
    setBusyId(item.id);
    try {
      await onRestoreItem(item);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmPermanentDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await onPermanentDeleteItem(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmClearAll = async () => {
    setClearing(true);
    try {
      await onClearAllTrash();
      setClearConfirmOpen(false);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Trash &amp; Recycle Bin
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Soft-deleted projects and ideas can be restored with their attachments intact or permanently purged.
          </p>
        </div>
        {trashItems.length > 0 && (
          <button
            type="button"
            onClick={() => setClearConfirmOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Trash2 className="w-4 h-4" />
            Clear Trash ({trashItems.length})
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-1 overflow-x-auto max-w-full">
        {(['all', 'project', 'idea', 'note', 'bookmark'] as const)
          .filter((t) => {
            if (t === 'all' || t === 'project' || t === 'idea') return true;
            return trashItems.some((item) => item.recordType === t);
          })
          .map((t) => {
            const count =
              t === 'all'
                ? trashItems.length
                : trashItems.filter((item) => item.recordType === t).length;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 min-h-[36px] text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  typeFilter === t
                    ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {t === 'all' ? 'All Items' : TYPE_LABEL[t]} ({count})
              </button>
            );
          })}
      </div>

      {/* Trash List */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 animate-pulse">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-16 bg-slate-100 rounded-lg" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <Trash2 className="w-5 h-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            {trashItems.length === 0 ? 'Trash is empty' : 'No matching items in Trash'}
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            {trashItems.length === 0
              ? 'Deleted projects and ideas appear here before permanent removal. Note: marking a project as Dropped keeps it in Projects, not Trash.'
              : 'Select another record type filter above.'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {filteredItems.map((item) => {
            const isBusy = busyId === item.id;
            const attCount =
              item.recordType === 'project' || item.recordType === 'idea'
                ? attachmentCountsByRecord.get(
                    `${item.recordType}:${item.originalId}`
                  ) ?? 0
                : 0;

            return (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                    {renderIcon(item.recordType)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {TYPE_LABEL[item.recordType]}
                      </span>
                      <span className="text-xs font-mono tabular-nums text-slate-400">
                        Deleted {formatDateTime(item.deletedAt)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate mt-1">
                      {item.recordName}
                    </p>
                    {attCount > 0 && (
                      <p className="text-xs text-slate-500 mt-0.5 inline-flex items-center gap-1">
                        <Paperclip className="w-3 h-3" />
                        {attCount} linked attachment{attCount === 1 ? '' : 's'}{' '}
                        preserved
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleRestore(item)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setDeleteTarget(item)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Permanently
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Permanently Delete Record?"
        description={
          deleteTarget
            ? `Permanently delete ${TYPE_LABEL[deleteTarget.recordType].toLowerCase()} "${deleteTarget.recordName}" and any linked attachment files? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Permanently"
        loading={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={handleConfirmPermanentDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={clearConfirmOpen}
        title="Clear Entire Trash?"
        description={`Permanently delete all ${trashItems.length} item(s) in Trash along with any linked attachment files? This action cannot be undone.`}
        confirmLabel="Clear All Trash"
        loading={clearing}
        onConfirm={handleConfirmClearAll}
        onCancel={() => setClearConfirmOpen(false)}
      />
    </div>
  );
};
