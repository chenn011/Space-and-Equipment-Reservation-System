import { useEffect, type ReactNode } from 'react';
import { AlertCircle, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'navy' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = '取消',
  tone = 'navy',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        className="fade-in-calm w-full max-w-md rounded-[12px] border border-[var(--border-line)] bg-[var(--bg-surface)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {tone === 'danger' && (
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--err-fg)]"
                aria-hidden="true"
              />
            )}
            <h2
              id="confirm-modal-title"
              className="text-lg font-bold leading-snug text-[var(--ink-primary)]"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="關閉視窗"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-[var(--ink-muted)] transition-colors hover:bg-slate-100 hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 text-sm leading-relaxed text-[var(--ink-secondary)]">
          {description}
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] cursor-pointer whitespace-nowrap rounded-[8px] border border-[var(--border-strong)] bg-white px-4 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-slate-50 hover:text-[var(--ink-primary)]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[42px] cursor-pointer whitespace-nowrap rounded-[8px] px-4 text-sm font-semibold text-white transition-colors ${
              tone === 'danger'
                ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                : 'bg-[var(--navy)] hover:bg-[var(--navy-hover)]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
