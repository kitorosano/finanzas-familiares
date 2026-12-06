import { AppError } from '../../errors/app-error.js';
import { ERROR_CODES } from '../../errors/error-codes.js';

import type {
  DashboardCreditCardsSummary,
  DashboardSummaryDbRow,
  DashboardSummaryQuery,
} from './dashboard.types.js';

export function isValidCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function toCents(decimalText: string): number {
  const parsed = Number(decimalText);
  return Math.round(parsed * 100);
}

export function fromCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function validatePeriodQuery(query: DashboardSummaryQuery): {
  from: string | null;
  to: string | null;
} {
  const { from, to } = query;

  if (
    (from !== undefined && to === undefined) ||
    (from === undefined && to !== undefined)
  ) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Both "from" and "to" query parameters must be provided together',
    );
  }

  if (from === undefined || to === undefined) {
    return { from: null, to: null };
  }

  if (!isValidCalendarDate(from) || !isValidCalendarDate(to)) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      'Invalid calendar date in "from" or "to" query parameter',
    );
  }

  if (from > to) {
    throw new AppError(
      400,
      ERROR_CODES.VALIDATION_ERROR,
      '"from" date must be less than or equal to "to" date',
    );
  }

  return { from, to };
}

export function buildCreditCardsSummary(
  cards: DashboardSummaryDbRow['credit_cards'],
): DashboardCreditCardsSummary {
  if (cards.length === 0) {
    return {
      totalDebt: '0.00',
      totalDebtCurrencyCode: null,
      totalDebtBase: '0.00',
      conversionStatus: 'complete',
      unconvertedCardCount: 0,
    };
  }

  const cardsWithDebt = cards.filter((card) => toCents(card.debt_balance) > 0);
  const currencies = new Set(cardsWithDebt.map((card) => card.currency_code));
  const sameCurrency = currencies.size === 1;
  const singleCurrencyCode = sameCurrency
    ? cardsWithDebt[0]!.currency_code
    : null;
  const hasZeroDebtOnly = cardsWithDebt.length === 0;

  let totalDebtCents = 0;
  let totalDebtBaseCents = 0;
  let unconvertedCardCount = 0;

  for (const card of cards) {
    const debtCents = toCents(card.debt_balance);
    totalDebtCents += debtCents;

    if (debtCents === 0) {
      continue;
    }

    if (card.conversion_status === 'base_currency') {
      totalDebtBaseCents += debtCents;
    } else if (card.exchange_rate_to_base !== null) {
      const rate = Number(card.exchange_rate_to_base);
      totalDebtBaseCents += Math.round(debtCents * rate);
    } else {
      unconvertedCardCount += 1;
    }
  }

  return {
    totalDebt: hasZeroDebtOnly
      ? '0.00'
      : sameCurrency
        ? fromCents(totalDebtCents)
        : null,
    totalDebtCurrencyCode: singleCurrencyCode,
    totalDebtBase: fromCents(totalDebtBaseCents),
    conversionStatus: unconvertedCardCount === 0 ? 'complete' : 'partial',
    unconvertedCardCount,
  };
}
