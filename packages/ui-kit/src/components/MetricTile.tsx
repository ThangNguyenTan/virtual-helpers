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
      <p className="text-xs font-normal text-[#737373]">{label}</p>
      <p
        className={`mt-2 text-[28px] font-medium leading-none tabular-nums ${
          highlight ? 'text-[#2563EB]' : 'text-[#171717]'
        }`}
      >
        {value}
      </p>
      {subtitle ? (
        <p className="mt-2 truncate text-xs text-[#525252]">{subtitle}</p>
      ) : null}
    </SurfaceCard>
  );
}
