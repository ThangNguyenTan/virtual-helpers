import {
  AlertTriangle,
  CheckCircle2,
  Info,
  XCircle,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from './cn.js';

export type BannerTone = 'info' | 'success' | 'warning' | 'danger';

export interface StatusBannerProps {
  tone?: BannerTone;
  children: ReactNode;
  className?: string;
}

const TONE_STYLES: Record<BannerTone, string> = {
  info: 'bg-[#EFF6FF] text-[#1E40AF]',
  success: 'bg-[#ECFDF5] text-[#065F46]',
  warning: 'bg-[#FFFBEB] text-[#92400E]',
  danger: 'bg-[#FFF1F2] text-[#9F1239]',
};

const TONE_ICONS: Record<BannerTone, ReactNode> = {
  info: <Info className="h-4 w-4 shrink-0" />,
  success: <CheckCircle2 className="h-4 w-4 shrink-0" />,
  warning: <AlertTriangle className="h-4 w-4 shrink-0" />,
  danger: <XCircle className="h-4 w-4 shrink-0" />,
};

export function StatusBanner({
  tone = 'info',
  children,
  className,
}: StatusBannerProps) {
  return (
    <div
      className={cn(
        'flex items-start gap-2.5 rounded-xl px-4 py-3 text-xs leading-relaxed',
        TONE_STYLES[tone],
        className,
      )}
    >
      <span className="mt-0.5">{TONE_ICONS[tone]}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
