import { useCallback, useEffect, useState } from 'react';
import { Ban, Loader2, Plus, PiggyBank } from 'lucide-react';
import { api } from '../../lib/api';
import { cn, formatDate, formatMoney } from '../../lib/format';
import type { SavingsGoal, SavingsGoalContribution } from '../../types/models';
import { DrawerModal } from '../DrawerModal';
import { EmptyState } from '../ui/EmptyState';
import { ErrorAlert } from '../ui/ErrorAlert';
import { inputClass } from '../ui/FormFields';
import { IconButton } from '../ui/IconButton';

export interface GoalContributionsDrawerProps {
  open: boolean;
  onClose: () => void;
  goal: SavingsGoal | null;
  refreshKey: number;
  onAddContribution: (goal: SavingsGoal) => void;
  onChanged: () => void;
}

export function GoalContributionsDrawer({
  open,
  onClose,
  goal,
  refreshKey,
  onAddContribution,
  onChanged,
}: GoalContributionsDrawerProps) {
  const [items, setItems] = useState<SavingsGoalContribution[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voidingId, setVoidingId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [submittingVoid, setSubmittingVoid] = useState(false);

  const load = useCallback(async () => {
    if (!goal) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.listSavingsGoalContributions(goal.id, { limit: 100 });
      setItems(res.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron cargar los aportes.',
      );
    } finally {
      setLoading(false);
    }
  }, [goal]);

  useEffect(() => {
    if (!open) {
      setVoidingId(null);
      setVoidReason('');
      return;
    }
    void load();
  }, [open, load, refreshKey]);

  const confirmVoid = async (contributionId: string) => {
    if (!goal || !voidReason.trim()) return;
    setSubmittingVoid(true);
    setError(null);
    try {
      await api.voidSavingsGoalContribution(
        goal.id,
        contributionId,
        voidReason.trim(),
      );
      setVoidingId(null);
      setVoidReason('');
      void load();
      onChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo anular el aporte.',
      );
    } finally {
      setSubmittingVoid(false);
    }
  };

  if (!goal) return null;

  return (
    <DrawerModal
      open={open}
      onClose={onClose}
      title={`Aportes · ${goal.name}`}
      size="lg"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs dark:border-gray-700 dark:bg-gray-700/40">
          <div className="tabular-nums">
            <span className="font-semibold text-gray-900 dark:text-white">
              {formatMoney(goal.contributedAmount, goal.currencyCode)}
            </span>{' '}
            <span className="text-gray-500 dark:text-gray-400">
              de {formatMoney(goal.targetAmount, goal.currencyCode)}
            </span>
          </div>
          {goal.status === 'active' && (
            <button
              type="button"
              onClick={() => onAddContribution(goal)}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Aportar</span>
            </button>
          )}
        </div>

        {error && <ErrorAlert message={error} />}

        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={PiggyBank}
            message="Aún no hay aportes registrados"
            className="py-8"
          />
        ) : (
          <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-700/70 dark:border-gray-700">
            {items.map((c) => {
              const isVoid = c.status === 'void';
              const isVoiding = voidingId === c.id;
              return (
                <li key={c.id} className={cn('p-3 text-xs', isVoid && 'opacity-60')}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-gray-900 dark:text-white">
                          {c.sourceAccountName && c.destinationAccountName
                            ? `${c.sourceAccountName} → ${c.destinationAccountName}`
                            : 'Aporte'}
                        </span>
                        {isVoid && (
                          <span className="rounded-full bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                            Anulado
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                        {formatDate(c.transactionOccurredAt ?? c.contributedAt)}
                        {c.notes ? ` · ${c.notes}` : ''}
                      </div>
                      {isVoid && c.voidReason && (
                        <div className="mt-0.5 text-[11px] text-rose-600 dark:text-rose-400">
                          Motivo: {c.voidReason}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={cn(
                          'font-semibold tabular-nums',
                          isVoid
                            ? 'text-gray-400 line-through'
                            : 'text-emerald-600 dark:text-emerald-400',
                        )}
                      >
                        {formatMoney(c.amount, c.currencyCode)}
                      </span>
                      {!isVoid && (
                        <IconButton
                          label="Anular aporte"
                          variant="danger"
                          onClick={() => {
                            setVoidingId(isVoiding ? null : c.id);
                            setVoidReason('');
                          }}
                        >
                          <Ban className="h-3.5 w-3.5" />
                        </IconButton>
                      )}
                    </div>
                  </div>

                  {isVoiding && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <input
                        type="text"
                        value={voidReason}
                        onChange={(e) => setVoidReason(e.target.value)}
                        placeholder="Motivo de anulación"
                        className={inputClass}
                      />
                      <button
                        type="button"
                        disabled={submittingVoid || !voidReason.trim()}
                        onClick={() => void confirmVoid(c.id)}
                        className="shrink-0 rounded-xl bg-rose-600 px-3 py-2 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        {submittingVoid ? '...' : 'Anular'}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </DrawerModal>
  );
}
