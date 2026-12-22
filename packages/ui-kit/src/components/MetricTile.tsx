import type { ReactNode } from 'react';
import { SurfaceCard } from './SurfaceCard.js';

export interface MetricTileProps {
  label: string;
  value: string;
  subtitle?: string;
  icon?: ReactNode;
  highlight?: boolean;
}

export function MetricTile({
  label,
  value,
  subtitle,
  highlight = false,
}: MetricTileProps) {
  return (
    <SurfaceCard elevation="subtle" padding="md">
      <p className="text-xs font-semibold tracking-wide text-[#a9bddb] uppercase">{label}</p>
      <p
        className={`vo-display mt-2 text-[32px] font-bold leading-none tabular-nums ${
          highlight ? 'text-[#56eaff]' : 'text-[#f9fafb]'
        }`}
      >
        {value}
      </p>
      {subtitle ? (
        <p className="mt-2 truncate text-xs text-[#d4deed]">{subtitle}</p>
      ) : null}
    </SurfaceCard>
  );
}
