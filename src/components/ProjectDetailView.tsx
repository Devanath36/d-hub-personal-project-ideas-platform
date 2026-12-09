import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  Download,
  Edit3,
  ExternalLink,
  FolderGit2,
  Globe,
  HardDrive,
  Lightbulb,
  Link2,
  Loader2,
  PartyPopper,
  Target,
  Trash2,
} from 'lucide-react';
import {
  Attachment,
  Idea,
  LIMITS,
  Project,
  ProjectStatus,
  UploadProgressItem,
} from '../types';
import {
  PROJECT_STATUS_OPTIONS,
  STATUS_META,
  clampProgress,
  formatDateTime,
  formatIsoDate,
  getDaysFromToday,
  getDisplayProgress,
  isProjectOverdue,
} from '../utils/validation';
import { exportProjectPdf } from '../utils/exportUtils';
import { fetchLatestProject } from '../services/projectService';
import { StatusIndicator } from './StatusIndicator';
import { AttachmentsSection } from './AttachmentsSection';
import { ConfirmDialog } from './ConfirmDialog';
import { RichNotesViewer } from './RichNotesEditor';
import { CircularMilestoneProgress } from './CircularMilestoneProgress';

interface ProjectDetailViewProps {
  ownerId: string;
  project: Project;
  sourceIdea?: Idea;
  attachments: Attachment[];
  uploadProgress?: UploadProgressItem[];
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  onStatusChange: (status: ProjectStatus) => Promise<void>;
  onProgressUpdate: (progress: {
    progressPercentage: number;
    currentMilestone: string;
    progressDescription: string;
  }) => Promise<void>;
  onUploadFiles: (files: File[]) => Promise<void>;
  onDeleteAttachment: (attachment: Attachment) => Promise<void>;
  onOpenIdea: (ideaId: string) => void;
  onCelebrateMilestone?: () => void;
  onError: (msg: string) => void;
}

