import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertsBanner } from '../components/dashboard/AlertsBanner';
import { AvailableBalanceCard } from '../components/dashboard/AvailableBalanceCard';
import { BudgetExecutionChart } from '../components/dashboard/BudgetExecutionChart';
import { CashFlowComparisonChart } from '../components/dashboard/CashFlowComparisonChart';
import { CashFlowRow } from '../components/dashboard/CashFlowRow';
import { ExpenseByCategoryChart } from '../components/dashboard/ExpenseByCategoryChart';
import { HistoricalTrendsSection } from '../components/dashboard/HistoricalTrendsSection';
import { MonthSelector } from '../components/dashboard/MonthSelector';
import { NetWorthCard } from '../components/dashboard/NetWorthCard';
import { SavingsGoalsPreviewCard } from '../components/dashboard/SavingsGoalsPreviewCard';
import { UpcomingDueDatesCard } from '../components/dashboard/UpcomingDueDatesCard';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { api } from '../lib/api';
import { monthRange } from '../lib/format';
import type {
  AvailableBalance,
  Budget,
  DashboardAlerts,
  DashboardSummary,
  DashboardTrends,
  DashboardTrendsWindow,
  MoreSection,
  NavTab,
  SavingsGoal,
  Transaction,
} from '../types/models';

export interface DashboardPageProps {
  refreshKey: number;
  onNavigate: (tab: NavTab, section?: MoreSection) => void;
  onQuickAdd: () => void;
}

async function fetchMonthlyExpenses(from: string, to: string): Promise<Transaction[]> {
  const limit = 100;
  const maxItems = 500;
  const collected: Transaction[] = [];
  let offset = 0;

  while (offset < maxItems) {
    const res = await api.listTransactions({
      transactionType: 'expense',
      status: 'posted',
      occurredFrom: from,
      occurredTo: to,
      limit,
      offset,
    });
    collected.push(...res.data);
    offset += res.data.length;
    if (res.data.length < limit || offset >= res.pagination.total) break;
  }

  return collected;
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
  const [expenses, setExpenses] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [alerts, setAlerts] = useState<DashboardAlerts | null>(null);
  const [availableBalance, setAvailableBalance] =
    useState<AvailableBalance | null>(null);
  const [trends, setTrends] = useState<DashboardTrends | null>(null);
  const [trendsMonths, setTrendsMonths] = useState<DashboardTrendsWindow>(6);
  const [trendsLoading, setTrendsLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const range = useMemo(
    () => monthRange(selectedMonth.year, selectedMonth.month),
    [selectedMonth.year, selectedMonth.month],
  );

  const isCurrentMonth =
    selectedMonth.year === now.getFullYear() &&
    selectedMonth.month === now.getMonth();

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        summaryData,
        expenseList,
        budgetsRes,
        goalsRes,
        alertsData,
        availableData,
      ] = await Promise.all([
        api.getDashboardSummary(range.from, range.to),
        fetchMonthlyExpenses(range.from, range.to).catch(
          () => [] as Transaction[],
        ),
        api
          .listBudgets({
            periodFrom: range.from,
            periodTo: range.to,
            limit: 50,
          })
          .catch(() => ({ data: [] as Budget[] })),
        api
          .listSavingsGoals({ status: 'active', limit: 20 })
          .catch(() => ({ data: [] as SavingsGoal[] })),
        api.getDashboardAlerts().catch(() => null),
        api.getAvailableBalance().catch(() => null),
      ]);
      setSummary(summaryData);
      setExpenses(expenseList);
      setBudgets(budgetsRes.data);
      setGoals(goalsRes.data);
      setAlerts(alertsData);
      setAvailableBalance(availableData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo cargar el resumen.',
      );
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, refreshKey]);

  useEffect(() => {
    let cancelled = false;
    setTrendsLoading(true);
    api
      .getDashboardTrends(trendsMonths)
      .catch(() => null)
      .then((data) => {
        if (!cancelled) {
          setTrends(data);
          setTrendsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [trendsMonths, refreshKey]);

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
            void loadDashboard();
          }}
        />
      )}

      <AlertsBanner
        alerts={alerts}
        onOpenCards={() => onNavigate('more', 'credit-cards')}
        onOpenBudgets={() => onNavigate('more', 'budgets')}
        onOpenHousehold={() => onNavigate('more', 'household')}
      />

      {loading && !summary ? (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
          <div className="grid grid-cols-3 gap-2.5">
            <div className="h-20 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
            <div className="h-20 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
            <div className="h-20 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
          </div>
          <div className="h-64 animate-pulse rounded-xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800" />
        </div>
      ) : summary ? (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <NetWorthCard
              netWorth={summary.netWorth}
              baseCurrency={baseCurrency}
              onManageRates={() => onNavigate('more', 'rates')}
            />
            <CashFlowRow
              cashFlow={summary.cashFlow}
              baseCurrency={baseCurrency}
            />
          </div>

          {availableBalance && (
            <AvailableBalanceCard
              data={availableBalance}
              onManageRates={() => onNavigate('more', 'rates')}
            />
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <ExpenseByCategoryChart
              transactions={expenses}
              baseCurrency={baseCurrency}
              onQuickAdd={onQuickAdd}
            />
            <CashFlowComparisonChart
              cashFlow={summary.cashFlow}
              netWorth={summary.netWorth}
              accountBalances={summary.accountBalances}
              baseCurrency={baseCurrency}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <BudgetExecutionChart
              budgets={budgets}
              baseCurrency={baseCurrency}
              hasDueDates={summary.upcomingDueDates.length > 0}
              onOpenBudgets={() => onNavigate('more', 'budgets')}
            />
            <UpcomingDueDatesCard
              dueDates={summary.upcomingDueDates}
              baseCurrency={baseCurrency}
              onOpenCards={() => onNavigate('more', 'credit-cards')}
            />
          </div>

          <SavingsGoalsPreviewCard
            goals={goals}
            onOpenGoals={() => onNavigate('more', 'savings-goals')}
          />

          <HistoricalTrendsSection
            trends={trends}
            months={trendsMonths}
            loading={trendsLoading}
            onChangeMonths={setTrendsMonths}
            onManageRates={() => onNavigate('more', 'rates')}
          />
        </>
      ) : null}
    </div>
  );
}
