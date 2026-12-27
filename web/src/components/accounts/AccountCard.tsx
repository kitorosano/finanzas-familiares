import { AlertTriangle, Pencil, Power } from 'lucide-react';
import { ACCOUNT_TYPE_META } from '../../lib/constants';
import { cn, formatMoney } from '../../lib/format';
import type { Account } from '../../types/models';
import { IconButton } from '../ui/IconButton';

export interface AccountCardProps {
  account: Account;
  toggling: boolean;
  onEdit: (account: Account) => void;
  onToggleActive: (account: Account) => void;
}

export function AccountCard({
  account: acc,
  toggling,
  onEdit,
  onToggleActive,
}: AccountCardProps) {
  const meta = ACCOUNT_TYPE_META[acc.accountType] ?? ACCOUNT_TYPE_META.other;
  const Icon = meta.icon;
  const isCard = acc.accountType === 'credit_card';
  const isForeign = acc.currencyCode !== acc.baseCurrencyCode;
  const numBal = Number(acc.balance);

  return (
    <article
      className={cn(
        'flex flex-col justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition-opacity dark:border-gray-700 dark:bg-gray-800',
        !acc.isActive && 'opacity-60',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
              !acc.isActive
                ? 'bg-gray-100 text-gray-400 dark:bg-gray-700 dark:text-gray-500'
                : isCard
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
                  : 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
            )}
          >
            <Icon className="h-5 w-5" />
          </span>

          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-gray-900 dark:text-white">
              {acc.name}
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                {acc.currencyCode}
              </span>
              {acc.holderName && (
                <span className="truncate rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                  {acc.holderName}
                </span>
              )}
              {!acc.isActive && (
                <span className="rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-400">
                  Inactiva
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <IconButton label="Editar cuenta" onClick={() => onEdit(acc)}>
            <Pencil className="h-3.5 w-3.5" />
          </IconButton>
          <IconButton
            label={acc.isActive ? 'Desactivar cuenta' : 'Activar cuenta'}
            variant={acc.isActive ? 'danger' : 'success'}
            loading={toggling}
            onClick={() => onToggleActive(acc)}
          >
            <Power className="h-3.5 w-3.5" />
          </IconButton>
        </div>
      </div>

      <div className="flex items-end justify-between gap-2 border-t border-gray-100 pt-2.5 dark:border-gray-700/70">
        <div className="min-w-0 text-[11px] text-gray-500 dark:text-gray-400">
          {acc.institution && <div className="truncate">{acc.institution}</div>}
          {isCard &&
            (acc.statementClosingDay !== null ||
              acc.paymentDueDay !== null) && (
              <div>
                {acc.statementClosingDay !== null &&
                  `Cierre ${acc.statementClosingDay}`}
                {acc.statementClosingDay !== null &&
                  acc.paymentDueDay !== null &&
                  ' · '}
                {acc.paymentDueDay !== null && `Vto ${acc.paymentDueDay}`}
              </div>
            )}
          {!acc.includeInNetWorth && (
            <span className="text-gray-400 dark:text-gray-500">
              Fuera de patrimonio
            </span>
          )}
        </div>

        <div className="shrink-0 text-right">
          <div
            className={cn(
              'text-base font-bold tabular-nums',
              (isCard && numBal > 0) || numBal < 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-gray-900 dark:text-white',
            )}
          >
            {formatMoney(acc.balance, acc.currencyCode)}
          </div>
          {isForeign && (
            <div className="text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
              {acc.conversionStatus === 'missing_rate' ? (
                <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="h-3 w-3" />
                  <span>Sin cotiz.</span>
                </span>
              ) : acc.balanceBase !== null ? (
                <span>
                  ≈ {formatMoney(acc.balanceBase, acc.baseCurrencyCode)}
                </span>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
