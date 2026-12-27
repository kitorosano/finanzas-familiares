export type DashboardConversionStatus =
  | 'base_currency'
  | 'zero_balance'
  | 'converted'
  | 'missing_rate';

export type DashboardSummaryConversionStatus = 'complete' | 'partial';

export type StatementPaymentStatus = 'pending' | 'partially_paid' | 'paid';

export interface DashboardSummaryQuery {
  from?: string;
  to?: string;
}

export interface DashboardPeriod {
  from: string;
  to: string;
}

export interface DashboardCashFlow {
  income: string;
  expenses: string;
  balance: string;
}

export interface DashboardNetWorth {
  assets: string;
  liabilities: string;
  partialTotal: string;
  conversionStatus: DashboardSummaryConversionStatus;
  unconvertedAccountCount: number;
}

export interface DashboardAccountBalanceItem {
  accountId: string;
  accountName: string;
  accountType: string;
  currencyCode: string;
  balance: string;
  balanceBase: string | null;
  exchangeRateToBase: string | null;
  conversionStatus: DashboardConversionStatus;
  includeInNetWorth: boolean;
}

export interface DashboardCreditCardsSummary {
  totalDebt: string | null;
  totalDebtCurrencyCode: string | null;
  totalDebtBase: string;
  conversionStatus: DashboardSummaryConversionStatus;
  unconvertedCardCount: number;
}

export interface DashboardUpcomingDueDateItem {
  accountId: string;
  accountName: string;
  statementId: string;
  dueDate: string;
  currencyCode: string;
  outstandingAmount: string;
  outstandingAmountBase: string | null;
  paymentStatus: StatementPaymentStatus;
  conversionStatus: DashboardConversionStatus;
}

export interface DashboardSummary {
  period: DashboardPeriod;
  baseCurrencyCode: string;
  cashFlow: DashboardCashFlow;
  netWorth: DashboardNetWorth;
  accountBalances: DashboardAccountBalanceItem[];
  creditCards: DashboardCreditCardsSummary;
  upcomingDueDates: DashboardUpcomingDueDateItem[];
}

export interface DashboardSummaryDbRow {
  period_from: string;
  period_to: string;
  base_currency_code: string;
  cash_flow_income: string;
  cash_flow_expenses: string;
  net_worth_assets: string;
  net_worth_liabilities: string;
  net_worth_partial_total: string;
  net_worth_unconverted_count: number;
  account_balances: Array<{
    account_id: string;
    account_name: string;
    account_type: string;
    currency_code: string;
    balance: string;
    balance_base: string | null;
    exchange_rate_to_base: string | null;
    conversion_status: DashboardConversionStatus;
    include_in_net_worth: boolean;
  }>;
  credit_cards: Array<{
    account_id: string;
    currency_code: string;
    debt_balance: string;
    exchange_rate_to_base: string | null;
    conversion_status: DashboardConversionStatus;
  }>;
  upcoming_due_dates: Array<{
    account_id: string;
    account_name: string;
    statement_id: string;
    due_date: string;
    currency_code: string;
    outstanding_amount: string;
    outstanding_amount_base: string | null;
    payment_status: StatementPaymentStatus;
    conversion_status: DashboardConversionStatus;
  }>;
}

export interface DashboardTrendsQuery {
  months?: number;
}

export interface MonthlyCashFlowPoint {
  month: string;
  income: string;
  expenses: string;
  savings: string;
  savingsRate: number | null;
}

export interface NetWorthHistoryPoint {
  month: string;
  assets: string;
  liabilities: string;
  netWorth: string;
  conversionStatus: DashboardSummaryConversionStatus;
}

export interface CategoryComparisonItem {
  categoryId: string | null;
  categoryName: string;
  currentAmount: string;
  previousAmount: string;
  deltaAmount: string;
  deltaPercentage: number | null;
}

export interface CategoryComparison {
  currentMonth: string;
  previousMonth: string;
  categories: CategoryComparisonItem[];
}

