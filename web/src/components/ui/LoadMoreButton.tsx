import { Loader2 } from 'lucide-react';

export interface LoadMoreButtonProps {
  loading: boolean;
  onClick: () => void;
  loadedCount?: number;
  totalCount?: number;
}

export function LoadMoreButton({
  loading,
  onClick,
  loadedCount,
  totalCount,
}: LoadMoreButtonProps) {
  const showCounts = loadedCount !== undefined && totalCount !== undefined;
  return (
    <div className="flex justify-center">
      <button
        type="button"
        disabled={loading}
        onClick={onClick}
        className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
      >
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        <span>
          {showCounts
            ? `Cargar más (${loadedCount} / ${totalCount})`
            : 'Cargar más'}
        </span>
      </button>
    </div>
  );
}
