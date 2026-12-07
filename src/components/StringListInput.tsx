import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { sanitizeUrlInput, validateOptionalHttpUrl } from '../utils/validation';

export type StringListSuggestion =
  | string
  | {
      value: string;
      count?: number;
    };

interface NormalizedSuggestion {
  value: string;
  count?: number;
}

interface StringListInputProps {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
  maxItems: number;
  maxItemLen: number;
  isUrl?: boolean;
  helperText?: string;
  suggestions?: StringListSuggestion[];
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
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();
  const inputId = useId();

  const normalizedSuggestions = useMemo<NormalizedSuggestion[]>(() => {
    const out: NormalizedSuggestion[] = [];
    for (const s of suggestions) {
      if (typeof s === 'string') {
        const clean = s.trim();
        if (clean) out.push({ value: clean });
      } else if (s && typeof s.value === 'string') {
        const clean = s.value.trim();
        if (clean) out.push({ value: clean, count: s.count });
      }
    }
    return out;
  }, [suggestions]);

  const availableSuggestions = useMemo(() => {
    if (isUrl || normalizedSuggestions.length === 0) return [];
    const selectedLower = new Set(items.map((i) => i.trim().toLowerCase()));
    const q = draft.trim().toLowerCase();
    return normalizedSuggestions
      .filter((s) => {
        if (selectedLower.has(s.value.toLowerCase())) return false;
        return q ? s.value.toLowerCase().includes(q) : true;
      })
      .slice(0, 12);
  }, [isUrl, normalizedSuggestions, items, draft]);

  const showDropdown =
    !isUrl &&
    dropdownOpen &&
    items.length < maxItems &&
    availableSuggestions.length > 0;

  useEffect(() => {
    setActiveIndex(-1);
  }, [draft, items.length]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [dropdownOpen]);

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
    setActiveIndex(-1);
    setDropdownOpen(false);
  };

  const handleAdd = () => {
    handleAddValue(draft);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isUrl && availableSuggestions.length > 0 && items.length < maxItems) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (!dropdownOpen) {
          setDropdownOpen(true);
          setActiveIndex(0);
        } else {
          setActiveIndex((prev) =>
            prev < availableSuggestions.length - 1 ? prev + 1 : 0
          );
        }
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (!dropdownOpen) {
          setDropdownOpen(true);
          setActiveIndex(availableSuggestions.length - 1);
        } else {
          setActiveIndex((prev) =>
            prev > 0 ? prev - 1 : availableSuggestions.length - 1
          );
        }
        return;
      }
      if (e.key === 'Escape' && dropdownOpen) {
        e.preventDefault();
        setDropdownOpen(false);
        setActiveIndex(-1);
        return;
      }
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (
        showDropdown &&
        activeIndex >= 0 &&
        activeIndex < availableSuggestions.length
      ) {
        handleAddValue(availableSuggestions[activeIndex].value);
      } else {
        handleAdd();
      }
    }
  };

  const handleRemove = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
  };

  const renderHighlightedValue = (text: string) => {
    const q = draft.trim();
    if (!q) return <span>{text}</span>;
    const lowerText = text.toLowerCase();
    const lowerQ = q.toLowerCase();
    const matchIdx = lowerText.indexOf(lowerQ);
    if (matchIdx === -1) return <span>{text}</span>;
    const before = text.slice(0, matchIdx);
    const match = text.slice(matchIdx, matchIdx + q.length);
    const after = text.slice(matchIdx + q.length);
    return (
      <span>
        {before}
        <span className="font-semibold text-indigo-700">{match}</span>
        {after}
      </span>
    );
  };

  return (
    <div ref={containerRef}>
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-slate-700 mb-1.5"
      >
        {label}
      </label>
      <div className="relative">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            role={!isUrl && normalizedSuggestions.length > 0 ? 'combobox' : undefined}
            aria-autocomplete={
              !isUrl && normalizedSuggestions.length > 0 ? 'list' : undefined
            }
            aria-expanded={
              !isUrl && normalizedSuggestions.length > 0
                ? showDropdown
                : undefined
            }
            aria-controls={
              !isUrl && normalizedSuggestions.length > 0 ? listboxId : undefined
            }
            aria-activedescendant={
              showDropdown && activeIndex >= 0
                ? `${listboxId}-opt-${activeIndex}`
                : undefined
            }
            value={draft}
            onFocus={() => {
              if (!isUrl && availableSuggestions.length > 0) {
                setDropdownOpen(true);
              }
            }}
            onClick={() => {
              if (!isUrl && availableSuggestions.length > 0) {
                setDropdownOpen(true);
              }
            }}
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError(null);
              if (!isUrl) setDropdownOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            maxLength={maxItemLen}
            autoComplete="off"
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

        {showDropdown && (
          <ul
            id={listboxId}
            role="listbox"
            aria-label={`${label} suggestions`}
            className="absolute left-0 right-0 z-30 mt-1.5 max-h-56 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-lg divide-y divide-slate-100 py-1"
          >
            {availableSuggestions.map((suggestion, idx) => {
              const isHighlighted = idx === activeIndex;
              return (
                <li
                  key={suggestion.value}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isHighlighted}
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      handleAddValue(suggestion.value);
                      inputRef.current?.focus();
                    }}
                    className={`w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 text-left text-sm flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'bg-indigo-50 text-indigo-950'
                        : 'text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate flex items-center gap-2 min-w-0">
                      <Plus
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isHighlighted ? 'text-indigo-600' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">
                        {renderHighlightedValue(suggestion.value)}
                      </span>
                    </span>
                    {typeof suggestion.count === 'number' && (
                      <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                        {suggestion.count}{' '}
                        {suggestion.count === 1 ? 'project' : 'projects'}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      {helperText && !error && (
        <p className="mt-1 text-xs text-slate-500">{helperText}</p>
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
