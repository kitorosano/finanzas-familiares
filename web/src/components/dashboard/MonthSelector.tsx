import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { cn, formatMonthLabel } from '../../lib/format';
import { IconButton } from '../ui/IconButton';

export interface MonthSelectorProps {
  year: number;
  month: number;
  isCurrentMonth: boolean;
  onShift: (delta: number) => void;
  onReset: () => void;
  onQuickAdd: () => void;
}

export function MonthSelector({
  year,
  month,
  isCurrentMonth,
  onShift,
  onReset,
  onQuickAdd,
}: MonthSelectorProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white p-1 shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <button
          type="button"
          onClick={() => onShift(-1)}
          aria-label="Mes anterior"
          title="Mes anterior"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onReset}
          disabled={isCurrentMonth}
          title={isCurrentMonth ? 'Mes actual' : 'Volver al mes actual'}
          className={cn(
            'min-w-[132px] rounded-full px-3 py-1 text-center text-sm font-semibold transition-colors',
            isCurrentMonth
              ? 'cursor-default text-gray-900 dark:text-white'
              : 'text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30',
          )}
        >
          {formatMonthLabel(year, month)}
        </button>
        <button
          type="button"
          onClick={() => onShift(1)}
          aria-label="Mes siguiente"
          title="Mes siguiente"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <IconButton
        label="Nuevo movimiento"
        variant="outline"
        size="md"
        active
        onClick={onQuickAdd}
      >
        <Plus className="h-4 w-4" />
      </IconButton>
    </div>
  );
}
