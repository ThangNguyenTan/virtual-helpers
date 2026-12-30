import type { ReactNode } from 'react';
import { cn } from './cn.js';

export interface MarkdownContentProps {
  content: string;
  format?: 'markdown' | 'jira' | 'auto';
  jiraBaseUrl?: string;
  compact?: boolean;
  className?: string;
}

const JIRA_WIKI_HINT_RE =
  /(^|\n)\s*h[1-6]\.\s|\{\*\}|\{_\}|\{\{[^}]+\}\}|\{code(?::[^}]*)?\}|\{noformat\}|\{panel(?::[^}]*)?\}|!\S+\|(?:thumbnail|width=\d+)!|\[[^\]]+\|https?:\/\/|(^|\n)\s*\|\|.+?\|\|/i;

export function detectJiraWiki(input: string): boolean {
  return JIRA_WIKI_HINT_RE.test(input);
}

export function jiraWikiToMarkdown(input: string): string {
  let text = input.replace(/\r\n/g, '\n');

  // 1. Protect {code} and {noformat} blocks before inline transforms
  const codeBlocks: string[] = [];
  const stashCode = (lang: string, body: string): string => {
    const idx = codeBlocks.length;
    const cleanBody = body.replace(/^\n+|\n+$/g, '');
    codeBlocks.push(`\`\`\`${lang}\n${cleanBody}\n\`\`\``);
    return `\n\n@@JIRA_CODE_BLOCK_${idx}@@\n\n`;
  };

  text = text.replace(
    /\{code(?::([a-zA-Z0-9_-]+)(?:\|[^}]*)?)?\}([\s\S]*?)\{code\}/gi,
    (_m, lang: string | undefined, body: string) => stashCode((lang ?? '').toLowerCase(), body),
  );
  text = text.replace(/\{noformat\}([\s\S]*?)\{noformat\}/gi, (_m, body: string) =>
    stashCode('', body),
  );

  // 2. Panels & quotes
  text = text.replace(
    /\{panel(?::title=([^|}]+)[^}]*)?\}([\s\S]*?)\{panel\}/gi,
    (_m, title: string | undefined, body: string) => {
      const lines = body
        .trim()
        .split('\n')
        .map((l) => `> ${l}`);
      return title ? `\n> **${title.trim()}**\n${lines.join('\n')}\n` : `\n${lines.join('\n')}\n`;
    },
  );
  text = text.replace(/\{quote\}([\s\S]*?)\{quote\}/gi, (_m, body: string) =>
    body
      .trim()
      .split('\n')
      .map((l) => `> ${l}`)
      .join('\n'),
  );

  // 3. Unwrap {color:...}...{color}
  text = text.replace(/\{color(?::[^}]*)?\}([\s\S]*?)\{color\}/gi, '$1');

  // 4. Escaped/curly Jira inline tokens observed in Jira Server
  text = text.replace(/\{\{\{\}([^}\n]+)\{\}\}\}/g, '`$1`');
  text = text.replace(/\{\{([^}\n]+)\}\}/g, '`$1`');
  text = text.replace(/\{\*\}([^*\n]+?)\{\*\}/g, '**$1**');
  text = text.replace(/\{_\}([^_\n]+?)\{_\}/g, '*$1*');
  text = text.replace(/\{-\}([^-\n]+?)\{-\}/g, '~~$1~~');

  // 5. Jira attachments & links
  text = text.replace(
    /!([^|\n!]+?)(?:\|[^!\n]*)?!/g,
    (_m, file: string) => `*[Attachment: ${file.trim()}]*`,
  );
  text = text.replace(/\[([^\]|\n]+)\|([^\]\n]+)\]/g, (_m, label: string, url: string) => {
    const cleanUrl = url.trim();
    if (/^https?:\/\//i.test(cleanUrl)) {
      return `[${label.trim()}](${cleanUrl})`;
    }
    return label.trim();
  });
  text = text.replace(/\[(https?:\/\/[^\]\n]+)\]/g, '[$1]($1)');
  text = text.replace(/\[~([^\]\n]+)\]/g, '`@$1`');

  // 6. Line-by-line transforms: headings, nested lists, and Jira ||tables||
  const lines = text.split('\n');
  const out: string[] = [];
  let inJiraTableHeaderDone = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';

    const headingMatch = line.match(/^\s*h([1-6])\.\s*(.+)$/i);
    if (headingMatch) {
      inJiraTableHeaderDone = false;
      const level = Number(headingMatch[1]);
      let headingText = (headingMatch[2] ?? '').trim();
      if (headingText.startsWith('*') && headingText.endsWith('*') && headingText.length > 2) {
        headingText = headingText.slice(1, -1).trim();
      }
      out.push(`${'#'.repeat(level)} ${headingText}`);
      continue;
    }

    const bulletMatch = line.match(/^\s*(\*{1,4})\s+(.+)$/);
    if (bulletMatch) {
      inJiraTableHeaderDone = false;
      const depth = Math.max(0, (bulletMatch[1]?.length ?? 1) - 1);
      out.push(`${'  '.repeat(depth)}- ${bulletMatch[2]}`);
      continue;
    }

    const numMatch = line.match(/^\s*(#{1,4})\s+(.+)$/);
    if (
      numMatch &&
      !/^\s*#{1,6}\s/.test(line.replace(/^(\s*#{1,4})/, (m) => (m.length > 1 ? 'x' : '#')))
    ) {
      // Only treat multi-# or Jira numbered list (# item) if not already a Markdown heading
    }
    if (/^\s*#\s+/.test(line)) {
      // Ambiguous with Markdown h1; Jira Server almost always uses bulleted * or 1.
    } else if (/^\s*(#{2,4})\s+(.+)$/.test(line)) {
      // Keep Markdown headings intact unless inside a Jira list
    }

    const trimmed = line.trim();
    if (trimmed.startsWith('||') && trimmed.endsWith('||') && trimmed.length > 4) {
      const cells = trimmed
        .slice(2, -2)
        .split('||')
        .map((c) => c.trim());
      out.push(`| ${cells.join(' | ')} |`);
      out.push(`| ${cells.map(() => '---').join(' | ')} |`);
      inJiraTableHeaderDone = true;
      continue;
    }

    if (inJiraTableHeaderDone && trimmed.startsWith('|') && trimmed.endsWith('|')) {
      out.push(trimmed);
      continue;
    }

    inJiraTableHeaderDone = false;
    out.push(line);
  }

  let transformed = out.join('\n');

  // 7. Standalone Jira *bold* and boundary-safe _italic_ (avoiding snake_case)
  transformed = transformed.replace(/(^|[\s(>"])\*([^*\n]+?)\*(?=$|[\s.,;:!?)"'])/gm, '$1**$2**');
  transformed = transformed.replace(/(^|[\s(>"])_([^_\n]+?)_(?=$|[\s.,;:!?)"'])/gm, '$1*$2*');

  // 8. Restore protected code blocks
  transformed = transformed.replace(/@@JIRA_CODE_BLOCK_(\d+)@@/g, (_m, idxStr: string) => {
    return codeBlocks[Number(idxStr)] ?? '';
  });

  return transformed;
}

function renderInline(text: string, jiraBaseUrl?: string, keyPrefix = 'in'): ReactNode[] {
  const tokenRe =
    /(`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^)\s]+\)|\*\*[^*\n]+\*\*|~~[^~\n]+~~|\*[^*\n]+\*|https?:\/\/[^\s<>"')\]]+|\b[A-Z][A-Z0-9_]{1,9}-\d+\b)/g;

  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null = tokenRe.exec(text);
  let idx = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const k = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={k}
          className="rounded bg-[var(--vo-code-bg)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--vo-code-ink)]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (linkMatch) {
        nodes.push(
          <a
            key={k}
            href={linkMatch[2]}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-[var(--vo-brand)] underline decoration-[var(--vo-brand)]/40 underline-offset-2 hover:opacity-85"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={k} className="font-semibold text-[var(--vo-ink)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(
        <del key={k} className="text-[var(--vo-ink-muted)]">
          {token.slice(2, -2)}
        </del>,
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      nodes.push(
        <em key={k} className="italic text-[var(--vo-ink-secondary)]">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (/^https?:\/\//i.test(token)) {
      nodes.push(
        <a
          key={k}
          href={token}
          target="_blank"
          rel="noreferrer"
          className="break-all font-medium text-[var(--vo-brand)] underline decoration-[var(--vo-brand)]/40 underline-offset-2 hover:opacity-85"
        >
          {token}
        </a>,
      );
    } else if (/^[A-Z][A-Z0-9_]{1,9}-\d+$/.test(token) && jiraBaseUrl) {
      const base = jiraBaseUrl.replace(/\/+$/, '');
      nodes.push(
        <a
          key={k}
          href={`${base}/browse/${token}`}
          target="_blank"
          rel="noreferrer"
          className="rounded bg-[var(--vo-info-soft)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--vo-info)] hover:opacity-85"
        >
          {token}
        </a>,
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
    match = tokenRe.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export function MarkdownContent({
  content,
  format = 'auto',
  jiraBaseUrl,
  compact = false,
  className,
}: MarkdownContentProps) {
  const normalized =
    format === 'jira' || (format === 'auto' && detectJiraWiki(content))
      ? jiraWikiToMarkdown(content)
      : content.replace(/\r\n/g, '\n');

  const lines = normalized.split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;

  const textSize = compact ? 'text-xs' : 'text-[13px]';

  while (i < lines.length) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? '').trim().startsWith('```')) {
        codeLines.push(lines[i] ?? '');
        i += 1;
      }
      blocks.push(
        <div
          key={`code-${i}`}
          className="my-3 overflow-hidden rounded-xl border border-[var(--vo-border)] bg-[var(--vo-code-bg)]"
        >
          {lang ? (
            <div className="border-b border-[var(--vo-border)] bg-[var(--vo-control-bg)] px-3.5 py-1.5 font-mono text-[11px] font-medium text-[var(--vo-ink-muted)]">
              {lang}
            </div>
          ) : null}
          <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-[var(--vo-code-ink)]">
            {codeLines.join('\n')}
          </pre>
        </div>,
      );
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(?:---|\*\*\*|___)$/.test(trimmed)) {
      blocks.push(<div key={`hr-${i}`} className="my-5 h-px bg-[var(--vo-border)]" />);
      i += 1;
      continue;
    }

    // Heading (# .. ######)
    const hMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1]?.length ?? 1;
      const body = hMatch[2] ?? '';
      const headingCls =
        level === 1
          ? 'vo-display mt-4 mb-1.5 text-base font-semibold text-[var(--vo-ink)] first:mt-0'
          : level === 2
            ? 'vo-display mt-3.5 mb-1 text-sm font-semibold text-[var(--vo-ink)] first:mt-0'
            : 'mt-3 mb-1 text-xs font-semibold text-[var(--vo-ink-secondary)] first:mt-0';
      blocks.push(
        <h4 key={`h-${i}`} className={headingCls}>
          {renderInline(body, jiraBaseUrl, `h-${i}`)}
        </h4>,
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('>')) {
        quoteLines.push((lines[i] ?? '').trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className={cn(
            'my-3 rounded-xl border-l-2 border-[var(--vo-brand)] bg-[var(--vo-surface-inset)] px-4 py-2.5 text-[var(--vo-ink-secondary)]',
            textSize,
          )}
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx} className="leading-relaxed">
              {renderInline(ql, jiraBaseUrl, `bq-${i}-${idx}`)}
            </p>
          ))}
        </blockquote>,
      );
      continue;
    }

    // GFM Table
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      /^\|?\s*:?-{2,}:?\s*\|/.test((lines[i + 1] ?? '').trim())
    ) {
      const parseRow = (rowLine: string) =>
        rowLine
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(trimmed);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? '').trim().startsWith('|')) {
        rows.push(parseRow(lines[i] ?? ''));
        i += 1;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-3 overflow-x-auto rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface-inset)]"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[var(--vo-control-bg)] text-[var(--vo-ink)]">
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className="px-3.5 py-2.5 font-semibold">
                    {renderInline(h, jiraBaseUrl, `th-${i}-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-[var(--vo-surface)] text-[var(--vo-ink-secondary)]">
              {rows.map((r, ri) => (
                <tr key={ri} className="even:bg-[var(--vo-control-bg)]/40">
                  {headers.map((_h, ci) => (
                    <td key={ci} className="px-3.5 py-2.5 align-top">
                      {renderInline(r[ci] ?? '', jiraBaseUrl, `td-${i}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Lists (unordered -/*/+ or ordered 1.)
    if (/^\s*(?:[-*+]|\d+\.)\s+/.test(line)) {
      const items: Array<{ indent: number; ordered: boolean; text: string }> = [];
      while (i < lines.length && /^\s*(?:[-*+]|\d+\.)\s+/.test(lines[i] ?? '')) {
        const cur = lines[i] ?? '';
        const m = cur.match(/^(\s*)([-*+]|\d+\.)\s+(.+)$/);
        if (m) {
          items.push({
            indent: Math.min(3, Math.floor((m[1]?.length ?? 0) / 2)),
            ordered: /^\d+\./.test(m[2] ?? ''),
            text: m[3] ?? '',
          });
        }
        i += 1;
      }
      blocks.push(
        <ul
          key={`list-${i}`}
          className={cn('my-2 space-y-1 text-[var(--vo-ink-secondary)]', textSize)}
        >
          {items.map((item, idx) => (
            <li
              key={idx}
              style={{ marginLeft: `${item.indent * 16}px` }}
              className="flex items-start gap-2 leading-[1.65]"
            >
              <span className="mt-0.5 shrink-0 font-mono text-[11px] text-[var(--vo-ink-faint)]">
                {item.ordered ? `${idx + 1}.` : '•'}
              </span>
              <span className="min-w-0 flex-1">
                {renderInline(item.text, jiraBaseUrl, `li-${i}-${idx}`)}
              </span>
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Paragraph (coalesce contiguous plain lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i] ?? '';
      const curTrimmed = cur.trim();
      if (
        !curTrimmed ||
        curTrimmed.startsWith('```') ||
        curTrimmed.startsWith('>') ||
        /^(?:#{1,6}\s+|(?:---|\*\*\*|___)$)/.test(curTrimmed) ||
        /^\s*(?:[-*+]|\d+\.)\s+/.test(cur) ||
        (curTrimmed.startsWith('|') &&
          i + 1 < lines.length &&
          /^\|?\s*:?-{2,}:?\s*\|/.test((lines[i + 1] ?? '').trim()))
      ) {
        break;
      }
      paraLines.push(curTrimmed);
      i += 1;
    }

    if (paraLines.length > 0) {
      blocks.push(
        <p
          key={`p-${i}`}
          className={cn('my-1.5 leading-[1.65] text-[var(--vo-ink-secondary)]', textSize)}
        >
          {renderInline(paraLines.join(' '), jiraBaseUrl, `p-${i}`)}
        </p>,
      );
    } else {
      i += 1;
    }
  }

  return <div className={cn('vo-markdown space-y-0.5 break-words', className)}>{blocks}</div>;
}
