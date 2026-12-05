import React, { useEffect, useState } from 'react';
import { Loader2, Trash2, Upload, X } from 'lucide-react';
import { Idea, IdeaFormInput, LIMITS, UploadProgressItem } from '../types';
import {
  ACCEPTED_FILE_EXTENSIONS,
  formatBytes,
  validateFileForUpload,
} from '../utils/validation';
import { StringListInput } from './StringListInput';
import { RichNotesEditor } from './RichNotesEditor';

interface IdeaFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialIdea?: Idea;
  techSuggestions?: string[];
  uploadProgress?: UploadProgressItem[];
  onClose: () => void;
  onSubmit: (input: IdeaFormInput, newFiles: File[]) => Promise<void>;
}

export const IdeaFormModal: React.FC<IdeaFormModalProps> = ({
  open,
  mode,
  initialIdea,
  techSuggestions = [],
  uploadProgress = [],
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [workingFlow, setWorkingFlow] = useState('');
  const [implementationMethodology, setImplementationMethodology] = useState('');
  const [technologiesRequired, setTechnologiesRequired] = useState<string[]>([]);
  const [referenceUrls, setReferenceUrls] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && initialIdea) {
      setTitle(initialIdea.title);
      setDescription(initialIdea.description);
      setProblemStatement(initialIdea.problemStatement);
      setWorkingFlow(initialIdea.workingFlow);
      setImplementationMethodology(initialIdea.implementationMethodology);
      setTechnologiesRequired(initialIdea.technologiesRequired);
      setReferenceUrls(initialIdea.referenceUrls);
      setNotes(initialIdea.notes);
    } else {
      setTitle('');
      setDescription('');
      setProblemStatement('');
      setWorkingFlow('');
      setImplementationMethodology('');
      setTechnologiesRequired([]);
      setReferenceUrls([]);
      setNotes('');
    }
    setNewFiles([]);
    setErrors({});
  }, [open, mode, initialIdea]);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (picked.length === 0) return;

    const validFiles: File[] = [];
    let fileErr: string | null = null;
    for (const f of picked) {
      const err = validateFileForUpload(f);
      if (err) {
        fileErr = err;
      } else {
        validFiles.push(f);
      }
    }
    if (fileErr) {
      setErrors((prev) => ({ ...prev, files: fileErr! }));
    } else {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.files;
        return next;
      });
    }
    if (validFiles.length > 0) {
      setNewFiles((prev) => {
        const existingKeys = new Set(
          prev.map((f) => `${f.name}__${f.size}__${f.lastModified}`)
        );
        const deduped = validFiles.filter(
          (f) => !existingKeys.has(`${f.name}__${f.size}__${f.lastModified}`)
        );
        return [...prev, ...deduped];
      });
    }
  };

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!title.trim()) {
      nextErrors.title = 'Idea Title is required.';
    } else if (title.trim().length > LIMITS.TITLE_MAX) {
      nextErrors.title = `Title must be ${LIMITS.TITLE_MAX} characters or fewer.`;
    }

    if (!description.trim()) {
      nextErrors.description = 'Description is required.';
    } else if (description.trim().length > LIMITS.DESCRIPTION_MAX) {
      nextErrors.description = `Description must be ${LIMITS.DESCRIPTION_MAX} characters or fewer.`;
    }

    if (!problemStatement.trim()) {
      nextErrors.problemStatement = 'Problem Statement is required.';
    } else if (problemStatement.trim().length > LIMITS.PROBLEM_MAX) {
      nextErrors.problemStatement = `Problem Statement must be ${LIMITS.PROBLEM_MAX} characters or fewer.`;
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      await onSubmit(
        {
          title,
          description,
          problemStatement,
          workingFlow,
          implementationMethodology,
          technologiesRequired,
          referenceUrls,
          notes,
        },
        newFiles
      );
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        form: err instanceof Error ? err.message : 'Failed to save idea.',
      }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="idea-form-title"
    >
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl shadow-xl w-full max-w-3xl max-h-[94dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 shrink-0">
          <h2
            id="idea-form-title"
            className="text-base sm:text-lg font-semibold text-slate-900"
          >
            {mode === 'edit' ? 'Edit Idea' : 'Add New Project Idea'}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50 min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {errors.form && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {errors.form}
            </div>
          )}

          <div>
            <label
              htmlFor="idea-title"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Idea Title <span className="text-red-600">*</span>
            </label>
            <input
              id="idea-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) setErrors((p) => ({ ...p, title: '' }));
              }}
              maxLength={LIMITS.TITLE_MAX}
              placeholder="e.g., Local-First API Mocking Proxy"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-600">{errors.title}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="idea-desc"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Description <span className="text-red-600">*</span>
            </label>
            <textarea
              id="idea-desc"
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description)
                  setErrors((p) => ({ ...p, description: '' }));
              }}
              maxLength={LIMITS.DESCRIPTION_MAX}
              placeholder="Describe the core concept, target user, and value proposition..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600">{errors.description}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="idea-problem"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Problem Statement <span className="text-red-600">*</span>
            </label>
            <textarea
              id="idea-problem"
              rows={3}
              value={problemStatement}
              onChange={(e) => {
                setProblemStatement(e.target.value);
                if (errors.problemStatement)
                  setErrors((p) => ({ ...p, problemStatement: '' }));
              }}
              maxLength={LIMITS.PROBLEM_MAX}
              placeholder="What specific pain point or gap does this idea solve?"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
            {errors.problemStatement && (
              <p className="mt-1 text-xs text-red-600">
                {errors.problemStatement}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="idea-flow"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Proposed Working Flow
              </label>
              <textarea
                id="idea-flow"
                rows={4}
                value={workingFlow}
                onChange={(e) => setWorkingFlow(e.target.value)}
                maxLength={LIMITS.FLOW_MAX}
                placeholder="Step-by-step user flow or data pipeline..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="idea-method"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Implementation Methodology
              </label>
              <textarea
                id="idea-method"
                rows={4}
                value={implementationMethodology}
                onChange={(e) => setImplementationMethodology(e.target.value)}
                maxLength={LIMITS.METHODOLOGY_MAX}
                placeholder="Architecture notes, algorithms, storage strategy..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <StringListInput
            label="Technologies Required"
            items={technologiesRequired}
            onChange={setTechnologiesRequired}
            placeholder="e.g., Go, SQLite, React (press Enter or comma)"
            maxItems={LIMITS.TECH_MAX_ITEMS}
            maxItemLen={LIMITS.TECH_ITEM_MAX}
            suggestions={techSuggestions}
          />

          <StringListInput
            label="Reference Links"
            items={referenceUrls}
            onChange={setReferenceUrls}
            placeholder="https://github.com/... or https://docs.example.com"
            maxItems={LIMITS.REF_URL_MAX_ITEMS}
            maxItemLen={LIMITS.URL_MAX}
            isUrl
          />

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-medium text-slate-700">
                Upload Attachment Documents (Optional)
              </label>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 border border-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Select Files
                <input
                  type="file"
                  multiple
                  accept={ACCEPTED_FILE_EXTENSIONS}
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            </div>
            <p className="text-xs text-slate-500 mb-2">
              Supports PDF, DOC, DOCX, images, Markdown, JSON, CSV, and ZIP (max 4 MB per file).
            </p>
            {errors.files && (
              <p className="mb-2 text-xs text-red-600">{errors.files}</p>
            )}
            {newFiles.length > 0 && (
              <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {newFiles.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <span className="text-slate-800 truncate">
                      {file.name}{' '}
                      <span className="text-slate-400 tabular-nums">
                        ({formatBytes(file.size)})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setNewFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove ${file.name}`}
                      className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {uploadProgress.length > 0 && (
              <div className="mt-3 space-y-2">
                {uploadProgress.map((item) => (
                  <div
                    key={item.fileKey}
                    className="border border-slate-200 rounded-lg px-3 py-2 bg-slate-50"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-800 truncate">
                        {item.fileName}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {item.status === 'error'
                          ? 'Failed'
                          : `${item.percent}%`}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${item.percent}%` }}
                        className={`h-full transition-all duration-150 ${
                          item.status === 'error'
                            ? 'bg-red-500'
                            : item.status === 'done'
                              ? 'bg-emerald-600'
                              : 'bg-indigo-600'
                        }`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <RichNotesEditor
            id="idea-notes"
            label="Additional Notes (Optional)"
            value={notes}
            onChange={setNotes}
            maxLength={LIMITS.NOTES_MAX}
            placeholder="Open questions, formatted checklists, monetization thoughts, or links..."
          />

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'edit' ? 'Save Idea Changes' : 'Save Idea'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
