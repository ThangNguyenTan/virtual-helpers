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
  neutral: 'bg-[#F2F2F2] text-[#222222]',
  brand: 'bg-[#FFF1F3] text-[#C81E4A]',
  success: 'bg-[#ECFDF5] text-[#006B04]',
  warning: 'bg-[#FFFBEB] text-[#92400E]',
  danger: 'bg-[#FFF1F2] text-[#C13515]',
  info: 'bg-[#EFF6FF] text-[#0055B3]',
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[#717171]',
  brand: 'bg-[#FF385C]',
  success: 'bg-[#008A05]',
  warning: 'bg-[#D97706]',
  danger: 'bg-[#C13515]',
  info: 'bg-[#0066CC]',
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
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-wide',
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
