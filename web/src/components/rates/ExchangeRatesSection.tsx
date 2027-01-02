import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Coins, RotateCcw, Trash2, X } from 'lucide-react';
import { api } from '../../lib/api';
import { CURRENCIES } from '../../lib/constants';
import { groupItemsByDate } from '../../lib/dateGroups';
import { formatRateValue } from '../../lib/format';
import type { CurrencyCode, ExchangeRate } from '../../types/models';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { inputWhiteClass } from '../ui/FormFields';
import { IconButton } from '../ui/IconButton';
import { PaginationBar } from '../ui/PaginationBar';
import { SwipeableRow } from '../ui/SwipeableRow';
import { ExchangeRateFormModal } from './ExchangeRateFormModal';

const PAGE_SIZE = 10;

export interface ExchangeRatesSectionProps {
  refreshKey: number;
  onChanged: () => void;
  createTrigger?: number;
}

export function ExchangeRatesSection({
  refreshKey,
  onChanged,
  createTrigger,
}: ExchangeRatesSectionProps) {
  const [rates, setRates] = useState<ExchangeRate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [fromCurrencyCode, setFromCurrencyCode] = useState<'' | CurrencyCode>(
    '',
  );
  const [toCurrencyCode, setToCurrencyCode] = useState<'' | CurrencyCode>('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [effectiveTo, setEffectiveTo] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExchangeRate | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const lastTriggerRef = useRef(createTrigger ?? 0);

  useEffect(() => {
    if (
      createTrigger &&
      createTrigger > 0 &&
      createTrigger !== lastTriggerRef.current
    ) {
      lastTriggerRef.current = createTrigger;
      setEditing(null);
      setModalOpen(true);
    }
  }, [createTrigger]);

  const hasActiveFilters = Boolean(
    fromCurrencyCode || toCurrencyCode || effectiveFrom || effectiveTo,
  );

  const fetchRates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listExchangeRates({
        fromCurrencyCode: fromCurrencyCode || undefined,
        toCurrencyCode: toCurrencyCode || undefined,
        effectiveFrom: effectiveFrom || undefined,
        effectiveTo: effectiveTo || undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setTotal(res.pagination.total);
      setRates(res.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las cotizaciones.',
      );
    } finally {
      setLoading(false);
    }
  }, [fromCurrencyCode, toCurrencyCode, effectiveFrom, effectiveTo, page]);

  useEffect(() => {
    void fetchRates();
  }, [fetchRates, refreshKey]);

  const groupedRates = useMemo(
    () => groupItemsByDate(rates, (item) => item.effectiveDate),
    [rates],
  );

  const clearFilters = () => {
    setFromCurrencyCode('');
    setToCurrencyCode('');
    setEffectiveFrom('');
    setEffectiveTo('');
    setPage(0);
  };

  const handleDeleteRate = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      await api.deleteExchangeRate(id);
      setConfirmDeleteId(null);
      void fetchRates();
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo eliminar la cotización.',
      );
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
          {total} {total === 1 ? 'registro' : 'registros'}
        </span>

        <div className="flex items-center gap-1.5">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-600 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Limpiar</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <select
          aria-label="Filtrar moneda origen"
          value={fromCurrencyCode}
          onChange={(e) => {
            setFromCurrencyCode(e.target.value as '' | CurrencyCode);
            setPage(0);
          }}
          className={inputWhiteClass}
        >
          <option value="">Desde: Todas</option>
          {CURRENCIES.map((cur) => (
            <option key={cur} value={cur}>
              Desde: {cur}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar moneda destino"
          value={toCurrencyCode}
          onChange={(e) => {
            setToCurrencyCode(e.target.value as '' | CurrencyCode);
            setPage(0);
          }}
          className={inputWhiteClass}
        >
          <option value="">Hacia: Todas</option>
          {CURRENCIES.map((cur) => (
            <option key={cur} value={cur}>
              Hacia: {cur}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label="Fecha desde"
          title="Fecha desde"
          value={effectiveFrom}
          onChange={(e) => {
            setEffectiveFrom(e.target.value);
            setPage(0);
          }}
          className={inputWhiteClass}
        />

        <input
          type="date"
          aria-label="Fecha hasta"
          title="Fecha hasta"
          value={effectiveTo}
          onChange={(e) => {
            setEffectiveTo(e.target.value);
            setPage(0);
          }}
          className={inputWhiteClass}
        />
      </div>

      {error && <ErrorAlert message={error} />}

      <Card>
        {loading ? (
          <div className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between px-4 py-3"
              >
                <div className="h-4 w-32 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
                <div className="h-4 w-20 animate-pulse rounded bg-gray-100 dark:bg-gray-700" />
              </div>
            ))}
          </div>
        ) : rates.length === 0 ? (
          <EmptyState
            icon={Coins}
            message="No hay cotizaciones registradas."
            action={
              hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Limpiar filtros</span>
                </button>
              )
            }
          />
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {groupedRates.map((group) => (
              <section key={group.dateKey}>
                <div className="flex items-center justify-between bg-gray-50/90 px-4 py-1.5 text-[11px] font-semibold text-gray-500 dark:bg-gray-900/40 dark:text-gray-400">
                  <span>{group.label}</span>
                  <span className="tabular-nums">{group.items.length}</span>
                </div>
                <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
                  {group.items.map((item) => {
                    const isConfirming = confirmDeleteId === item.id;
                    return (
                      <li key={item.id}>
                        <SwipeableRow
                          disabled={isConfirming}
                          rightActions={[
                            {
                              id: 'delete',
                              label: 'Eliminar',
                              icon: Trash2,
                              tone: 'danger',
                              onClick: () => setConfirmDeleteId(item.id),
                            },
                          ]}
                          className="hover:bg-gray-50/80 dark:hover:bg-gray-700/40"
                        >
                          <div
                            role={!isConfirming ? 'button' : undefined}
                            tabIndex={!isConfirming ? 0 : undefined}
                            onClick={() => {
                              if (!isConfirming) {
                                setEditing(item);
                                setModalOpen(true);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (isConfirming) return;
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setEditing(item);
                                setModalOpen(true);
                              }
                            }}
                            className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors focus:outline-none focus-visible:bg-blue-50/50 dark:focus-visible:bg-blue-900/20"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-sm font-semibold text-gray-900 dark:text-white">
                                <span>{item.fromCurrencyCode}</span>
                                <ArrowRight className="h-3.5 w-3.5 text-gray-400" />
                                <span>{item.toCurrencyCode}</span>
                                {item.source && (
                                  <Badge variant="neutral" className="ml-1">
                                    {item.source}
                                  </Badge>
                                )}
                              </div>
                              {item.notes && (
                                <div className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
                                  {item.notes}
                                </div>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <span className="text-sm font-bold text-gray-900 tabular-nums dark:text-white">
                                {formatRateValue(item.rate)}
                              </span>

                              {isConfirming ? (
                                <div
                                  className="flex shrink-0 items-center gap-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                                    ¿Borrar?
                                  </span>
                                  <IconButton
                                    label="Confirmar borrado"
                                    variant="danger"
                                    loading={deletingId === item.id}
                                    onClick={() => {
                                      void handleDeleteRate(item.id);
                                    }}
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </IconButton>
                                  <IconButton
                                    label="Cancelar"
                                    onClick={() => setConfirmDeleteId(null)}
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </IconButton>
                                </div>
                              ) : (
                                <div className="hidden items-center md:flex">
                                  <IconButton
                                    label="Eliminar cotización"
                                    variant="danger"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setConfirmDeleteId(item.id);
                                    }}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </IconButton>
                                </div>
                              )}
                            </div>
                          </div>
                        </SwipeableRow>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Card>

      <PaginationBar
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        loading={loading}
        onPageChange={setPage}
      />

      <ExchangeRateFormModal
        open={modalOpen}
        editing={editing}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        onSaved={onChanged}
      />
    </div>
  );
}
