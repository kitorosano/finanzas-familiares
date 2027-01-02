import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  Pencil,
  Play,
  Repeat,
} from 'lucide-react';
import { api } from '../../lib/api';
import { cn, formatDate, formatFrequency, formatMoney } from '../../lib/format';
import type {
  Account,
  Category,
  RecurringTransaction,
  RecurringTransactionExecutionResult,
} from '../../types/models';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { IconButton } from '../ui/IconButton';
import { SwipeableRow } from '../ui/SwipeableRow';
import { RecurringExecutionsDrawer } from './RecurringExecutionsDrawer';
import { RecurringFormModal } from './RecurringFormModal';

export interface RecurringSectionProps {
  accounts: Account[];
  categories: Category[];
  refreshKey: number;
  onChanged: () => void;
  createTrigger?: number;
}

export function RecurringSection({
  accounts,
  categories,
  refreshKey,
  onChanged,
  createTrigger,
}: RecurringSectionProps) {
  const [items, setItems] = useState<RecurringTransaction[]>([]);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [execResult, setExecResult] =
    useState<RecurringTransactionExecutionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RecurringTransaction | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const lastTriggerRef = useRef(createTrigger ?? 0);

  useEffect(() => {
    if (
      createTrigger &&
      createTrigger > 0 &&
      createTrigger !== lastTriggerRef.current
    ) {
      lastTriggerRef.current = createTrigger;
      setEditingItem(null);
      setFormOpen(true);
    }
  }, [createTrigger]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listRecurringTransactions({
        includeInactive,
        limit: 100,
      });
      setItems(res.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar los movimientos recurrentes.',
      );
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    void loadItems();
  }, [loadItems, refreshKey]);

  const handleExecuteDue = async () => {
    setExecuting(true);
    setError(null);
    setExecResult(null);
    try {
      const result = await api.executeDueRecurringTransactions();
      setExecResult(result);
      void loadItems();
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron ejecutar las recurrencias vencidas.',
      );
    } finally {
      setExecuting(false);
    }
  };

  const handleToggleActive = async (item: RecurringTransaction) => {
    setTogglingId(item.id);
    setError(null);
    try {
      await api.updateRecurringTransaction(item.id, {
        isActive: !item.isActive,
      });
      void loadItems();
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar el estado del recurrente.',
      );
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
          {items.length} {items.length === 1 ? 'recurrente' : 'recurrentes'}
        </span>
        <div className="flex items-center gap-1.5">
          <IconButton
            label="Ejecutar vencidas"
            variant="outline"
            size="md"
            loading={executing}
            onClick={() => void handleExecuteDue()}
          >
            <Play className="h-4 w-4" />
          </IconButton>
          <IconButton
            label="Historial global"
            variant="outline"
            size="md"
            onClick={() => setHistoryOpen(true)}
          >
            <History className="h-4 w-4" />
          </IconButton>
          <IconButton
            label={includeInactive ? 'Ocultar pausados' : 'Mostrar pausados'}
            variant="outline"
            size="md"
            active={includeInactive}
            onClick={() => setIncludeInactive((v) => !v)}
          >
            {includeInactive ? (
              <Eye className="h-4 w-4" />
            ) : (
              <EyeOff className="h-4 w-4" />
            )}
          </IconButton>
        </div>
      </div>

      {error && (
        <ErrorAlert
          message={error}
          onRetry={() => {
            void loadItems();
          }}
        />
      )}

      {execResult && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 dark:border-emerald-800/50 dark:bg-emerald-900/30 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            Procesadas: <strong>{execResult.processed}</strong> · Exitosas:{' '}
            <strong>{execResult.succeeded}</strong> · Fallidas:{' '}
            <strong>{execResult.failed}</strong> · Omitidas:{' '}
            <strong>{execResult.skipped}</strong>
          </span>
        </div>
      )}

      <Card>
        {loading && items.length === 0 ? (
          <div className="space-y-3 p-4">
            <div className="h-20 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
            <div className="h-20 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Repeat}
            message="No hay movimientos recurrentes configurados"
          />
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {items.map((item) => (
              <li key={item.id}>
                <SwipeableRow
                  leftActions={
                    item.isActive
                      ? [
                          {
                            id: 'execute',
                            label: 'Ejecutar',
                            icon: Play,
                            tone: 'success',
                            disabled: executing,
                            onClick: () => {
                              void handleExecuteDue();
                            },
                          },
                        ]
                      : undefined
                  }
                  rightActions={[
                    {
                      id: 'toggle',
                      label: item.isActive ? 'Pausar' : 'Activar',
                      icon: item.isActive ? EyeOff : Eye,
                      tone: item.isActive ? 'warning' : 'success',
                      disabled: togglingId === item.id,
                      onClick: () => {
                        void handleToggleActive(item);
                      },
                    },
                    {
                      id: 'history',
                      label: 'Historial',
                      icon: History,
                      tone: 'primary',
                      onClick: () => setHistoryOpen(true),
                    },
                  ]}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setEditingItem(item);
                      setFormOpen(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setEditingItem(item);
                        setFormOpen(true);
                      }
                    }}
                    className={cn(
                      'block w-full cursor-pointer p-4 text-left transition-colors focus:outline-none focus-visible:bg-blue-50/50 dark:focus-visible:bg-blue-900/20 md:hover:bg-gray-50 md:dark:hover:bg-gray-700/40',
                      !item.isActive && 'opacity-60',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                            {item.description}
                          </span>
                          <Badge variant="violet">
                            {formatFrequency(item.frequency, item.intervalValue)}
                          </Badge>
                          {!item.isActive && <Badge variant="neutral">Pausado</Badge>}
                        </div>
                        <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                          {item.accountName} · {item.categoryName}
                        </div>
                        <div className="mt-0.5 text-[11px] text-gray-400 dark:text-gray-500">
                          Próxima: {formatDate(item.nextOccurrence)}
                          {item.endDate ? ` · Fin: ${formatDate(item.endDate)}` : ''}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={cn(
                            'text-sm font-semibold tabular-nums',
                            item.transactionType === 'income'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400',
                          )}
                        >
                          {item.transactionType === 'income' ? '+' : '-'}
                          {formatMoney(item.amount, item.currencyCode)}
                        </span>

                        <div className="hidden items-center gap-0.5 md:flex">
                          {item.isActive && (
                            <IconButton
                              label="Ejecutar vencidas"
                              variant="success"
                              loading={executing}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleExecuteDue();
                              }}
                            >
                              <Play className="h-3.5 w-3.5" />
                            </IconButton>
                          )}
                          <IconButton
                            label="Ver historial"
                            onClick={(e) => {
                              e.stopPropagation();
                              setHistoryOpen(true);
                            }}
                          >
                            <History className="h-3.5 w-3.5" />
                          </IconButton>
                          <IconButton
                            label={item.isActive ? 'Pausar recurrente' : 'Activar recurrente'}
                            loading={togglingId === item.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleActive(item);
                            }}
                          >
                            {item.isActive ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </IconButton>
                          <IconButton
                            label="Editar recurrente"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingItem(item);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </IconButton>
                        </div>
                      </div>
                    </div>
                  </div>
                </SwipeableRow>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <RecurringFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingItem(null);
        }}
        accounts={accounts}
        categories={categories}
        initialItem={editingItem}
        onSaved={() => {
          void loadItems();
          onChanged();
        }}
      />

      <RecurringExecutionsDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        initialItems={items}
        refreshKey={refreshKey}
      />
    </div>
  );
}
