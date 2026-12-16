export interface CodeDiffViewProps {
  content: string;
  maxHeightClass?: string;
}

export function CodeDiffView({
  content,
  maxHeightClass = 'max-h-72',
}: CodeDiffViewProps) {
  const lines = content.split('\n');

  return (
    <div
      className={`overflow-auto rounded-xl bg-[#F4F3EF] py-2 font-mono text-xs leading-relaxed ${maxHeightClass}`}
    >
      {lines.map((line, index) => {
        let rowClass = 'text-[#222222]';
        if (line.startsWith('+') && !line.startsWith('+++')) {
          rowClass = 'bg-[#ECFDF5] text-[#065F46]';
        } else if (line.startsWith('-') && !line.startsWith('---')) {
          rowClass = 'bg-[#FFF1F2] text-[#9F1239]';
        } else if (line.startsWith('@@')) {
          rowClass = 'bg-[#EFF6FF] text-[#1D4ED8]';
        } else if (line.startsWith('diff ')) {
          rowClass = 'font-semibold text-[#222222] bg-[#F2F2F2]';
        }

        return (
          <div
            key={`${index}-${line.slice(0, 16)}`}
            className={`flex gap-3 px-3 py-0.5 ${rowClass}`}
          >
            <span className="w-7 shrink-0 select-none text-right text-[11px] text-[#717171]">
              {index + 1}
            </span>
            <span className="whitespace-pre-wrap break-all">
              {line || ' '}
            </span>
          </div>
        );
      })}
    </div>
  );
}
