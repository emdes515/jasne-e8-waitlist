'use client';

import React, { useMemo } from 'react';
import katex from 'katex';

interface MathTextProps {
  text: string;
  block?: boolean;
  className?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderTextSegment(segment: string): string {
  const escaped = escapeHtml(segment);
  return escaped
    .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br />');
}

function renderInlineWithMath(text: string): string {
  if (!text) return '';
  const parts = text.split(/(\$\$[\s\S]+?\$\$|\$[^$]+?\$)/g);
  return parts
    .map((part) => {
      if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
        const expr = part.slice(2, -2);
        try {
          return katex.renderToString(expr, {
            displayMode: true,
            throwOnError: false,
            output: 'htmlAndMathml',
          });
        } catch {
          return escapeHtml(expr);
        }
      }
      if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
        const expr = part.slice(1, -1);
        try {
          return katex.renderToString(expr, {
            displayMode: false,
            throwOnError: false,
            output: 'htmlAndMathml',
          });
        } catch {
          return escapeHtml(expr);
        }
      }
      return renderTextSegment(part);
    })
    .join('');
}

function parseTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isSeparatorLine(line: string): boolean {
  const cells = parseTableRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function renderMarkdownTablesAndMath(text: string): string {
  const lines = text.split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    if (
      i + 1 < lines.length &&
      lines[i].trim().startsWith('|') &&
      lines[i + 1].trim().startsWith('|') &&
      isSeparatorLine(lines[i + 1])
    ) {
      const headers = parseTableRow(lines[i]);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        bodyRows.push(parseTableRow(lines[i]));
        i += 1;
      }

      const thead = headers
        .map(
          (h) =>
            `<th class="border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-left text-xs font-extrabold text-[var(--text-primary)]">${renderInlineWithMath(h)}</th>`
        )
        .join('');

      const tbody = bodyRows
        .map(
          (row) =>
            `<tr>${headers
              .map(
                (_, colIdx) =>
                  `<td class="border border-[var(--border-subtle)] px-3 py-2 text-xs sm:text-sm text-[var(--text-primary)]">${renderInlineWithMath(row[colIdx] ?? '')}</td>`
              )
              .join('')}</tr>`
        )
        .join('');

      out.push(
        `<div class="my-3 overflow-x-auto rounded-xl border border-[var(--border-subtle)]"><table class="w-full border-collapse text-left"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table></div>`
      );
      continue;
    }

    const textBlock: string[] = [];
    while (
      i < lines.length &&
      !(
        i + 1 < lines.length &&
        lines[i].trim().startsWith('|') &&
        lines[i + 1].trim().startsWith('|') &&
        isSeparatorLine(lines[i + 1])
      )
    ) {
      textBlock.push(lines[i]);
      i += 1;
    }
    if (textBlock.length > 0) {
      out.push(renderInlineWithMath(textBlock.join('\n')));
    }
  }

  return out.join('');
}

/**
 * Renders text mixed with inline $...$ or block $$...$$ LaTeX formulas,
 * bold **text**, and Markdown tables using KaTeX offline.
 */
export function MathText({ text, block = false, className = '' }: MathTextProps) {
  const htmlContent = useMemo(() => {
    if (!text) return '';

    if (block && !text.includes('$')) {
      try {
        return katex.renderToString(text, {
          displayMode: true,
          throwOnError: false,
          output: 'htmlAndMathml',
        });
      } catch {
        return escapeHtml(text);
      }
    }

    if (text.includes('|')) {
      return renderMarkdownTablesAndMath(text);
    }

    return renderInlineWithMath(text);
  }, [text, block]);

  const hasBlockTable = text.includes('|') && htmlContent.includes('<table');

  return (
    <span
      className={`${
        block || hasBlockTable
          ? 'block overflow-x-auto max-w-full py-1'
          : 'inline leading-relaxed'
      } ${className}`}
      dangerouslySetInnerHTML={{ __html: htmlContent }}
    />
  );
}
