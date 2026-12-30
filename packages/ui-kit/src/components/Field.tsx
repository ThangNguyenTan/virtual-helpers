import { Eye, EyeOff } from 'lucide-react';
import {
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  useId,
  useState,
} from 'react';
import { cn } from './cn.js';

const INPUT_BASE_CLASS =
  'w-full rounded-md bg-[var(--vo-surface-inset)] border border-[var(--vo-border-input)] px-3.5 py-2 text-sm text-[var(--vo-ink)] placeholder-[var(--vo-ink-faint)] transition-colors duration-150 hover:border-[#7382e2] focus:border-[#4156f6] focus:outline-none focus:ring-2 focus:ring-[#4156f6]/35';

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
  id,
  ...rest
}: TextFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <div className="space-y-1.5">
      {label ? (
        <label
          htmlFor={fieldId}
          className="block text-xs font-medium text-[var(--vo-ink-secondary)]"
        >
          {label}
        </label>
      ) : null}
      <div className="relative">
        {leftIcon ? (
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--vo-ink-faint)]">
            {leftIcon}
          </span>
        ) : null}
        <input
          id={fieldId}
          className={cn(
            INPUT_BASE_CLASS,
            leftIcon ? 'pl-9' : undefined,
            monospace ? 'font-mono text-xs' : undefined,
            error ? 'ring-2 ring-[var(--vo-danger)]/50' : undefined,
            className,
          )}
          {...rest}
        />
      </div>
      {error ? (
        <p className="text-xs text-[var(--vo-danger)]">{error}</p>
      ) : hint ? (
        <p className="text-xs text-[var(--vo-ink-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  options: Array<{ value: string; label: string }>;
}

export function SelectField({ label, hint, options, className, id, ...rest }: SelectFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <div className="space-y-1.5">
      {label ? (
        <label
          htmlFor={fieldId}
          className="block text-xs font-medium text-[var(--vo-ink-secondary)]"
        >
          {label}
        </label>
      ) : null}
      <select
        id={fieldId}
        className={cn(INPUT_BASE_CLASS, 'font-mono text-xs', className)}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {hint ? <p className="text-xs text-[var(--vo-ink-muted)]">{hint}</p> : null}
    </div>
  );
}

export interface SecretFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  hint?: string;
  rightAction?: ReactNode;
}

export function SecretField({
  label,
  hint,
  rightAction,
  className,
  id,
  ...rest
}: SecretFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const [revealed, setRevealed] = useState(false);

  return (
    <div className="space-y-1.5">
      {label ? (
        <label
          htmlFor={fieldId}
          className="block text-xs font-medium text-[var(--vo-ink-secondary)]"
        >
          {label}
        </label>
      ) : null}
      <div className="flex items-center gap-2">
        <input
          id={fieldId}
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
          className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--vo-border)] bg-[var(--vo-control-bg)] text-[var(--vo-ink-secondary)] transition-colors hover:bg-[var(--vo-control-hover)] hover:text-[var(--vo-ink)]"
        >
          {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
        {rightAction}
      </div>
      {hint ? <p className="text-xs text-[var(--vo-ink-muted)]">{hint}</p> : null}
    </div>
  );
}
