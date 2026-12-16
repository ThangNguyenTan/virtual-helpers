import type { ReactNode } from 'react';
import { cn } from './cn.js';

export interface CategoryTabItem {
  id: string;
  label: string;
  icon?: ReactNode;
  count?: number;
}

export interface CategoryTabsProps {
  items: CategoryTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}

export function CategoryTabs({
  items,
  activeId,
  onChange,
  className,
}: CategoryTabsProps) {
  return (
    <div
      role="tablist"
      className={cn(
        'flex items-center gap-1.5 overflow-x-auto pb-1',
        className,
      )}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={cn(
              'group inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs transition-colors duration-150',
              isActive
                ? 'bg-[#EFEDE8] font-semibold text-[#191919]'
                : 'font-medium text-[#615D59] hover:bg-black/5 hover:text-[#191919]',
            )}
          >
            {item.icon ? (
              <span
                className={cn(
                  'transition-transform duration-150 group-hover:scale-105',
                  isActive ? 'text-[#0075DE]' : 'text-[#717171] group-hover:text-[#191919]',
                )}
              >
                {item.icon}
              </span>
            ) : null}
            <span>{item.label}</span>
            {item.count !== undefined ? (
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                  isActive
                    ? 'bg-[#0075DE] text-white'
                    : 'bg-black/[0.06] text-[#615D59]',
                )}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
