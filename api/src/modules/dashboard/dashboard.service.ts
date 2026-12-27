import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';
import type { HouseholdScope } from '../authorization/authorization.types.js';

import {
  queryBudgetAlerts,
  queryCardDueAlerts,
  queryDashboardAvailableBalance,
  queryDashboardSummary,
  queryDashboardTrends,
  queryHouseholdAlertSettings,
} from './dashboard.db.js';
import type {
  DashboardAlerts,
  DashboardAlertsQuery,
  DashboardAvailableBalance,
  DashboardSummary,
  DashboardSummaryQuery,
  DashboardTrends,
  DashboardTrendsQuery,
} from './dashboard.types.js';
import {
  buildCreditCardsSummary,
  calculatePercentage,
  fromCents,
  toCents,
  validatePeriodQuery,
} from './dashboard.utils.js';

export async function getDashboardSummary(
  scope: HouseholdScope,
  query: DashboardSummaryQuery,
): Promise<DashboardSummary> {
  const { from, to } = validatePeriodQuery(query);

  const row = await queryDashboardSummary(scope.householdId, from, to);

  if (!row) {
    throw new AppError(
      404,
      ERROR_CODES.HOUSEHOLD_NOT_FOUND,
      'Household not found',
    );
  }

  const incomeCents = toCents(row.cash_flow_income);
  const expensesCents = toCents(row.cash_flow_expenses);
  const balanceCents = incomeCents - expensesCents;

  return {
    period: {
      from: row.period_from,
      to: row.period_to,
    },
    baseCurrencyCode: row.base_currency_code,
    cashFlow: {
      income: row.cash_flow_income,
      expenses: row.cash_flow_expenses,
      balance: fromCents(balanceCents),
    },
    netWorth: {
      assets: row.net_worth_assets,
      liabilities: row.net_worth_liabilities,
      partialTotal: row.net_worth_partial_total,
      conversionStatus:
        row.net_worth_unconverted_count === 0 ? 'complete' : 'partial',
      unconvertedAccountCount: row.net_worth_unconverted_count,
    },
    accountBalances: row.account_balances.map((item) => ({
      accountId: item.account_id,
      accountName: item.account_name,
      accountType: item.account_type,
      currencyCode: item.currency_code,
      balance: item.balance,
      balanceBase: item.balance_base,
      exchangeRateToBase: item.exchange_rate_to_base,
      conversionStatus: item.conversion_status,
      includeInNetWorth: item.include_in_net_worth,
    })),
    creditCards: buildCreditCardsSummary(row.credit_cards),
    upcomingDueDates: row.upcoming_due_dates.map((item) => ({
      accountId: item.account_id,
      accountName: item.account_name,
      statementId: item.statement_id,
      dueDate: item.due_date,
      currencyCode: item.currency_code,
      outstandingAmount: item.outstanding_amount,
      outstandingAmountBase: item.outstanding_amount_base,
      paymentStatus: item.payment_status,
      conversionStatus: item.conversion_status,
    })),
  };
}

export async function getDashboardTrends(
  scope: HouseholdScope,
  query: DashboardTrendsQuery,
): Promise<DashboardTrends> {
  const monthsCount = query.months ?? 6;
  const row = await queryDashboardTrends(scope.householdId, monthsCount);

  if (!row) {
    throw new AppError(
      404,
      ERROR_CODES.HOUSEHOLD_NOT_FOUND,
      'Household not found',
    );
  }

  const monthlyCashFlow = row.monthly_cash_flow.map((item) => {
    const incomeCents = toCents(item.income);
    const expensesCents = toCents(item.expenses);
    const savingsCents = incomeCents - expensesCents;

    return {
      month: item.month,
      income: item.income,
      expenses: item.expenses,
      savings: fromCents(savingsCents),
      savingsRate: calculatePercentage(savingsCents, incomeCents),
    };
  });

  const netWorthHistory = row.net_worth_history.map((item) => ({
    month: item.month,
    assets: item.assets,
    liabilities: item.liabilities,
    netWorth: item.net_worth,
    conversionStatus:
      item.unconverted_count === 0
        ? ('complete' as const)
        : ('partial' as const),
  }));

  const categories = row.category_comparison
    .map((item) => {
      const currentCents = toCents(item.current_amount);
      const previousCents = toCents(item.previous_amount);
      const deltaCents = currentCents - previousCents;
      const sortWeight =
        currentCents > previousCents ? currentCents : previousCents;

      return {
        sortWeight,
        value: {
          categoryId: item.category_id,
          categoryName: item.category_name,
          currentAmount: item.current_amount,
          previousAmount: item.previous_amount,
          deltaAmount: fromCents(deltaCents),
          deltaPercentage: calculatePercentage(deltaCents, previousCents),
        },
      };
    })
    .sort((a, b) => {
      if (a.sortWeight !== b.sortWeight) {
        return a.sortWeight > b.sortWeight ? -1 : 1;
      }
      return a.value.categoryName.localeCompare(b.value.categoryName, 'es');
    })
    .map((item) => item.value);

  return {
    baseCurrencyCode: row.base_currency_code,
    monthsCount,
    monthlyCashFlow,
    netWorthHistory,
    categoryComparison: {
      currentMonth: row.current_month,
      previousMonth: row.previous_month,
      categories,
    },
  };
}