export interface DashboardTrends {
  baseCurrencyCode: string;
  monthsCount: number;
  monthlyCashFlow: MonthlyCashFlowPoint[];
  netWorthHistory: NetWorthHistoryPoint[];
  categoryComparison: CategoryComparison;
}

export interface DashboardTrendsDbRow {
  base_currency_code: string;
  current_month: string;
  previous_month: string;
  monthly_cash_flow: Array<{
    month: string;
    income: string;
    expenses: string;
  }>;
  net_worth_history: Array<{
    month: string;
    assets: string;
    liabilities: string;
    net_worth: string;
    unconverted_count: number;
  }>;
  category_comparison: Array<{
    category_id: string | null;
    category_name: string;
    current_amount: string;
    previous_amount: string;
  }>;
}

export interface DashboardAlertsQuery {
  cardDueDays?: number;
  warningPct?: number;
  criticalPct?: number;
}

export type CardDueAlertSeverity = 'overdue' | 'due_soon';

export type BudgetAlertSeverity = 'warning' | 'critical';

export interface DashboardAlertSettings {
  cardDueAlertDays: number;
  budgetAlertWarningPct: number;
  budgetAlertCriticalPct: number;
  whatsappAlertsEnabled: boolean;
}

export interface CardDueAlertItem {
  statementId: string;
  accountId: string;
  accountName: string;
  dueDate: string;
  daysUntilDue: number;
  currencyCode: string;
  outstandingAmount: string;
  outstandingAmountBase: string | null;
  paymentStatus: StatementPaymentStatus;
  severity: CardDueAlertSeverity;
}

export interface BudgetAlertItem {
  budgetId: string;
  name: string | null;
  categoryId: string;
  categoryName: string;
  periodStart: string;
  periodEnd: string;
  currencyCode: string;
  amountBase: string;
  spentAmountBase: string;
  executionPercentage: number;
  severity: BudgetAlertSeverity;
}

export interface DashboardAlerts {
  settings: DashboardAlertSettings;
  baseCurrencyCode: string;
  evaluatedAt: string;
  cardDueAlerts: CardDueAlertItem[];
  budgetAlerts: BudgetAlertItem[];
}

export interface HouseholdAlertSettingsDbRow {
  base_currency_code: string;
  time_zone: string;
  card_due_alert_days: number;
  budget_alert_warning_pct: number;
  budget_alert_critical_pct: number;
  whatsapp_alerts_enabled: boolean;
}

export interface CardDueAlertDbRow {
  statement_id: string;
  account_id: string;
  account_name: string;
  due_date: string;
  days_until_due: number;
  currency_code: string;
  outstanding_amount: string;
  outstanding_amount_base: string | null;
  payment_status: StatementPaymentStatus;
}

export interface BudgetAlertDbRow {
  budget_id: string;
  name: string | null;
  category_id: string;
  category_name: string;
  period_start: string;
  period_end: string;
  currency_code: string;
  amount_base: string;
  spent_amount_base: string;
  execution_percentage: number;
}

export interface DashboardAvailableBalance {
  baseCurrencyCode: string;
  evaluatedAt: string;
  monthEnd: string;
  liquidBalanceBase: string;
  liquidAccountCount: number;
  unconvertedLiquidCount: number;
  pendingCardStatementsThisMonthBase: string;
  pendingStatementsThisMonthCount: number;
  pendingCardStatementsAllBase: string;
  pendingStatementsAllCount: number;
  hasUnconvertedCards: boolean;
  remainingRecurringExpensesBase: string;
  remainingRecurringCount: number;
  hasUnconvertedRecurring: boolean;
  availableRealBase: string;
}

export interface DashboardAvailableBalanceDbRow {
  base_currency_code: string;
  month_end: string;
  liquid_balance_base: string;
  liquid_account_count: number;
  unconverted_liquid_count: number;
  pending_card_statements_this_month_base: string;
  pending_statements_this_month_count: number;
  pending_card_statements_all_base: string;
  pending_statements_all_count: number;
  has_unconverted_cards: boolean;
  remaining_recurring_expenses_base: string;
  remaining_recurring_count: number;
  has_unconverted_recurring: boolean;
}
