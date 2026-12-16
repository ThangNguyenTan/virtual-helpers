import type { ReactNode } from 'react';
import { cn } from './cn.js';

export interface PillBarItem {
  id: string;
  label: string;
  dot?: boolean;
}

export interface PillBarProps {
  items: PillBarItem[];
  activeId: string;
  onChange: (id: string) => void;
  trailingAction?: ReactNode;
  className?: string;
}

export function PillBar({
  items,
  activeId,
  onChange,
  trailingAction,
  className,
}: PillBarProps) {
  return (
    <nav
      aria-label="Primary sections"
      className={cn(
        'inline-flex items-center gap-0.5 rounded-xl bg-[#EAE8E3] p-1 transition-shadow duration-150',
        className,
      )}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={cn(
              'relative inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm transition-all duration-150',
              isActive
                ? 'vo-shadow-pill bg-white font-semibold text-[#191919]'
                : 'font-medium text-[#615D59] hover:bg-white/50 hover:text-[#191919]',
            )}
          >
            <span>{item.label}</span>
            {item.dot ? (
              <span className="h-2 w-2 rounded-full bg-[#0075DE]" />
            ) : null}
          </button>
        );
      })}
      {trailingAction ? (
        <div className="ml-1 flex items-center pl-0.5">{trailingAction}</div>
      ) : null}
    </nav>
  );
}
