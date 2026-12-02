'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUiStore, type ToastItem } from '@/stores/ui.store';

const VARIANT_STYLES: Record<NonNullable<ToastItem['variant']>, string> = {
  default: 'border-border bg-popover text-popover-foreground',
  success: 'border-[var(--status-success)]/30 bg-[var(--status-success-bg)] text-foreground',
  warning: 'border-[var(--status-warning)]/30 bg-[var(--status-warning-bg)] text-foreground',
  error: 'border-[var(--status-error)]/30 bg-[var(--status-error-bg)] text-foreground',
};

function ToastIcon({ variant = 'default' }: { variant?: ToastItem['variant'] }) {
  switch (variant) {
    case 'success':
      return (
        <CheckCircle2
          className="h-4 w-4 shrink-0 text-[var(--status-success)]"
          aria-hidden="true"
        />
      );
    case 'warning':
      return (
        <TriangleAlert
          className="h-4 w-4 shrink-0 text-[var(--status-warning)]"
          aria-hidden="true"
        />
      );
    case 'error':
      return (
        <AlertCircle className="h-4 w-4 shrink-0 text-[var(--status-error)]" aria-hidden="true" />
      );
    default:
      return <Info className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />;
  }
}

function ToastCard({ item, onDismiss }: { item: ToastItem; onDismiss: (id: string) => void }) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const duration = item.durationMs ?? 5000;
    if (paused || duration <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      onDismiss(item.id);
    }, duration);

    return () => window.clearTimeout(timer);
  }, [item.durationMs, item.id, onDismiss, paused]);

  return (
    <div
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className={cn(
        'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border p-4 shadow-[var(--shadow-md)] transition-all duration-150',
        VARIANT_STYLES[item.variant ?? 'default'],
      )}
    >
      <div className="mt-0.5">
        <ToastIcon variant={item.variant} />
      </div>
      <div className="flex-1 space-y-1 text-sm">
        <p className="font-medium leading-snug">{item.title}</p>
        {item.description ? (
          <p className="text-xs text-muted-foreground leading-relaxed">{item.description}</p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label={`Dismiss notification: ${item.title}`}
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function Toaster() {
  const toasts = useUiStore((state) => state.toasts);
  const dismissToast = useUiStore((state) => state.dismissToast);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
    >
      {toasts.map((item) => (
        <ToastCard key={item.id} item={item} onDismiss={dismissToast} />
      ))}
    </div>
  );
}
