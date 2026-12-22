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
    'bg-[#4156f6] text-[#f9fafb] hover:bg-[#6172f5] focus-visible:ring-[#56eaff]/60',
  primary:
    'bg-[#4156f6] text-[#f9fafb] hover:bg-[#6172f5] focus-visible:ring-[#56eaff]/60',
  secondary:
    'bg-[#1b2a41] text-[#f9fafb] border border-[#3c5e90] hover:bg-[#2a4265] focus-visible:ring-white/60',
  subtle:
    'vo-control text-[#f9fafb] hover:bg-white/14 focus-visible:ring-white/60',
  ghost:
    'bg-transparent text-[#a9bddb] hover:bg-white/10 hover:text-[#f9fafb] focus-visible:ring-white/60',
  danger:
    'bg-[#ea6e53] text-[#1b2a41] hover:bg-[#e65c5c] focus-visible:ring-[#ffc1b3]/60',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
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
        'inline-flex cursor-pointer items-center justify-center font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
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
