import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderKanban,
  Lightbulb,
  Search,
  X,
} from 'lucide-react';
import { Idea, Project } from '../types';
import {
  PRIORITY_META,
  STATUS_META,
  getDisplayProgress,
  getProjectPriority,
} from '../utils/validation';

interface SearchResultItem {
  key: string;
  group: 'Projects' | 'Project Ideas';
  title: string;
  subtitle: string;
  meta: string;
  onSelect: () => void;
}

interface GlobalSearchModalProps {
  open: boolean;
  projects: Project[];
  ideas: Idea[];
  onClose: () => void;
  onOpenProject: (projectId: string) => void;
  onOpenIdea: (ideaId: string) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  projects,
  ideas,
  onClose,
  onOpenProject,
  onOpenIdea,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => clearTimeout(timer);
  }, [open]);

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const out: SearchResultItem[] = [];

    const matches = (parts: (string | string[] | undefined)[]) => {
      if (!q) return true;
      return parts.some((part) => {
        if (!part) return false;
        if (Array.isArray(part)) {
          return part.some((item) => item.toLowerCase().includes(q));
        }
        return part.toLowerCase().includes(q);
      });
    };

    const projectMatches = projects
      .filter((p) =>
        matches([
          p.title,
          p.description,
          p.problemStatement,
          p.technologies,
          p.currentMilestone,
          p.notes,
        ])
      )
      .slice(0, q ? 8 : 4);

    for (const p of projectMatches) {
      out.push({
        key: `proj-${p.id}`,
        group: 'Projects',
        title: p.title,
        subtitle: p.description || p.problemStatement,
        meta: `${STATUS_META[p.status].label} · ${PRIORITY_META[getProjectPriority(p)].label} · ${getDisplayProgress(p)}%`,
        onSelect: () => {
          onClose();
          onOpenProject(p.id);
        },
      });
    }

    const ideaMatches = ideas
      .filter((i) =>
        matches([
          i.title,
          i.description,
          i.problemStatement,
          i.technologiesRequired,
          i.notes,
        ])
      )
      .slice(0, q ? 6 : 3);

    for (const idea of ideaMatches) {
      out.push({
        key: `idea-${idea.id}`,
        group: 'Project Ideas',
        title: idea.title,
        subtitle: idea.description || idea.problemStatement,
        meta: idea.isConverted ? 'Converted to Project' : 'Saved Idea',
        onSelect: () => {
          onClose();
          onOpenIdea(idea.id);
        },
      });
    }

    return out;
  }, [
    query,
    projects,
    ideas,
    onClose,
    onOpenProject,
    onOpenIdea,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) =>
          results.length === 0 ? 0 : (prev + 1) % results.length
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          results.length === 0
            ? 0
            : (prev - 1 + results.length) % results.length
        );
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        results[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, results, activeIndex, onClose]);

  if (!open) return null;

  const groups: SearchResultItem['group'][] = ['Projects', 'Project Ideas'];

  const renderGroupIcon = (group: SearchResultItem['group']) => {
    switch (group) {
      case 'Projects':
        return <FolderKanban className="w-3.5 h-3.5 text-indigo-600" />;
      case 'Project Ideas':
        return <Lightbulb className="w-3.5 h-3.5 text-amber-500" />;
    }
  };

  let runningIndex = -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-8 sm:pt-16 bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Global workspace search"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[85dvh]"
      >
        {/* Search Input */}
        <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-3">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects and ideas..."
            className="flex-1 min-w-0 py-1.5 text-sm sm:text-base bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close global search"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Grouped Results */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {results.length === 0 ? (
            <div className="py-12 text-center px-4">
              <p className="text-sm font-medium text-slate-900">
                No matching workspace records
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Try another keyword across titles, descriptions, problem statements, or technologies.
              </p>
            </div>
          ) : (
            groups.map((group) => {
              const groupItems = results.filter((r) => r.group === group);
              if (groupItems.length === 0) return null;
              return (
                <section key={group} className="space-y-1">
                  <div className="px-2 py-1 flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <span className="inline-flex items-center gap-1.5">
                      {renderGroupIcon(group)}
                      {group}
                    </span>
                    <span className="font-mono tabular-nums">{groupItems.length}</span>
                  </div>
                  <ul className="space-y-1">
                    {groupItems.map((item) => {
                      runningIndex += 1;
                      const itemIdx = runningIndex;
                      const isActive = itemIdx === activeIndex;
                      return (
                        <li key={item.key}>
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(itemIdx)}
                            onClick={item.onSelect}
                            className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-xl transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3 ${
                              isActive
                                ? 'bg-indigo-50 text-indigo-950 border border-indigo-200'
                                : 'hover:bg-slate-50 text-slate-900 border border-transparent'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold truncate">
                                {item.title}
                              </p>
                              {item.subtitle && (
                                <p className={`text-xs truncate mt-0.5 ${isActive ? 'text-indigo-700' : 'text-slate-500'}`}>
                                  {item.subtitle}
                                </p>
                              )}
                            </div>
                            <span className={`text-[11px] font-mono tabular-nums shrink-0 ${isActive ? 'text-indigo-700' : 'text-slate-500'}`}>
                              {item.meta}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="hidden sm:flex px-4 py-2.5 border-t border-slate-200 bg-slate-50 items-center justify-between text-[11px] text-slate-500">
          <div className="flex items-center gap-4">
            <span>↑↓ Navigate</span>
            <span>↵ Open record</span>
            <span>Esc Close</span>
          </div>
          <span className="font-mono tabular-nums">
            {results.length} result{results.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>
    </div>
  );
};
