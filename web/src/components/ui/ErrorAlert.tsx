import { AlertCircle, RefreshCw } from 'lucide-react';
import { cn } from '../../lib/format';

export interface ErrorAlertProps {
  message: string;
  compact?: boolean;
  onRetry?: () => void;
  className?: string;
}

export function ErrorAlert({
  message,
  compact = false,
  onRetry,
  className,
}: ErrorAlertProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300',
        compact ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-sm',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span className={onRetry ? 'truncate' : undefined}>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          aria-label="Reintentar"
          title="Reintentar"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/40"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
