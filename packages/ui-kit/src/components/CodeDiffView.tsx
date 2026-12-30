export interface CodeDiffViewProps {
  content: string;
  maxHeightClass?: string;
}

export function CodeDiffView({ content, maxHeightClass = 'max-h-72' }: CodeDiffViewProps) {
  const lines = content.split('\n');

  return (
    <div
      className={`overflow-auto rounded-xl border border-[var(--vo-border)] bg-[var(--vo-code-bg)] py-2 font-mono text-xs leading-relaxed ${maxHeightClass}`}
    >
      {lines.map((line, index) => {
        let rowClass = 'text-[var(--vo-code-ink)]';
        if (line.startsWith('+') && !line.startsWith('+++')) {
          rowClass = 'bg-[var(--vo-diff-add-bg)] text-[var(--vo-diff-add-ink)]';
        } else if (line.startsWith('-') && !line.startsWith('---')) {
          rowClass = 'bg-[var(--vo-diff-del-bg)] text-[var(--vo-diff-del-ink)]';
        } else if (line.startsWith('@@')) {
          rowClass = 'bg-[var(--vo-diff-hunk-bg)] text-[var(--vo-diff-hunk-ink)]';
        } else if (line.startsWith('diff ')) {
          rowClass = 'font-semibold text-[var(--vo-ink)] bg-[var(--vo-diff-meta-bg)]';
        }

        return (
          <div
            key={`${index}-${line.slice(0, 16)}`}
            className={`flex gap-3 px-3 py-0.5 ${rowClass}`}
          >
            <span className="w-7 shrink-0 select-none text-right text-[11px] text-[var(--vo-ink-faint)]">
              {index + 1}
            </span>
            <span className="whitespace-pre-wrap break-all">{line || ' '}</span>
          </div>
        );
      })}
    </div>
  );
}
