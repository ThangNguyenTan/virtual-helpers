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
        'vo-hud-glass inline-flex items-center overflow-hidden rounded-lg p-1',
        className,
      )}
    >
      {items.map((item, idx) => {
        const isActive = item.id === activeId;
        const isFirst = idx === 0;
        const isLast = idx === items.length - 1;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={cn(
              'relative inline-flex h-8 cursor-pointer items-center gap-1.5 px-3.5 text-xs font-semibold tracking-wider uppercase transition-colors duration-150',
              isFirst && 'rounded-s-[6px]',
              isLast && 'rounded-e-[6px]',
              !isFirst && !isLast && 'rounded-none',
              isActive
                ? 'vo-hud-active'
                : 'text-[#a9bddb] hover:bg-white/10 hover:text-[#f9fafb]',
            )}
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' && item.count > 0 ? (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none font-bold tabular-nums',
                  item.badgeTone === 'warning'
                    ? 'bg-[#e9c84e] text-[#1b2a41]'
                    : item.badgeTone === 'danger'
                      ? 'bg-[#ea6e53] text-[#1b2a41]'
                      : isActive
                        ? 'bg-[#56eaff] text-[#1b2a41]'
                        : 'bg-[#4156f6]/35 text-[#f9fafb]',
                )}
              >
                {item.count > 99 ? '99+' : item.count}
              </span>
            ) : item.dot ? (
              <span className="h-1.5 w-1.5 rounded-full bg-[#56eaff]" />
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
