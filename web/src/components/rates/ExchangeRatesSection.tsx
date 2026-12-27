import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Coins, Pencil, Plus } from 'lucide-react';
import { api } from '../../lib/api';
import { DEFAULT_PAGE_SIZE } from '../../lib/constants';
import { formatDate, formatRateValue } from '../../lib/format';
import type { ExchangeRate } from '../../types/models';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { IconButton } from '../ui/IconButton';
import { LoadMoreButton } from '../ui/LoadMoreButton';
import { ExchangeRateFormModal } from './ExchangeRateFormModal';

export interface ExchangeRatesSectionProps {
  refreshKey: number;
  onChanged: () => void;
}

export function ExchangeRatesSection({
  refreshKey,
  onChanged,
}: ExchangeRatesSectionProps) {
  const [rates, setRates] = useState<ExchangeRate[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExchangeRate | null>(null);

  const fetchRates = useCallback(async (nextOffset: number, append: boolean) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await api.listExchangeRates({
        limit: DEFAULT_PAGE_SIZE,
        offset: nextOffset,
      });
      setTotal(res.pagination.total);
      setOffset(nextOffset + res.data.length);
      setRates((prev) => (append ? [...prev, ...res.data] : res.data));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar las cotizaciones.',
      );
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void fetchRates(0, false);
  }, [fetchRates, refreshKey]);

  const hasMore = offset < total;

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
          {total} {total === 1 ? 'registro' : 'registros'}
        </span>

        <IconButton
          label="Nueva cotización"
          variant="primary"
          size="md"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
        </IconButton>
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
          />
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {rates.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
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
                  <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    {formatDate(item.effectiveDate)}
                    {item.notes ? ` · ${item.notes}` : ''}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm font-bold text-gray-900 tabular-nums dark:text-white">
                    {formatRateValue(item.rate)}
                  </span>
                  <IconButton
                    label="Editar cotización"
                    onClick={() => {
                      setEditing(item);
                      setModalOpen(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </IconButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {hasMore && !loading && (
        <LoadMoreButton
          loading={loadingMore}
          onClick={() => {
            void fetchRates(offset, true);
          }}
          loadedCount={offset}
          totalCount={total}
        />
      )}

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
