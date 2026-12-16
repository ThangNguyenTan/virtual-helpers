import type { ReactNode } from 'react';
import { cn } from './cn.js';

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  rightSlot?: ReactNode;
  className?: string;
}

export function SectionHeader({
  title,
  subtitle,
  rightSlot,
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-end justify-between gap-3',
        className,
      )}
    >
      <div>
        <h2 className="vo-display text-lg font-semibold text-[#222222]">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-0.5 text-sm text-[#6A6A6A]">{subtitle}</p>
        ) : null}
      </div>
      {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
    </div>
  );
}
