import { ChevronRight, PiggyBank } from 'lucide-react';
import { formatDate, formatMoney, formatPercent } from '../../lib/format';
import type { SavingsGoal } from '../../types/models';
import { Card, CardHeader } from '../ui/Card';
import { IconButton } from '../ui/IconButton';

export interface SavingsGoalsPreviewCardProps {
  goals: SavingsGoal[];
  onOpenGoals: () => void;
}

export function SavingsGoalsPreviewCard({
  goals,
  onOpenGoals,
}: SavingsGoalsPreviewCardProps) {
  if (goals.length === 0) return null;

  const shown = goals.slice(0, 4);

  return (
    <Card>
      <CardHeader
        icon={PiggyBank}
        iconClassName="h-4 w-4 text-emerald-600 dark:text-emerald-400"
        title="Objetivos de ahorro"
        count={goals.length}
        action={
          <IconButton label="Ver objetivos" onClick={onOpenGoals}>
            <ChevronRight className="h-4 w-4" />
          </IconButton>
        }
      />

      <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
        {shown.map((goal) => {
          const pct = Math.min(
            Math.max(Number(goal.progressPercentage) || 0, 0),
            100,
          );
          return (
            <div
              key={goal.id}
              className="rounded-xl border border-gray-100 bg-gray-50/70 p-3 dark:border-gray-700/70 dark:bg-gray-700/30"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                  {goal.name}
                </span>
                <span className="shrink-0 text-xs font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {formatPercent(goal.progressPercentage, 0)}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                <span>
                  {formatMoney(goal.contributedAmount, goal.currencyCode)} /{' '}
                  {formatMoney(goal.targetAmount, goal.currencyCode)}
                </span>
                {goal.targetDate && <span>{formatDate(goal.targetDate)}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
