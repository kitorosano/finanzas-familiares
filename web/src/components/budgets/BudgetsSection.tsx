import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Pencil,
  Target,
} from 'lucide-react';
import { api } from '../../lib/api';
import {
  cn,
  formatDate,
  formatMonthLabel,
  formatMoney,
  formatPercent,
  monthRange,
} from '../../lib/format';
import type { Budget, Category, CurrencyCode } from '../../types/models';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { IconButton } from '../ui/IconButton';
import { SwipeableRow } from '../ui/SwipeableRow';
import { BudgetFormModal } from './BudgetFormModal';

export interface BudgetsSectionProps {
  categories: Category[];
  baseCurrencyCode: CurrencyCode;
  refreshKey: number;
  onChanged: () => void;
  createTrigger?: number;
}

export function BudgetsSection({
  categories,
  baseCurrencyCode,
  refreshKey,
  onChanged,
  createTrigger,
}: BudgetsSectionProps) {
  const now = useMemo(() => new Date(), []);
  const [selectedMonth, setSelectedMonth] = useState({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [showAllPeriods, setShowAllPeriods] = useState(false);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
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

  const range = useMemo(
    () => monthRange(selectedMonth.year, selectedMonth.month),
    [selectedMonth.year, selectedMonth.month],
  );

  const loadBudgets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listBudgets({
        includeInactive,
        periodFrom: showAllPeriods ? undefined : range.from,
        periodTo: showAllPeriods ? undefined : range.to,
        limit: 100,
      });
      setBudgets(res.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudieron cargar los presupuestos.',
      );
    } finally {
      setLoading(false);
    }
  }, [includeInactive, showAllPeriods, range.from, range.to]);

  useEffect(() => {
    void loadBudgets();
  }, [loadBudgets, refreshKey]);

  const shiftMonth = (delta: number) => {
    setSelectedMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const handleToggleActive = async (budget: Budget) => {
    setTogglingId(budget.id);
    setError(null);
    try {
      await api.updateBudget(budget.id, { isActive: !budget.isActive });
      void loadBudgets();
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar el estado del presupuesto.',
      );
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 shadow-sm dark:border-gray-700 dark:bg-gray-800">
        {showAllPeriods ? (
          <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
            Todos los períodos
          </span>
        ) : (
          <div className="flex items-center gap-1">
            <IconButton label="Mes anterior" onClick={() => shiftMonth(-1)}>
              <ChevronLeft className="h-4 w-4" />
            </IconButton>
            <span className="min-w-[120px] text-center text-sm font-semibold text-gray-900 dark:text-white">
              {formatMonthLabel(selectedMonth.year, selectedMonth.month)}
            </span>
            <IconButton label="Mes siguiente" onClick={() => shiftMonth(1)}>
              <ChevronRight className="h-4 w-4" />
            </IconButton>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowAllPeriods((v) => !v)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
              showAllPeriods
                ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700',
            )}
          >
            {showAllPeriods ? 'Por mes' : 'Todos'}
          </button>
          <IconButton
            label={includeInactive ? 'Ocultar inactivos' : 'Mostrar inactivos'}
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
            void loadBudgets();
          }}
        />
      )}

      <Card>
        {loading && budgets.length === 0 ? (
          <div className="space-y-3 p-4">
            <div className="h-20 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
            <div className="h-20 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
          </div>
        ) : budgets.length === 0 ? (
          <EmptyState
            icon={Target}
            message="No hay presupuestos para este filtro"
          />
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {budgets.map((b) => {
              const pct = Number(b.executionPercentage);
              const hasPct = b.executionPercentage !== null && Number.isFinite(pct);
              const barColor = !hasPct
                ? 'bg-gray-300 dark:bg-gray-600'
                : pct >= 100
                  ? 'bg-rose-500'
                  : pct >= 75
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';

              return (
                <li key={b.id}>
                  <SwipeableRow
                    rightActions={[
                      {
                        id: 'toggle',
                        label: b.isActive ? 'Desactivar' : 'Activar',
                        icon: b.isActive ? EyeOff : Eye,
                        tone: b.isActive ? 'warning' : 'success',
                        disabled: togglingId === b.id,
                        onClick: () => {
                          void handleToggleActive(b);
                        },
                      },
                    ]}
                    className={cn(
                      'hover:bg-gray-50/80 dark:hover:bg-gray-700/40',
                      !b.isActive && 'opacity-60',
                    )}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setEditing(b);
                        setModalOpen(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setEditing(b);
                          setModalOpen(true);
                        }
                      }}
                      className="block w-full cursor-pointer p-4 text-left transition-colors focus:outline-none focus-visible:bg-blue-50/50 dark:focus-visible:bg-blue-900/20"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                              {b.name || b.categoryName}
                            </span>
                            {b.name && <Badge variant="neutral">{b.categoryName}</Badge>}
                            {!b.isActive && <Badge variant="neutral">Inactivo</Badge>}
                          </div>
                          <div className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                            {formatDate(b.periodStart)} — {formatDate(b.periodEnd)}
                          </div>
                        </div>

                        <div className="hidden shrink-0 items-center gap-0.5 md:flex">
                          <IconButton
                            label="Editar presupuesto"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditing(b);
                              setModalOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </IconButton>
                          <IconButton
                            label={b.isActive ? 'Desactivar presupuesto' : 'Activar presupuesto'}
                            loading={togglingId === b.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleActive(b);
                            }}
                          >
                            {b.isActive ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </IconButton>
                        </div>
                      </div>

                      {b.conversionStatus === 'missing_rate' ? (
                        <div className="mt-2 inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[11px] text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                          <AlertTriangle className="h-3 w-3" />
                          <span>Falta cotización para {b.currencyCode}</span>
                        </div>
                      ) : (
                        <>
                          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all',
                                barColor,
                              )}
                              style={{
                                width: `${hasPct ? Math.min(Math.max(pct, 0), 100) : 0}%`,
                              }}
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-xs tabular-nums">
                            <span className="text-gray-600 dark:text-gray-300">
                              {formatMoney(b.spentAmountBase, baseCurrencyCode)} /{' '}
                              {formatMoney(b.amountBase ?? b.amount, b.amountBase ? baseCurrencyCode : b.currencyCode)}
                            </span>
                            <span className="font-semibold text-gray-900 dark:text-white">
                              {hasPct ? formatPercent(pct, 0) : '—'}
                            </span>
                          </div>
                          {b.remainingAmountBase !== null && (
                            <div className="mt-0.5 text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                              {Number(b.remainingAmountBase) >= 0
                                ? `Disponible: ${formatMoney(b.remainingAmountBase, baseCurrencyCode)}`
                                : `Excedido por: ${formatMoney(Math.abs(Number(b.remainingAmountBase)), baseCurrencyCode)}`}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </SwipeableRow>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <BudgetFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        categories={categories}
        baseCurrencyCode={baseCurrencyCode}
        initialBudget={editing}
        onSaved={() => {
          void loadBudgets();
          onChanged();
        }}
      />
    </div>
  );
}