export async function getDashboardAlerts(
  scope: HouseholdScope,
  query: DashboardAlertsQuery,
): Promise<DashboardAlerts> {
  const settingsRow = await queryHouseholdAlertSettings(scope.householdId);

  if (!settingsRow) {
    throw new AppError(
      404,
      ERROR_CODES.HOUSEHOLD_NOT_FOUND,
      'Household not found',
    );
  }

  const cardDueAlertDays =
    query.cardDueDays ?? settingsRow.card_due_alert_days;
  const budgetAlertWarningPct =
    query.warningPct ?? settingsRow.budget_alert_warning_pct;
  const budgetAlertCriticalPct =
    query.criticalPct ?? settingsRow.budget_alert_critical_pct;

  if (budgetAlertCriticalPct < budgetAlertWarningPct) {
    throw new AppError(
      400,
      ERROR_CODES.INVALID_HOUSEHOLD_ALERT_SETTINGS,
      'El umbral crítico de presupuesto debe ser mayor o igual al umbral de advertencia',
    );
  }

  const [cardDueRows, budgetRows] = await Promise.all([
    queryCardDueAlerts(scope.householdId, cardDueAlertDays),
    queryBudgetAlerts(scope.householdId, budgetAlertWarningPct),
  ]);

  return {
    settings: {
      cardDueAlertDays,
      budgetAlertWarningPct,
      budgetAlertCriticalPct,
      whatsappAlertsEnabled: settingsRow.whatsapp_alerts_enabled,
    },
    baseCurrencyCode: settingsRow.base_currency_code,
    evaluatedAt: new Date().toISOString(),
    cardDueAlerts: cardDueRows.map((item) => ({
      statementId: item.statement_id,
      accountId: item.account_id,
      accountName: item.account_name,
      dueDate: item.due_date,
      daysUntilDue: item.days_until_due,
      currencyCode: item.currency_code,
      outstandingAmount: item.outstanding_amount,
      outstandingAmountBase: item.outstanding_amount_base,
      paymentStatus: item.payment_status,
      severity: item.days_until_due < 0 ? 'overdue' : 'due_soon',
    })),
    budgetAlerts: budgetRows.map((item) => ({
      budgetId: item.budget_id,
      name: item.name,
      categoryId: item.category_id,
      categoryName: item.category_name,
      periodStart: item.period_start,
      periodEnd: item.period_end,
      currencyCode: item.currency_code,
      amountBase: item.amount_base,
      spentAmountBase: item.spent_amount_base,
      executionPercentage: Number(item.execution_percentage),
      severity:
        Number(item.execution_percentage) >= budgetAlertCriticalPct
          ? 'critical'
          : 'warning',
    })),
  };
}

export async function getDashboardAvailableBalance(
  scope: HouseholdScope,
): Promise<DashboardAvailableBalance> {
  const row = await queryDashboardAvailableBalance(scope.householdId);

  if (!row) {
    throw new AppError(
      404,
      ERROR_CODES.HOUSEHOLD_NOT_FOUND,
      'Household not found',
    );
  }

  const liquidCents = toCents(row.liquid_balance_base);
  const pendingCardsThisMonthCents = toCents(
    row.pending_card_statements_this_month_base,
  );
  const remainingRecurringCents = toCents(
    row.remaining_recurring_expenses_base,
  );
  const availableRealCents =
    liquidCents - pendingCardsThisMonthCents - remainingRecurringCents;

  return {
    baseCurrencyCode: row.base_currency_code,
    evaluatedAt: new Date().toISOString(),
    monthEnd: row.month_end,
    liquidBalanceBase: row.liquid_balance_base,
    liquidAccountCount: row.liquid_account_count,
    unconvertedLiquidCount: row.unconverted_liquid_count,
    pendingCardStatementsThisMonthBase:
      row.pending_card_statements_this_month_base,
    pendingStatementsThisMonthCount: row.pending_statements_this_month_count,
    pendingCardStatementsAllBase: row.pending_card_statements_all_base,
    pendingStatementsAllCount: row.pending_statements_all_count,
    hasUnconvertedCards: row.has_unconverted_cards,
    remainingRecurringExpensesBase: row.remaining_recurring_expenses_base,
    remainingRecurringCount: row.remaining_recurring_count,
    hasUnconvertedRecurring: row.has_unconverted_recurring,
    availableRealBase: fromCents(availableRealCents),
  };
}
