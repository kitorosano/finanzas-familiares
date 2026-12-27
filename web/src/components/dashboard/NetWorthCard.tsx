import { AlertTriangle, Scale } from 'lucide-react';
import { formatMoney } from '../../lib/format';
import type { CurrencyCode, DashboardSummary } from '../../types/models';

export interface NetWorthCardProps {
  netWorth: DashboardSummary['netWorth'];
  baseCurrency: CurrencyCode;
  onManageRates: () => void;
}

export function NetWorthCard({
  netWorth,
  baseCurrency,
  onManageRates,
}: NetWorthCardProps) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-5 lg:col-span-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
          <Scale className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          <span>Patrimonio neto</span>
        </div>
        {netWorth.conversionStatus === 'partial' && (
          <button
            type="button"
            onClick={onManageRates}
            title={`Faltan cotizaciones para ${netWorth.unconvertedAccountCount} cuenta(s)`}
            aria-label="Faltan cotizaciones"
            className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 hover:bg-amber-100 dark:border-amber-800/50 dark:bg-amber-900/30 dark:text-amber-300"
          >
            <AlertTriangle className="h-3 w-3" />
            <span>Parcial ({netWorth.unconvertedAccountCount})</span>
          </button>
        )}
      </div>

      <div className="mt-2 text-2xl font-bold tracking-tight text-gray-900 tabular-nums dark:text-white sm:text-3xl">
        {formatMoney(netWorth.partialTotal, baseCurrency)}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-gray-100 pt-3 dark:border-gray-700/70">
        <div>
          <div className="flex items-center gap-1 text-[11px] font-medium text-gray-500 dark:text-gray-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>Activos</span>
          </div>
          <div className="mt-0.5 text-sm font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatMoney(netWorth.assets, baseCurrency)}
          </div>
        </div>
        <div>
          <div className="flex items-center gap-1 text-[11px] font-medium text-gray-500 dark:text-gray-400">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            <span>Pasivos</span>
          </div>
          <div className="mt-0.5 text-sm font-semibold text-rose-600 tabular-nums dark:text-rose-400">
            {formatMoney(netWorth.liabilities, baseCurrency)}
          </div>
        </div>
      </div>
    </section>
  );
}
