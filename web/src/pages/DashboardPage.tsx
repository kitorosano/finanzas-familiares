import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccountBalancesCard } from '../components/dashboard/AccountBalancesCard';
import { CashFlowRow } from '../components/dashboard/CashFlowRow';
import { MonthSelector } from '../components/dashboard/MonthSelector';
import { NetWorthCard } from '../components/dashboard/NetWorthCard';
import { UpcomingDueDatesCard } from '../components/dashboard/UpcomingDueDatesCard';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { api } from '../lib/api';
import { monthRange } from '../lib/format';
import type { DashboardSummary, NavTab } from '../types/models';

export interface DashboardPageProps {
  refreshKey: number;
  onNavigate: (tab: NavTab) => void;
  onQuickAdd: () => void;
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

  const baseCurrency = summary?.baseCurrencyCode ?? 'UYU';

  return (
    <div className="space-y-4">
      <MonthSelector
        year={selectedMonth.year}
        month={selectedMonth.month}
        isCurrentMonth={isCurrentMonth}
        onShift={shiftMonth}
        onReset={resetToCurrentMonth}
        onQuickAdd={onQuickAdd}
      />

      {error && (
        <ErrorAlert
          message={error}
          onRetry={() => {
            void loadSummary();
          }}
        />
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
            <NetWorthCard
              netWorth={summary.netWorth}
              baseCurrency={baseCurrency}
              onManageRates={() => onNavigate('more')}
            />
            <CashFlowRow
              cashFlow={summary.cashFlow}
              baseCurrency={baseCurrency}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <AccountBalancesCard
              accountBalances={summary.accountBalances}
              baseCurrency={baseCurrency}
              hasDueDates={summary.upcomingDueDates.length > 0}
              onViewAccounts={() => onNavigate('accounts')}
            />
            <UpcomingDueDatesCard
              dueDates={summary.upcomingDueDates}
              baseCurrency={baseCurrency}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
