import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CreditCard,
  Settings,
  Target,
  X,
} from 'lucide-react';
import { cn, formatDate, formatMoney, formatPercent } from '../../lib/format';
import type { DashboardAlerts } from '../../types/models';

const DISMISS_STORAGE_KEY = 'finanzas.dashboard.alertsBanner.dismissed';

export interface AlertsBannerProps {
  alerts: DashboardAlerts | null;
  onOpenCards: () => void;
  onOpenBudgets: () => void;
  onOpenHousehold: () => void;
}

function formatDueCountdown(daysUntilDue: number): string {
  if (daysUntilDue < 0) {
    const overdue = Math.abs(daysUntilDue);
    return overdue === 1 ? 'Vencida hace 1 día' : `Vencida hace ${overdue} días`;
  }
  if (daysUntilDue === 0) return 'Vence hoy';
  if (daysUntilDue === 1) return 'Vence mañana';
  return `Vence en ${daysUntilDue} días`;
}

function buildAlertSignature(alerts: DashboardAlerts): string {
  const cardKeys = alerts.cardDueAlerts
    .map((a) => `c:${a.statementId}:${a.severity}:${a.daysUntilDue}`)
    .sort();
  const budgetKeys = alerts.budgetAlerts
    .map((a) => `b:${a.budgetId}:${a.severity}`)
    .sort();
  return [...cardKeys, ...budgetKeys].join('|');
}

