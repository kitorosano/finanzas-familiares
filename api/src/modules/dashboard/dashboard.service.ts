import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';
import type { HouseholdScope } from '../authorization/authorization.types.js';

import { queryDashboardSummary } from './dashboard.db.js';
import type {
  DashboardSummary,
  DashboardSummaryQuery,
} from './dashboard.types.js';
import {
  buildCreditCardsSummary,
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
