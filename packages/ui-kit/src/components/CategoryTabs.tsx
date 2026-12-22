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
              'group inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold tracking-wide uppercase transition-colors duration-150',
              isActive
                ? 'vo-hud-active'
                : 'text-[#a9bddb] hover:bg-white/10 hover:text-[#f9fafb]',
            )}
          >
            {item.icon ? (
              <span
                className={cn(
                  'transition-transform duration-150 group-hover:scale-105',
                  isActive ? 'text-[#56eaff]' : 'text-[#789dd3] group-hover:text-[#f9fafb]',
                )}
              >
                {item.icon}
              </span>
            ) : null}
            <span>{item.label}</span>
            {item.count !== undefined ? (
              <span
                className={cn(
                  'rounded-sm px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                  isActive
                    ? 'bg-[#56eaff] text-[#1b2a41]'
                    : 'bg-white/10 text-[#d4deed]',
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
