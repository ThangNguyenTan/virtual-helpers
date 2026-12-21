import type { ReactNode } from 'react';
import { cn } from './cn.js';

export interface PillBarItem {
  id: string;
  label: string;
  dot?: boolean;
  count?: number;
  badgeTone?: 'brand' | 'warning' | 'danger';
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
            {typeof item.count === 'number' && item.count > 0 ? (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.2 font-mono text-[10px] font-semibold tabular-nums',
                  item.badgeTone === 'warning'
                    ? 'bg-[#FFFBEB] text-[#92400E]'
                    : item.badgeTone === 'danger'
                      ? 'bg-[#FFF1F2] text-[#C13515]'
                      : 'bg-[#EFF6FF] text-[#2563EB]',
                )}
              >
                {item.count > 99 ? '99+' : item.count}
              </span>
            ) : item.dot ? (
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
