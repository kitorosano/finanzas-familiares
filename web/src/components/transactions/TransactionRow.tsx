import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Ban,
  Clock,
  Pencil,
} from 'lucide-react';
import { TAG_COLOR_BADGE_VARIANT } from '../../lib/constants';
import { cn, formatDate, formatMoney } from '../../lib/format';
import type { Transaction } from '../../types/models';
import { Badge } from '../ui/Badge';
import { IconButton } from '../ui/IconButton';
import { SwipeableRow } from '../ui/SwipeableRow';

export interface TransactionRowProps {
  transaction: Transaction;
  onEdit: (tx: Transaction) => void;
  onVoid: (tx: Transaction) => void;
  onTagClick?: (tagId: string) => void;
  hideDate?: boolean;
}

export function TransactionRow({
  transaction: tx,
  onEdit,
  onVoid,
  onTagClick,
  hideDate = false,
}: TransactionRowProps) {
  const isVoid = tx.status === 'void';
  const isPending = tx.status === 'pending';
  const isExpense = tx.transactionType === 'expense';
  const isIncome = tx.transactionType === 'income';
  const isTransfer = tx.transactionType === 'transfer';

  const primaryTitle =
    tx.description?.trim() ||
    (isTransfer
      ? `Transferencia a ${tx.transferAccountName ?? 'cuenta'}`
      : tx.categoryName || (isIncome ? 'Ingreso' : 'Gasto'));

  const accountLabel =
    isTransfer && tx.transferAccountName
      ? `${tx.accountName} → ${tx.transferAccountName}`
      : tx.accountName;

  return (
    <li>
      <SwipeableRow
        disabled={isVoid}
        rightActions={
          isVoid
            ? undefined
            : [
                {
                  id: 'void',
                  label: 'Anular',
                  icon: Ban,
                  tone: 'danger',
                  onClick: () => onVoid(tx),
                },
              ]
        }
        className={cn(
          'hover:bg-gray-50/80 dark:hover:bg-gray-700/40',
          isVoid && 'opacity-60',
        )}
      >
        <div
          role={!isVoid ? 'button' : undefined}
          tabIndex={!isVoid ? 0 : undefined}
          onClick={() => {
            if (!isVoid) onEdit(tx);
          }}
          onKeyDown={(e) => {
            if (isVoid) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onEdit(tx);
            }
          }}
          className={cn(
            'flex items-center gap-2.5 px-3 py-2.5 transition-colors sm:gap-3 sm:px-4 sm:py-3',
            !isVoid &&
              'cursor-pointer focus:outline-none focus-visible:bg-blue-50/50 dark:focus-visible:bg-blue-900/20',
          )}
        >
          <span
            className={cn(
              'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
              isVoid
                ? 'bg-gray-100 text-gray-400 dark:bg-gray-700 dark:text-gray-500'
                : isExpense
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
                  : isIncome
                    ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400'
                    : 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
            )}
          >
            {isExpense ? (
              <ArrowUpRight className="h-4 w-4" />
            ) : isIncome ? (
              <ArrowDownLeft className="h-4 w-4" />
            ) : (
              <ArrowLeftRight className="h-4 w-4" />
            )}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  'truncate text-sm font-medium text-gray-900 dark:text-white',
                  isVoid && 'line-through text-gray-500 dark:text-gray-400',
                )}
              >
                {primaryTitle}
              </span>
              {isPending && (
                <span
                  title="Pendiente"
                  className="inline-flex shrink-0 items-center text-amber-500 dark:text-amber-400"
                >
                  <Clock className="h-3.5 w-3.5" />
                </span>
              )}
              {tx.installmentsCount && tx.installmentsCount > 1 && (
                <Badge variant="neutral">{tx.installmentsCount}c</Badge>
              )}
              {isVoid && <Badge variant="neutral">Anulado</Badge>}
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400">
              <span className="truncate">{accountLabel}</span>
              {tx.description && tx.categoryName && (
                <>
                  <span>·</span>
                  <span className="truncate">{tx.categoryName}</span>
                </>
              )}
              {!hideDate && (
                <>
                  <span>·</span>
                  <span className="shrink-0">{formatDate(tx.occurredAt)}</span>
                </>
              )}
            </div>

            {tx.tags && tx.tags.length > 0 && (
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {tx.tags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTagClick?.(tag.id);
                    }}
                    title={`Filtrar por #${tag.name}`}
                    className="rounded-full transition-opacity hover:opacity-80 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  >
                    <Badge variant={TAG_COLOR_BADGE_VARIANT[tag.color]}>
                      #{tag.name}
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="text-right">
              <div
                className={cn(
                  'text-sm font-semibold tabular-nums',
                  isVoid
                    ? 'text-gray-400 line-through dark:text-gray-500'
                    : isExpense
                      ? 'text-rose-600 dark:text-rose-400'
                      : isIncome
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-blue-600 dark:text-blue-400',
                )}
              >
                {isExpense ? '-' : isIncome ? '+' : ''}
                {formatMoney(tx.amount, tx.currencyCode)}
              </div>
              {isTransfer &&
                tx.transferAmount &&
                tx.transferCurrencyCode &&
                tx.transferCurrencyCode !== tx.currencyCode && (
                  <div className="text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                    → {formatMoney(tx.transferAmount, tx.transferCurrencyCode)}
                  </div>
                )}
            </div>

            {!isVoid && (
              <div className="hidden items-center md:flex">
                <IconButton
                  label="Editar movimiento"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(tx);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </IconButton>
                <IconButton
                  label="Anular movimiento"
                  variant="danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    onVoid(tx);
                  }}
                >
                  <Ban className="h-3.5 w-3.5" />
                </IconButton>
              </div>
            )}
          </div>
        </div>
      </SwipeableRow>
    </li>
  );
}