function readDismissedSignature(): string | null {
  try {
    return window.sessionStorage.getItem(DISMISS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeDismissedSignature(sig: string): void {
  try {
    window.sessionStorage.setItem(DISMISS_STORAGE_KEY, sig);
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

export function AlertsBanner({
  alerts,
  onOpenCards,
  onOpenBudgets,
  onOpenHousehold,
}: AlertsBannerProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [dismissedSig, setDismissedSig] = useState<string | null>(() =>
    readDismissedSignature(),
  );

  const signature = useMemo(
    () => (alerts ? buildAlertSignature(alerts) : ''),
    [alerts],
  );

  if (!alerts) return null;

  const totalCount =
    alerts.cardDueAlerts.length + alerts.budgetAlerts.length;
  if (totalCount === 0) return null;
  if (dismissedSig && dismissedSig === signature) return null;

  const hasCritical =
    alerts.cardDueAlerts.some((a) => a.severity === 'overdue') ||
    alerts.budgetAlerts.some((a) => a.severity === 'critical');

  const handleDismiss = () => {
    setDismissedSig(signature);
    writeDismissedSignature(signature);
  };

  return (
    <section
      aria-label="Alertas activas"
      className={cn(
        'overflow-hidden rounded-xl border shadow-sm',
        hasCritical
          ? 'border-rose-200 bg-rose-50/70 dark:border-rose-800/60 dark:bg-rose-950/30'
          : 'border-amber-200 bg-amber-50/70 dark:border-amber-800/60 dark:bg-amber-950/30',
      )}
    >
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 sm:px-4">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
          aria-expanded={!collapsed}
        >
          <span
            className={cn(
              'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
              hasCritical
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                : 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300',
            )}
          >
            {hasCritical ? (
              <AlertTriangle className="h-4 w-4" />
            ) : (
              <BellRing className="h-4 w-4" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  'truncate text-xs font-semibold sm:text-sm',
                  hasCritical
                    ? 'text-rose-900 dark:text-rose-200'
                    : 'text-amber-900 dark:text-amber-200',
                )}
              >
                {totalCount === 1
                  ? '1 alerta activa'
                  : `${totalCount} alertas activas`}
              </span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                  hasCritical
                    ? 'bg-rose-200/80 text-rose-800 dark:bg-rose-900/70 dark:text-rose-200'
                    : 'bg-amber-200/80 text-amber-800 dark:bg-amber-900/70 dark:text-amber-200',
                )}
              >
                {hasCritical ? 'Atención' : 'Aviso'}
              </span>
            </div>
          </div>
          <span
            className={cn(
              'ml-auto inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md',
              hasCritical
                ? 'text-rose-700 dark:text-rose-300'
                : 'text-amber-700 dark:text-amber-300',
            )}
          >
            {collapsed ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronUp className="h-4 w-4" />
            )}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenHousehold}
            aria-label="Configurar alertas en Hogar"
            title="Configurar alertas"
            className={cn(
              'inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
              hasCritical
                ? 'text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-900/50'
                : 'text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50',
            )}
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Ocultar alertas por esta sesión"
            title="Ocultar por esta sesión"
            className={cn(
              'inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
              hasCritical
                ? 'text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-900/50'
                : 'text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50',
            )}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <ul
          className={cn(
            'divide-y border-t bg-white/80 dark:bg-gray-800/70',
            hasCritical
              ? 'divide-rose-100 border-rose-200/80 dark:divide-rose-900/40 dark:border-rose-800/50'
              : 'divide-amber-100 border-amber-200/80 dark:divide-amber-900/40 dark:border-amber-800/50',
          )}
        >
          {alerts.cardDueAlerts.map((alert) => {
            const isOverdue = alert.severity === 'overdue';
            const isForeign = alert.currencyCode !== alerts.baseCurrencyCode;
            return (
              <li key={`card-${alert.statementId}`}>
                <button
                  type="button"
                  onClick={onOpenCards}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-gray-50/90 dark:hover:bg-gray-700/40 sm:px-4"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn(
                        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                        isOverdue
                          ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300',
                      )}
                    >
                      <CreditCard className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-gray-900 dark:text-white sm:text-sm">
                          {alert.accountName}
                        </span>
                        <span
                          className={cn(
                            'rounded-full border px-1.5 py-0.5 text-[10px] font-semibold',
                            isOverdue
                              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/40 dark:text-rose-300'
                              : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-900/40 dark:text-amber-300',
                          )}
                        >
                          {formatDueCountdown(alert.daysUntilDue)}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
                        Vencimiento {formatDate(alert.dueDate)}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <div className="text-right tabular-nums">
                      <div
                        className={cn(
                          'text-xs font-semibold sm:text-sm',
                          isOverdue
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-300',
                        )}
                      >
                        {formatMoney(alert.outstandingAmount, alert.currencyCode)}
                      </div>
                      {isForeign && alert.outstandingAmountBase !== null && (
                        <div className="text-[10px] text-gray-500 dark:text-gray-400">
                          ≈{' '}
                          {formatMoney(
                            alert.outstandingAmountBase,
                            alerts.baseCurrencyCode,
                          )}
                        </div>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 text-gray-400" />
                  </div>
                </button>
              </li>
            );
          })}

          {alerts.budgetAlerts.map((alert) => {
            const isCritical = alert.severity === 'critical';
            const execPct = Number(alert.executionPercentage);
            const title = alert.name?.trim() || alert.categoryName;
            const showCategorySub =
              Boolean(alert.name?.trim()) &&
              alert.name?.trim() !== alert.categoryName;

            return (
              <li key={`budget-${alert.budgetId}`}>
                <button
                  type="button"
                  onClick={onOpenBudgets}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-gray-50/90 dark:hover:bg-gray-700/40 sm:px-4"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn(
                        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                        isCritical
                          ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-300',
                      )}
                    >
                      <Target className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-gray-900 dark:text-white sm:text-sm">
                          {title}
                        </span>
                        <span
                          className={cn(
                            'rounded-full border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
                            isCritical
                              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/40 dark:text-rose-300'
                              : 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-900/40 dark:text-amber-300',
                          )}
                        >
                          {Number.isFinite(execPct)
                            ? formatPercent(execPct, 0)
                            : '—'}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-gray-500 dark:text-gray-400">
                        {showCategorySub ? `${alert.categoryName} · ` : ''}
                        {formatMoney(
                          alert.spentAmountBase,
                          alerts.baseCurrencyCode,
                        )}{' '}
                        de{' '}
                        {formatMoney(alert.amountBase, alerts.baseCurrencyCode)}
                      </div>
                    </div>
                  </div>

                  <ChevronRight className="h-4 w-4 shrink-0 text-gray-400" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
