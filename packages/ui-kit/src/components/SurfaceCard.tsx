import type { HTMLAttributes } from 'react';
import { cn } from './cn.js';

export type CardElevation = 'flat' | 'subtle' | 'floating' | 'tinted';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface SurfaceCardProps extends HTMLAttributes<HTMLDivElement> {
  elevation?: CardElevation;
  padding?: CardPadding;
  interactive?: boolean;
  selected?: boolean;
}

const ELEVATION_CLASSES: Record<CardElevation, string> = {
  flat: 'bg-white border border-white/10',
  subtle: 'bg-white vo-shadow-card border border-white/12',
  floating: 'bg-white vo-shadow-float border border-white/15',
  tinted: 'bg-[#F4F4F5] border border-white/10',
};

const PADDING_CLASSES: Record<CardPadding, string> = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function SurfaceCard({
  elevation = 'flat',
  padding = 'md',
  interactive = false,
  selected = false,
  className,
  children,
  ...rest
}: SurfaceCardProps) {
  return (
    <div
      className={cn(
        'rounded-lg transition-colors duration-150',
        selected
          ? 'vo-deck-row-active'
          : ELEVATION_CLASSES[elevation],
        PADDING_CLASSES[padding],
        interactive &&
          (selected
            ? 'cursor-pointer'
            : 'cursor-pointer hover:bg-[#2a4265]/40'),
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
