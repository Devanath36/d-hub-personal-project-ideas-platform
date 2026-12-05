import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  Download,
  Lightbulb,
  Paperclip,
  Plus,
  Search,
} from 'lucide-react';
import { Attachment, Idea } from '../types';
import { formatDate, getTimestampMs } from '../utils/validation';
import { exportIdeasCsv } from '../utils/exportUtils';

interface IdeasListViewProps {
  ideas: Idea[];
  attachments: Attachment[];
  loading: boolean;
  onSelectIdea: (ideaId: string) => void;
  onAddIdea: () => void;
}

export const IdeasListView: React.FC<IdeasListViewProps> = ({
  ideas,
  attachments,
  loading,
  onSelectIdea,
  onAddIdea,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [conversionFilter, setConversionFilter] = useState<
    'all' | 'active' | 'converted'
  >('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  const attachmentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const att of attachments) {
      if (att.parentType === 'idea') {
        map.set(att.parentId, (map.get(att.parentId) ?? 0) + 1);
      }
    }
    return map;
  }, [attachments]);

  const filteredIdeas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ideas
      .filter((idea) => {
        if (conversionFilter === 'active' && idea.isConverted) return false;
        if (conversionFilter === 'converted' && !idea.isConverted) return false;
        if (q) {
          const inTitle = idea.title.toLowerCase().includes(q);
          const inDesc = idea.description.toLowerCase().includes(q);
          const inTech = idea.technologiesRequired.some((t) =>
            t.toLowerCase().includes(q)
          );
          return inTitle || inDesc || inTech;
        }
        return true;
      })
      .sort((a, b) => {
        const msA = getTimestampMs(a.createdAt);
        const msB = getTimestampMs(b.createdAt);
        return sortOrder === 'desc' ? msB - msA : msA - msB;
      });
  }, [ideas, conversionFilter, searchQuery, sortOrder]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Project Ideas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Capture future software concepts, workflows, and research before starting implementation.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {filteredIdeas.length > 0 && (
            <button
              type="button"
              onClick={() => exportIdeasCsv(filteredIdeas)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-slate-500" />
              Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={onAddIdea}
            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Idea
          </button>
        </div>
      </div>

      {/* Search, Filter & Sort Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ideas by title, description, or tech..."
            className="w-full pl-9 pr-3 min-h-[44px] text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setConversionFilter('all')}
              className={`px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                conversionFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Ideas
            </button>
            <button
              type="button"
              onClick={() => setConversionFilter('active')}
              className={`px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                conversionFilter === 'active'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Not Converted
            </button>
            <button
              type="button"
              onClick={() => setConversionFilter('converted')}
              className={`px-3 min-h-[36px] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                conversionFilter === 'converted'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Converted
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
            }
            className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            {sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}
          </button>
        </div>
      </div>

      {/* Ideas List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-40 bg-white border border-slate-200 rounded-xl p-5 animate-pulse"
            >
              <div className="h-4 w-44 bg-slate-200 rounded mb-3" />
              <div className="h-3 w-full bg-slate-200 rounded mb-2" />
              <div className="h-3 w-2/3 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      ) : filteredIdeas.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <Lightbulb className="w-5 h-5" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            {searchQuery || conversionFilter !== 'all'
              ? 'No matching ideas found'
              : 'No project ideas saved yet'}
          </h2>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            {searchQuery
              ? 'Try adjusting your search keywords or conversion filter.'
              : 'Document your next software idea with a problem statement, workflow, and reference links.'}
          </p>
          {!searchQuery && conversionFilter === 'all' && (
            <button
              type="button"
              onClick={onAddIdea}
              className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Idea
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredIdeas.map((idea) => {
            const attCount = attachmentCounts.get(idea.id) ?? 0;
            return (
              <button
                key={idea.id}
                type="button"
                onClick={() => onSelectIdea(idea.id)}
                className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 hover:bg-slate-50/50 transition-colors cursor-pointer flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-base font-semibold text-slate-900 line-clamp-1">
                      {idea.title}
                    </h2>
                    {idea.isConverted ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Converted
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-amber-700 shrink-0">
                        Idea
                      </span>
                    )}
                  </div>

                  <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                    {idea.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-500">
                  <span className="font-mono truncate">
                    {idea.technologiesRequired.length > 0
                      ? idea.technologiesRequired.slice(0, 3).join(' · ')
                      : 'No stack listed'}
                  </span>
                  <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                    {attCount > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Paperclip className="w-3 h-3" />
                        {attCount}
                      </span>
                    )}
                    <span className="font-mono">{formatDate(idea.createdAt)}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
