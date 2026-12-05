import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  History,
  Lightbulb,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  Send,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ChatMessage, DbotChatSession, Idea, IdeaFormInput } from '../types';
import { RichNotesViewer } from './RichNotesEditor';
import { SaveDevelopedIdeaModal } from './SaveDevelopedIdeaModal';
import { ConfirmDialog } from './ConfirmDialog';

interface AiChatPanelProps {
  variant: 'page' | 'drawer';
  ideas: Idea[];
  messages: ChatMessage[];
  sessions: DbotChatSession[];
  activeSessionId: string;
  sending: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onNewChat: () => void;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onClearConversation: () => void;
  onCreateIdeaFromDbot: (input: IdeaFormInput) => Promise<void>;
  onSwitchToEditIdea?: (ideaId: string, content: string) => void;
  onCloseDrawer?: () => void;
}

function formatShortSessionTime(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

const GENERAL_STARTER_PROMPTS = [
  'Explain event-driven architecture with a clean TypeScript example',
  'Help me brainstorm a SaaS idea for developer productivity',
  'Review best practices for REST API pagination and error handling',
  'Write a crisp technical README template for a full-stack web app',
];

export const AiChatPanel: React.FC<AiChatPanelProps> = ({
  variant,
  ideas,
  messages,
  sessions,
  activeSessionId,
  sending,
  onSendMessage,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  onClearConversation,
  onCreateIdeaFromDbot,
  onCloseDrawer,
}) => {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [newIdeaModalContent, setNewIdeaModalContent] = useState<string | null>(
    null
  );
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    setInput('');
    await onSendMessage(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !sending) {
        const text = input.trim();
        setInput('');
        void onSendMessage(text);
      }
    }
  };

  const handleCopy = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(msgId);
      setTimeout(() => {
        setCopiedId((curr) => (curr === msgId ? null : curr));
      }, 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const savedSessionsList = sessions.filter((s) => s.messages.length > 0);

  return (
    <div
      className={
        variant === 'page'
          ? 'bg-white border border-slate-200 rounded-xl flex flex-col h-[calc(100dvh-13.5rem)] lg:h-[calc(100vh-11rem)] min-h-[460px] sm:min-h-[560px] overflow-hidden relative shadow-xs'
          : 'bg-white border-0 sm:border sm:border-slate-200 rounded-none sm:rounded-xl shadow-2xl flex flex-col h-[100dvh] w-screen sm:h-[580px] sm:max-h-[84vh] sm:w-[450px] overflow-hidden relative'
      }
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-white shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 truncate">
              AI Chat
            </h2>
            <p className="text-xs text-slate-500 truncate">
              General Assistant · Q&amp;A, Coding &amp; Brainstorming
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={sending}
            onClick={() => {
              onNewChat();
              setHistoryOpen(false);
            }}
            title="Start a new chat"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors cursor-pointer disabled:opacity-50"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span className={variant === 'drawer' ? 'hidden sm:inline' : ''}>
              New Chat
            </span>
          </button>

          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            title="Chat history"
            aria-expanded={historyOpen}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              historyOpen
                ? 'bg-indigo-50 text-indigo-700'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span className={variant === 'drawer' ? 'hidden' : 'hidden sm:inline'}>
              History
            </span>
            {savedSessionsList.length > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                {savedSessionsList.length}
              </span>
            )}
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              disabled={sending}
              onClick={() => setConfirmClearOpen(true)}
              title="Clear current conversation"
              aria-label="Clear current conversation"
              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {variant === 'drawer' && onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close AI Chat"
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* History Drawer */}
      {historyOpen && (
        <div className="border-b border-slate-200 bg-slate-50 max-h-56 overflow-y-auto p-3 space-y-2 shrink-0">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-slate-700">
              AI Chat History
            </span>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Close
            </button>
          </div>

          {savedSessionsList.length === 0 ? (
            <p className="text-xs text-slate-500 px-1 py-2">
              No saved chats yet. Your general AI Chat threads appear here.
            </p>
          ) : (
            <ul className="space-y-1">
              {savedSessionsList.map((sess) => {
                const isActive = sess.id === activeSessionId;
                return (
                  <li
                    key={sess.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs border transition-colors ${
                      isActive
                        ? 'bg-indigo-600 border-indigo-600 text-white font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSession(sess.id);
                        setHistoryOpen(false);
                      }}
                      className="flex-1 min-w-0 text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="truncate">{sess.title}</span>
                      <span className="text-[11px] font-mono opacity-75 shrink-0">
                        {formatShortSessionTime(sess.updatedAt)}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => onDeleteSession(sess.id)}
                      aria-label={`Delete conversation ${sess.title}`}
                      className="p-1 opacity-75 hover:opacity-100 hover:text-red-500 rounded cursor-pointer shrink-0 disabled:opacity-40"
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

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/70">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-3 py-6">
            <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center mb-3 shadow-xs">
              <MessageSquare className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              AI Chat — General Assistant
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">
              Ask any question about engineering, writing, coding, learning, or brainstorming new ideas with live streaming responses.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2 max-w-lg">
              {GENERAL_STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={sending}
                  onClick={() => void onSendMessage(prompt)}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:border-indigo-400 hover:bg-indigo-50/50 transition-colors cursor-pointer text-left"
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
                  <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] min-w-0 break-words overflow-x-auto rounded-xl px-3.5 py-2.5 ${
                    isUser
                      ? 'bg-indigo-600 text-white text-sm shadow-xs'
                      : msg.error
                        ? 'bg-red-50 border border-red-200 text-red-800 text-sm'
                        : 'bg-white border border-slate-200 text-slate-800 shadow-xs'
                  }`}
                >
                  {isUser ? (
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {msg.text}
                    </p>
                  ) : msg.error ? (
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {msg.text}
                    </p>
                  ) : (
                    <>
                      {msg.text ? (
                        <RichNotesViewer content={msg.text} />
                      ) : (
                        <div className="inline-flex items-center gap-2 text-xs text-slate-500">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                          <span>Generating response...</span>
                        </div>
                      )}
                      {msg.text && (
                        <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopy(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                Copy
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewIdeaModalContent(msg.text)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-50 rounded transition-colors cursor-pointer"
                          >
                            <Lightbulb className="w-3 h-3" />
                            Save as New Idea
                          </button>
                        </div>
                      )}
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

        <div ref={messagesEndRef} />
      </div>

      {/* Input Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 bg-white border-t border-slate-200 flex items-end gap-2 shrink-0"
      >
        <textarea
          rows={1}
          value={input}
          disabled={sending}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={4000}
          placeholder="Ask anything — general questions, code, writing, or ideas..."
          className="flex-1 min-w-0 min-h-[44px] max-h-28 px-3 py-2.5 text-base sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none disabled:bg-slate-50"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Send message to AI Chat"
          className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3.5 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0 shadow-xs"
        >
          {sending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </form>

      <SaveDevelopedIdeaModal
        open={Boolean(newIdeaModalContent)}
        messages={messages}
        targetMessageText={newIdeaModalContent ?? ''}
        existingIdeas={ideas}
        onClose={() => setNewIdeaModalContent(null)}
        onConfirmCreateIdea={onCreateIdeaFromDbot}
        onSwitchToUpdateExisting={() => {
          setNewIdeaModalContent(null);
        }}
      />

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear this AI Chat thread?"
        description="This removes all messages from the current AI Chat session."
        confirmLabel="Clear Chat"
        destructive={false}
        onConfirm={() => {
          onClearConversation();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
