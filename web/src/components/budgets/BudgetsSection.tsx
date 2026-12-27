import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RotateCcw,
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
import { Card, CardHeader } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { IconButton } from '../ui/IconButton';
import { BudgetFormModal } from './BudgetFormModal';

export interface BudgetsSectionProps {
  categories: Category[];
  baseCurrencyCode: CurrencyCode;
  refreshKey: number;
  onChanged: () => void;
}

export function BudgetsSection({
  categories,
  baseCurrencyCode,
  refreshKey,
  onChanged,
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

  const toggleActive = async (budget: Budget) => {
    try {
      await api.updateBudget(budget.id, { isActive: !budget.isActive });
      void loadBudgets();
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar el presupuesto.',
      );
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
              'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
              showAllPeriods
                ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/60 dark:bg-blue-900/30 dark:text-blue-300'
                : 'border-gray-200 bg-white text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300',
            )}
          >
            {showAllPeriods ? 'Por mes' : 'Todos'}
          </button>
          <IconButton
            label={includeInactive ? 'Ocultar inactivos' : 'Mostrar inactivos'}
            variant="outline"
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
        <CardHeader
          icon={Target}
          iconClassName="h-4 w-4 text-amber-600 dark:text-amber-400"
          title="Presupuestos"
          count={budgets.length}
          action={
            <IconButton
              label="Nuevo presupuesto"
              variant="primary"
              onClick={() => {
                setEditing(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
            </IconButton>
          }
        />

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
                <li
                  key={b.id}
                  className={cn('p-4', !b.isActive && 'opacity-60')}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                          {b.name || b.categoryName}
                        </span>
                        {b.name && (
                          <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                            {b.categoryName}
                          </span>
                        )}
                        {!b.isActive && (
                          <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500 dark:bg-gray-700 dark:text-gray-400">
                            Inactivo
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                        {formatDate(b.periodStart)} — {formatDate(b.periodEnd)}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <IconButton
                        label="Editar presupuesto"
                        onClick={() => {
                          setEditing(b);
                          setModalOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </IconButton>
                      <IconButton
                        label={b.isActive ? 'Desactivar' : 'Reactivar'}
                        variant={b.isActive ? 'danger' : 'success'}
                        onClick={() => void toggleActive(b)}
                      >
                        {b.isActive ? (
                          <Archive className="h-4 w-4" />
                        ) : (
                          <RotateCcw className="h-4 w-4" />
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
