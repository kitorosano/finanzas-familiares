import type { ComponentType } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { cn } from '../../lib/format';

export interface ModalFooterProps {
  onCancel: () => void;
  cancelLabel?: string;
  submitLabel: string;
  submittingLabel?: string;
  submitting?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'danger';
  icon?: ComponentType<{ className?: string }>;
  className?: string;
}

export function ModalFooter({
  onCancel,
  cancelLabel = 'Cancelar',
  submitLabel,
  submittingLabel,
  submitting = false,
  disabled = false,
  variant = 'primary',
  icon: Icon = Check,
  className,
}: ModalFooterProps) {
  return (
    <div className={cn('grid grid-cols-2 gap-2.5 pt-2', className)}>
      <button
        type="button"
        onClick={onCancel}
        disabled={submitting}
        className="inline-flex w-full items-center justify-center rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
      >
        {cancelLabel}
      </button>
      <button
        type="submit"
        disabled={submitting || disabled}
        className={cn(
          'inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors disabled:opacity-50',
          variant === 'danger'
            ? 'bg-rose-600 hover:bg-rose-700'
            : 'bg-blue-600 hover:bg-blue-700',
        )}
      >
        {submitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Icon className="h-4 w-4" />
        )}
        <span>
          {submitting && submittingLabel ? submittingLabel : submitLabel}
        </span>
      </button>
    </div>
  );
}
