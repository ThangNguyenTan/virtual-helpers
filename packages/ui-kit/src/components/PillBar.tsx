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
        'inline-flex items-center gap-1',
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
              'relative inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors duration-150',
              isActive
                ? 'vo-shadow-pill bg-[#F4F4F5] text-[#171717]'
                : 'text-[#737373] hover:bg-black/[0.04] hover:text-[#171717]',
            )}
          >
            <span>{item.label}</span>
            {item.dot ? (
              <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
            ) : null}
          </button>
        );
      })}
      {trailingAction ? (
        <div className="ml-1 flex items-center pl-1">{trailingAction}</div>
      ) : null}
    </nav>
  );
}
