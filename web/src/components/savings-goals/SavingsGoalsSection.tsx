import { useCallback, useEffect, useRef, useState } from 'react';
import { History, Pencil, PiggyBank, Plus } from 'lucide-react';
import { api } from '../../lib/api';
import { SAVINGS_GOAL_STATUS_META } from '../../lib/constants';
import { cn, formatDate, formatMoney, formatPercent } from '../../lib/format';
import type {
  Account,
  CurrencyCode,
  SavingsGoal,
  SavingsGoalStatus,
} from '../../types/models';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { FilterChips } from '../ui/FilterChips';
import { IconButton } from '../ui/IconButton';
import { SwipeableRow } from '../ui/SwipeableRow';
import { ContributionFormModal } from './ContributionFormModal';
import { GoalContributionsDrawer } from './GoalContributionsDrawer';
import { SavingsGoalFormModal } from './SavingsGoalFormModal';

export interface SavingsGoalsSectionProps {
  accounts: Account[];
  baseCurrencyCode: CurrencyCode;
  refreshKey: number;
  onChanged: () => void;
  createTrigger?: number;
}

const STATUS_FILTERS: Array<{ id: 'all' | SavingsGoalStatus; label: string }> = [
  { id: 'active', label: 'Activos' },
  { id: 'all', label: 'Todos' },
  { id: 'completed', label: 'Completados' },
  { id: 'paused', label: 'Pausados' },
  { id: 'cancelled', label: 'Cancelados' },
];

export function SavingsGoalsSection({
  accounts,
  baseCurrencyCode,
  refreshKey,
  onChanged,
  createTrigger,
}: SavingsGoalsSectionProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | SavingsGoalStatus>('active');
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [historyGoal, setHistoryGoal] = useState<SavingsGoal | null>(null);
  const lastTriggerRef = useRef(createTrigger ?? 0);

  useEffect(() => {
    if (
      createTrigger &&
      createTrigger > 0 &&
      createTrigger !== lastTriggerRef.current
    ) {
      lastTriggerRef.current = createTrigger;
      setEditingGoal(null);
      setFormOpen(true);
    }
  }, [createTrigger]);

  const loadGoals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listSavingsGoals({
        status: statusFilter === 'all' ? undefined : statusFilter,
        limit: 100,
      });
      setGoals(res.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron cargar los objetivos.',
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadGoals();
  }, [loadGoals, refreshKey]);

  const handleSaved = () => {
    void loadGoals();
    onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <FilterChips<'all' | SavingsGoalStatus>
          ariaLabel="Filtrar objetivos"
          scrollable
          options={STATUS_FILTERS}
          value={statusFilter}
          onChange={setStatusFilter}
        />
      </div>

      {error && (
        <ErrorAlert
          message={error}
          onRetry={() => {
            void loadGoals();
          }}
        />
      )}

      <Card>
        {loading && goals.length === 0 ? (
          <div className="space-y-3 p-4">
            <div className="h-24 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
            <div className="h-24 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-700" />
          </div>
        ) : goals.length === 0 ? (
          <EmptyState
            icon={PiggyBank}
            message="No hay objetivos para este filtro"
          />
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
            {goals.map((g) => {
              const pct = Math.min(
                Math.max(Number(g.progressPercentage) || 0, 0),
                100,
              );
              const meta = SAVINGS_GOAL_STATUS_META[g.status];
              return (
                <li key={g.id}>
                  <SwipeableRow
                    leftActions={
                      g.status === 'active'
                        ? [
                            {
                              id: 'contribute',
                              label: 'Aportar',
                              icon: Plus,
                              tone: 'success',
                              onClick: () => setContribGoal(g),
                            },
                          ]
                        : undefined
                    }
                    rightActions={[
                      {
                        id: 'history',
                        label: 'Aportes',
                        icon: History,
                        tone: 'primary',
                        onClick: () => setHistoryGoal(g),
                      },
                    ]}
                    className="hover:bg-gray-50/80 dark:hover:bg-gray-700/40"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setEditingGoal(g);
                        setFormOpen(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setEditingGoal(g);
                          setFormOpen(true);
                        }
                      }}
                      className="cursor-pointer p-4 focus:outline-none focus-visible:bg-blue-50/50 dark:focus-visible:bg-blue-900/20"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                              {g.name}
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
                            {g.contributionCount} aporte(s)
                            {g.targetDate ? ` · Meta ${formatDate(g.targetDate)}` : ''}
                          </div>
                        </div>

                        <div className="hidden shrink-0 items-center gap-0.5 md:flex">
                          {g.status === 'active' && (
                            <IconButton
                              label="Registrar aporte"
                              variant="success"
                              onClick={(e) => {
                                e.stopPropagation();
                                setContribGoal(g);
                              }}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </IconButton>
                          )}
                          <IconButton
                            label="Ver aportes"
                            onClick={(e) => {
                              e.stopPropagation();
                              setHistoryGoal(g);
                            }}
                          >
                            <History className="h-3.5 w-3.5" />
                          </IconButton>
                          <IconButton
                            label="Editar objetivo"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingGoal(g);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </IconButton>
                        </div>
                      </div>

                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="mt-1.5 flex items-center justify-between text-xs tabular-nums">
                        <span className="text-gray-600 dark:text-gray-300">
                          {formatMoney(g.contributedAmount, g.currencyCode)} /{' '}
                          {formatMoney(g.targetAmount, g.currencyCode)}
                        </span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {formatPercent(g.progressPercentage, 0)}
                        </span>
                      </div>
                    </div>
                  </SwipeableRow>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <SavingsGoalFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingGoal(null);
        }}
        baseCurrencyCode={baseCurrencyCode}
        initialGoal={editingGoal}
        onSaved={handleSaved}
      />

      <ContributionFormModal
        open={contribGoal !== null}
        onClose={() => setContribGoal(null)}
        goal={contribGoal}
        accounts={accounts}
        baseCurrencyCode={baseCurrencyCode}
        onSaved={handleSaved}
      />

      <GoalContributionsDrawer
        open={historyGoal !== null}
        onClose={() => setHistoryGoal(null)}
        goal={historyGoal}
        refreshKey={refreshKey}
        onAddContribution={(goal) => setContribGoal(goal)}
        onChanged={handleSaved}
      />
    </div>
  );
}
