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
