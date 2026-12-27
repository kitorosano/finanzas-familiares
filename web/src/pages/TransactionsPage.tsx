import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  EMPTY_FILTERS,
  TransactionFiltersDrawer,
  type AdvancedFilters,
} from '../components/transactions/TransactionFiltersDrawer';
import { TransactionRow } from '../components/transactions/TransactionRow';
import { VoidTransactionModal } from '../components/transactions/VoidTransactionModal';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { api } from '../lib/api';
import {
  DEFAULT_PAGE_SIZE,
  TRANSACTION_TYPE_CHIPS,
  type TypeFilter,
} from '../lib/constants';
import { cn } from '../lib/format';
import type { Account, Category, Transaction } from '../types/models';

export interface TransactionsPageProps {
  refreshKey: number;
  onEdit: (tx: Transaction) => void;
  onChanged: () => void;
}

export default function TransactionsPage({
  refreshKey,
  onEdit,
  onChanged,
}: TransactionsPageProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [filters, setFilters] = useState<AdvancedFilters>(EMPTY_FILTERS);
  const [draftFilters, setDraftFilters] =
    useState<AdvancedFilters>(EMPTY_FILTERS);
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
          limit: DEFAULT_PAGE_SIZE,
          offset: nextOffset,
        });

        setTotal(res.pagination.total);
        setOffset(nextOffset + res.data.length);
        setTransactions((prev) => (append ? [...prev, ...res.data] : res.data));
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

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Filtrar por tipo"
          className="flex min-w-0 items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar"
        >
          {TRANSACTION_TYPE_CHIPS.map((chip) => {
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
          onClick={() => {
            setDraftFilters(filters);
            setFilterOpen(true);
          }}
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

      {error && <ErrorAlert message={error} />}

      <Card>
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
          <EmptyState
            icon={ArrowLeftRight}
            message="No hay movimientos para mostrar"
            action={
              (typeFilter !== 'all' || activeFilterCount > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('all');
                    setFilters(EMPTY_FILTERS);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Limpiar filtros</span>
                </button>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {visibleTransactions.map((tx) => (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                onEdit={onEdit}
                onVoid={setVoidTarget}
              />
            ))}
          </ul>
        )}
      </Card>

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

      <TransactionFiltersDrawer
        open={filterOpen}
        draft={draftFilters}
        accounts={accounts}
        categories={categories}
        onChange={setDraftFilters}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
        onClose={() => setFilterOpen(false)}
      />

      <VoidTransactionModal
        transaction={voidTarget}
        onClose={() => setVoidTarget(null)}
        onVoided={onChanged}
      />
    </div>
  );
}
