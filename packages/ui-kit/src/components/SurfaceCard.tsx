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
  flat: 'bg-[var(--vo-surface)] border border-[var(--vo-border)]',
  subtle: 'bg-[var(--vo-surface)] vo-shadow-card border border-[var(--vo-border)]',
  floating: 'bg-[var(--vo-surface)] vo-shadow-float border border-[var(--vo-border-strong)]',
  tinted: 'bg-[var(--vo-surface-muted)] border border-[var(--vo-border)]',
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
        selected ? 'vo-deck-row-active' : ELEVATION_CLASSES[elevation],
        PADDING_CLASSES[padding],
        interactive &&
          (selected ? 'cursor-pointer' : 'cursor-pointer hover:bg-[var(--vo-surface-hover)]'),
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
