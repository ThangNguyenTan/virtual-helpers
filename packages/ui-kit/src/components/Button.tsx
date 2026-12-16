import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from './cn.js';

export type ButtonVariant =
  | 'brand'
  | 'primary'
  | 'secondary'
  | 'subtle'
  | 'ghost'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  pill?: boolean;
  fullWidth?: boolean;
  loading?: boolean;
  leftIcon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  brand:
    'bg-[#0075DE] text-white shadow-xs hover:bg-[#005BAB] focus-visible:ring-[#0075DE]/40',
  primary:
    'bg-[#0075DE] text-white hover:bg-[#005BAB] focus-visible:ring-[#0075DE]/40',
  secondary:
    'bg-[#EAE8E3] text-[#191919] hover:bg-[#DFDDD7] focus-visible:ring-[#0075DE]/35',
  subtle:
    'bg-[#EFEDE8] text-[#191919] hover:bg-[#E5E2DC] focus-visible:ring-[#0075DE]/35',
  ghost:
    'bg-transparent text-[#31302E] hover:bg-black/5 focus-visible:ring-[#0075DE]/35',
  danger:
    'bg-[#C13515] text-white hover:bg-[#A32B10] focus-visible:ring-[#C13515]/30',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3.5 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-[15px] gap-2',
};

export function Button({
  variant = 'subtle',
  size = 'md',
  pill = false,
  fullWidth = false,
  loading = false,
  leftIcon,
  className,
  disabled,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center font-semibold transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100',
        pill ? 'rounded-full' : 'rounded-lg',
        fullWidth && 'w-full',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : leftIcon ? (
        <span className="inline-flex shrink-0 items-center">{leftIcon}</span>
      ) : null}
      {children}
    </button>
  );
}
