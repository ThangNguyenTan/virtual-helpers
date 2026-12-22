import { Eye, EyeOff } from 'lucide-react';
import {
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  useState,
} from 'react';
import { cn } from './cn.js';

const INPUT_BASE_CLASS =
  'w-full rounded-md bg-[var(--vo-surface-inset,#0b1b32)] border border-[var(--vo-border-input,#3c5e90)] px-3.5 py-2 text-sm text-[var(--vo-ink,#f9fafb)] placeholder-[var(--vo-ink-faint,#789dd3)] transition-colors duration-150 hover:border-[#7382e2] focus:border-[#4156f6] focus:outline-none focus:ring-2 focus:ring-[#4156f6]/35';

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftIcon?: ReactNode;
  monospace?: boolean;
}

export function TextField({
  label,
  hint,
  error,
  leftIcon,
  monospace = false,
  className,
  ...rest
}: TextFieldProps) {
  return (
    <div className="space-y-1.5">
      {label ? (
        <label className="block text-xs font-medium text-[#525252]">
          {label}
        </label>
      ) : null}
      <div className="relative">
        {leftIcon ? (
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#717171]">
            {leftIcon}
          </span>
        ) : null}
        <input
          className={cn(
            INPUT_BASE_CLASS,
            leftIcon ? 'pl-9' : undefined,
            monospace ? 'font-mono text-xs' : undefined,
            error ? 'ring-2 ring-[#C13515]/50' : undefined,
            className,
          )}
          {...rest}
        />
      </div>
      {error ? (
        <p className="text-xs text-[#C13515]">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[#6A6A6A]">{hint}</p>
      ) : null}
    </div>
  );
}

export interface SelectFieldProps
  extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  options: Array<{ value: string; label: string }>;
}

export function SelectField({
  label,
  hint,
  options,
  className,
  ...rest
}: SelectFieldProps) {
  return (
    <div className="space-y-1.5">
      {label ? (
        <label className="block text-xs font-medium text-[#525252]">
          {label}
        </label>
      ) : null}
      <select
        className={cn(INPUT_BASE_CLASS, 'font-mono text-xs', className)}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {hint ? <p className="text-xs text-[#6A6A6A]">{hint}</p> : null}
    </div>
  );
}

export interface SecretFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  hint?: string;
  rightAction?: ReactNode;
}

export function SecretField({
  label,
  hint,
  rightAction,
  className,
  ...rest
}: SecretFieldProps) {
  const [revealed, setRevealed] = useState(false);

  return (
    <div className="space-y-1.5">
      {label ? (
        <label className="block text-xs font-medium text-[#525252]">
          {label}
        </label>
      ) : null}
      <div className="flex items-center gap-2">
        <input
          type={revealed ? 'text' : 'password'}
          autoComplete="off"
          spellCheck={false}
          className={cn(INPUT_BASE_CLASS, 'font-mono text-xs', className)}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setRevealed((prev) => !prev)}
          title={revealed ? 'Hide secret' : 'Reveal secret'}
          className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#EFEDE8] text-[#191919] transition-colors hover:bg-[#E5E2DC]"
        >
          {revealed ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
        {rightAction}
      </div>
      {hint ? <p className="text-xs text-[#6A6A6A]">{hint}</p> : null}
    </div>
  );
}
