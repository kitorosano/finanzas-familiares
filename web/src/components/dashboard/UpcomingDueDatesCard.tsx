import { CalendarClock, ChevronRight, CreditCard } from 'lucide-react';
import { PAYMENT_STATUS_META } from '../../lib/constants';
import { cn, formatDate, formatMoney } from '../../lib/format';
import type { CurrencyCode, DashboardSummary } from '../../types/models';
import { Card, CardHeader } from '../ui/Card';
import { IconButton } from '../ui/IconButton';

export interface UpcomingDueDatesCardProps {
  dueDates: DashboardSummary['upcomingDueDates'];
  baseCurrency: CurrencyCode;
  onOpenCards?: () => void;
}

export function UpcomingDueDatesCard({
  dueDates,
  baseCurrency,
  onOpenCards,
}: UpcomingDueDatesCardProps) {
  if (dueDates.length === 0) return null;

  return (
    <Card className="lg:col-span-5">
      <CardHeader
        icon={CalendarClock}
        iconClassName="h-4 w-4 text-rose-600 dark:text-rose-400"
        title="Vencimientos"
        count={dueDates.length}
        countClassName="bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300"
        action={
          onOpenCards ? (
            <IconButton label="Ver tarjetas" onClick={onOpenCards}>
              <ChevronRight className="h-4 w-4" />
            </IconButton>
          ) : undefined
        }
      />

      <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
        {dueDates.map((item) => {
          const statusMeta =
            PAYMENT_STATUS_META[item.paymentStatus] ??
            PAYMENT_STATUS_META.pending;
          const isForeign = item.currencyCode !== baseCurrency;

          return (
            <li
              key={item.statementId}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400">
                  <CreditCard className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-gray-900 dark:text-white">
                    {item.accountName}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {formatDate(item.dueDate)}
                    </span>
                    <span
                      className={cn(
                        'rounded-full border px-1.5 py-0.5 text-[10px] font-medium',
                        statusMeta.className,
                      )}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <div className="text-sm font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                  {formatMoney(item.outstandingAmount, item.currencyCode)}
                </div>
                {isForeign && item.outstandingAmountBase !== null && (
                  <div className="mt-0.5 text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                    ≈ {formatMoney(item.outstandingAmountBase, baseCurrency)}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
