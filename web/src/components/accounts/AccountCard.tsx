import { AlertTriangle } from 'lucide-react';
import { ACCOUNT_TYPE_META } from '../../lib/constants';
import { cn, formatMoney } from '../../lib/format';
import type { Account } from '../../types/models';
import { Badge } from '../ui/Badge';

export interface AccountCardProps {
  account: Account;
  onEdit: (account: Account) => void;
}

export function AccountCard({ account: acc, onEdit }: AccountCardProps) {
  const meta = ACCOUNT_TYPE_META[acc.accountType] ?? ACCOUNT_TYPE_META.other;
  const Icon = meta.icon;
  const isCard = acc.accountType === 'credit_card';
  const isForeign = acc.currencyCode !== acc.baseCurrencyCode;
  const numBal = Number(acc.balance);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.currentTarget.blur();
        onEdit(acc);
      }}
      className={cn(
        'group flex min-h-[152px] w-full flex-col justify-between gap-2.5 rounded-2xl border border-gray-200 bg-white p-3.5 text-left shadow-sm transition-all hover:border-blue-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 active:scale-[0.99] dark:border-gray-700 dark:bg-gray-800 dark:hover:border-blue-600',
        !acc.isActive && 'opacity-60',
      )}
    >
      <div className="flex w-full items-start justify-between gap-2">
        <span
          className={cn(
            'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
            !acc.isActive
              ? 'bg-gray-100 text-gray-400 dark:bg-gray-700 dark:text-gray-500'
              : isCard
                ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
                : 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
          )}
        >
          <Icon className="h-4 w-4" />
        </span>

        <div className="flex min-w-0 flex-wrap items-center justify-end gap-1">
          <Badge variant="neutral">{acc.currencyCode}</Badge>
          {acc.holderName ? (
            <Badge variant="info" className="max-w-[92px] truncate">
              {acc.holderName}
            </Badge>
          ) : (
            <Badge variant="neutral">Hogar</Badge>
          )}
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-gray-900 group-hover:text-blue-600 dark:text-white dark:group-hover:text-blue-400">
          {acc.name}
        </h2>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-gray-500 dark:text-gray-400">
          {acc.institution && <span className="truncate">{acc.institution}</span>}
          {!acc.isActive && (
            <Badge variant="neutral" className="mt-0.5">
              Inactiva
            </Badge>
          )}
        </div>
        {!acc.includeInNetWorth && (
          <div className="mt-0.5 truncate text-[10px] text-gray-400 dark:text-gray-500">
            Fuera de patrimonio
          </div>
        )}
      </div>

      <div className="w-full border-t border-gray-100 pt-2 dark:border-gray-700/70">
        <div
          className={cn(
            'truncate text-sm font-bold tabular-nums sm:text-base',
            (isCard && numBal > 0) || numBal < 0
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-gray-900 dark:text-white',
          )}
        >
          {formatMoney(acc.balance, acc.currencyCode)}
        </div>
        {isForeign ? (
          <div className="mt-0.5 truncate text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
            {acc.conversionStatus === 'missing_rate' ? (
              <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-3 w-3" />
                <span>Sin cotiz.</span>
              </span>
            ) : acc.balanceBase !== null ? (
              <span>≈ {formatMoney(acc.balanceBase, acc.baseCurrencyCode)}</span>
            ) : (
              '\u00A0'
            )}
          </div>
        ) : (
          <div className="mt-0.5 truncate text-[10px] text-gray-400 dark:text-gray-500">
            {isCard &&
            (acc.statementClosingDay !== null || acc.paymentDueDay !== null)
              ? [
                  acc.statementClosingDay !== null
                    ? `Cierre ${acc.statementClosingDay}`
                    : null,
                  acc.paymentDueDay !== null ? `Vto ${acc.paymentDueDay}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : '\u00A0'}
          </div>
        )}
      </div>
    </button>
  );
}
