import { useCallback, useEffect, useState } from 'react';
import { History, Loader2 } from 'lucide-react';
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

export interface RecurringExecutionsDrawerProps {
  open: boolean;
  onClose: () => void;
  item: RecurringTransaction | null;
  refreshKey: number;
}

export function RecurringExecutionsDrawer({
  open,
  onClose,
  item,
  refreshKey,
}: RecurringExecutionsDrawerProps) {
  const [statusFilter, setStatusFilter] = useState<
    'all' | RecurringTransactionExecutionStatus
  >('all');
  const [rows, setRows] = useState<RecurringTransactionExecutionHistory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const status = statusFilter === 'all' ? undefined : statusFilter;
      const res = item
        ? await api.listRecurringTransactionExecutionsById(item.id, {
            status,
            limit: 50,
          })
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
  }, [item, statusFilter]);

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open, load, refreshKey]);

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={item ? `Ejecuciones · ${item.description}` : 'Historial de ejecuciones'}
      size="lg"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'Todas' },
              { id: 'succeeded', label: 'Exitosas' },
              { id: 'failed', label: 'Fallidas' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                statusFilter === f.id
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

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
