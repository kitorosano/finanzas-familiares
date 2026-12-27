import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Ban,
  Check,
  Clock,
  Loader2,
  Pencil,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { DrawerModal } from '../components/DrawerModal';
import {
  api,
  type Account,
  type Category,
  type Transaction,
  type TransactionType,
} from '../lib/api';
import { cn, formatDate, formatMoney } from '../lib/format';

export interface TransactionsPageProps {
  refreshKey: number;
  onEdit: (tx: Transaction) => void;
  onChanged: () => void;
}

const PAGE_SIZE = 30;

type TypeFilter = 'all' | TransactionType;

interface AdvancedFilters {
  accountId: string;
  categoryId: string;
  occurredFrom: string;
  occurredTo: string;
  includeVoid: boolean;
}

const EMPTY_FILTERS: AdvancedFilters = {
  accountId: '',
  categoryId: '',
  occurredFrom: '',
  occurredTo: '',
  includeVoid: false,
};

const TYPE_CHIPS: Array<{
  id: TypeFilter;
  label: string;
}> = [
  { id: 'all', label: 'Todos' },
  { id: 'expense', label: 'Gasto' },
  { id: 'income', label: 'Ingreso' },
  { id: 'transfer', label: 'Transf.' },
];

export default function TransactionsPage({
  refreshKey,
  onEdit,
  onChanged,
}: TransactionsPageProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [filters, setFilters] = useState<AdvancedFilters>(EMPTY_FILTERS);
  const [draftFilters, setDraftFilters] = useState<AdvancedFilters>(EMPTY_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [voidTarget, setVoidTarget] = useState<Transaction | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidSubmitting, setVoidSubmitting] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.listAccounts({ includeInactive: true }),
      api.listCategories({ includeInactive: true }),
    ])
      .then(([accs, cats]) => {
        if (!active) return;
        setAccounts(accs);
        setCategories(cats);
      })
      .catch(() => {
        // Non-fatal: filter dropdowns simply stay empty
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.accountId) count += 1;
    if (filters.categoryId) count += 1;
    if (filters.occurredFrom) count += 1;
    if (filters.occurredTo) count += 1;
    if (filters.includeVoid) count += 1;
    return count;
  }, [filters]);

  const fetchPage = useCallback(
    async (nextOffset: number, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await api.listTransactions({
          transactionType: typeFilter === 'all' ? undefined : typeFilter,
          accountId: filters.accountId || undefined,
          categoryId: filters.categoryId || undefined,
          occurredFrom: filters.occurredFrom || undefined,
          occurredTo: filters.occurredTo || undefined,
          limit: PAGE_SIZE,
          offset: nextOffset,
        });

        setTotal(res.pagination.total);
        setOffset(nextOffset + res.data.length);
        setTransactions((prev) =>
          append ? [...prev, ...res.data] : res.data,
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'No se pudieron cargar los movimientos.',
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [
      typeFilter,
      filters.accountId,
      filters.categoryId,
      filters.occurredFrom,
      filters.occurredTo,
    ],
  );

  useEffect(() => {
    void fetchPage(0, false);
  }, [fetchPage, refreshKey]);

  const visibleTransactions = useMemo(() => {
    if (filters.includeVoid) return transactions;
    return transactions.filter((tx) => tx.status !== 'void');
  }, [transactions, filters.includeVoid]);

  const hasMore = offset < total;

  const openFilterDrawer = () => {
    setDraftFilters(filters);
    setFilterOpen(true);
  };

  const handleApplyFilters = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters(draftFilters);
    setFilterOpen(false);
  };

  const handleResetFilters = () => {
    setDraftFilters(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setFilterOpen(false);
  };

  const openVoidModal = (tx: Transaction) => {
    setVoidTarget(tx);
    setVoidReason('');
    setVoidError(null);
  };

  const handleConfirmVoid = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!voidTarget) return;
    const trimmed = voidReason.trim();
    if (!trimmed) {
      setVoidError('Indicá un motivo.');
      return;
    }

    setVoidSubmitting(true);
    setVoidError(null);
    try {
      await api.voidTransaction(voidTarget.id, trimmed);
      setVoidTarget(null);
      setVoidReason('');
      onChanged();
    } catch (err) {
      setVoidError(
        err instanceof Error ? err.message : 'No se pudo anular el movimiento.',
      );
    } finally {
      setVoidSubmitting(false);
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Filtrar por tipo"
          className="flex min-w-0 items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar"
        >
          {TYPE_CHIPS.map((chip) => {
            const active = typeFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTypeFilter(chip.id)}
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? chip.id === 'expense'
                      ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/30 dark:text-rose-300'
                      : chip.id === 'income'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-900/30 dark:text-emerald-300'
                        : chip.id === 'transfer'
                          ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/60 dark:bg-blue-900/30 dark:text-blue-300'
                          : 'border-gray-900 bg-gray-900 text-white dark:border-white dark:bg-white dark:text-gray-900'
                    : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700',
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={openFilterDrawer}
          aria-label="Filtros avanzados"
          title="Filtros avanzados"
          className={cn(
            'relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors',
            activeFilterCount > 0
              ? 'border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-800/60 dark:bg-blue-900/30 dark:text-blue-400'
              : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700',
          )}
        >
          <SlidersHorizontal className="h-4 w-4" />
          {activeFilterCount > 0 && (
            <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        {loading ? (
          <div className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-3 px-4 py-3">
                <div className="h-9 w-9 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3.5 w-1/2 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
                  <div className="h-3 w-1/3 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
                </div>
                <div className="h-4 w-20 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
              </div>
            ))}
          </div>
        ) : visibleTransactions.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <ArrowLeftRight className="mx-auto mb-2 h-8 w-8 text-gray-300 dark:text-gray-600" />
            <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
              No hay movimientos para mostrar
            </p>
            {(typeFilter !== 'all' || activeFilterCount > 0) && (
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setFilters(EMPTY_FILTERS);
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Limpiar filtros</span>
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {visibleTransactions.map((tx) => {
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
                <li
                  key={tx.id}
                  className={cn(
                    'flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-gray-50/80 dark:hover:bg-gray-700/40 sm:gap-3 sm:px-4 sm:py-3',
                    isVoid && 'opacity-60',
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
                        <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                          {tx.installmentsCount}c
                        </span>
                      )}
                      {isVoid && (
                        <span className="shrink-0 rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-400">
                          Anulado
                        </span>
                      )}
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400">
                      <span className="truncate">{accountLabel}</span>
                      {tx.description && tx.categoryName && (
                        <>
                          <span>·</span>
                          <span className="truncate">{tx.categoryName}</span>
                        </>
                      )}
                      <span>·</span>
                      <span className="shrink-0">{formatDate(tx.occurredAt)}</span>
                    </div>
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
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label="Editar movimiento"
                          title="Editar movimiento"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-blue-600 dark:hover:bg-gray-700 dark:hover:text-blue-400"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openVoidModal(tx)}
                          aria-label="Anular movimiento"
                          title="Anular movimiento"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/30 dark:hover:text-rose-400"
                        >
                          <Ban className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {hasMore && !loading && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => {
              void fetchPage(offset, true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-colors hover:bg-gray-50 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              Cargar más ({offset} / {total})
            </span>
          </button>
        </div>
      )}

      <DrawerModal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filtros"
        size="sm"
      >
        <form onSubmit={handleApplyFilters} className="space-y-4">
          <div>
            <label
              htmlFor="tx-filter-account"
              className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              Cuenta
            </label>
            <select
              id="tx-filter-account"
              value={draftFilters.accountId}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, accountId: e.target.value }))
              }
              className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
            >
              <option value="">Todas las cuentas</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} · {acc.currencyCode}
                  {!acc.isActive ? ' (inactiva)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="tx-filter-category"
              className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
            >
              Categoría
            </label>
            <select
              id="tx-filter-category"
              value={draftFilters.categoryId}
              onChange={(e) =>
                setDraftFilters((prev) => ({ ...prev, categoryId: e.target.value }))
              }
              className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
            >
              <option value="">Todas las categorías</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.categoryType === 'expense' ? 'Gasto' : 'Ingreso'})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="tx-filter-from"
                className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Desde
              </label>
              <input
                id="tx-filter-from"
                type="date"
                value={draftFilters.occurredFrom}
                onChange={(e) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    occurredFrom: e.target.value,
                  }))
                }
                className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="tx-filter-to"
                className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Hasta
              </label>
              <input
                id="tx-filter-to"
                type="date"
                value={draftFilters.occurredTo}
                onChange={(e) =>
                  setDraftFilters((prev) => ({
                    ...prev,
                    occurredTo: e.target.value,
                  }))
                }
                className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 dark:border-gray-700 dark:bg-gray-700/50">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
              Incluir anulados
            </span>
            <input
              type="checkbox"
              checked={draftFilters.includeVoid}
              onChange={(e) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  includeVoid: e.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700"
            />
          </label>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleResetFilters}
              aria-label="Limpiar filtros"
              title="Limpiar filtros"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-300 text-gray-600 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Check className="h-4 w-4" />
              <span>Aplicar</span>
            </button>
          </div>
        </form>
      </DrawerModal>

      <DrawerModal
        open={voidTarget !== null}
        onClose={() => {
          if (!voidSubmitting) setVoidTarget(null);
        }}
        title="Anular movimiento"
        size="sm"
      >
        {voidTarget && (
          <form
            onSubmit={(e) => {
              void handleConfirmVoid(e);
            }}
            className="space-y-4"
          >
            <div className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm dark:border-gray-700 dark:bg-gray-700/50">
              <div className="truncate font-medium text-gray-900 dark:text-white">
                {voidTarget.description ||
                  voidTarget.categoryName ||
                  voidTarget.accountName}
              </div>
              <div className="mt-0.5 text-xs text-gray-500 tabular-nums dark:text-gray-400">
                {formatMoney(voidTarget.amount, voidTarget.currencyCode)} ·{' '}
                {formatDate(voidTarget.occurredAt)}
              </div>
            </div>

            {voidError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{voidError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="void-reason"
                className="mb-1 block text-xs font-medium text-gray-700 dark:text-gray-300"
              >
                Motivo
              </label>
              <textarea
                id="void-reason"
                rows={2}
                required
                maxLength={1000}
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="Ej: cargado por duplicado"
                disabled={voidSubmitting}
                className="block w-full rounded-xl border border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-900 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-gray-600 dark:bg-gray-700 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={voidSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {voidSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Ban className="h-4 w-4" />
              )}
              <span>{voidSubmitting ? 'Anulando...' : 'Confirmar anulación'}</span>
            </button>
          </form>
        )}
      </DrawerModal>
    </div>
  );
}
