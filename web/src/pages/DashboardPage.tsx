import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  CreditCard,
  Landmark,
  Plus,
  RefreshCw,
  Scale,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { NavTab } from '../components/AppShell';
import {
  api,
  type AccountType,
  type DashboardSummary,
  type StatementPaymentStatus,
} from '../lib/api';
import { cn, formatDate, formatMoney, monthRange } from '../lib/format';

export interface DashboardPageProps {
  refreshKey: number;
  onNavigate: (tab: NavTab) => void;
  onQuickAdd: () => void;
}

const ACCOUNT_ICON_MAP: Record<
  AccountType,
  ComponentType<{ className?: string }>
> = {
  cash: Banknote,
  bank: Landmark,
  digital_wallet: Wallet,
  credit_card: CreditCard,
  investment: TrendingUp,
  other: CircleDot,
};

const PAYMENT_STATUS_META: Record<
  StatementPaymentStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Pendiente',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800/50',
  },
  partially_paid: {
    label: 'Parcial',
    className:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/50',
  },
  paid: {
    label: 'Pagado',
    className:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800/50',
  },
};

function formatMonthLabel(year: number, monthIndex: number): string {
  const date = new Date(year, monthIndex, 1);
  const raw = new Intl.DateTimeFormat('es-UY', {
    month: 'long',
    year: 'numeric',
  }).format(date);
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export default function DashboardPage({
  refreshKey,
  onNavigate,
  onQuickAdd,
}: DashboardPageProps) {
  const now = useMemo(() => new Date(), []);
  const [selectedMonth, setSelectedMonth] = useState({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const range = useMemo(
    () => monthRange(selectedMonth.year, selectedMonth.month),
    [selectedMonth.year, selectedMonth.month],
  );

  const isCurrentMonth =
    selectedMonth.year === now.getFullYear() &&
    selectedMonth.month === now.getMonth();

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDashboardSummary(range.from, range.to);
      setSummary(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo cargar el resumen.',
      );
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary, refreshKey]);

  const shiftMonth = (delta: number) => {
    setSelectedMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const resetToCurrentMonth = () => {
    const current = new Date();
    setSelectedMonth({ year: current.getFullYear(), month: current.getMonth() });
  };

  const netCashFlow = summary ? Number(summary.cashFlow.balance) : 0;
  const baseCurrency = summary?.baseCurrencyCode ?? 'UYU';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white p-1 shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Mes anterior"
            title="Mes anterior"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetToCurrentMonth}
            disabled={isCurrentMonth}
            title={isCurrentMonth ? 'Mes actual' : 'Volver al mes actual'}
            className={cn(
              'min-w-[132px] rounded-full px-3 py-1 text-center text-sm font-semibold transition-colors',
              isCurrentMonth
                ? 'cursor-default text-gray-900 dark:text-white'
                : 'text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/30',
            )}
          >
            {formatMonthLabel(selectedMonth.year, selectedMonth.month)}
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Mes siguiente"
            title="Mes siguiente"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onQuickAdd}
          aria-label="Nuevo movimiento"
          title="Nuevo movimiento"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-600 transition-colors hover:bg-blue-100 dark:border-blue-800/60 dark:bg-blue-900/30 dark:text-blue-400 dark:hover:bg-blue-900/50"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-800/60 dark:bg-rose-900/20 dark:text-rose-300"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="truncate">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              void loadSummary();
            }}
            aria-label="Reintentar"
            title="Reintentar"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/40"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      )}

      {loading && !summary ? (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
          <div className="grid grid-cols-3 gap-2.5">
            <div className="h-20 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
            <div className="h-20 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
            <div className="h-20 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
          </div>
          <div className="h-56 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
        </div>
      ) : summary ? (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-5 lg:col-span-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  <Scale className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Patrimonio neto</span>
                </div>
                {summary.netWorth.conversionStatus === 'partial' && (
                  <button
                    type="button"
                    onClick={() => onNavigate('more')}
                    title={`Faltan cotizaciones para ${summary.netWorth.unconvertedAccountCount} cuenta(s)`}
                    aria-label="Faltan cotizaciones"
                    className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 hover:bg-amber-100 dark:border-amber-800/50 dark:bg-amber-900/30 dark:text-amber-300"
                  >
                    <AlertTriangle className="h-3 w-3" />
                    <span>Parcial ({summary.netWorth.unconvertedAccountCount})</span>
                  </button>
                )}
              </div>

              <div className="mt-2 text-2xl font-bold tracking-tight text-gray-900 tabular-nums dark:text-white sm:text-3xl">
                {formatMoney(summary.netWorth.partialTotal, baseCurrency)}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-gray-100 pt-3 dark:border-gray-700/70">
                <div>
                  <div className="flex items-center gap-1 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span>Activos</span>
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                    {formatMoney(summary.netWorth.assets, baseCurrency)}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    <span>Pasivos</span>
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-rose-600 tabular-nums dark:text-rose-400">
                    {formatMoney(summary.netWorth.liabilities, baseCurrency)}
                  </div>
                </div>
              </div>
            </section>

            <section className="grid grid-cols-3 gap-2.5 lg:col-span-7">
              <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-4">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-medium text-gray-500 dark:text-gray-400">
                    Ingresos
                  </span>
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400">
                    <ArrowDownLeft className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="mt-2 truncate text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400 sm:text-lg">
                  {formatMoney(summary.cashFlow.income, baseCurrency)}
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-4">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-medium text-gray-500 dark:text-gray-400">
                    Gastos
                  </span>
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="mt-2 truncate text-sm font-bold text-rose-600 tabular-nums dark:text-rose-400 sm:text-lg">
                  {formatMoney(summary.cashFlow.expenses, baseCurrency)}
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-4">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-xs font-medium text-gray-500 dark:text-gray-400">
                    Neto
                  </span>
                  <span
                    className={cn(
                      'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg',
                      netCashFlow > 0
                        ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400'
                        : netCashFlow < 0
                          ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
                          : 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
                    )}
                  >
                    <TrendingUp className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div
                  className={cn(
                    'mt-2 truncate text-sm font-bold tabular-nums sm:text-lg',
                    netCashFlow > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : netCashFlow < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-gray-900 dark:text-white',
                  )}
                >
                  {formatMoney(summary.cashFlow.balance, baseCurrency)}
                </div>
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <section
              className={cn(
                'overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800',
                summary.upcomingDueDates.length > 0
                  ? 'lg:col-span-7'
                  : 'lg:col-span-12',
              )}
            >
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-gray-700/70">
                <div className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                    Cuentas
                  </h2>
                  <span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-[11px] font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                    {summary.accountBalances.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('accounts')}
                  aria-label="Ver cuentas"
                  title="Ver cuentas"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {summary.accountBalances.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                  Sin cuentas activas.
                </div>
              ) : (
                <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
                  {summary.accountBalances.map((acc) => {
                    const Icon = ACCOUNT_ICON_MAP[acc.accountType] ?? CircleDot;
                    const isForeign = acc.currencyCode !== baseCurrency;
                    const isCard = acc.accountType === 'credit_card';
                    const numBal = Number(acc.balance);

                    return (
                      <li
                        key={acc.accountId}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={cn(
                              'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                              isCard
                                ? 'bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
                                : 'bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-medium text-gray-900 dark:text-white">
                                {acc.accountName}
                              </span>
                              <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-600 dark:bg-gray-700 dark:text-gray-300">
                                {acc.currencyCode}
                              </span>
                            </div>
                            {!acc.includeInNetWorth && (
                              <span className="text-[11px] text-gray-400 dark:text-gray-500">
                                Fuera de patrimonio
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <div
                            className={cn(
                              'text-sm font-semibold tabular-nums',
                              isCard && numBal > 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : numBal < 0
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-gray-900 dark:text-white',
                            )}
                          >
                            {formatMoney(acc.balance, acc.currencyCode)}
                          </div>
                          {isForeign && (
                            <div className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                              {acc.conversionStatus === 'missing_rate' ? (
                                <span
                                  className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400"
                                  title="Sin cotización disponible"
                                >
                                  <AlertTriangle className="h-3 w-3" />
                                  <span>Sin cotiz.</span>
                                </span>
                              ) : acc.balanceBase !== null ? (
                                <span>
                                  ≈ {formatMoney(acc.balanceBase, baseCurrency)}
                                </span>
                              ) : null}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {summary.upcomingDueDates.length > 0 && (
              <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800 lg:col-span-5">
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3 dark:border-gray-700/70">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                      Vencimientos
                    </h2>
                  </div>
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                    {summary.upcomingDueDates.length}
                  </span>
                </div>

                <ul className="divide-y divide-gray-100 dark:divide-gray-700/70">
                  {summary.upcomingDueDates.map((item) => {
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
                            {formatMoney(
                              item.outstandingAmount,
                              item.currencyCode,
                            )}
                          </div>
                          {isForeign &&
                            item.outstandingAmountBase !== null && (
                              <div className="mt-0.5 text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                                ≈{' '}
                                {formatMoney(
                                  item.outstandingAmountBase,
                                  baseCurrency,
                                )}
                              </div>
                            )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
