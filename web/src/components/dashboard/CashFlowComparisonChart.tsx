import { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import { cn, formatMoney, formatPercent } from '../../lib/format';
import type {
  AccountType,
  CurrencyCode,
  DashboardSummary,
} from '../../types/models';
import { Card, CardHeader } from '../ui/Card';

export interface CashFlowComparisonChartProps {
  cashFlow: DashboardSummary['cashFlow'];
  netWorth: DashboardSummary['netWorth'];
  accountBalances: DashboardSummary['accountBalances'];
  baseCurrency: CurrencyCode;
}

const ASSET_GROUPS: Array<{
  key: AccountType;
  label: string;
  color: string;
}> = [
  { key: 'bank', label: 'Bancos', color: '#2563eb' },
  { key: 'digital_wallet', label: 'Billeteras', color: '#06b6d4' },
  { key: 'cash', label: 'Efectivo', color: '#10b981' },
  { key: 'investment', label: 'Inversiones', color: '#8b5cf6' },
  { key: 'other', label: 'Otras', color: '#64748b' },
];

export function CashFlowComparisonChart({
  cashFlow,
  netWorth,
  accountBalances,
  baseCurrency,
}: CashFlowComparisonChartProps) {
  const income = Math.max(0, Number(cashFlow.income) || 0);
  const expenses = Math.max(0, Number(cashFlow.expenses) || 0);
  const maxFlow = Math.max(income, expenses, 1);
  const savingsRate = income > 0 ? ((income - expenses) / income) * 100 : null;
  const liabilities = Math.max(0, Math.abs(Number(netWorth.liabilities) || 0));

  const composition = useMemo(() => {
    const totals = new Map<string, number>();

    for (const acc of accountBalances) {
      if (!acc.includeInNetWorth || acc.balanceBase === null) continue;
      const val = Number(acc.balanceBase);
      if (!Number.isFinite(val) || val <= 0) continue;
      if (acc.accountType === 'credit_card') continue;
      totals.set(acc.accountType, (totals.get(acc.accountType) ?? 0) + val);
    }

    const items = ASSET_GROUPS.map((g) => ({
      key: g.key,
      label: g.label,
      color: g.color,
      amount: totals.get(g.key) ?? 0,
    })).filter((item) => item.amount > 0);

    if (liabilities > 0) {
      items.push({
        key: 'credit_card',
        label: 'Deuda tarjetas',
        color: '#e11d48',
        amount: liabilities,
      });
    }

    const totalVolume = items.reduce((acc, i) => acc + i.amount, 0);
    return {
      items: items.map((item) => ({
        ...item,
        percentage: totalVolume > 0 ? (item.amount / totalVolume) * 100 : 0,
      })),
      totalVolume,
    };
  }, [accountBalances, liabilities]);

  return (
    <Card className="lg:col-span-5">
      <CardHeader
        icon={BarChart3}
        iconClassName="h-4 w-4 text-blue-600 dark:text-blue-400"
        title="Flujo y composición"
      />

      <div className="space-y-5 p-4 sm:p-5">
        {/* Ingresos vs Gastos */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Ingresos vs Gastos
            </span>
            {savingsRate !== null && (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                  savingsRate >= 0
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
                )}
              >
                {savingsRate >= 0 ? 'Ahorro ' : 'Déficit '}
                {formatPercent(Math.abs(savingsRate), 0)}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-gray-700 dark:text-gray-300">
                  Ingresos
                </span>
                <span className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {formatMoney(income, baseCurrency)}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{
                    width: `${income > 0 ? Math.max((income / maxFlow) * 100, 3) : 0}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-medium text-gray-700 dark:text-gray-300">
                  Gastos
                </span>
                <span className="font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                  {formatMoney(expenses, baseCurrency)}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                <div
                  className="h-full rounded-full bg-rose-500 transition-all duration-300"
                  style={{
                    width: `${expenses > 0 ? Math.max((expenses / maxFlow) * 100, 3) : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Composición de patrimonio */}
        <div className="border-t border-gray-100 pt-4 dark:border-gray-700/70">
          <div className="mb-2.5 text-xs font-medium text-gray-500 dark:text-gray-400">
            Composición del patrimonio
          </div>

          {composition.items.length === 0 ? (
            <p className="text-xs text-gray-400 dark:text-gray-500">
              Sin saldos convertidos para graficar.
            </p>
          ) : (
            <>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                {composition.items.map((item) => (
                  <div
                    key={item.key}
                    title={`${item.label}: ${formatMoney(item.amount, baseCurrency)} (${formatPercent(item.percentage, 0)})`}
                    style={{
                      width: `${item.percentage}%`,
                      backgroundColor: item.color,
                    }}
                    className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                  />
                ))}
              </div>

              <ul className="mt-3 grid grid-cols-1 gap-1.5">
                {composition.items.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-gray-700 dark:text-gray-300">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 tabular-nums">
                      <span className="text-[11px] text-gray-400 dark:text-gray-500">
                        {formatPercent(item.percentage, 0)}
                      </span>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        {formatMoney(item.amount, baseCurrency)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
