import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from './cn.js';

export type BannerTone = 'info' | 'success' | 'warning' | 'danger';

export interface StatusBannerProps {
  tone?: BannerTone;
  children: ReactNode;
  className?: string;
}

const TONE_STYLES: Record<BannerTone, string> = {
  info: 'bg-[var(--vo-info-soft)] border border-[var(--vo-info)] text-[var(--vo-ink)]',
  success: 'bg-[var(--vo-success-soft)] border border-[var(--vo-success)] text-[var(--vo-success)]',
  warning: 'bg-[var(--vo-warning-soft)] border border-[var(--vo-warning)] text-[var(--vo-warning)]',
  danger: 'bg-[var(--vo-danger-soft)] border border-[var(--vo-danger)] text-[var(--vo-danger)]',
};

const TONE_ICONS: Record<BannerTone, ReactNode> = {
  info: <Info className="h-4 w-4 shrink-0" />,
  success: <CheckCircle2 className="h-4 w-4 shrink-0" />,
  warning: <AlertTriangle className="h-4 w-4 shrink-0" />,
  danger: <XCircle className="h-4 w-4 shrink-0" />,
};

export function StatusBanner({ tone = 'info', children, className }: StatusBannerProps) {
  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-lg px-3.5 py-2.5 text-sm leading-snug',
        TONE_STYLES[tone],
        className,
      )}
    >
      <span className="mt-0.5">{TONE_ICONS[tone]}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
