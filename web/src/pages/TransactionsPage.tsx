import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  EMPTY_FILTERS,
  TransactionFiltersDrawer,
  type AdvancedFilters,
} from '../components/transactions/TransactionFiltersDrawer';
import { TransactionRow } from '../components/transactions/TransactionRow';
import { VoidTransactionModal } from '../components/transactions/VoidTransactionModal';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { FilterChips } from '../components/ui/FilterChips';
import { inputWhiteClass } from '../components/ui/FormFields';
import { LoadMoreButton } from '../components/ui/LoadMoreButton';
import { api } from '../lib/api';
import {
  DEFAULT_PAGE_SIZE,
  TAG_COLOR_BADGE_VARIANT,
  TRANSACTION_TYPE_CHIPS,
  type TypeFilter,
} from '../lib/constants';
import { cn } from '../lib/format';
import type { Account, Category, Tag, Transaction } from '../types/models';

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
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filters, setFilters] = useState<AdvancedFilters>(EMPTY_FILTERS);
  const [draftFilters, setDraftFilters] =
    useState<AdvancedFilters>(EMPTY_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [voidTarget, setVoidTarget] = useState<Transaction | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.listAccounts({ includeInactive: true }),
      api.listCategories({ includeInactive: true }),
      api.listTags().catch(() => [] as Tag[]),
    ])
      .then(([accs, cats, tagList]) => {
        if (!active) return;
        setAccounts(accs);
        setCategories(cats);
        setTags(tagList);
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
    if (filters.tagId) count += 1;
    if (filters.occurredFrom) count += 1;
    if (filters.occurredTo) count += 1;
    if (filters.includeVoid) count += 1;
    return count;
  }, [filters]);

  const activeTag = useMemo(
    () => (filters.tagId ? tags.find((t) => t.id === filters.tagId) ?? null : null),
    [filters.tagId, tags],
  );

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
          tagId: filters.tagId || undefined,
          search: debouncedSearch || undefined,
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
      debouncedSearch,
      filters.accountId,
      filters.categoryId,
      filters.tagId,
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

  const handleTagClick = useCallback((tagId: string) => {
    setFilters((prev) => {
      const nextTagId = prev.tagId === tagId ? '' : tagId;
      const next = { ...prev, tagId: nextTagId };
      setDraftFilters(next);
      return next;
    });
  }, []);

  return (
    <div className="space-y-3.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
        <input
          type="text"
          maxLength={100}
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Buscar por descripción, categoría, cuenta o etiqueta..."
          aria-label="Buscar movimientos"
          className={cn(inputWhiteClass, 'pl-9 pr-9 shadow-sm')}
        />
        {searchInput && (
          <button
            type="button"
            onClick={() => {
              setSearchInput('');
              setDebouncedSearch('');
            }}
            aria-label="Limpiar búsqueda"
            title="Limpiar búsqueda"
            className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-600 dark:hover:text-gray-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <FilterChips<TypeFilter>
          ariaLabel="Filtrar por tipo"
          scrollable
          value={typeFilter}
          onChange={setTypeFilter}
          options={TRANSACTION_TYPE_CHIPS.map((chip) => ({
            id: chip.id,
            label: chip.label,
            activeClassName:
              chip.id === 'expense'
                ? 'border-rose-600 bg-rose-600 text-white shadow-sm'
                : chip.id === 'income'
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                  : 'border-blue-600 bg-blue-600 text-white shadow-sm',
          }))}
        />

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

      {activeTag && (
        <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
          <span>Etiqueta activa:</span>
          <button
            type="button"
            onClick={() => handleTagClick(activeTag.id)}
            title="Quitar filtro de etiqueta"
            className="inline-flex items-center rounded-full transition-opacity hover:opacity-80"
          >
            <Badge
              variant={TAG_COLOR_BADGE_VARIANT[activeTag.color]}
              className="gap-1 py-0.5 text-[11px]"
            >
              <span>#{activeTag.name}</span>
              <X className="h-3 w-3" />
            </Badge>
          </button>
        </div>
      )}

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
              (typeFilter !== 'all' ||
                activeFilterCount > 0 ||
                debouncedSearch !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('all');
                    setSearchInput('');
                    setDebouncedSearch('');
                    setFilters(EMPTY_FILTERS);
                    setDraftFilters(EMPTY_FILTERS);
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
                onTagClick={handleTagClick}
              />
            ))}
          </ul>
        )}
      </Card>

      {hasMore && !loading && (
        <LoadMoreButton
          loading={loadingMore}
          onClick={() => {
            void fetchPage(offset, true);
          }}
          loadedCount={offset}
          totalCount={total}
        />
      )}

      <TransactionFiltersDrawer
        open={filterOpen}
        draft={draftFilters}
        accounts={accounts}
        categories={categories}
        tags={tags}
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
