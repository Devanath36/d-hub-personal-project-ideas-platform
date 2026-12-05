import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  FileJson,
  FileSpreadsheet,
  Info,
  Loader2,
  Upload,
} from 'lucide-react';
import {
  ActivityRecord,
  Attachment,
  BackupDuplicateStrategy,
  BookmarkRecord,
  Idea,
  PersonalNote,
  Project,
  TechnologyRecord,
} from '../types';
import {
  ParsedBackupPayload,
  RestoreSummaryResult,
  executeBackupRestore,
  parseAndValidateBackupJson,
} from '../services/backupService';
import {
  exportIdeasCsv,
  exportProjectsCsv,
  exportWorkspaceBackupJson,
} from '../utils/exportUtils';
import { ConfirmDialog } from './ConfirmDialog';

interface BackupRestoreViewProps {
  ownerId: string;
  projects: Project[];
  ideas: Idea[];
  technologies?: TechnologyRecord[];
  personalNotes?: PersonalNote[];
  bookmarks?: BookmarkRecord[];
  activities: ActivityRecord[];
  attachments: Attachment[];
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

export const BackupRestoreView: React.FC<BackupRestoreViewProps> = ({
  ownerId,
  projects,
  ideas,
  technologies = [],
  personalNotes = [],
  bookmarks = [],
  activities,
  attachments,
  onSuccess,
  onError,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [parsedBackup, setParsedBackup] = useState<ParsedBackupPayload | null>(
    null
  );
  const [parseError, setParseError] = useState<string | null>(null);
  const [duplicateStrategy, setDuplicateStrategy] =
    useState<BackupDuplicateStrategy>('skip');
  const [confirmAck, setConfirmAck] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreResult, setRestoreResult] =
    useState<RestoreSummaryResult | null>(null);

  const existingIds = useMemo(
    () => ({
      projectIds: new Set(projects.map((p) => p.id)),
      ideaIds: new Set(ideas.map((i) => i.id)),
      technologyIds: new Set(technologies.map((t) => t.id)),
      technologyNamesLower: new Set(
        technologies.map((t) => t.name.trim().toLowerCase())
      ),
      noteIds: new Set(personalNotes.map((n) => n.id)),
      bookmarkIds: new Set(bookmarks.map((b) => b.id)),
    }),
    [projects, ideas, technologies, personalNotes, bookmarks]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    setParseError(null);
    setRestoreResult(null);
    setConfirmAck(false);
    try {
      const text = await file.text();
      const validated = parseAndValidateBackupJson(text, existingIds);
      setParsedBackup(validated);
    } catch (err) {
      setParsedBackup(null);
      setParseError(
        err instanceof Error ? err.message : 'Unable to parse backup file.'
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!parsedBackup) return;
    setRestoring(true);
    try {
      const summary = await executeBackupRestore(
        ownerId,
        parsedBackup,
        duplicateStrategy,
        existingIds
      );
      setRestoreResult(summary);
      setConfirmModalOpen(false);
      setParsedBackup(null);
      setSelectedFileName('');
      setConfirmAck(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onSuccess('Workspace backup restored successfully.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      setRestoring(false);
    }
  };

  const totalDupes = parsedBackup
    ? parsedBackup.duplicateIds.projects +
      parsedBackup.duplicateIds.ideas +
      parsedBackup.duplicateIds.technologies +
      parsedBackup.duplicateIds.personalNotes +
      parsedBackup.duplicateIds.bookmarks
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Backup &amp; Restore
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Export clean JSON backups (zero credentials or secrets), download spreadsheets, or safely restore records without overwriting existing workspace data.
        </p>
      </div>

      {/* Export Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Export Workspace Data
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Backups include Projects, Ideas, Activity logs, and attachment metadata.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => {
              exportWorkspaceBackupJson({
                projects,
                ideas,
                technologies,
                personalNotes,
                bookmarks,
                activities,
                attachments,
              });
              onSuccess('Full JSON backup (v2.0) downloaded.');
            }}
            className="text-left p-4 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/70 transition-colors cursor-pointer space-y-1.5"
          >
            <div className="flex items-center gap-2 text-indigo-700 font-semibold text-sm">
              <FileJson className="w-4 h-4 shrink-0" />
              Full Workspace JSON (v2.0)
            </div>
            <p className="text-xs text-slate-600">
              {projects.length} projects, {ideas.length} ideas
            </p>
          </button>

          <button
            type="button"
            disabled={projects.length === 0}
            onClick={() => {
              exportProjectsCsv(projects);
              onSuccess('Projects CSV exported.');
            }}
            className="text-left p-4 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 space-y-1.5"
          >
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
              Projects CSV
            </div>
            <p className="text-xs text-slate-500">
              Includes status, priority, progress %, dates, links, and stack ({projects.length} rows).
            </p>
          </button>

          <button
            type="button"
            disabled={ideas.length === 0}
            onClick={() => {
              exportIdeasCsv(ideas);
              onSuccess('Ideas CSV exported.');
            }}
            className="text-left p-4 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 space-y-1.5"
          >
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
              <FileSpreadsheet className="w-4 h-4 text-amber-600 shrink-0" />
              Ideas CSV
            </div>
            <p className="text-xs text-slate-500">
              All saved and converted software ideas ({ideas.length} rows).
            </p>
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
          <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <span>
            <strong>Attachment Handling:</strong> JSON backups store file attachment metadata (filenames, sizes, types) without embedding raw binary files or secret tokens. Existing Firebase Storage files remain safely attached to matching project/idea IDs.
          </span>
        </div>
      </section>

      {/* Restore Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <DatabaseBackup className="w-4 h-4 text-indigo-600" />
            Restore from JSON Backup
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload a previously exported D Hub JSON backup file to preview records and restore safely. Existing records are never overwritten or deleted.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
            id="backup-upload-input"
          />
          <label
            htmlFor="backup-upload-input"
            className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap self-start"
          >
            <Upload className="w-4 h-4 text-slate-500" />
            Choose Backup JSON File
          </label>
          {selectedFileName && (
            <span className="text-xs font-mono text-slate-600 truncate">
              {selectedFileName}
            </span>
          )}
        </div>

        {parseError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{parseError}</span>
          </div>
        )}

        {restoreResult && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs text-emerald-900">
            <p className="font-semibold flex items-center gap-1.5 text-sm">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Restore Complete
            </p>
            <p>
              Restored: {restoreResult.restored.projects} projects,{' '}
              {restoreResult.restored.ideas} ideas,{' '}
              {restoreResult.restored.technologies} technologies,{' '}
              {restoreResult.restored.personalNotes} notes,{' '}
              {restoreResult.restored.bookmarks} bookmarks.
            </p>
            <p className="text-emerald-700">
              Skipped duplicates: {restoreResult.skipped.projects} projects,{' '}
              {restoreResult.skipped.ideas} ideas,{' '}
              {restoreResult.skipped.technologies} technologies,{' '}
              {restoreResult.skipped.personalNotes} notes,{' '}
              {restoreResult.skipped.bookmarks} bookmarks.
            </p>
          </div>
        )}

        {parsedBackup && (
          <div className="border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5 bg-slate-50/50">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Backup Preview (v{parsedBackup.backupVersion})
                </h3>
                {parsedBackup.exportedAt && (
                  <p className="text-xs text-slate-500 font-mono">
                    Exported: {parsedBackup.exportedAt}
                  </p>
                )}
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                {totalDupes} matching existing ID{totalDupes === 1 ? '' : 's'}
              </span>
            </div>

            {/* Record breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                {
                  label: 'Projects',
                  count: parsedBackup.projects.length,
                  dupes: parsedBackup.duplicateIds.projects,
                },
                {
                  label: 'Ideas',
                  count: parsedBackup.ideas.length,
                  dupes: parsedBackup.duplicateIds.ideas,
                },
                {
                  label: 'Technologies',
                  count: parsedBackup.technologies.length,
                  dupes: parsedBackup.duplicateIds.technologies,
                },
                {
                  label: 'Notes',
                  count: parsedBackup.personalNotes.length,
                  dupes: parsedBackup.duplicateIds.personalNotes,
                },
                {
                  label: 'Bookmarks',
                  count: parsedBackup.bookmarks.length,
                  dupes: parsedBackup.duplicateIds.bookmarks,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-white border border-slate-200 rounded-lg p-3"
                >
                  <p className="text-xs text-slate-500">{stat.label}</p>
                  <p className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                    {stat.count}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {stat.dupes} duplicate ID{stat.dupes === 1 ? '' : 's'}
                  </p>
                </div>
              ))}
            </div>

            {parsedBackup.warnings.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-1">
                {parsedBackup.warnings.map((w, idx) => (
                  <p key={idx}>{w}</p>
                ))}
              </div>
            )}

            {/* Duplicate Handling Strategy */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Duplicate ID Handling Strategy
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    name="dupe-strategy"
                    checked={duplicateStrategy === 'skip'}
                    onChange={() => setDuplicateStrategy('skip')}
                    className="mt-0.5 accent-indigo-600"
                  />
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Skip duplicate IDs (Recommended)
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Only restore missing items; keep all existing records untouched.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    name="dupe-strategy"
                    checked={duplicateStrategy === 'create_new_id'}
                    onChange={() => setDuplicateStrategy('create_new_id')}
                    className="mt-0.5 accent-indigo-600"
                  />
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Create new IDs for duplicates
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Import matching records as separate new copies without overwriting originals.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            <label className="inline-flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmAck}
                onChange={(e) => setConfirmAck(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 accent-indigo-600"
              />
              <span>
                I understand this restore writes validated backup records into my Firestore workspace without deleting or overwriting existing records.
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!confirmAck || restoring}
                onClick={() => setConfirmModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {restoring && <Loader2 className="w-4 h-4 animate-spin" />}
                Restore Workspace Records
              </button>
              <button
                type="button"
                onClick={() => {
                  setParsedBackup(null);
                  setSelectedFileName('');
                  setConfirmAck(false);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="px-4 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Clear Preview
              </button>
            </div>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmModalOpen}
        title="Confirm Workspace Restore?"
        description={`Proceed with restoring records from "${selectedFileName}" using the "${
          duplicateStrategy === 'skip'
            ? 'Skip duplicate IDs'
            : 'Create new IDs for duplicates'
        }" strategy? Existing records will not be overwritten.`}
        confirmLabel="Confirm Restore"
        destructive={false}
        loading={restoring}
        onConfirm={handleConfirmRestore}
        onCancel={() => setConfirmModalOpen(false)}
      />
    </div>
  );
};
