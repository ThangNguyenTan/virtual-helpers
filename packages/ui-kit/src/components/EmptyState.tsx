import type { ReactNode } from 'react';

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--vo-border)] bg-[var(--vo-surface-inset)] px-6 py-10 text-center">
      <div className="vo-shadow-pill flex h-12 w-12 items-center justify-center rounded-full bg-[var(--vo-surface)] text-[var(--vo-ink-muted)]">
        {icon}
      </div>
      <h3 className="vo-display mt-3.5 text-sm font-semibold text-[var(--vo-ink)]">{title}</h3>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-[var(--vo-ink-muted)]">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
