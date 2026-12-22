import type { ReactNode } from 'react';
import { cn } from './cn.js';

export type BadgeTone =
  | 'neutral'
  | 'brand'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

export interface BadgeProps {
  tone?: BadgeTone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[#36383f] text-[#d4deed]',
  brand: 'bg-[#4156f6] text-[#f9fafb]',
  success: 'bg-[#67e97b] text-[#1b2a41]',
  warning: 'bg-[#e9c84e] text-[#1b2a41]',
  danger: 'bg-[#813232] text-[#ffc1b3]',
  info: 'bg-[#2a4265] text-[#56eaff]',
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[#aeb2bc]',
  brand: 'bg-[#56eaff]',
  success: 'bg-[#1b2a41]',
  warning: 'bg-[#1b2a41]',
  danger: 'bg-[#ea6e53]',
  info: 'bg-[#56eaff]',
};

export function Badge({
  tone = 'neutral',
  dot = false,
  children,
  className,
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {dot ? (
        <span className={cn('h-1.5 w-1.5 rounded-full', DOT_CLASSES[tone])} />
      ) : null}
      {children}
    </span>
  );
}
