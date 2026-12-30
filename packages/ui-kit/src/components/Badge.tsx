import type { ReactNode } from 'react';
import { cn } from './cn.js';

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps {
  tone?: BadgeTone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--vo-control-bg)] text-[var(--vo-ink-secondary)]',
  brand: 'bg-[#4156f6] text-[#f9fafb]',
  success: 'bg-[var(--vo-success-soft)] text-[var(--vo-success)]',
  warning: 'bg-[var(--vo-warning-soft)] text-[var(--vo-warning)]',
  danger: 'bg-[var(--vo-danger-soft)] text-[var(--vo-danger)]',
  info: 'bg-[var(--vo-info-soft)] text-[var(--vo-info)]',
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--vo-ink-muted)]',
  brand: 'bg-[#56eaff]',
  success: 'bg-[var(--vo-success)]',
  warning: 'bg-[var(--vo-warning)]',
  danger: 'bg-[var(--vo-danger)]',
  info: 'bg-[var(--vo-info)]',
};

export function Badge({ tone = 'neutral', dot = false, children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {dot ? <span className={cn('h-1.5 w-1.5 rounded-full', DOT_CLASSES[tone])} /> : null}
      {children}
    </span>
  );
}
