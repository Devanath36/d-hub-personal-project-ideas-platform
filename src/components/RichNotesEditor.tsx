import React, { useRef, useState } from 'react';
import {
  Bold,
  Code,
  ExternalLink,
  Heading,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
} from 'lucide-react';
import { LIMITS } from '../types';

interface RichNotesEditorProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function renderInlineNodes(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern =
    /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      nodes.push(
        <strong key={key} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      nodes.push(
        <em key={key} className="italic text-slate-800">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 text-xs font-mono bg-slate-100 text-slate-800 border border-slate-200 rounded"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const sep = token.indexOf('](');
      if (sep > 1 && token.endsWith(')')) {
        const label = token.slice(1, sep);
        const rawUrl = token.slice(sep + 2, -1);
        if (isSafeHttpUrl(rawUrl)) {
          nodes.push(
            <a
              key={key}
              href={rawUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-indigo-600 hover:text-indigo-700 font-medium underline"
            >
              <span>{label}</span>
              <ExternalLink className="w-3 h-3 inline shrink-0" />
            </a>
          );
        } else {
          nodes.push(label);
        }
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(token);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function parseTableCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = parseTableCells(trimmed);
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

export const RichNotesViewer: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code blocks (```lang ... ```)
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i++;
      }
      blocks.push(
        <div
          key={`code-${blockKey++}`}
          className="rounded-xl border border-slate-800 bg-slate-900 text-slate-100 overflow-hidden my-1"
        >
          {lang && (
            <div className="px-3 py-1.5 border-b border-slate-800 text-[11px] font-mono uppercase tracking-wider text-slate-400 bg-slate-950/60">
              {lang}
            </div>
          )}
          <pre className="p-3.5 text-xs font-mono leading-relaxed overflow-x-auto">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Markdown table (| col1 | col2 |)
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = parseTableCells(trimmed);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={`tbl-${blockKey++}`}
          className="overflow-x-auto rounded-xl border border-slate-200 my-1"
        >
          <table className="min-w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {headers.map((head, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap"
                  >
                    {renderInlineNodes(head, `th-${blockKey}-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-50">
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3 py-2 text-slate-700 align-top"
                    >
                      {renderInlineNodes(row[cIdx] ?? '', `td-${blockKey}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls =
        level === 1
          ? 'text-base font-bold text-slate-900 mt-3 first:mt-0'
          : level === 2
            ? 'text-sm font-bold text-slate-900 mt-3 first:mt-0'
            : 'text-sm font-semibold text-slate-800 mt-2.5 first:mt-0';
      blocks.push(
        <p key={`h-${blockKey++}`} className={cls}>
          {renderInlineNodes(text, `h-${blockKey}`)}
        </p>
      );
      i++;
      continue;
    }

    // Bullet list (- or *)
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul
          key={`ul-${blockKey++}`}
          className="list-disc pl-5 space-y-1 text-sm text-slate-700"
        >
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineNodes(item, `ul-${blockKey}-${idx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list (1. 2. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push(
        <ol
          key={`ol-${blockKey++}`}
          className="list-decimal pl-5 space-y-1 text-sm text-slate-700"
        >
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineNodes(item, `ol-${blockKey}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Blockquote (> )
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={`q-${blockKey++}`}
          className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 border-l-4 border-l-indigo-500 text-sm text-slate-600 italic space-y-1"
        >
          {quoteLines.map((qLine, idx) => (
            <p key={idx}>{renderInlineNodes(qLine, `q-${blockKey}-${idx}`)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Paragraph (collect consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,4}\s+|[-*]\s+|\d+\.\s+|>\s+)/.test(lines[i].trim())
    ) {
      if (
        lines[i].trim().includes('|') &&
        i + 1 < lines.length &&
        isTableSeparatorLine(lines[i + 1])
      ) {
        break;
      }
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push(
        <p
          key={`p-${blockKey++}`}
          className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap"
        >
          {renderInlineNodes(paraLines.join('\n'), `p-${blockKey}`)}
        </p>
      );
    }
  }

  return <div className="space-y-2.5">{blocks}</div>;
};

export const RichNotesEditor: React.FC<RichNotesEditorProps> = ({
  id = 'rich-notes',
  label = 'Additional Notes (Optional)',
  value,
  onChange,
  placeholder = 'Write formatted notes, checklists, or technical decisions...',
  maxLength = LIMITS.NOTES_MAX,
}) => {
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const applyWrap = (before: string, after: string, fallback: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallback;
    const next = (
      value.slice(0, start) +
      before +
      selected +
      after +
      value.slice(end)
    ).slice(0, maxLength);
    onChange(next);
    setTab('write');
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + before.length;
      const cursorEnd = cursorStart + selected.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  const applyLinePrefix = (prefix: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;

    const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const lineEndIdx = value.indexOf('\n', end);
    const lineEnd = lineEndIdx === -1 ? value.length : lineEndIdx;

    const selectedBlock = value.slice(lineStart, lineEnd);
    const updatedLines = selectedBlock
      .split('\n')
      .map((line, idx) => {
        if (prefix === '1. ') {
          return `${idx + 1}. ${line.replace(/^\d+\.\s+/, '')}`;
        }
        return line.startsWith(prefix) ? line : `${prefix}${line}`;
      })
      .join('\n');

    const next = (
      value.slice(0, lineStart) +
      updatedLines +
      value.slice(lineEnd)
    ).slice(0, maxLength);
    onChange(next);
    setTab('write');
    requestAnimationFrame(() => {
      el.focus();
      const pos = lineStart + updatedLines.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      applyWrap('**', '**', 'bold text');
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      applyWrap('*', '*', 'italic text');
      return;
    }
    // Continue bullet/numbered lists automatically on Enter
    if (e.key === 'Enter' && !e.shiftKey) {
      const el = textareaRef.current;
      if (!el) return;
      const pos = el.selectionStart ?? 0;
      const lineStart = value.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
      const currentLine = value.slice(lineStart, pos);

      const bulletMatch = /^([-*]\s+)(.*)$/.exec(currentLine);
      if (bulletMatch) {
        e.preventDefault();
        if (bulletMatch[2].trim() === '') {
          // Empty bullet ends the list
          const next = value.slice(0, lineStart) + value.slice(pos);
          onChange(next);
          requestAnimationFrame(() => el.setSelectionRange(lineStart, lineStart));
        } else {
          const insert = `\n${bulletMatch[1]}`;
          const next = (value.slice(0, pos) + insert + value.slice(pos)).slice(
            0,
            maxLength
          );
          onChange(next);
          requestAnimationFrame(() => {
            const nextPos = pos + insert.length;
            el.setSelectionRange(nextPos, nextPos);
          });
        }
        return;
      }

      const numMatch = /^(\d+)\.\s+(.*)$/.exec(currentLine);
      if (numMatch) {
        e.preventDefault();
        if (numMatch[2].trim() === '') {
          const next = value.slice(0, lineStart) + value.slice(pos);
          onChange(next);
          requestAnimationFrame(() => el.setSelectionRange(lineStart, lineStart));
        } else {
          const nextNum = parseInt(numMatch[1], 10) + 1;
          const insert = `\n${nextNum}. `;
          const next = (value.slice(0, pos) + insert + value.slice(pos)).slice(
            0,
            maxLength
          );
          onChange(next);
          requestAnimationFrame(() => {
            const nextPos = pos + insert.length;
            el.setSelectionRange(nextPos, nextPos);
          });
        }
      }
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label htmlFor={id} className="block text-sm font-medium text-slate-700">
          {label}
        </label>
        <span className="text-xs text-slate-400 font-mono tabular-nums">
          {value.length} / {maxLength}
        </span>
      </div>

      <div className="border border-slate-300 rounded-lg overflow-hidden bg-white focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-50 border-b border-slate-200">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              title="Bold (Ctrl/Cmd+B)"
              onClick={() => applyWrap('**', '**', 'bold text')}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors cursor-pointer"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Italic (Ctrl/Cmd+I)"
              onClick={() => applyWrap('*', '*', 'italic text')}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors cursor-pointer"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Heading"
              onClick={() => applyLinePrefix('### ')}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors cursor-pointer"
            >
              <Heading className="w-3.5 h-3.5" />
            </button>
            <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />
            <button
              type="button"
              title="Bullet List"
              onClick={() => applyLinePrefix('- ')}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors cursor-pointer"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Numbered List"
              onClick={() => applyLinePrefix('1. ')}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors cursor-pointer"
            >
              <ListOrdered className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Quote"
              onClick={() => applyLinePrefix('> ')}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors cursor-pointer"
            >
              <Quote className="w-3.5 h-3.5" />
            </button>
            <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />
            <button
              type="button"
              title="Inline Code"
              onClick={() => applyWrap('`', '`', 'code')}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors cursor-pointer"
            >
              <Code className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Insert Link"
              onClick={() => applyWrap('[', '](https://example.com)', 'link label')}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1 bg-slate-200/70 p-0.5 rounded-md">
            <button
              type="button"
              onClick={() => setTab('write')}
              className={`px-2.5 py-0.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                tab === 'write'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Write
            </button>
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={`px-2.5 py-0.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                tab === 'preview'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Preview
            </button>
          </div>
        </div>

        {/* Body */}
        {tab === 'write' ? (
          <textarea
            ref={textareaRef}
            id={id}
            rows={5}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={maxLength}
            placeholder={placeholder}
            className="w-full px-3 py-2.5 text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none resize-y"
          />
        ) : (
          <div className="min-h-[126px] max-h-72 overflow-y-auto px-3.5 py-3 bg-white">
            {value.trim() ? (
              <RichNotesViewer content={value} />
            ) : (
              <p className="text-sm text-slate-400 italic">Nothing to preview yet.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
