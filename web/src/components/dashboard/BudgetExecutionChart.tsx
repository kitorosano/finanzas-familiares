import { useMemo } from 'react';
import { ChevronRight, Plus, Target } from 'lucide-react';
import { cn, formatMoney, formatPercent } from '../../lib/format';
import type { Budget, CurrencyCode } from '../../types/models';
import { Card, CardHeader } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { IconButton } from '../ui/IconButton';

export interface BudgetExecutionChartProps {
  budgets: Budget[];
  baseCurrency: CurrencyCode;
  hasDueDates: boolean;
  onOpenBudgets: () => void;
}

export function BudgetExecutionChart({
  budgets,
  baseCurrency,
  hasDueDates,
  onOpenBudgets,
}: BudgetExecutionChartProps) {
  const topBudgets = useMemo(() => {
    return [...budgets]
      .sort(
        (a, b) =>
          (Number(b.executionPercentage) || 0) -
          (Number(a.executionPercentage) || 0),
      )
      .slice(0, 5);
  }, [budgets]);

  return (
    <Card className={cn(hasDueDates ? 'lg:col-span-7' : 'lg:col-span-12')}>
      <CardHeader
        icon={Target}
        iconClassName="h-4 w-4 text-amber-600 dark:text-amber-400"
        title="Presupuestos del mes"
        count={budgets.length > 0 ? budgets.length : undefined}
        action={
          <IconButton label="Ver presupuestos" onClick={onOpenBudgets}>
            <ChevronRight className="h-4 w-4" />
          </IconButton>
        }
      />

      {topBudgets.length === 0 ? (
        <EmptyState
          icon={Target}
          message="Sin presupuestos activos para este mes"
          className="py-8"
          action={
            <button
              type="button"
              onClick={onOpenBudgets}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Crear presupuesto</span>
            </button>
          }
        />
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
          {topBudgets.map((b) => {
            const pct = Number(b.executionPercentage);
            const hasPct = b.executionPercentage !== null && Number.isFinite(pct);
            const barWidth = hasPct ? Math.min(Math.max(pct, 0), 100) : 0;
            const barColor = !hasPct
              ? 'bg-gray-300 dark:bg-gray-600'
              : pct >= 100
                ? 'bg-rose-500'
                : pct >= 75
                  ? 'bg-amber-500'
                  : 'bg-emerald-500';
            const textColor = !hasPct
              ? 'text-gray-400'
              : pct >= 100
                ? 'text-rose-600 dark:text-rose-400'
                : pct >= 75
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400';

            return (
              <li key={b.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-medium text-gray-900 dark:text-white">
                    {b.name || b.categoryName}
                  </span>
                  <span className={cn('shrink-0 text-xs font-semibold tabular-nums', textColor)}>
                    {hasPct ? formatPercent(pct, 0) : 'Sin cotiz.'}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                  <div
                    className={cn('h-full rounded-full transition-all duration-300', barColor)}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                  <span>{formatMoney(b.spentAmountBase, baseCurrency)} gastado</span>
                  <span>
                    {b.amountBase !== null
                      ? `de ${formatMoney(b.amountBase, baseCurrency)}`
                      : `límite ${formatMoney(b.amount, b.currencyCode)}`}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