export const ProjectDetailView: React.FC<ProjectDetailViewProps> = ({
  ownerId,
  project,
  sourceIdea,
  attachments,
  uploadProgress = [],
  onBack,
  onEdit,
  onDelete,
  onStatusChange,
  onProgressUpdate,
  onUploadFiles,
  onDeleteAttachment,
  onOpenIdea,
  onCelebrateMilestone,
  onError,
}) => {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [celebrateNonce, setCelebrateNonce] = useState(0);

  const [editingProgress, setEditingProgress] = useState(false);
  const [progressDraft, setProgressDraft] = useState(
    clampProgress(project.progressPercentage)
  );
  const [milestoneDraft, setMilestoneDraft] = useState(
    project.currentMilestone ?? ''
  );
  const [progressDescDraft, setProgressDescDraft] = useState(
    project.progressDescription ?? ''
  );
  const [savingProgress, setSavingProgress] = useState(false);

  useEffect(() => {
    setProgressDraft(clampProgress(project.progressPercentage));
    setMilestoneDraft(project.currentMilestone ?? '');
    setProgressDescDraft(project.progressDescription ?? '');
  }, [
    project.id,
    project.progressPercentage,
    project.currentMilestone,
    project.progressDescription,
  ]);

  const handleStatusChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextStatus = e.target.value as ProjectStatus;
    setUpdatingStatus(true);
    try {
      await onStatusChange(nextStatus);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSaveProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProgress(true);
    try {
      await onProgressUpdate({
        progressPercentage: clampProgress(progressDraft),
        currentMilestone: milestoneDraft,
        progressDescription: progressDescDraft,
      });
      setEditingProgress(false);
    } finally {
      setSavingProgress(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete();
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const latest = await fetchLatestProject(project.id);
      exportProjectPdf(latest ?? project, attachments);
    } catch {
      try {
        exportProjectPdf(project, attachments);
      } catch (err) {
        onError(
          err instanceof Error
            ? err.message
            : 'Unable to generate PDF report right now.'
        );
      }
    } finally {
      setDownloadingPdf(false);
    }
  };

  const displayProgress = getDisplayProgress(project);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Projects
        </button>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <div className="flex items-center justify-between sm:justify-start gap-2 bg-white border border-slate-300 rounded-lg px-3 min-h-[44px] sm:min-h-0 sm:py-1.5">
            <span className="text-xs font-medium text-slate-500">Status:</span>
            <select
              aria-label="Project status"
              disabled={updatingStatus}
              value={project.status}
              onChange={handleStatusChange}
              className="text-xs font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer disabled:opacity-50 min-w-0"
            >
              {PROJECT_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {downloadingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            {downloadingPdf ? 'Preparing PDF...' : 'Download PDF'}
          </button>

          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Edit3 className="w-4 h-4" />
            Edit
          </button>

          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-2 text-sm font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4" />
            Move to Trash
          </button>
        </div>
      </div>

      {/* Main Detail Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-8 space-y-7 sm:space-y-8">
        {/* Title & Metadata */}
        <div className="border-b border-slate-200 pb-5 sm:pb-6">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 mb-2">
            <StatusIndicator status={project.status} />
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              Created {formatDateTime(project.createdAt)}
            </span>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              Updated {formatDateTime(project.updatedAt)}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight break-words">
            {project.title}
          </h1>

          {project.sourceIdeaId && (
            <div className="mt-3">
              {sourceIdea ? (
                <button
                  type="button"
                  onClick={() => onOpenIdea(sourceIdea.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 underline cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  Converted from idea: {sourceIdea.title}
                </button>
              ) : (
                <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <Lightbulb className="w-3.5 h-3.5" />
                  Converted from a saved idea
                </p>
              )}
            </div>
          )}
        </div>

        {/* Project Progress Tracker */}
        <section className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <CircularMilestoneProgress
                progress={displayProgress}
                status={project.status}
                milestone={project.currentMilestone}
                celebrateNonce={celebrateNonce}
                size="md"
              />
              <div>
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-indigo-600 shrink-0" />
                  Project Progress Tracker
                </h2>
                <p className="text-xs text-slate-500">
                  {project.currentMilestone || 'Milestone & completion tracking'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`text-sm font-bold font-mono tabular-nums ${
                  displayProgress >= 100 ? 'text-emerald-700' : 'text-slate-900'
                }`}
              >
                {displayProgress}%
              </span>
              {displayProgress >= 100 && onCelebrateMilestone && (
                <button
                  type="button"
                  onClick={() => {
                    setCelebrateNonce((n) => n + 1);
                    onCelebrateMilestone();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <PartyPopper className="w-3.5 h-3.5 shrink-0" />
                  Celebrate
                </button>
              )}
              {!editingProgress && project.status !== 'completed' && (
                <button
                  type="button"
                  onClick={() => setEditingProgress(true)}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Update Progress
                </button>
              )}
            </div>
          </div>

          <div className="h-2.5 w-full bg-slate-200 rounded-full overflow-hidden">
            <div
              style={{ width: `${displayProgress}%` }}
              className={`h-full transition-all duration-300 ${
                project.status === 'completed' || displayProgress >= 100
                  ? 'bg-emerald-600'
                  : project.status === 'dropped'
                    ? 'bg-slate-400'
                    : 'bg-indigo-600'
              }`}
            />
          </div>

          {!editingProgress ? (
            <div className="space-y-1 text-xs text-slate-600">
              {project.status === 'completed' && (
                <p className="text-emerald-700 font-medium">
                  Completed projects display 100% completion.
                </p>
              )}
              {project.status !== 'completed' && displayProgress >= 100 && (
                <p className="text-emerald-700 font-medium">
                  100% milestone progress reached. Mark status as Completed whenever you are ready to close out this project.
                </p>
              )}
              {project.status === 'dropped' && (
                <p className="text-slate-500">
                  Dropped project retains its last recorded progress ({displayProgress}%).
                </p>
              )}
              {project.currentMilestone && (
                <p>
                  <span className="font-semibold text-slate-800">
                    Current Milestone:{' '}
                  </span>
                  {project.currentMilestone}
                </p>
              )}
              {project.progressDescription && (
                <p className="text-slate-600 leading-relaxed">
                  {project.progressDescription}
                </p>
              )}
              {project.progressUpdatedAt && (
                <p className="text-[11px] font-mono tabular-nums text-slate-400">
                  Progress updated {new Date(project.progressUpdatedAt).toLocaleString()}
                </p>
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveProgress} className="pt-2 space-y-3 border-t border-slate-200">
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  aria-label="Progress percentage slider"
                  min={0}
                  max={100}
                  step={1}
                  value={progressDraft}
                  onChange={(e) => setProgressDraft(Number(e.target.value))}
                  className="flex-1 accent-indigo-600 cursor-pointer"
                />
                <input
                  type="number"
                  aria-label="Progress percentage number"
                  min={0}
                  max={100}
                  value={progressDraft}
                  onChange={(e) => setProgressDraft(clampProgress(Number(e.target.value)))}
                  className="w-20 min-h-[40px] px-2 py-1 text-sm font-mono tabular-nums text-center bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Current Milestone
                  </label>
                  <input
                    type="text"
                    value={milestoneDraft}
                    onChange={(e) => setMilestoneDraft(e.target.value)}
                    maxLength={LIMITS.MILESTONE_MAX}
                    placeholder="e.g., API integration finished"
                    className="w-full min-h-[42px] px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Progress Update Note
                  </label>
                  <input
                    type="text"
                    value={progressDescDraft}
                    onChange={(e) => setProgressDescDraft(e.target.value)}
                    maxLength={LIMITS.PROGRESS_DESC_MAX}
                    placeholder="Summary of current build state..."
                    className="w-full min-h-[42px] px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-500">
                  100% progress will not auto-mark status as Completed.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={savingProgress}
                    onClick={() => {
                      setProgressDraft(clampProgress(project.progressPercentage));
                      setMilestoneDraft(project.currentMilestone ?? '');
                      setProgressDescDraft(project.progressDescription ?? '');
                      setEditingProgress(false);
                    }}
                    className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingProgress}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer disabled:opacity-60 shadow-xs"
                  >
                    {savingProgress ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    Save Progress
                  </button>
                </div>
              </div>
            </form>
          )}
        </section>

        {/* Project Schedule Dates */}
        {(project.startDate ||
          project.expectedCompletionDate ||
          project.actualCompletionDate) && (
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Start Date
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900 font-mono tabular-nums">
                {project.startDate ? formatIsoDate(project.startDate) : 'Not set'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Expected Completion
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-slate-900 font-mono tabular-nums">
                  {project.expectedCompletionDate
                    ? formatIsoDate(project.expectedCompletionDate)
                    : 'Not set'}
                </p>
                {project.expectedCompletionDate && isProjectOverdue(project) && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Overdue
                  </span>
                )}
                {project.expectedCompletionDate &&
                  !isProjectOverdue(project) &&
                  project.status !== 'completed' &&
                  project.status !== 'dropped' &&
                  (() => {
                    const diff = getDaysFromToday(project.expectedCompletionDate);
                    if (diff === 0) {
                      return (
                        <span className="text-xs font-semibold text-amber-700">
                          Due today
                        </span>
                      );
                    }
                    if (diff !== null && diff > 0 && diff <= 7) {
                      return (
                        <span className="text-xs font-medium text-amber-700 tabular-nums">
                          {diff}d left
                        </span>
                      );
                    }
                    return null;
                  })()}
              </div>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Actual Completion
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900 font-mono tabular-nums">
                {project.actualCompletionDate
                  ? formatIsoDate(project.actualCompletionDate)
                  : 'Not set'}
              </p>
            </div>
          </section>
        )}

        {/* Links Row */}
        {(project.githubUrl ||
          project.deploymentUrl ||
          project.driveUrl ||
          project.referenceUrls.length > 0) && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Project Links &amp; Resources
            </h2>
            <div className="flex flex-wrap gap-2.5">
              {project.githubUrl && (
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:border-indigo-300 hover:text-indigo-700 transition-colors"
                >
                  <FolderGit2 className="w-4 h-4 text-slate-500" />
                  GitHub Repository
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </a>
              )}

              {project.deploymentUrl && (
                <a
                  href={project.deploymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:border-indigo-300 hover:text-indigo-700 transition-colors"
                >
                  <Globe className="w-4 h-4 text-slate-500" />
                  Live Deployment
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </a>
              )}

              {project.driveUrl && (
                <a
                  href={project.driveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg hover:border-indigo-300 hover:text-indigo-700 transition-colors"
                >
                  <HardDrive className="w-4 h-4 text-slate-500" />
                  Google Drive
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                </a>
              )}
            </div>

            {project.referenceUrls.length > 0 && (
              <div className="pt-2">
                <p className="text-xs font-medium text-slate-500 mb-2">
                  Reference Links
                </p>
                <ul className="space-y-1.5">
                  {project.referenceUrls.map((url, idx) => (
                    <li key={`${url}-${idx}`}>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-indigo-600 font-medium hover:text-indigo-700 hover:underline break-all"
                      >
                        <Link2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{url}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Problem Statement & Description */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
          <section>
            <h2 className="text-sm font-semibold text-slate-900 mb-2">
              Problem Statement
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
              {project.problemStatement}
            </p>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-900 mb-2">
              Project Description
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
              {project.description}
            </p>
          </section>
        </div>

        {/* Preserved Working Flow & Methodology */}
        {(project.workingFlow || project.implementationMethodology) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 pt-6 border-t border-slate-200">
            {project.workingFlow && (
              <section>
                <h2 className="text-sm font-semibold text-slate-900 mb-2">
                  Working Flow
                </h2>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                  {project.workingFlow}
                </p>
              </section>
            )}

            {project.implementationMethodology && (
              <section>
                <h2 className="text-sm font-semibold text-slate-900 mb-2">
                  Implementation Methodology
                </h2>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
                  {project.implementationMethodology}
                </p>
              </section>
            )}
          </div>
        )}

        {/* Technologies Used */}
        {project.technologies.length > 0 && (
          <section className="pt-6 border-t border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900 mb-2.5">
              Technologies Used
            </h2>
            <p className="text-sm font-mono text-slate-700 break-words">
              {project.technologies.join(' · ')}
            </p>
          </section>
        )}

        {/* Additional Notes */}
        {project.notes && (
          <section className="pt-6 border-t border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900 mb-2.5">
              Additional Notes
            </h2>
            <RichNotesViewer content={project.notes} />
          </section>
        )}

        {/* Attachments */}
        <section className="pt-6 border-t border-slate-200">
          <AttachmentsSection
            ownerId={ownerId}
            attachments={attachments}
            uploadProgress={uploadProgress}
            onUploadFiles={onUploadFiles}
            onDeleteAttachment={onDeleteAttachment}
            onError={onError}
          />
        </section>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Move project to Trash?"
        description={`"${project.title}" will be moved to the Recycle Bin. Uploaded attachment files remain preserved until you permanently delete the item from Trash.`}
        confirmLabel="Move to Trash"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
};
