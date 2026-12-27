import { ArrowDownLeft, ArrowUpRight, TrendingUp } from 'lucide-react';
import { cn, formatMoney } from '../../lib/format';
import type { CurrencyCode, DashboardSummary } from '../../types/models';

export interface CashFlowRowProps {
  cashFlow: DashboardSummary['cashFlow'];
  baseCurrency: CurrencyCode;
}

export function CashFlowRow({ cashFlow, baseCurrency }: CashFlowRowProps) {
  const netCashFlow = Number(cashFlow.balance);

  return (
    <section className="grid grid-cols-3 gap-2.5 lg:col-span-7">
      <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-4">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-xs font-medium text-gray-500 dark:text-gray-400">
            Ingresos
          </span>
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
            <ArrowDownLeft className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="mt-2 truncate text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400 sm:text-lg">
          {formatMoney(cashFlow.income, baseCurrency)}
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-4">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-xs font-medium text-gray-500 dark:text-gray-400">
            Gastos
          </span>
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400">
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="mt-2 truncate text-sm font-bold text-rose-600 tabular-nums dark:text-rose-400 sm:text-lg">
          {formatMoney(cashFlow.expenses, baseCurrency)}
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-4">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-xs font-medium text-gray-500 dark:text-gray-400">
            Neto
          </span>
          <span
            className={cn(
              'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg',
              netCashFlow > 0
                ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400'
                : netCashFlow < 0
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
                  : 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
            )}
          >
            <TrendingUp className="h-3.5 w-3.5" />
          </span>
        </div>
        <div
          className={cn(
            'mt-2 truncate text-sm font-bold tabular-nums sm:text-lg',
            netCashFlow > 0
              ? 'text-emerald-600 dark:text-emerald-400'
              : netCashFlow < 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-gray-900 dark:text-white',
          )}
        >
          {formatMoney(cashFlow.balance, baseCurrency)}
        </div>
      </div>
    </section>
  );
}
