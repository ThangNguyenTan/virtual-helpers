import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { type ToastTone, useHqStore } from '../store/hqStore.js';

const TONE_STYLE: Record<ToastTone, { icon: typeof Info; cls: string }> = {
  success: { icon: CheckCircle2, cls: 'text-[var(--vo-success)]' },
  warning: { icon: AlertCircle, cls: 'text-[var(--vo-warning)]' },
  danger: { icon: AlertCircle, cls: 'text-[var(--vo-danger)]' },
  info: { icon: Info, cls: 'text-[var(--vo-brand)]' },
};

export function ToastStack() {
  const toasts = useHqStore((s) => s.toasts);
  const dismissToast = useHqStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-5 bottom-5 z-50 flex flex-col gap-2"
    >
      {toasts.map((t) => {
        const { icon: Icon, cls } = TONE_STYLE[t.tone];
        return (
          <div
            key={t.id}
            className="vo-shadow-float pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-xl border border-[var(--vo-border)] bg-[var(--vo-surface)] px-3.5 py-2.5 text-xs font-medium text-[var(--vo-ink)]"
          >
            <Icon className={`h-4 w-4 shrink-0 ${cls}`} />
            <span className="flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-[var(--vo-ink-muted)] hover:bg-[var(--vo-control-hover)] hover:text-[var(--vo-ink)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
