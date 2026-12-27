import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/format';

export interface PaginationBarProps {
  page: number;
  pageSize: number;
  total: number;
  loading?: boolean;
  onPageChange: (nextPage: number) => void;
}

export function PaginationBar({
  page,
  pageSize,
  total,
  loading = false,
  onPageChange,
}: PaginationBarProps) {
  if (total <= pageSize) return null;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(page, 0), totalPages - 1);
  const start = safePage * pageSize + 1;
  const end = Math.min((safePage + 1) * pageSize, total);

  const canPrev = safePage > 0 && !loading;
  const canNext = safePage < totalPages - 1 && !loading;

  return (
    <nav
      aria-label="Paginación"
      className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 shadow-sm dark:border-gray-700 dark:bg-gray-800"
    >
      <button
        type="button"
        disabled={!canPrev}
        onClick={() => onPageChange(safePage - 1)}
        className={cn(
          'inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors',
          canPrev
            ? 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700'
            : 'cursor-not-allowed border-gray-100 bg-gray-50 text-gray-400 dark:border-gray-700/60 dark:bg-gray-900/30 dark:text-gray-500',
        )}
      >
        <ChevronLeft className="h-3.5 w-3.5" />
        <span>Anterior</span>
      </button>

      <div className="text-center text-xs tabular-nums">
        <div className="font-semibold text-gray-900 dark:text-white">
          Pág. {safePage + 1} / {totalPages}
        </div>
        <div className="text-[11px] text-gray-500 dark:text-gray-400">
          {start}–{end} de {total}
        </div>
      </div>

      <button
        type="button"
        disabled={!canNext}
        onClick={() => onPageChange(safePage + 1)}
        className={cn(
          'inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors',
          canNext
            ? 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700'
            : 'cursor-not-allowed border-gray-100 bg-gray-50 text-gray-400 dark:border-gray-700/60 dark:bg-gray-900/30 dark:text-gray-500',
        )}
      >
        <span>Siguiente</span>
        <ChevronRight className="h-3.5 w-3.5" />
      </button>
    </nav>
  );
}
