import type { ReactNode } from 'react';
import { SurfaceCard } from './SurfaceCard.js';
import { cn } from './cn.js';

export interface MetricTileProps {
  label: string;
  value: string;
  subtitle?: string;
  icon: ReactNode;
  highlight?: boolean;
}

export function MetricTile({
  label,
  value,
  subtitle,
  icon,
  highlight = false,
}: MetricTileProps) {
  return (
    <SurfaceCard elevation="subtle" padding="md" className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#6A6A6A]">{label}</p>
        <p className="vo-display mt-1.5 text-[26px] font-bold leading-none text-[#222222] tabular-nums">
          {value}
        </p>
        {subtitle ? (
          <p className="mt-2 truncate text-xs text-[#717171]">{subtitle}</p>
        ) : null}
      </div>

      <div
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
          highlight
            ? 'bg-[#FFF1F3] text-[#FF385C]'
            : 'bg-[#F7F7F7] text-[#222222]',
        )}
      >
        {icon}
      </div>
    </SurfaceCard>
  );
}
