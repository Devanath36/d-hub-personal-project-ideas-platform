import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Lightbulb,
  Loader2,
  Plus,
  X,
} from 'lucide-react';
import { ChatMessage, Idea, IdeaFormInput, LIMITS } from '../types';
import {
  extractDevelopedIdea,
  findDuplicateIdeaByTitle,
} from '../services/aiService';

interface SaveDevelopedIdeaModalProps {
  open: boolean;
  messages: ChatMessage[];
  targetMessageText: string;
  existingIdeas: Idea[];
  onClose: () => void;
  onConfirmCreateIdea: (input: IdeaFormInput) => Promise<void>;
  onSwitchToUpdateExisting?: (ideaId: string, content: string) => void;
}

export const SaveDevelopedIdeaModal: React.FC<SaveDevelopedIdeaModalProps> = ({
  open,
  messages,
  targetMessageText,
  existingIdeas,
  onClose,
  onConfirmCreateIdea,
  onSwitchToUpdateExisting,
}) => {
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [isIncompleteHint, setIsIncompleteHint] = useState(false);
  const [missingDetails, setMissingDetails] = useState<string[]>([]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [workingFlow, setWorkingFlow] = useState('');
  const [implementationMethodology, setImplementationMethodology] =
    useState('');
  const [techInput, setTechInput] = useState('');
  const [technologiesRequired, setTechnologiesRequired] = useState<string[]>(
    []
  );
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    setExtracting(true);
    setExtractError(null);
    setSaveError(null);
    setIsIncompleteHint(false);
    setMissingDetails([]);
    setTitle('');
    setDescription('');
    setProblemStatement('');
    setWorkingFlow('');
    setImplementationMethodology('');
    setTechnologiesRequired([]);
    setTechInput('');
    setNotes('');

    extractDevelopedIdea({
      history: messages,
      targetMessageText,
    })
      .then((draft) => {
        if (cancelled) return;
        setTitle(draft.title);
        setDescription(draft.description);
        setProblemStatement(draft.problemStatement);
        setWorkingFlow(draft.workingFlow);
        setImplementationMethodology(draft.implementationMethodology);
        setTechnologiesRequired(draft.technologiesRequired);
        setIsIncompleteHint(!draft.isComplete);
        setMissingDetails(draft.missingDetails);
      })
      .catch((err) => {
        if (cancelled) return;
        setExtractError(
          err instanceof Error
            ? err.message
            : 'Could not auto-fill structured fields. You can fill them manually below.'
        );
        setDescription(targetMessageText.slice(0, LIMITS.DESCRIPTION_MAX));
        setIsIncompleteHint(true);
      })
      .finally(() => {
        if (!cancelled) setExtracting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, messages, targetMessageText]);

  const duplicateIdea = useMemo(
    () => findDuplicateIdeaByTitle(title, existingIdeas),
    [title, existingIdeas]
  );

  if (!open) return null;

  const handleAddTech = () => {
    const clean = techInput.trim().slice(0, LIMITS.TECH_ITEM_MAX);
    if (!clean) return;
    if (
      technologiesRequired.some(
        (t) => t.toLowerCase() === clean.toLowerCase()
      )
    ) {
      setTechInput('');
      return;
    }
    if (technologiesRequired.length >= LIMITS.TECH_MAX_ITEMS) return;
    setTechnologiesRequired((prev) => [...prev, clean]);
    setTechInput('');
  };

  const handleRemoveTech = (tech: string) => {
    setTechnologiesRequired((prev) => prev.filter((t) => t !== tech));
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    const cleanProblem = problemStatement.trim();

    if (!cleanTitle) {
      setSaveError('Idea title is required.');
      return;
    }
    if (duplicateIdea) {
      setSaveError(
        `An idea titled "${duplicateIdea.title}" already exists. Choose a distinct title or update the existing idea instead.`
      );
      return;
    }
    if (!cleanDesc) {
      setSaveError('Description is required before saving to DevTrack Ideas.');
      return;
    }
    if (!cleanProblem) {
      setSaveError(
        'Problem Statement is required before saving to DevTrack Ideas.'
      );
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      await onConfirmCreateIdea({
        title: cleanTitle,
        description: cleanDesc,
        problemStatement: cleanProblem,
        workingFlow: workingFlow.trim(),
        implementationMethodology: implementationMethodology.trim(),
        technologiesRequired,
        referenceUrls: [],
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Failed to save idea to Firestore.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-developed-idea-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
              <Lightbulb className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="save-developed-idea-title"
                className="text-base font-semibold text-slate-900 truncate"
              >
                Save New Idea to D Hub
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Review and confirm details before creating a saved idea record.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close save idea dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="flex-1 overflow-y-auto p-5 space-y-4">
          {extracting ? (
            <div className="py-10 flex flex-col items-center justify-center text-center gap-2.5 text-sm text-slate-600">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
              <span>Structuring your idea details for review...</span>
            </div>
          ) : (
            <>
              {extractError && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  {extractError}
                </div>
              )}

              {(isIncompleteHint || missingDetails.length > 0) && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-800">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Review required fields before saving
                    </p>
                    <p>
                      {missingDetails.length > 0
                        ? `Missing or brief details: ${missingDetails.join(', ')}. Complete any fields below or keep chatting with Dbot first.`
                        : 'Make sure the Title, Description, and Problem Statement accurately represent your idea.'}
                    </p>
                  </div>
                </div>
              )}

              {duplicateIdea && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-red-800">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>
                      An idea named <strong>&ldquo;{duplicateIdea.title}&rdquo;</strong> already exists. Rename this idea or update the existing record instead to avoid duplicates.
                    </span>
                  </div>
                  {onSwitchToUpdateExisting && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSwitchToUpdateExisting(
                          duplicateIdea.id,
                          targetMessageText
                        );
                      }}
                      className="px-2.5 py-1.5 font-medium bg-white border border-red-300 text-red-700 rounded-md hover:bg-red-100 cursor-pointer shrink-0"
                    >
                      Update Existing
                    </button>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="dbot-idea-title"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Title <span className="text-red-500">*</span>
                </label>
                <input
                  id="dbot-idea-title"
                  type="text"
                  required
                  maxLength={LIMITS.TITLE_MAX}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., College Management Portal"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="dbot-idea-description"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Description <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="dbot-idea-description"
                  rows={3}
                  required
                  maxLength={LIMITS.DESCRIPTION_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Clear overview of the project idea..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="dbot-idea-problem"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Problem Statement <span className="text-red-500">*</span>
                </label>
                <textarea
                  id="dbot-idea-problem"
                  rows={2}
                  required
                  maxLength={LIMITS.PROBLEM_MAX}
                  value={problemStatement}
                  onChange={(e) => setProblemStatement(e.target.value)}
                  placeholder="What problem does this idea solve?"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="dbot-idea-flow"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Proposed Working Flow
                  </label>
                  <textarea
                    id="dbot-idea-flow"
                    rows={3}
                    maxLength={LIMITS.FLOW_MAX}
                    value={workingFlow}
                    onChange={(e) => setWorkingFlow(e.target.value)}
                    placeholder="Step-by-step workflow..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="dbot-idea-methodology"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Implementation Methodology
                  </label>
                  <textarea
                    id="dbot-idea-methodology"
                    rows={3}
                    maxLength={LIMITS.METHODOLOGY_MAX}
                    value={implementationMethodology}
                    onChange={(e) =>
                      setImplementationMethodology(e.target.value)
                    }
                    placeholder="Architecture and implementation strategy..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="dbot-idea-tech-input"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Technologies Required
                </label>
                <div className="flex gap-2">
                  <input
                    id="dbot-idea-tech-input"
                    type="text"
                    value={techInput}
                    maxLength={LIMITS.TECH_ITEM_MAX}
                    onChange={(e) => setTechInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTech();
                      }
                    }}
                    placeholder="Add technology (e.g., React, PostgreSQL)..."
                    className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddTech}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
                {technologiesRequired.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {technologiesRequired.map((tech) => (
                      <span
                        key={tech}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 rounded"
                      >
                        <span>{tech}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTech(tech)}
                          aria-label={`Remove ${tech}`}
                          className="hover:text-red-600 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="dbot-idea-notes"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Additional Notes (Optional)
                </label>
                <textarea
                  id="dbot-idea-notes"
                  rows={2}
                  maxLength={LIMITS.NOTES_MAX}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional brainstorming notes..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              {saveError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {saveError}
                </div>
              )}
            </>
          )}

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || extracting || Boolean(duplicateIdea)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              Confirm &amp; Save Idea
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
