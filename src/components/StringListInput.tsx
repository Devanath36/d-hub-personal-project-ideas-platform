import React, { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { sanitizeUrlInput, validateOptionalHttpUrl } from '../utils/validation';

interface StringListInputProps {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
  maxItems: number;
  maxItemLen: number;
  isUrl?: boolean;
  helperText?: string;
  suggestions?: string[];
}

export const StringListInput: React.FC<StringListInputProps> = ({
  label,
  items,
  onChange,
  placeholder,
  maxItems,
  maxItemLen,
  isUrl = false,
  helperText,
  suggestions = [],
}) => {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const availableSuggestions = useMemo(() => {
    if (isUrl || suggestions.length === 0) return [];
    const selectedLower = new Set(items.map((i) => i.trim().toLowerCase()));
    const q = draft.trim().toLowerCase();
    return suggestions
      .filter((s) => {
        const clean = s.trim();
        if (!clean || selectedLower.has(clean.toLowerCase())) return false;
        return q ? clean.toLowerCase().includes(q) : true;
      })
      .slice(0, 12);
  }, [isUrl, suggestions, items, draft]);

  const handleAddValue = (rawValue: string) => {
    const trimmed = rawValue.trim();
    if (!trimmed) return;
    if (items.length >= maxItems) {
      setError(`Maximum of ${maxItems} items reached.`);
      return;
    }

    if (isUrl) {
      const urlErr = validateOptionalHttpUrl(trimmed, 'URL');
      if (urlErr) {
        setError(urlErr);
        return;
      }
      const normalized = sanitizeUrlInput(trimmed).slice(0, maxItemLen);
      if (items.some((i) => i.toLowerCase() === normalized.toLowerCase())) {
        setError('This URL is already added.');
        return;
      }
      onChange([...items, normalized]);
      setDraft('');
      setError(null);
      return;
    }

    const parts = trimmed
      .split(',')
      .map((s) => s.trim().slice(0, maxItemLen))
      .filter(Boolean);

    const next = [...items];
    for (const part of parts) {
      if (next.length >= maxItems) break;
      if (!next.some((i) => i.toLowerCase() === part.toLowerCase())) {
        next.push(part);
      }
    }
    onChange(next);
    setDraft('');
    setError(null);
  };

  const handleAdd = () => {
    handleAddValue(draft);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  const handleRemove = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
  };

  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1.5">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          maxLength={maxItemLen}
          className="flex-1 min-w-0 min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={!draft.trim() || items.length >= maxItems}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      {helperText && !error && (
        <p className="mt-1 text-xs text-slate-500">{helperText}</p>
      )}

      {availableSuggestions.length > 0 && items.length < maxItems && (
        <div className="mt-2">
          <p className="text-[11px] font-medium text-slate-500 mb-1.5">
            From your Technology Stack:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {availableSuggestions.map((tech) => (
              <button
                key={tech}
                type="button"
                onClick={() => handleAddValue(tech)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:py-1 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-md hover:bg-indigo-100 transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                {tech}
              </button>
            ))}
          </div>
        </div>
      )}

      {items.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-2">
          {items.map((item, index) => (
            <li
              key={`${item}-${index}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200 rounded-md max-w-full"
            >
              <span className="truncate">{item}</span>
              <button
                type="button"
                onClick={() => handleRemove(index)}
                aria-label={`Remove ${item}`}
                className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer shrink-0 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
