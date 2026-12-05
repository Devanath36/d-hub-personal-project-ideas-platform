import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  CheckSquare,
  Copy,
  Download,
  GitCompareArrows,
  History,
  Loader2,
  MessageSquarePlus,
  Send,
  Square,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { ChatMessage, Project } from '../types';
import {
  ProjectComparisonSession,
  createNewComparisonSession,
  deriveComparisonSessionTitle,
  fetchMultiProjectComparisonContext,
  loadComparisonSessions,
  saveComparisonSessions,
  sendProjectComparisonMessage,
} from '../services/aiService';
import {
  STATUS_META,
  getDisplayProgress,
  getFriendlyErrorMessage,
} from '../utils/validation';
import { RichNotesViewer } from './RichNotesEditor';
import { ConfirmDialog } from './ConfirmDialog';

interface ProjectComparisonPanelProps {
  ownerId: string;
  projects: Project[];
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

const QUICK_COMPARISON_PROMPTS = [
  'Compare all selected projects across objectives, features, technology stacks, strengths, weaknesses, and key differences with a structured comparison matrix.',
  'Which of these selected projects has the strongest architecture and highest execution priority right now, and why?',
  'Identify overlapping components, shared technologies, and maintenance risks across these projects.',
];

function formatShortDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export const ProjectComparisonPanel: React.FC<ProjectComparisonPanelProps> = ({
  ownerId,
  projects,
  onError,
  onSuccess,
}) => {
  const [sessions, setSessions] = useState<ProjectComparisonSession[]>(() =>
    ownerId ? loadComparisonSessions(ownerId) : []
  );
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const initial = ownerId ? loadComparisonSessions(ownerId) : [];
    return initial[0]?.id ?? createNewComparisonSession().id;
  });
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>(() => {
    const initial = ownerId ? loadComparisonSessions(ownerId) : [];
    if (initial[0]?.projectIds?.length) return initial[0].projectIds;
    return projects.slice(0, 2).map((p) => p.id);
  });
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const initial = ownerId ? loadComparisonSessions(ownerId) : [];
    return initial[0]?.messages ?? [];
  });

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState('');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!ownerId) {
      setSessions([]);
      setMessages([]);
      return;
    }
    const loaded = loadComparisonSessions(ownerId);
    setSessions(loaded);
    if (loaded.length > 0) {
      setActiveSessionId(loaded[0].id);
      setMessages(loaded[0].messages);
      setSelectedProjectIds(loaded[0].projectIds);
    } else {
      const fresh = createNewComparisonSession(
        projects.slice(0, 2).map((p) => p.id)
      );
      setActiveSessionId(fresh.id);
      setMessages([]);
      setSelectedProjectIds(fresh.projectIds);
    }
  }, [ownerId]);

  useEffect(() => {
    if (!ownerId) return;
    saveComparisonSessions(ownerId, sessions);
  }, [ownerId, sessions]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const validSelectedIds = useMemo(() => {
    const existingSet = new Set(projects.map((p) => p.id));
    return selectedProjectIds.filter((id) => existingSet.has(id));
  }, [projects, selectedProjectIds]);

  const selectedProjects = useMemo(
    () =>
      validSelectedIds
        .map((id) => projects.find((p) => p.id === id))
        .filter((p): p is Project => Boolean(p)),
    [projects, validSelectedIds]
  );

  const visibleProjects = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.technologies.some((t) => t.toLowerCase().includes(q))
    );
  }, [projects, searchFilter]);

  const syncSession = (
    sessionId: string,
    nextMessages: ChatMessage[],
    nextProjectIds: string[],
    resolvedProjects: Project[]
  ) => {
    if (nextMessages.length === 0) return;
    setSessions((prev) => {
      const existing = prev.find((s) => s.id === sessionId);
      const now = Date.now();
      const updated: ProjectComparisonSession = {
        id: sessionId,
        title: deriveComparisonSessionTitle(resolvedProjects, nextMessages),
        projectIds: nextProjectIds,
        messages: nextMessages,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      return [updated, ...prev.filter((s) => s.id !== sessionId)];
    });
  };

  const toggleProjectSelection = (projectId: string) => {
    setSelectedProjectIds((prev) =>
      prev.includes(projectId)
        ? prev.filter((id) => id !== projectId)
        : [...prev, projectId]
    );
  };

  const handleRunComparison = async (rawPrompt: string) => {
    const promptText = rawPrompt.trim();
    if (!promptText || sending) return;
    if (validSelectedIds.length < 2) {
      onError('Select at least two projects to compare with D Bot.');
      return;
    }

    const sessionId = activeSessionId;
    const userMsg: ChatMessage = {
      id: `cmp-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: promptText,
      timestamp: Date.now(),
    };

    const historySnapshot = [...messages];
    const withUser = [...historySnapshot, userMsg];
    setMessages(withUser);
    syncSession(sessionId, withUser, validSelectedIds, selectedProjects);
    setSending(true);

    try {
      const { contextText, resolvedProjects } =
        await fetchMultiProjectComparisonContext(
          ownerId,
          validSelectedIds,
          projects
        );

      if (resolvedProjects.length < 2 || !contextText) {
        throw new Error(
          'At least two saved projects are required for D Bot comparison.'
        );
      }

      const reply = await sendProjectComparisonMessage({
        message: promptText,
        history: historySnapshot,
        projectsContext: contextText,
        projectCount: resolvedProjects.length,
      });

      const assistantMsg: ChatMessage = {
        id: `cmp-bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: reply,
        timestamp: Date.now(),
      };
      const withReply = [...withUser, assistantMsg];
      setMessages(withReply);
      syncSession(sessionId, withReply, validSelectedIds, resolvedProjects);
    } catch (err) {
      const msg = getFriendlyErrorMessage(err);
      const errMsg: ChatMessage = {
        id: `cmp-err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: msg,
        timestamp: Date.now(),
        error: true,
      };
      const withErr = [...withUser, errMsg];
      setMessages(withErr);
      syncSession(sessionId, withErr, validSelectedIds, selectedProjects);
      onError(msg);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input.trim();
    setInput('');
    await handleRunComparison(text);
  };

  const handleNewComparison = () => {
    if (sending) return;
    const fresh = createNewComparisonSession(validSelectedIds);
    setActiveSessionId(fresh.id);
    setMessages([]);
    setHistoryOpen(false);
  };

  const handleSelectSession = (sessionId: string) => {
    if (sending) return;
    const target = sessions.find((s) => s.id === sessionId);
    if (!target) return;
    setActiveSessionId(target.id);
    setMessages(target.messages);
    if (target.projectIds.length > 0) {
      setSelectedProjectIds(target.projectIds);
    }
    setHistoryOpen(false);
  };

  const handleDeleteSession = (sessionId: string) => {
    if (sending) return;
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (sessionId === activeSessionId) {
      const fresh = createNewComparisonSession(validSelectedIds);
      setActiveSessionId(fresh.id);
      setMessages([]);
    }
  };

  const handleCopyReport = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(msgId);
      setTimeout(() => {
        setCopiedId((curr) => (curr === msgId ? null : curr));
      }, 2000);
      onSuccess('Comparison report copied to clipboard.');
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadReport = (text: string) => {
    const names = selectedProjects
      .slice(0, 3)
      .map((p) => p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'))
      .join('-vs-');
    const filename = `dbot-comparison-${names || 'projects'}.md`;
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const savedSessions = sessions.filter((s) => s.messages.length > 0);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Left: Project Selector (2 or more projects) */}
      <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl flex flex-col max-h-[420px] xl:max-h-[calc(100vh-11rem)] overflow-hidden shadow-xs">
        <div className="px-4 py-3.5 border-b border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <GitCompareArrows className="w-4 h-4 text-indigo-600" />
                Select Projects ({validSelectedIds.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pick 2 or more projects to compare
              </p>
            </div>
            {validSelectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedProjectIds([])}
                className="text-xs font-medium text-slate-600 hover:text-indigo-600 underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <input
            type="search"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Filter projects..."
            className="w-full px-3 min-h-[38px] text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setSelectedProjectIds(
                  projects
                    .filter((p) => p.status === 'in_progress')
                    .map((p) => p.id)
                )
              }
              className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              Select Active
            </button>
            <button
              type="button"
              onClick={() => setSelectedProjectIds(projects.map((p) => p.id))}
              className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-md cursor-pointer"
            >
              Select All
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {projects.length < 2 ? (
            <p className="text-xs text-slate-500 p-3 text-center">
              Save at least 2 projects in Project Planning to use D Bot Project Comparison.
            </p>
          ) : visibleProjects.length === 0 ? (
            <p className="text-xs text-slate-500 p-3 text-center">
              No projects match "{searchFilter}".
            </p>
          ) : (
            visibleProjects.map((proj) => {
              const checked = validSelectedIds.includes(proj.id);
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => toggleProjectSelection(proj.id)}
                  className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer flex items-start gap-2.5 ${
                    checked
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                      : 'bg-white border-slate-200 text-slate-800 hover:border-indigo-300'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 shrink-0 mt-0.5 opacity-50" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate">{proj.title}</p>
                    <p
                      className={`text-[11px] mt-0.5 font-mono tabular-nums truncate ${
                        checked ? 'text-indigo-100' : 'text-slate-500'
                      }`}
                    >
                      {STATUS_META[proj.status].label} · {getDisplayProgress(proj)}%
                      {proj.technologies.length > 0
                        ? ` · ${proj.technologies.slice(0, 2).join(', ')}`
                        : ''}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="p-3 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            disabled={sending || validSelectedIds.length < 2}
            onClick={() => void handleRunComparison(QUICK_COMPARISON_PROMPTS[0])}
            className="w-full min-h-[42px] px-3.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer disabled:opacity-45 inline-flex items-center justify-center gap-2 shadow-xs"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <GitCompareArrows className="w-4 h-4" />
            )}
            Compare {validSelectedIds.length} Selected Projects
          </button>
        </div>
      </aside>

      {/* Right: Comparison Workspace & Separate History */}
      <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col h-[calc(100dvh-16rem)] lg:h-[calc(100vh-11rem)] min-h-[480px] overflow-hidden shadow-xs">
        {/* Top Bar */}
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 truncate">
                D Bot – Project Comparison
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {selectedProjects.length >= 2
                  ? `Comparing: ${selectedProjects.map((p) => p.title).join(', ')}`
                  : 'Select at least 2 projects on the left to start'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={sending}
              onClick={handleNewComparison}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 rounded-md cursor-pointer disabled:opacity-50"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Comparison</span>
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen((prev) => !prev)}
              aria-expanded={historyOpen}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                historyOpen
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">History</span>
              {savedSessions.length > 0 && (
                <span className="text-[11px] font-mono tabular-nums opacity-75">
                  {savedSessions.length}
                </span>
              )}
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                disabled={sending}
                onClick={() => setConfirmClearOpen(true)}
                aria-label="Clear comparison conversation"
                className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Comparison History Drawer */}
        {historyOpen && (
          <div className="border-b border-slate-200 bg-slate-50 max-h-52 overflow-y-auto p-3 space-y-2 shrink-0">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-slate-700">
                Comparison History
              </span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>
            {savedSessions.length === 0 ? (
              <p className="text-xs text-slate-500 px-1 py-2">
                No saved comparison reports yet.
              </p>
            ) : (
              <ul className="space-y-1">
                {savedSessions.map((sess) => {
                  const isActive = sess.id === activeSessionId;
                  return (
                    <li
                      key={sess.id}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs border ${
                        isActive
                          ? 'bg-indigo-600 border-indigo-600 text-white font-semibold'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectSession(sess.id)}
                        className="flex-1 min-w-0 text-left flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">{sess.title}</span>
                        <span className="text-[11px] font-mono opacity-75 shrink-0">
                          {formatShortDate(sess.updatedAt)}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => handleDeleteSession(sess.id)}
                        aria-label={`Delete comparison ${sess.title}`}
                        className="p-1 opacity-75 hover:opacity-100 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* Messages / Comparison Report Output */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/70">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-3 py-6">
              <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center mb-3 shadow-xs">
                <GitCompareArrows className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-slate-900">
                Compare Two or More Saved Projects
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md leading-relaxed">
                Select two or more projects on the left, then generate a structured comparison covering features, objectives, tech stacks, strengths, weaknesses, and differences.
              </p>
              <div className="mt-5 flex flex-col gap-2 max-w-lg w-full">
                {QUICK_COMPARISON_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sending || validSelectedIds.length < 2}
                    onClick={() => void handleRunComparison(prompt)}
                    className="px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:border-indigo-400 hover:bg-indigo-50/50 transition-colors cursor-pointer text-left disabled:opacity-45"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-7 h-7 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                  )}

                  <div
                    className={`max-w-[90%] min-w-0 break-words overflow-x-auto rounded-xl px-3.5 py-2.5 ${
                      isUser
                        ? 'bg-indigo-600 text-white text-sm shadow-xs'
                        : msg.error
                          ? 'bg-red-50 border border-red-200 text-red-800 text-sm'
                          : 'bg-white border border-slate-200 text-slate-800 shadow-xs'
                    }`}
                  >
                    {isUser || msg.error ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                    ) : (
                      <>
                        <RichNotesViewer content={msg.text} />
                        <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyReport(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                Copy Report
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadReport(msg.text)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-indigo-600 hover:bg-indigo-50 rounded cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            Download .md
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {isUser && (
                    <div className="w-7 h-7 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                      <UserIcon className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <Bot className="w-3.5 h-3.5" />
              </div>
              <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 inline-flex items-center gap-2 text-xs text-slate-600 shadow-xs">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                <span>Analyzing {validSelectedIds.length} projects &amp; building comparison...</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Follow-up Comparison Question */}
        <form
          onSubmit={handleSubmit}
          className="p-3 bg-white border-t border-slate-200 flex items-end gap-2 shrink-0"
        >
          <textarea
            rows={1}
            value={input}
            disabled={sending || validSelectedIds.length < 2}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (input.trim() && !sending && validSelectedIds.length >= 2) {
                  const text = input.trim();
                  setInput('');
                  void handleRunComparison(text);
                }
              }
            }}
            maxLength={4000}
            placeholder={
              validSelectedIds.length < 2
                ? 'Select at least 2 projects on the left first...'
                : 'Ask D Bot to compare specific features, tech stacks, risks, or scope...'
            }
            className="flex-1 min-w-0 min-h-[44px] max-h-28 px-3 py-2.5 text-base sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none disabled:bg-slate-50"
          />
          <button
            type="submit"
            disabled={sending || !input.trim() || validSelectedIds.length < 2}
            aria-label="Send comparison query"
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3.5 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer disabled:opacity-45 shrink-0 shadow-xs"
          >
            {sending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </form>
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear this comparison thread?"
        description="Removes messages from the active D Bot project comparison session."
        confirmLabel="Clear"
        destructive={false}
        onConfirm={() => {
          setMessages([]);
          setSessions((prev) => prev.filter((s) => s.id !== activeSessionId));
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
