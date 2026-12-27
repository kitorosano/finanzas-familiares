import { AlertTriangle, ChevronRight, Wallet } from 'lucide-react';
import { ACCOUNT_TYPE_META } from '../../lib/constants';
import { cn, formatMoney } from '../../lib/format';
import type { CurrencyCode, DashboardSummary } from '../../types/models';
import { Card, CardHeader } from '../ui/Card';
import { IconButton } from '../ui/IconButton';

export interface AccountBalancesCardProps {
  accountBalances: DashboardSummary['accountBalances'];
  baseCurrency: CurrencyCode;
  hasDueDates: boolean;
  onViewAccounts: () => void;
}

export function AccountBalancesCard({
  accountBalances,
  baseCurrency,
  hasDueDates,
  onViewAccounts,
}: AccountBalancesCardProps) {
  return (
    <Card className={hasDueDates ? 'lg:col-span-7' : 'lg:col-span-12'}>
      <CardHeader
        icon={Wallet}
        title="Cuentas"
        count={accountBalances.length}
        action={
          <IconButton label="Ver cuentas" onClick={onViewAccounts}>
            <ChevronRight className="h-4 w-4" />
          </IconButton>
        }
      />

      {accountBalances.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
          Sin cuentas activas.
        </div>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
          {accountBalances.map((acc) => {
            const Icon = (
              ACCOUNT_TYPE_META[acc.accountType] ?? ACCOUNT_TYPE_META.other
            ).icon;
            const isForeign = acc.currencyCode !== baseCurrency;
            const isCard = acc.accountType === 'credit_card';
            const numBal = Number(acc.balance);

            return (
              <li
                key={acc.accountId}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={cn(
                      'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                      isCard
                        ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
                        : 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                        {acc.accountName}
                      </span>
                      <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                        {acc.currencyCode}
                      </span>
                    </div>
                    {!acc.includeInNetWorth && (
                      <span className="text-[11px] text-gray-400 dark:text-gray-500">
                        Fuera de patrimonio
                      </span>
                    )}
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <div
                    className={cn(
                      'text-sm font-semibold tabular-nums',
                      (isCard && numBal > 0) || numBal < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-gray-900 dark:text-white',
                    )}
                  >
                    {formatMoney(acc.balance, acc.currencyCode)}
                  </div>
                  {isForeign && (
                    <div className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                      {acc.conversionStatus === 'missing_rate' ? (
                        <span
                          className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400"
                          title="Sin cotización disponible"
                        >
                          <AlertTriangle className="h-3 w-3" />
                          <span>Sin cotiz.</span>
                        </span>
                      ) : acc.balanceBase !== null ? (
                        <span>
                          ≈ {formatMoney(acc.balanceBase, baseCurrency)}
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
