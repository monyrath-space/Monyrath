import { useEffect } from 'react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  isBusy?: boolean;
  progress?: { label: string; completed?: number; total?: number } | null;
  isMinimized?: boolean;
  onMinimize?: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  isBusy = false,
  progress = null,
  isMinimized = false,
  onMinimize,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isBusy, onCancel]);

  if (!isOpen || isMinimized) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="no-print fixed inset-0 z-[60] bg-[var(--color-slate-navy-deep)]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[var(--color-forest-border)] rounded-xl max-w-md w-full p-6 shadow-xl">
        <h2
          id="confirm-dialog-title"
          className="font-serif text-xl font-semibold text-[var(--color-slate-navy)]"
        >
          {title}
        </h2>
        <p className="mt-2.5 text-sm text-[var(--color-slate-navy-muted)] leading-relaxed">{message}</p>
        {isBusy && progress && (
          <div className="mt-4 rounded-lg border border-[var(--color-forest-border)] bg-[var(--color-ivory-soft)] p-3" aria-live="polite">
            <p className="text-xs font-semibold text-[var(--color-slate-navy)]">{progress.label}</p>
            {typeof progress.completed === 'number' && typeof progress.total === 'number' && progress.total > 0 && (
              <>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--color-ivory-border)]">
                  <div
                    className="h-full rounded-full bg-[var(--color-muted-crimson)] transition-all duration-200"
                    style={{ width: `${Math.round((progress.completed / progress.total) * 100)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-[var(--color-slate-navy-muted)] tabular-nums">
                  {progress.completed} of {progress.total} photo{progress.total === 1 ? '' : 's'} complete
                </p>
              </>
            )}
          </div>
        )}
        <div className="mt-6 flex items-center justify-end gap-3">
          {isBusy && onMinimize && (
            <button
              type="button"
              onClick={onMinimize}
              className="mr-auto px-3 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors"
            >
              Continue in background
            </button>
          )}
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-semibold text-white rounded-lg transition-colors disabled:opacity-50 ${
              tone === 'danger'
                ? 'bg-red-700 hover:bg-red-800'
                : 'bg-[var(--color-muted-crimson)] hover:bg-[var(--color-muted-crimson-dark)]'
            }`}
          >
            {isBusy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
