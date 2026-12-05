import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FolderKanban,
  Link2,
  Trash2,
} from 'lucide-react';
import { Attachment, Idea, Project, UploadProgressItem } from '../types';
import { formatDateTime } from '../utils/validation';
import { AttachmentsSection } from './AttachmentsSection';
import { ConfirmDialog } from './ConfirmDialog';
import { RichNotesViewer } from './RichNotesEditor';

interface IdeaDetailViewProps {
  ownerId: string;
  idea: Idea;
  linkedProject?: Project;
  attachments: Attachment[];
  uploadProgress?: UploadProgressItem[];
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  onConvertToProject: () => void;
  onOpenProject: (projectId: string) => void;
  onUploadFiles: (files: File[]) => Promise<void>;
  onDeleteAttachment: (attachment: Attachment) => Promise<void>;
  onError: (msg: string) => void;
}

export const IdeaDetailView: React.FC<IdeaDetailViewProps> = ({
  ownerId,
  idea,
  linkedProject,
  attachments,
  uploadProgress = [],
  onBack,
  onEdit,
  onDelete,
  onConvertToProject,
  onOpenProject,
  onUploadFiles,
  onDeleteAttachment,
  onError,
}) => {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const alreadyConvertedAndExists = Boolean(idea.isConverted && linkedProject);

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete();
    } finally {
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer self-start"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Project Ideas
        </button>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
          {alreadyConvertedAndExists && linkedProject ? (
            <button
              type="button"
              onClick={() => onOpenProject(linkedProject.id)}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderKanban className="w-4 h-4" />
              View Converted Project
            </button>
          ) : (
            <button
              type="button"
              onClick={onConvertToProject}
              className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <ArrowRightLeft className="w-4 h-4" />
              Convert to Project
            </button>
          )}

          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Edit3 className="w-4 h-4" />
            Edit
          </button>

          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3.5 py-2 text-sm font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4" />
            Move to Trash
          </button>
        </div>
      </div>

      {/* Conversion Notice */}
      {idea.isConverted && (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
            linkedProject
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              : 'bg-amber-50/70 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium">
                {linkedProject
                  ? `This idea has been converted into the project "${linkedProject.title}".`
                  : 'This idea was previously converted, but the linked project was deleted.'}
              </p>
              <p className="text-xs opacity-80 mt-0.5">
                {linkedProject
                  ? 'Duplicate conversion is prevented while the linked project exists. The original idea remains preserved here.'
                  : 'You can convert this idea into a new project again if needed.'}
              </p>
            </div>
          </div>
          {linkedProject && (
            <button
              type="button"
              onClick={() => onOpenProject(linkedProject.id)}
              className="text-xs font-semibold underline hover:no-underline shrink-0 cursor-pointer self-start sm:self-center"
            >
              Open Project
            </button>
          )}
        </div>
      )}

      {/* Main Idea Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-8">
        {/* Title & Dates */}
        <div className="border-b border-slate-200 pb-6">
          <div className="flex flex-wrap items-center gap-3 mb-2 text-xs text-slate-500">
            <span className="font-medium text-amber-700">Project Idea</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Created {formatDateTime(idea.createdAt)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Updated {formatDateTime(idea.updatedAt)}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            {idea.title}
          </h1>
        </div>

        {/* Description & Problem Statement */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <section>
            <h2 className="text-sm font-semibold text-slate-900 mb-2">
              Problem Statement
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {idea.problemStatement}
            </p>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-slate-900 mb-2">
              Description
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {idea.description}
            </p>
          </section>
        </div>

        {/* Working Flow & Methodology */}
        {(idea.workingFlow || idea.implementationMethodology) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-6 border-t border-slate-200">
            <section>
              <h2 className="text-sm font-semibold text-slate-900 mb-2">
                Proposed Working Flow
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                {idea.workingFlow || 'Not specified yet.'}
              </p>
            </section>

            <section>
              <h2 className="text-sm font-semibold text-slate-900 mb-2">
                Implementation Methodology
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                {idea.implementationMethodology || 'Not specified yet.'}
              </p>
            </section>
          </div>
        )}

        {/* Technologies Required */}
        {idea.technologiesRequired.length > 0 && (
          <section className="pt-6 border-t border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900 mb-2">
              Technologies Required
            </h2>
            <p className="text-sm font-mono text-slate-700">
              {idea.technologiesRequired.join(' · ')}
            </p>
          </section>
        )}

        {/* Reference Links */}
        {idea.referenceUrls.length > 0 && (
          <section className="pt-6 border-t border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900 mb-2.5">
              Reference Links
            </h2>
            <ul className="space-y-1.5">
              {idea.referenceUrls.map((url, idx) => (
                <li key={`${url}-${idx}`}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-indigo-600 font-medium hover:text-indigo-700 underline break-all"
                  >
                    <Link2 className="w-4 h-4 shrink-0" />
                    <span>{url}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Additional Notes */}
        {idea.notes && (
          <section className="pt-6 border-t border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900 mb-2.5">
              Additional Notes
            </h2>
            <RichNotesViewer content={idea.notes} />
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
        title="Move idea to Trash?"
        description={`"${idea.title}" will be moved to the Recycle Bin. Any uploaded idea attachments remain preserved until permanent deletion.`}
        confirmLabel="Move to Trash"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
};
