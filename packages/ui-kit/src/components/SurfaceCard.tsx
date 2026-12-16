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
  flat: 'bg-white',
  subtle: 'bg-white vo-shadow-card',
  floating: 'bg-white vo-shadow-float',
  tinted: 'bg-[#F5F4F0]',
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
        'rounded-2xl transition-all duration-150',
        selected
          ? 'bg-[#0075DE]/10 vo-shadow-card'
          : ELEVATION_CLASSES[elevation],
        PADDING_CLASSES[padding],
        interactive &&
          (selected
            ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(0,0,0,0.06)]'
            : 'cursor-pointer hover:-translate-y-0.5 hover:bg-[#FAFAFA] hover:shadow-[0_6px_20px_rgba(0,0,0,0.06)]'),
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
