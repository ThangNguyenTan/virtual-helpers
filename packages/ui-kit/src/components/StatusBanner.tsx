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
  info: 'bg-[#1b2a41] border border-[#4156f6] text-[#d2d7f9]',
  success: 'bg-[#308d40] border border-[#67e97b] text-[#92eda0]',
  warning: 'bg-[#754a1f] border border-[#e9c84e] text-[#fae7a3]',
  danger: 'bg-[#813232] border border-[#ea6e53] text-[#ffc1b3]',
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
