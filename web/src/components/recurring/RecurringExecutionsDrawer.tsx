import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronUp, History, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { EXECUTION_STATUS_META } from '../../lib/constants';
import { cn, formatDate, formatDateTime, formatMoney } from '../../lib/format';
import type {
  RecurringTransaction,
  RecurringTransactionExecutionHistory,
  RecurringTransactionExecutionStatus,
} from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FilterChips } from '../ui/FilterChips';
import { inputWhiteClass } from '../ui/FormFields';

export interface RecurringExecutionsDrawerProps {
  open: boolean;
  onClose: () => void;
  refreshKey: number;
  initialItems?: RecurringTransaction[];
}

export function RecurringExecutionsDrawer({
  open,
  onClose,
  refreshKey,
  initialItems,
}: RecurringExecutionsDrawerProps) {
  const [expanded, setExpanded] = useState(false);
  const [selectedRecurringId, setSelectedRecurringId] = useState('');
  const [allRecurrings, setAllRecurrings] = useState<RecurringTransaction[]>(
    initialItems ?? [],
  );
  const [statusFilter, setStatusFilter] = useState<
    'all' | RecurringTransactionExecutionStatus
  >('all');
  const [rows, setRows] = useState<RecurringTransactionExecutionHistory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setExpanded(false);
      return;
    }
    if (initialItems) {
      setAllRecurrings(initialItems);
    }
    let active = true;
    api
      .listRecurringTransactions({ includeInactive: true, limit: 100 })
      .then((res) => {
        if (active) setAllRecurrings(res.data);
      })
      .catch(() => {
        // Non-fatal: keep initialItems if any
      });
    return () => {
      active = false;
    };
  }, [open, initialItems]);

  const selectedRecurring = useMemo(
    () => allRecurrings.find((r) => r.id === selectedRecurringId) ?? null,
    [allRecurrings, selectedRecurringId],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const status = statusFilter === 'all' ? undefined : statusFilter;
      const res = selectedRecurringId
        ? await api.listRecurringTransactionExecutionsById(
            selectedRecurringId,
            {
              status,
              limit: 50,
            },
          )
        : await api.listRecurringTransactionExecutions({
            status,
            limit: 50,
          });
      setRows(res.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el historial de ejecuciones.',
      );
    } finally {
      setLoading(false);
    }
  }, [selectedRecurringId, statusFilter]);

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open, load, refreshKey]);

  const handleClose = () => {
    setExpanded(false);
    onClose();
  };

  return (
    <DrawerModal
      open={open}
      onClose={handleClose}
      title={
        selectedRecurring
          ? `Ejecuciones · ${selectedRecurring.description}`
          : 'Historial de ejecuciones'
      }
      size="lg"
      expandable
      expanded={expanded}
      onToggleExpand={() => setExpanded((prev) => !prev)}
    >
      <div className="space-y-3">
        {expanded ? (
          <select
            aria-label="Filtrar por recurrencia"
            value={selectedRecurringId}
            onChange={(e) => setSelectedRecurringId(e.target.value)}
            className={inputWhiteClass}
          >
            <option value="">Todas las recurrencias</option>
            {allRecurrings.map((rec) => (
              <option key={rec.id} value={rec.id}>
                {rec.description}
                {!rec.isActive ? ' (Pausado)' : ''}
              </option>
            ))}
          </select>
        ) : (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-dashed border-gray-300 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-600 transition-colors hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 dark:border-gray-600 dark:bg-gray-900/40 dark:text-gray-300 dark:hover:border-blue-500 dark:hover:bg-blue-900/20 dark:hover:text-blue-300"
          >
            <ChevronUp className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {selectedRecurring
                ? selectedRecurring.description
                : 'Expandir para filtrar por recurrencia'}
            </span>
          </button>
        )}

        <FilterChips<'all' | RecurringTransactionExecutionStatus>
          ariaLabel="Filtrar ejecuciones"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { id: 'all', label: 'Todas' },
            { id: 'succeeded', label: 'Exitosas' },
            { id: 'failed', label: 'Fallidas' },
          ]}
        />

        {error && <ErrorAlert message={error} />}

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={History}
            message="No hay ejecuciones registradas"
            className="py-8"
          />
        ) : (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-700/70 dark:border-gray-700">
            {rows.map((row) => {
              const meta = EXECUTION_STATUS_META[row.status];
              return (
                <li key={row.id} className="p-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-medium text-gray-900 dark:text-white">
                          {row.recurringTransactionDescription}
                        </span>
                        <span
                          className={cn(
                            'rounded-full border px-1.5 py-0.5 text-[10px] font-medium',
                            meta.className,
                          )}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                        Prog. {formatDate(row.scheduledDate)} · Intentos:{' '}
                        {row.attemptCount}
                      </div>
                      {row.executedAt && (
                        <div className="text-[11px] text-gray-400 dark:text-gray-500">
                          Ejecutada {formatDateTime(row.executedAt)}
                        </div>
                      )}
                      {row.errorMessage && (
                        <div className="mt-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                          {row.errorCode ? `[${row.errorCode}] ` : ''}
                          {row.errorMessage}
                        </div>
                      )}
                    </div>

                    <span
                      className={cn(
                        'shrink-0 font-semibold tabular-nums',
                        row.transactionType === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400',
                      )}
                    >
                      {formatMoney(row.amount, row.currencyCode)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </DrawerModal>
  );
}
